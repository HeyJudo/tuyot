# 6.5 Typical province loss (D58, D66). One mixed model per farm type:
#   lmer(loss_pct ~ 1 + (1 | region/province) + (1 | event_id)), fit separately for irrigated and rainfed rows.
# Partial pooling: a province's typical loss is its own mean pulled toward its region's mean, more strongly when the
# province is noisy. Separate fits let rainfed rows keep their own (about 2x larger) spreads and stop one farm type's
# losses from moving the other's estimate (D66). Main fit on the 11 events from 1991-92, the same events as 6.1-6.4:
# 1987-88 rests on the flat-edge baseline (D54, D60) and is a sensitivity run. Challenger adds oni_peak, kept only if its
# leave-one-event-out score is better (D19, D58). Intervals use the model's exact joint covariance (variance components
# held at their estimates). Validation: LOEO and forward-only scores against predict 0, farm-type mean, region mean and
# province mean (D58, D65), 80% coverage, split-half reliability, 2023-24 retrospective case study.
suppressPackageStartupMessages({ library(tidyverse); library(lme4) })
options(width = 160)
set.seed(2026)
z80 <- qnorm(0.9)
ecos <- c("irrigated", "rainfed")

l2 <- read_csv("data/processed/layer2.csv", show_col_types = FALSE)
keys <- c("province", "region", "ecosystem", "event_id", "loss_pct", "loss_t", "expected_t", "oni_peak")
cat("Missing per key column:", paste(keys, colSums(is.na(l2[keys])), sep = "=", collapse = " "), "\n")
stopifnot(!anyNA(l2[keys]), all(l2$expected_t > 0), !anyDuplicated(l2[c("province", "ecosystem", "event_id")]),
          all(count(distinct(l2, province, region), province)$n == 1), setequal(l2$ecosystem, ecos))   # one region per province
d_all <- l2
d <- filter(d_all, event_id != "1987-88")
cat("Layer 2 rows:", nrow(d_all), "-> without 1987-88 (main fit, D66):", nrow(d), "| events:", n_distinct(d$event_id),
    "| provinces:", n_distinct(d$province), "| regions:", n_distinct(d$region), "| rows irrigated / rainfed:",
    sum(d$ecosystem == "irrigated"), "/", sum(d$ecosystem == "rainfed"), "\n")
events <- sort(unique(d$event_id))                     # string order is time order

f_main <- loss_pct ~ 1 + (1 | region/province) + (1 | event_id)
f_chal <- loss_pct ~ oni_peak + (1 | region/province) + (1 | event_id)
fit <- function(f, data) suppressMessages(lmer(f, data = data, REML = TRUE))   # singular fits are counted where it matters

# Exact joint covariance of (fixed effects, random effects) given the data, with variance components held at their
# estimates (Henderson's mixed model equations): Cov = sigma^2 * T C^-1 T', C = [X'X X'ZL; L'Z'X L'Z'ZL + I], T = diag(I, L).
post <- function(m) {
  X <- getME(m, "X"); L <- getME(m, "Lambda"); ZL <- getME(m, "Z") %*% L; p <- ncol(X)
  C <- rbind(cbind(crossprod(X), crossprod(X, ZL)), cbind(crossprod(ZL, X), crossprod(ZL) + Diagonal(ncol(ZL))))
  Tm <- bdiag(Diagonal(p), L)
  fl <- getME(m, "flist"); gp <- getME(m, "Gp"); cn <- names(getME(m, "cnms"))
  idx <- function(term, lev) { i <- p + gp[match(term, cn)] + match(lev, levels(fl[[term]])); stopifnot(!anyNA(i)); i }
  list(est = c(fixef(m), getME(m, "b")[, 1]), V = as.matrix(Tm %*% solve(C) %*% t(Tm)) * sigma(m)^2, idx = idx, p = p, m = m)
}
# Row weights over (fixed, random) for each province x farm type row. Typical = intercept (+ ONI) + region + province.
amat <- function(ps, rows, intercept = TRUE, province = TRUE, oni = NULL) {
  A <- matrix(0, nrow(rows), length(ps$est)); r <- seq_len(nrow(rows))
  if (intercept) A[, 1] <- 1
  if (!is.null(oni)) A[, 2] <- oni
  A[cbind(r, ps$idx("region", rows$region))] <- 1
  if (province) A[cbind(r, ps$idx("province:region", paste(rows$province, rows$region, sep = ":")))] <- 1
  A
}
est_se <- function(ps, A) tibble(est = drop(A %*% ps$est), se = sqrt(rowSums((A %*% ps$V) * A)))
sd_of <- function(m, g) attr(VarCorr(m)[[g]], "stddev")[[1]]

