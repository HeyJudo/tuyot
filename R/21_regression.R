# 6.1 Baseline and regression. Train on events before 2023, test on 2023-24 (D34). The null baseline predicts each
# province-ecosystem's own mean past loss. The model is lm(loss_pct ~ oni_peak * ecosystem + irrigated_share) (D32).
# H3/H4 p-values come from lm and from a mixed model with (1 | province) + (1 | event), because oni_peak takes one
# value per event, so lm over-trusts the rows (pseudo-replication, D33, D62).
# The D46 wet-shock check rebuilds event losses from Layer 1 without rainfall z >= 2 quarters.
suppressPackageStartupMessages({ library(tidyverse); library(lmerTest) })
options(width = 160)
test_event <- "2023-24"

l2 <- read_csv("data/processed/layer2.csv", show_col_types = FALSE)
d <- l2 |> filter(!is.na(irrigated_share)) |> mutate(ecosystem = factor(ecosystem, c("irrigated", "rainfed")))
cat("Layer 2 rows:", nrow(l2), "-> with irrigated_share (drops 1987-88, D61 b):", nrow(d), "\n")
cat("Missing per key column:", paste(names(d)[1:4], colSums(is.na(d[1:4])), sep = "=", collapse = " "),
    "| loss_pct =", sum(is.na(d$loss_pct)), "| oni_peak =", sum(is.na(d$oni_peak)), "\n")

train <- filter(d, event_id != test_event)
test  <- filter(d, event_id == test_event)
cat("Train rows:", nrow(train), "over", n_distinct(train$event_id), "events | Test rows:", nrow(test), "(", test_event, ")\n")
stopifnot(nrow(test) > 0, n_distinct(train$event_id) == n_distinct(d$event_id) - 1, nrow(train) + nrow(test) == nrow(d),
          all(test$oni_peak >= min(train$oni_peak) & test$oni_peak <= max(train$oni_peak)))   # test ONI inside train range

# Null baseline (D34): own mean past loss per province x ecosystem, from the training events only.
base <- train |> summarise(base_pred = mean(loss_pct), n_past = n(), .by = c(province, ecosystem))
test <- left_join(test, base, by = c("province", "ecosystem"))
cat("Test rows after joining the baseline:", nrow(test), "| without past history:", sum(is.na(test$base_pred)),
    "| past events per test row (min / median):", min(test$n_past), "/", median(test$n_past), "\n")
stopifnot(!anyNA(test$base_pred))

fit <- lm(loss_pct ~ oni_peak * ecosystem + irrigated_share, data = train)
stopifnot(nobs(fit) == nrow(train))
test$lm_pred <- predict(fit, newdata = test)
stopifnot(!anyNA(test$lm_pred))
saveRDS(fit, "data/processed/model_lm.rds")

score <- function(p) c(RMSE = sqrt(mean((test$loss_pct - p)^2)), MAE = mean(abs(test$loss_pct - p)))
sc <- rbind(`Predict 0 (reference)` = score(0), `Baseline: own past mean` = score(test$base_pred),
            `Regression (lm)` = score(test$lm_pred))
cat("\nScores on", test_event, "(loss_pct points, lower is better):\n"); print(round(sc, 2))
for (e in levels(test$ecosystem)) {
  t <- test$ecosystem == e
  cat(sprintf("  %-9s n=%3d | predict 0 RMSE %.2f MAE %.2f | baseline RMSE %.2f MAE %.2f | lm RMSE %.2f MAE %.2f\n", e, sum(t),
              sqrt(mean(test$loss_pct[t]^2)), mean(abs(test$loss_pct[t])),
              sqrt(mean((test$loss_pct[t] - test$base_pred[t])^2)), mean(abs(test$loss_pct[t] - test$base_pred[t])),
              sqrt(mean((test$loss_pct[t] - test$lm_pred[t])^2)), mean(abs(test$loss_pct[t] - test$lm_pred[t]))))
}
# Side check: a baseline that also uses 1987-88 (it does not need irrigated_share).
b87 <- l2 |> filter(event_id != test_event) |> summarise(b = mean(loss_pct), .by = c(province, ecosystem))
b87 <- left_join(select(test, province, ecosystem, loss_pct), b87, by = c("province", "ecosystem"))
cat(sprintf("Baseline with 1987-88 included: RMSE %.2f MAE %.2f\n", sqrt(mean((b87$loss_pct - b87$b)^2)), mean(abs(b87$loss_pct - b87$b))))
cat(sprintf("Actual %s mean loss %.2f%% | baseline mean prediction %.2f%% | lm mean prediction %.2f%%\n",
            test_event, mean(test$loss_pct), mean(test$base_pred), mean(test$lm_pred)))
