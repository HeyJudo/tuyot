# 7.1 2026-27 scenarios: tonnes of palay at risk in 2027 Q1-Q2 per province x farm type x scenario.
# Run from the project root. Headline = 6.5 typical loss with its 80% interval, the same for every scenario (D68).
# ONI 2.4 / 2.6 / 3.0 (D35) only scale a labeled what-if via the 6.1 H3 slopes per farm type (D62).
suppressPackageStartupMessages({ library(tidyverse); library(lme4) })

l1 <- read_csv("data/processed/layer1.csv", show_col_types = FALSE)
l2 <- read_csv("data/processed/layer2.csv", show_col_types = FALSE)
typical <- read_csv("data/processed/province_typical_loss.csv", show_col_types = FALSE)
mixed <- readRDS("data/processed/model_mixed.rds")
key <- c("province", "ecosystem")
z80 <- qnorm(0.9)
milled <- 0.65                                       # palay -> milled rice (D16)
kg_eaten <- 109.874; kg_available <- 128.43          # kg per person per year (D47)

cat("Rows | layer1:", nrow(l1), "| layer2:", nrow(l2), "| typical loss:", nrow(typical), "\n")
cat("Missing | layer1 key columns:\n"); print(colSums(is.na(l1[c(key, "year", "quarter", "enso_phase", "production_t", "expected_t")])))
cat("Missing | layer2 key columns (irrigated_share is blank for 1987-88 by design, D61 b):\n")
print(colSums(is.na(l2[c(key, "event_id", "loss_pct", "oni_peak", "irrigated_share")])))
cat("Missing | typical loss:\n"); print(colSums(is.na(typical)))
stopifnot(!anyNA(typical), !anyDuplicated(typical[key]), !anyDuplicated(l1[c(key, "year", "quarter")]),
          !anyDuplicated(l2[c(key, "event_id")]))

# 1. Normal harvest for 2027 Q1-Q2 = the neutral-year trend (expected_t) at 2025 Q1 + Q2 (D72, refines D36).
#    Same yardstick the typical loss % was measured against. It is not extended past 2025.
base25 <- l1 |> filter(year == 2025, quarter <= 2)
cat("2025 Q1-Q2 filter:", nrow(l1), "->", nrow(base25), "\n")
normal <- base25 |> summarise(expected_t = sum(expected_t), n_q = n(), .by = all_of(key))
cat("Sum Q1 + Q2 per province x farm type:", nrow(base25), "->", nrow(normal), "\n")
rows <- inner_join(typical, normal, by = key)
cat("Join typical loss + normal harvest:", nrow(typical), "+", nrow(normal), "->", nrow(rows), "\n")
# 11 series keep only Q1 or Q2 (small-series rule per quarter, D52). Their losses were measured on that quarter too.
cat("Series with only one dry-season quarter:", sum(rows$n_q == 1), "\n")
stopifnot(nrow(rows) == nrow(typical), all(rows$n_q %in% 1:2), all(rows$expected_t > 0))
cat("Series with a 2025 normal harvest but no typical loss (not scored):", nrow(normal) - nrow(rows),
    sprintf("(%.1f%% of 2025 Q1-Q2 expected tonnes)\n", 100 * (1 - sum(rows$expected_t) / sum(normal$expected_t))))

# D36's original rule, printed for comparison: mean production of the last 5 neutral years per quarter.
d36 <- l1 |> filter(quarter <= 2, enso_phase == "Neutral")
cat("D36 neutral Q1-Q2 filter:", nrow(l1), "->", nrow(d36), "\n")
d36 <- filter(d36, year %in% sort(unique(year), decreasing = TRUE)[1:5], .by = quarter)
cat("D36 last 5 neutral years per quarter:", "->", nrow(d36), "\n")
cat("D36 rule years | Q1:", sort(unique(d36$year[d36$quarter == 1])), "| Q2:", sort(unique(d36$year[d36$quarter == 2])), "\n")
d36_national <- sum(d36$production_t) / 5
cat(sprintf("National Q1-Q2 normal harvest (palay t) | 2025 trend: %.0f | 2025 actual: %.0f | D36 rule: %.0f\n",
            sum(base25$expected_t), sum(base25$production_t), d36_national))

# 2. Headline: tonnes at risk = -typical % x normal harvest (positive = loss). Interval bounds swap sign.
rows <- rows |> mutate(
  tonnes_at_risk = -typical_pct / 100 * expected_t,
  tonnes_lo80 = -typical_hi80 / 100 * expected_t, tonnes_hi80 = -typical_lo80 / 100 * expected_t,
  tonnes_next_lo80 = -next_hi80 / 100 * expected_t, tonnes_next_hi80 = -next_lo80 / 100 * expected_t)