# Per farm type: typical loss, its 80% interval, the contrast with the national typical loss (fixed part cancels), and
# the next-event 80% range = typical +/- the 80th percentile of |loss - typical| over that farm type's fitted rows.
estimate <- function(data) map_dfr(ecos, \(e) {
  x <- filter(data, ecosystem == e); m <- fit(f_main, x); ps <- post(m)
  rows <- distinct(x, province, region) |> arrange(province)
  t <- est_se(ps, amat(ps, rows)); c <- est_se(ps, amat(ps, rows, intercept = FALSE))
  rg <- distinct(rows, region) |> mutate(province = NA_character_); rs <- est_se(ps, amat(ps, rg, province = FALSE))
  fitted_typ <- est_se(ps, amat(ps, x))$est
  rows |> mutate(ecosystem = e, typical_pct = t$est, se_typical = t$se, contrast = c$est, se_contrast = c$se,
                 national_pct = fixef(m)[[1]], region_pct = rs$est[match(region, rg$region)], se_region = rs$se[match(region, rg$region)],
                 q80 = unname(quantile(abs(x$loss_pct - fitted_typ), 0.8)), singular = isSingular(m))
})
tier_of <- function(t) case_when(t$contrast + z80 * t$se_contrast < 0 ~ "likely high",
                                 t$contrast - z80 * t$se_contrast > 0 ~ "likely low", TRUE ~ "uncertain")

# ---- Leave-one-event-out and forward-only scoring -------------------------------------------------------------------
fold <- function(train, test) {
  stopifnot(!any(test$event_id %in% train$event_id), n_distinct(test$oni_peak) == 1)
  test <- semi_join(test, train, by = c("province", "ecosystem"))          # province x farm type seen in training
  map_dfr(ecos, \(e) {
    tr <- filter(train, ecosystem == e); te <- filter(test, ecosystem == e)
    a <- post(fit(f_main, tr)); b <- post(fit(f_chal, tr))
    q80 <- unname(quantile(abs(tr$loss_pct - est_se(a, amat(a, tr))$est), 0.8))
    te |> mutate(main = est_se(a, amat(a, te))$est, chal = est_se(b, amat(b, te, oni = te$oni_peak))$est,
                 zero = 0, eco = mean(tr$loss_pct),
                 reg = tr |> summarise(v = mean(loss_pct), .by = region) |> (\(r) r$v[match(te$region, r$region)])(),
                 prov = tr |> summarise(v = mean(loss_pct), .by = province) |> (\(r) r$v[match(te$province, r$province)])(),
                 in80 = abs(loss_pct - main) <= q80)
  })
}
guesses <- c("zero", "eco", "reg", "prov", "main", "chal")
labels  <- c(zero = "Predict 0", eco = "Farm-type mean", reg = "Region mean", prov = "Province mean",
             main = "Mixed model", chal = "Challenger (+ ONI)")