cat("Regression beats baseline on RMSE:", sc[3, "RMSE"] < sc[2, "RMSE"], "| on MAE:", sc[3, "MAE"] < sc[2, "MAE"], "\n")

cat("\nTraining fit (saved to data/processed/model_lm.rds):\n"); print(round(summary(fit)$coefficients, 3))
cd <- cooks.distance(fit)
cat(sprintf("R-squared %.3f | influential rows (Cook's D > 4/(n-p-1)): %d of %d\n",
            summary(fit)$r.squared, sum(cd > 4 / (nobs(fit) - length(coef(fit)))), nobs(fit)))

# H3 / H4 (D62): inference uses every event with inputs (2023-24 included). The holdout only protects the score.
# oni_peak takes one value per event, so lm over-trusts ~1,267 rows that carry 11 event-level values (pseudo-replication).
# Each test fits lm and a mixed model with the same fixed part. The mixed model adds (1 | province) + (1 | event_id).
# H3 is tested on both ecosystems together and on each alone, because rainfed rows are much noisier (one shared
# residual SD would mix their noise into the irrigated slope). H4 also needs (1 | event_id:ecosystem): the
# rainfed-irrigated gap moves from event to event, so it is an event-level quantity too.
h_row <- function(label, fixed, term, data, extra = "") {
  a <- summary(lm(as.formula(paste("loss_pct ~", fixed, "+ irrigated_share")), data = data))$coefficients
  b <- summary(lmer(as.formula(paste("loss_pct ~", fixed, "+ irrigated_share + (1 | province) + (1 | event_id)", extra)), data = data))$coefficients
  tibble(test = label, rows = nrow(data), events = n_distinct(data$event_id), estimate = b[term, 1], se = b[term, 2],
         df = b[term, "df"], p_mixed = b[term, "Pr(>|t|)"], p_lm = a[term, 4])
}
h_tests <- function(x) bind_rows(
  h_row("H3 slope per 1 ONI, both ecosystems", "oni_peak + ecosystem", "oni_peak", x),
  h_row("H3 slope, irrigated only", "oni_peak", "oni_peak", filter(x, ecosystem == "irrigated")),
  h_row("H3 slope, rainfed only", "oni_peak", "oni_peak", filter(x, ecosystem == "rainfed")),
  h_row("H3 both, without 1997-98", "oni_peak + ecosystem", "oni_peak", filter(x, event_id != "1997-98")),
  h_row("H4 extra rainfed slope (interaction)", "oni_peak * ecosystem", "oni_peak:ecosystemrainfed", x, "+ (1 | event_id:ecosystem)"))
h <- h_tests(d)
cat("\nH3 and H4 on all", n_distinct(d$event_id), "events with inputs (", nrow(d), "rows). Estimates in loss_pct points per 1 ONI:\n")
print(mutate(h, across(where(is.double), \(v) signif(v, 3))), width = Inf)
stopifnot(all(h$df < 2 * n_distinct(d$event_id)))   # event terms must cut the df to event scale, or the check did nothing
mix_h4 <- lmer(loss_pct ~ oni_peak * ecosystem + irrigated_share + (1 | province) + (1 | event_id) + (1 | event_id:ecosystem), data = d)
vc <- VarCorr(mix_h4)
cat(sprintf("H4 model random-effect SDs: event %.2f, event x ecosystem %.2f, province %.2f, residual %.2f\n",
            attr(vc$event_id, "stddev"), attr(vc$`event_id:ecosystem`, "stddev"), attr(vc$province, "stddev"), sigma(mix_h4)))
# Irrigation protection = irrigated minus rainfed predicted loss at the same ONI and share (positive = irrigated loses less).
b4 <- fixef(mix_h4)
cat("Irrigation protection (pct points, H4 model) at ONI 1.0 / 2.0 / 2.6:",
    round(-(b4[["ecosystemrainfed"]] + b4[["oni_peak:ecosystemrainfed"]] * c(1, 2, 2.6)), 2), "\n")

# D46 wet-shock check: rebuild Q1-Q2 event losses from Layer 1 with and without wet_shock quarters (NA stays in).
l1 <- read_csv("data/processed/layer1.csv", show_col_types = FALSE)
dry <- filter(l1, !is.na(event_id), quarter <= 2)
build <- function(x) x |>
  summarise(n_q = n(), expected_t = sum(expected_t), actual_t = sum(production_t), .by = c(province, ecosystem, event_id)) |>
  filter(expected_t >= 500 * n_q) |> mutate(loss_pct = 100 * (actual_t - expected_t) / expected_t)   # D61 a floor