cat("Rows with a typical gain (negative tonnes at risk):", sum(rows$tonnes_at_risk < 0), "\n")

# 3. National total and its 80% interval from each farm type's covariance of typical losses: Var = w'Sw (D66).
#    The two farm-type models are fit separately, so their variances add.
national <- map(c("irrigated", "rainfed"), function(e) {
  m <- mixed[[e]]
  r <- rows[rows$ecosystem == e, ][match(m$provinces, rows$province[rows$ecosystem == e]), ]
  stopifnot(identical(r$province, m$provinces), identical(rownames(m$typical_cov), m$provinces),
            identical(colnames(m$typical_cov), m$provinces),
            max(abs(sqrt(diag(m$typical_cov)) - (r$typical_hi80 - r$typical_pct) / z80)) < 1e-6)   # S matches the 6.5 intervals
  w <- r$expected_t / 100
  tibble(ecosystem = e, series = nrow(r), expected_t = sum(r$expected_t),
         tonnes_at_risk = -sum(w * r$typical_pct), var = drop(t(w) %*% m$typical_cov %*% w),
         naive_halfwidth = sum(r$tonnes_hi80 - r$tonnes_at_risk))
})
national <- bind_rows(national) |> bind_rows(summarise(bind_rows(national), ecosystem = "total",
  across(c(series, expected_t, tonnes_at_risk, var, naive_halfwidth), sum)))
national <- national |> mutate(loss_pct = 100 * tonnes_at_risk / expected_t, se = sqrt(var),
  lo80 = tonnes_at_risk - z80 * se, hi80 = tonnes_at_risk + z80 * se, naive_ratio = naive_halfwidth / (z80 * se))
stopifnot(all(national$se > 0), all(national$naive_ratio > 1))
# The total assumes zero covariance between the two farm-type fits (not estimated). Worst case: correlation 1.
se_max <- sum(national$se[national$ecosystem != "total"])

# 3b. One-event spread: replay each of the 11 fitted El Ninos at the 2025 trend harvest (D72).
#     A series missing from an event gets its typical loss. This is the "one bad year" range, not the headline.
past <- l2 |> filter(!is.na(irrigated_share)) |> select(all_of(key), event_id, loss_pct)
replay <- cross_join(distinct(past, event_id), select(rows, all_of(key), expected_t, typical_pct)) |>
  left_join(past, by = c(key, "event_id"))
cat("Replay grid: 11 events x", nrow(rows), "series ->", nrow(replay), "| filled with typical loss:", sum(is.na(replay$loss_pct)), "\n")
stopifnot(nrow(replay) == 11 * nrow(rows))
replay <- replay |> mutate(tonnes = -coalesce(loss_pct, typical_pct) / 100 * expected_t) |>
  summarise(irrigated_t = sum(tonnes[ecosystem == "irrigated"]), rainfed_t = sum(tonnes[ecosystem == "rainfed"]),
            total_t = sum(tonnes), .by = event_id) |>
  mutate(loss_pct = 100 * total_t / sum(rows$expected_t)) |> arrange(event_id)

# 4. What-if: refit the 6.1 per-farm-type H3 models (D62) and check them against MODEL.md 6.1.
d <- filter(l2, !is.na(irrigated_share))
cat("Layer 2 with irrigated_share (11 events, D61 b):", nrow(l2), "->", nrow(d), "\n")
slopes <- map_dbl(c(irrigated = "irrigated", rainfed = "rainfed"), \(e)
  fixef(lmer(loss_pct ~ oni_peak + irrigated_share + (1 | province) + (1 | event_id), data = filter(d, ecosystem == e)))[["oni_peak"]])
oni_events <- distinct(d, event_id, oni_peak)
mean_oni <- mean(oni_events$oni_peak)
cat(sprintf("H3 slopes per 1 ONI | irrigated %.2f | rainfed %.2f | mean ONI of %d events %.3f | max past ONI %.2f\n",
            slopes[["irrigated"]], slopes[["rainfed"]], nrow(oni_events), mean_oni, max(oni_events$oni_peak)))
stopifnot(nrow(oni_events) == 11, abs(slopes[["irrigated"]] + 7.60) < 0.01, abs(slopes[["rainfed"]] + 12.9) < 0.05,
          abs(mean_oni - 1.41) < 0.005)

# 5. One row per province x farm type x scenario.
# Scenario ONI is traditional ONI (the project's index). CPC now states strength in RONI. Labels name strength analogues only.
scenarios <- tibble(oni = c(2.4, 2.6, 3.0),
                    scenario = c("strength like 1997-98", "strength like 2015-16", "beyond any past event"),
                    extrapolation = oni == 3.0)