report <- function(p, label) {
  ev <- p |> summarise(across(all_of(guesses), \(g) sqrt(mean((loss_pct - g)^2)), .names = "rmse_{.col}"),
                       across(all_of(guesses), \(g) mean(abs(loss_pct - g)), .names = "mae_{.col}"), .by = event_id)
  by_e <- \(g, e) sqrt(mean((p$loss_pct[p$ecosystem == e] - p[[g]][p$ecosystem == e])^2))
  tab <- tibble(guess = labels[guesses],
                rmse_mean = sapply(guesses, \(g) mean(ev[[paste0("rmse_", g)]])), rmse_median = sapply(guesses, \(g) median(ev[[paste0("rmse_", g)]])),
                mae_mean = sapply(guesses, \(g) mean(ev[[paste0("mae_", g)]])),
                pooled_rmse = sapply(guesses, \(g) sqrt(mean((p$loss_pct - p[[g]])^2))),
                rmse_irrigated = sapply(guesses, by_e, e = "irrigated"), rmse_rainfed = sapply(guesses, by_e, e = "rainfed"),
                events_beat_eco = sapply(guesses, \(g) sum(ev[[paste0("rmse_", g)]] < ev$rmse_eco)))
  cat(sprintf("\n%s: %d events, %d rows scored. Loss %% points, lower is better. events_beat_eco = events where it beats the farm-type mean.\n",
              label, nrow(ev), nrow(p)))
  print(mutate(tab, across(where(is.double), \(v) round(v, 2))), width = Inf)
  invisible(list(ev = ev, tab = tab))
}

loeo <- map_dfr(events, \(e) fold(filter(d, event_id != e), filter(d, event_id == e)))
cat("\nLOEO rows held out:", nrow(d), "-> scored (province x farm type seen in the other events):", nrow(loeo), "\n")
stopifnot(nrow(loeo) == nrow(d), !anyNA(loeo[guesses]))
r_loeo <- report(loeo, "Leave-one-event-out")
cat("Per-event RMSE:\n")
print(r_loeo$ev |> transmute(event_id, eco = round(rmse_eco, 2), reg = round(rmse_reg, 2), prov = round(rmse_prov, 2),
                             main = round(rmse_main, 2), chal = round(rmse_chal, 2), main_beats_eco = rmse_main < rmse_eco), width = Inf)
keep_chal <- r_loeo$tab$rmse_mean[guesses == "chal"] < r_loeo$tab$rmse_mean[guesses == "main"]   # a tie keeps the simpler model
cat("Challenger kept (lower LOEO mean RMSE than the main model):", keep_chal, "\n")

fwd_events <- events[events >= "2002-03"]
fwd <- map_dfr(fwd_events, \(e) { tr <- filter(d, event_id < e); stopifnot(!any(tr$event_id >= e)); fold(tr, filter(d, event_id == e)) })
cat("\nForward-only rows held out:", sum(d$event_id %in% fwd_events), "-> scored (province x farm type seen earlier):", nrow(fwd), "\n")
stopifnot(nrow(fwd) >= 0.99 * sum(d$event_id %in% fwd_events), !anyNA(fwd[guesses]))
invisible(report(fwd, "Forward-only (each event from earlier events only)"))

cat(sprintf("\n80%% next-event range coverage, LOEO (target 80%%): all %.1f%% | irrigated %.1f%% | rainfed %.1f%% | forward-only %.1f%%\n",
            100 * mean(loeo$in80), 100 * mean(loeo$in80[loeo$ecosystem == "irrigated"]), 100 * mean(loeo$in80[loeo$ecosystem == "rainfed"]),
            100 * mean(fwd$in80)))
cov_ev <- loeo |> summarise(c = round(100 * mean(in80)), .by = event_id)
cat("Coverage by event (%):", paste(cov_ev$event_id, cov_ev$c, collapse = " | "), "\n")