wet <- !is.na(dry$wet_shock) & dry$wet_shock
cat("\nQ1-Q2 El Nino rows in Layer 1:", nrow(dry), "| wet_shock:", sum(wet), "| NA wet_shock (kept):", sum(is.na(dry$wet_shock)), "\n")
re_all <- build(dry); re_dry <- build(dry[!wet, ])
chk <- inner_join(re_all, l2, by = c("province", "ecosystem", "event_id"))
stopifnot(nrow(re_all) == nrow(l2), nrow(chk) == nrow(l2), max(abs(chk$loss_pct.x - chk$loss_pct.y)) < 1e-8)   # rebuild = Layer 2
cat("Rebuilt rows:", nrow(re_all), "(matches Layer 2) -> without wet_shock quarters:", nrow(re_dry), "\n")
# National loss sums every Q1-Q2 row before the D61 a floor, so it matches the 4.2 table in PIPELINE.md.
nat <- function(x) summarise(x, loss = 100 * sum(production_t - expected_t) / sum(expected_t), .by = event_id)
cmp <- full_join(nat(dry), nat(dry[!wet, ]), by = "event_id", suffix = c("_main", "_no_wet")) |> arrange(event_id)
cat("National Q1-Q2 loss per event (%), main vs without wet_shock quarters:\n"); print(cmp |> mutate(across(-event_id, \(v) round(v, 2))))
d_nw <- re_dry |> inner_join(select(d, province, ecosystem, event_id, oni_peak, irrigated_share), by = c("province", "ecosystem", "event_id")) |>
  mutate(ecosystem = factor(ecosystem, c("irrigated", "rainfed")))
h_nw <- h_tests(d_nw)
cat("H3/H4 without wet_shock quarters (", nrow(d_nw), "rows), estimate and mixed-model p:\n")
print(tibble(test = h$test, estimate_main = signif(h$estimate, 3), p_main = signif(h$p_mixed, 3),
             estimate_no_wet = signif(h_nw$estimate, 3), p_no_wet = signif(h_nw$p_mixed, 3)), width = Inf)

# Figure 5.3a: predicted vs actual on the 2023-24 holdout, baseline next to regression.
lab <- c(base_pred = sprintf("Baseline: own past mean (RMSE %.1f)", sc[2, "RMSE"]), lm_pred = sprintf("Regression (RMSE %.1f)", sc[3, "RMSE"]))
pd <- test |> pivot_longer(c(base_pred, lm_pred), names_to = "model", values_to = "pred") |> mutate(model = factor(lab[model], lab))
cat("\nFigure rows (test rows x 2 models):", nrow(pd), "\n")
g <- ggplot(pd, aes(pred, loss_pct, colour = ecosystem)) +
  geom_hline(yintercept = 0, colour = "grey80") + geom_vline(xintercept = 0, colour = "grey80") +
  geom_abline(linetype = "dashed", colour = "grey40") +
  geom_point(alpha = 0.75, size = 1.8) +
  facet_wrap(~model) +
  coord_fixed(xlim = range(c(pd$pred, pd$loss_pct)), ylim = range(c(pd$pred, pd$loss_pct))) +
  scale_colour_manual(values = c(irrigated = "#2166ac", rainfed = "#8c510a"), name = NULL) +
  labs(title = "2023-24: the regression beats the own-past baseline, but not a guess of zero loss",
       subtitle = sprintf("Each dot is one province's irrigated or rainfed farms. Dots on the dashed line are perfect predictions.
Predicting zero loss for every province scores RMSE %.1f.", sc[1, "RMSE"]),
       x = "Predicted dry-season loss (%)", y = "Actual dry-season loss (%)",
       caption = "Trained on 10 El Nino events (1991-92 to 2019-20). Palay, Q1-Q2 2024 vs expected harvest. Source: PSA OpenSTAT, NOAA ONI.") +
  theme_minimal(base_size = 11) + theme(legend.position = "top", panel.grid.minor = element_blank(), plot.title.position = "plot", plot.caption.position = "plot")
dir.create("output/figures", showWarnings = FALSE, recursive = TRUE)
ggsave("output/figures/5.3a_predicted_vs_actual_2023-24.png", g, width = 9, height = 5, dpi = 200, bg = "white")
cat("Saved output/figures/5.3a_predicted_vs_actual_2023-24.png\n")