out <- cross_join(scenarios, rows) |> mutate(
  whatif_pct = typical_pct + slopes[ecosystem] * (oni - mean_oni),
  whatif_tonnes = -whatif_pct / 100 * expected_t,
  milled_t = tonnes_at_risk * milled,
  people_fed_eaten = milled_t * 1000 / kg_eaten, people_fed_available = milled_t * 1000 / kg_available) |>
  select(oni, scenario, extrapolation, province, region, ecosystem, tier, expected_t,
         typical_pct, typical_lo80, typical_hi80, tonnes_at_risk, tonnes_lo80, tonnes_hi80,
         tonnes_next_lo80, tonnes_next_hi80, whatif_pct, whatif_tonnes, milled_t, people_fed_eaten, people_fed_available)
cat("Scenarios x rows:", nrow(scenarios), "x", nrow(rows), "->", nrow(out), "\n")
stopifnot(nrow(out) == 3 * nrow(typical), !anyNA(out), !anyDuplicated(out[c("oni", key)]),
          all(out$tonnes_lo80 <= out$tonnes_at_risk & out$tonnes_at_risk <= out$tonnes_hi80))
write_csv(out, "data/processed/scenarios.csv")
cat("Saved: data/processed/scenarios.csv |", nrow(out), "rows x", ncol(out), "columns\n")

# 6. National results. The headline is the same for every scenario (D68).
fmt <- \(x) format(round(x), big.mark = ",")
cat("\nHeadline: net tonnes at risk in 2027 Q1-Q2 for a TYPICAL El Nino (same for ONI 2.4 / 2.6 / 3.0).\n",
    "80% interval = uncertainty in the typical loss, not the range of one event. Series = province x farm type.\n")
national |> transmute(ecosystem, series, normal_palay_t = fmt(expected_t), loss_pct = round(loss_pct, 2),
  palay_t = fmt(tonnes_at_risk), palay_lo80 = fmt(lo80), palay_hi80 = fmt(hi80),
  milled_t = fmt(tonnes_at_risk * milled), milled_lo80 = fmt(lo80 * milled), milled_hi80 = fmt(hi80 * milled),
  naive_sum_too_wide_x = round(naive_ratio, 2)) |> print(width = Inf)
tot <- filter(national, ecosystem == "total")
cat(sprintf("Gross loss %s t, offset by %s t of typical gains in %d series.\n",
            fmt(sum(pmax(rows$tonnes_at_risk, 0))), fmt(-sum(pmin(rows$tonnes_at_risk, 0))), sum(rows$tonnes_at_risk < 0)))
cat(sprintf("Total 80%% interval if the two farm-type errors were fully correlated (worst case): %s to %s t\n",
            fmt(tot$tonnes_at_risk - z80 * se_max), fmt(tot$tonnes_at_risk + z80 * se_max)))
cat("\nAnnual rice equivalents: people fed for one year by the milled rice at risk (total, 80% interval):\n")
for (k in c(`rice eaten, D43` = kg_eaten, `rice available, PSA` = kg_available))
  cat(sprintf("  at %.3f kg/person/year: %s (%s to %s)\n", k, fmt(tot$tonnes_at_risk * milled * 1000 / k),
              fmt(tot$lo80 * milled * 1000 / k), fmt(tot$hi80 * milled * 1000 / k)))

cat("\nOne-event spread: each past El Nino replayed at the 2025 trend harvest (palay t):\n")
replay |> mutate(across(ends_with("_t"), fmt), loss_pct = round(loss_pct, 2)) |> print(width = Inf)
cat(sprintf("Median event %s t | middle 80%% of 11 events %s to %s t | worst (%s) %s t\n",
            fmt(median(replay$total_t)), fmt(quantile(replay$total_t, 0.1)), fmt(quantile(replay$total_t, 0.9)),
            replay$event_id[which.max(replay$total_t)], fmt(max(replay$total_t))))

cat("\nWhat-if (not validated: the ONI term lost validation in 6.5, D67/D68), national palay tonnes:\n")
out |> summarise(palay_t = sum(whatif_tonnes), irrigated_t = sum(whatif_tonnes[ecosystem == "irrigated"]),
                 rainfed_t = sum(whatif_tonnes[ecosystem == "rainfed"]), .by = c(oni, scenario, extrapolation)) |>
  mutate(loss_pct = round(100 * palay_t / tot$expected_t, 2), milled_t = fmt(palay_t * milled),
         across(ends_with("_t") & !milled_t, fmt)) |> print(width = Inf)

cat("\nTop 10 province x farm type by headline tonnes at risk:\n")
out |> filter(oni == 2.6) |> slice_max(tonnes_at_risk, n = 10) |>
  transmute(province, ecosystem, tier, typical_pct = round(typical_pct, 1), palay_t = fmt(tonnes_at_risk),
            lo80 = fmt(tonnes_lo80), hi80 = fmt(tonnes_hi80)) |> print(width = Inf)