# ---- Split-half reliability: do two halves of the events rank provinces the same way? --------------------------------
# Ranked within farm type (one model per farm type). If a half's typical losses are all equal (province and region SD
# both 0), it ranks nothing and scores 0. Raw = plain province means over the same half.
rk <- function(x, y) if (sd(x) < 1e-6 || sd(y) < 1e-6) 0 else cor(x, y, method = "spearman")
half_r <- function(ev_a) {
  A <- estimate(filter(d, event_id %in% ev_a)); B <- estimate(filter(d, !event_id %in% ev_a))
  j <- inner_join(A, B, by = c("province", "ecosystem"), suffix = c("_a", "_b"))
  raw <- \(x) x |> summarise(raw = mean(loss_pct), .by = c(province, ecosystem))
  jr <- inner_join(raw(filter(d, event_id %in% ev_a)), raw(filter(d, !event_id %in% ev_a)), by = c("province", "ecosystem"), suffix = c("_a", "_b"))
  rg <- inner_join(distinct(A, region, ecosystem, region_pct), distinct(B, region, ecosystem, region_pct), by = c("region", "ecosystem"))
  w <- \(x, a, b, e) rk(x[[a]][x$ecosystem == e], x[[b]][x$ecosystem == e])
  c(model_irr = w(j, "typical_pct_a", "typical_pct_b", "irrigated"), model_rain = w(j, "typical_pct_a", "typical_pct_b", "rainfed"),
    raw_irr = w(jr, "raw_a", "raw_b", "irrigated"), raw_rain = w(jr, "raw_a", "raw_b", "rainfed"),
    region_irr = w(rg, "region_pct.x", "region_pct.y", "irrigated"), region_rain = w(rg, "region_pct.x", "region_pct.y", "rainfed"),
    flat = as.numeric(any(c(sd(j$typical_pct_a), sd(j$typical_pct_b)) < 1e-6)))
}
early <- events[1:5]                                   # 11 events: 5 early (1991-92 to 2004-05) vs 6 late
sh <- half_r(early)
cat(sprintf("\nSplit-half rank r, early %s to %s vs late. Mixed model irrigated %.3f, rainfed %.3f | raw means %.3f, %.3f | regions %.3f, %.3f\n",
            early[1], early[5], sh[["model_irr"]], sh[["model_rain"]], sh[["raw_irr"]], sh[["raw_rain"]], sh[["region_irr"]], sh[["region_rain"]]))
rh <- t(replicate(200, half_r(sample(events, 5))))
m_ <- colMeans(rh)
cat(sprintf("Split-half, 200 random 5/6 event splits (mean). Mixed model irrigated %.3f, rainfed %.3f | raw means %.3f, %.3f | regions %.3f, %.3f | flat halves %d\n",
            m_[["model_irr"]], m_[["model_rain"]], m_[["raw_irr"]], m_[["raw_rain"]], m_[["region_irr"]], m_[["region_rain"]], sum(rh[, "flat"])))
cat(sprintf("  10-90%% range, mixed model: irrigated %.3f to %.3f | rainfed %.3f to %.3f\n",
            quantile(rh[, "model_irr"], 0.1), quantile(rh[, "model_irr"], 0.9), quantile(rh[, "model_rain"], 0.1), quantile(rh[, "model_rain"], 0.9)))

# ---- Final estimates on the 11 events ----------------------------------------------------------------------------------
cat("\nFinal model:", if (keep_chal) "challenger" else "main", "| fit on", nrow(d), "rows,", length(events), "events, one model per farm type\n")
stopifnot(!keep_chal)   # the output below is built from the main model; a kept challenger needs its own ONI-specific table
models <- set_names(map(ecos, \(e) fit(f_main, filter(d, ecosystem == e))), ecos)
for (e in ecos) cat(sprintf("  %-9s SDs: province %.2f | region %.2f | event %.2f | residual %.2f | intercept %.2f (SE %.2f) | singular %s\n",
                            e, sd_of(models[[e]], "province:region"), sd_of(models[[e]], "region"), sd_of(models[[e]], "event_id"),
                            sigma(models[[e]]), fixef(models[[e]])[[1]], sqrt(vcov(models[[e]])[1, 1]), isSingular(models[[e]])))
stopifnot(!any(map_lgl(models, isSingular)))
est <- estimate(d)
raw <- d |> summarise(n_events = n(), raw_mean = mean(loss_pct), raw_tonne_pct = 100 * sum(loss_t) / sum(expected_t), .by = c(province, ecosystem))
out <- est |> left_join(raw, by = c("province", "ecosystem"), relationship = "one-to-one") |>
  mutate(typical_lo80 = typical_pct - z80 * se_typical, typical_hi80 = typical_pct + z80 * se_typical,
         next_lo80 = typical_pct - q80, next_hi80 = typical_pct + q80, tier = tier_of(est)) |>
  select(province, region, ecosystem, n_events, raw_mean, raw_tonne_pct, typical_pct, typical_lo80, typical_hi80,
         next_lo80, next_hi80, national_pct, region_pct, tier) |>
  arrange(ecosystem, typical_pct)
cat("Output rows (province x farm type):", nrow(out), "| missing:", sum(is.na(out)), "\n")
chk <- map_dfr(ecos, \(e) distinct(filter(d, ecosystem == e), province, region, ecosystem) |>
                 mutate(lme4 = unname(predict(models[[e]], newdata = pick(everything()), re.form = ~ (1 | region/province))))) |>
  left_join(select(out, province, ecosystem, typical_pct), by = c("province", "ecosystem"), relationship = "one-to-one")
stopifnot(nrow(out) == nrow(distinct(d, province, ecosystem)), !anyNA(out), isTRUE(all.equal(chk$typical_pct, chk$lme4)))   # = lme4's own prediction
for (e in ecos) cat(sprintf("  %-9s national typical %.2f%% | mean SE typical %.2f, contrast %.2f | next-event half-range (80th pct of |miss|) %.2f\n",
                            e, est$national_pct[est$ecosystem == e][1], mean(est$se_typical[est$ecosystem == e]),
                            mean(est$se_contrast[est$ecosystem == e]), est$q80[est$ecosystem == e][1]))
cat("Tiers (80% interval of the gap to the national typical loss of the same farm type):\n"); print(table(out$ecosystem, out$tier))
cat(sprintf("Shrinkage: SD of raw province means irrigated %.2f -> typical %.2f | rainfed %.2f -> %.2f\n",
            sd(out$raw_mean[out$ecosystem == "irrigated"]), sd(out$typical_pct[out$ecosystem == "irrigated"]),
            sd(out$raw_mean[out$ecosystem == "rainfed"]), sd(out$typical_pct[out$ecosystem == "rainfed"])))
for (tr in c("likely high", "likely low")) {
  cat("\n", tr, ":\n", sep = "")
  print(out |> filter(tier == tr) |> transmute(province, region = str_trunc(region, 28), ecosystem, n_events, raw_mean = round(raw_mean, 1),
        typical = round(typical_pct, 1), lo80 = round(typical_lo80, 1), hi80 = round(typical_hi80, 1)), n = Inf, width = Inf)
}

reg_tab <- est |> distinct(region, ecosystem, region_pct, se_region) |>
  left_join(d |> summarise(raw_tonne_pct = 100 * sum(loss_t) / sum(expected_t), rows = n(), .by = c(region, ecosystem)), by = c("region", "ecosystem")) |>
  mutate(lo80 = region_pct - z80 * se_region, hi80 = region_pct + z80 * se_region)
cat("\nRegion typical loss (mixed model) with 80% interval, and the raw tonne-weighted loss over the 11 events:\n")
print(reg_tab |> arrange(ecosystem, region_pct) |> transmute(region = str_trunc(region, 40), ecosystem, rows, typical = round(region_pct, 1),
      lo80 = round(lo80, 1), hi80 = round(hi80, 1), raw_tonne_pct = round(raw_tonne_pct, 1)), n = Inf, width = Inf)

write_csv(out, "data/processed/province_typical_loss.csv")
# For 7.1: each farm type's model plus the covariance of its typical losses (rows = provinces in `out` order), so a
# national interval can be built as w' S w instead of summing province intervals (which would ignore shared terms).
saveRDS(map(set_names(ecos), \(e) {
  ps <- post(models[[e]]); rows <- filter(out, ecosystem == e) |> select(province, region)
  A <- amat(ps, rows); S <- A %*% ps$V %*% t(A); dimnames(S) <- list(rows$province, rows$province)
  list(model = models[[e]], provinces = rows$province, typical_cov = S, sd_event = sd_of(models[[e]], "event_id"),
       sd_residual = sigma(models[[e]]), q80 = est$q80[est$ecosystem == e][1])
}), "data/processed/model_mixed.rds")
cat("Saved data/processed/province_typical_loss.csv and data/processed/model_mixed.rds\n")

# ---- 2023-24 retrospective case study: estimates from events before 2023 vs what happened -----------------------------
pre <- filter(d, event_id != "2023-24"); t24 <- filter(d, event_id == "2023-24")
cs_est <- estimate(pre)
cs <- cs_est |> mutate(tier = tier_of(cs_est)) |> select(province, ecosystem, typical_pct, tier) |>
  inner_join(select(t24, province, ecosystem, loss_pct, loss_t), by = c("province", "ecosystem"), relationship = "one-to-one")
l24 <- filter(loeo, event_id == "2023-24") |> left_join(select(cs, province, ecosystem, typical_pct), by = c("province", "ecosystem"))
stopifnot(nrow(cs) == nrow(t24), isTRUE(all.equal(unname(l24$main), unname(l24$typical_pct))))   # = the LOEO 2023-24 fold
cat("\n2023-24 case study (estimates from the 10 earlier events):", nrow(cs), "rows\n")
cat(sprintf("Spearman r, typical loss vs actual 2023-24 loss: irrigated %.3f | rainfed %.3f\n",
            cor(cs$typical_pct[cs$ecosystem == "irrigated"], cs$loss_pct[cs$ecosystem == "irrigated"], method = "spearman"),
            cor(cs$typical_pct[cs$ecosystem == "rainfed"], cs$loss_pct[cs$ecosystem == "rainfed"], method = "spearman")))
cat("Actual 2023-24 outcome by pre-2023 tier:\n")
print(cs |> summarise(rows = n(), mean_loss = round(mean(loss_pct), 1), share_high_risk = round(mean(loss_pct <= -10), 3),
                      tonnes_lost = round(sum(loss_t)), .by = c(ecosystem, tier)) |> arrange(ecosystem, tier))

# ---- Sensitivities: all 12 events (1987-88 in) and 9 events (all D60 less-certain events out) ------------------------
sens <- function(data, label) {
  t <- estimate(data); t$tier <- tier_of(t)
  cmp <- inner_join(select(out, province, ecosystem, typical_pct, tier), select(t, province, ecosystem, typical_s = typical_pct, tier_s = tier),
                    by = c("province", "ecosystem"), relationship = "one-to-one")
  cat(sprintf("\n%s (%d rows): typical loss rank r irrigated %.3f, rainfed %.3f | same tier %d of %d\n", label, nrow(data),
              cor(cmp$typical_pct[cmp$ecosystem == "irrigated"], cmp$typical_s[cmp$ecosystem == "irrigated"], method = "spearman"),
              cor(cmp$typical_pct[cmp$ecosystem == "rainfed"], cmp$typical_s[cmp$ecosystem == "rainfed"], method = "spearman"),
              sum(cmp$tier == cmp$tier_s), nrow(cmp)))
  print(table(main = cmp$tier, sensitivity = cmp$tier_s))
}
sens(d_all, "Sensitivity, all 12 events (1987-88 in)")
loeo_all <- map_dfr(sort(unique(d_all$event_id)), \(e) fold(filter(d_all, event_id != e), filter(d_all, event_id == e)))
invisible(report(loeo_all, "Sensitivity LOEO, all 12 events"))
sens(filter(d_all, !less_certain), "Sensitivity, 9 events (1987-88, 1991-92, 1994-95 out)")
