# 3.2 Build Layer 1: one row per province x year x quarter x ecosystem (D09). Joins harvest, expected harvest,
# ONI, rainfall and poverty, then measures each harvest against its expected value: anomaly in tonnes and %,
# and a z-score (D31, D53). event_id stays blank until task 4.1. wet_shock marks very wet quarters (D46).
library(tidyverse)
options(width = 160)

psa  <- read_csv("data/processed/psa_clean.csv", show_col_types = FALSE)
exp_ <- read_csv("data/processed/expected.csv", show_col_types = FALSE)
oni  <- read_csv("data/processed/oni_quarterly.csv", show_col_types = FALSE)
rain <- read_csv("data/processed/rain_quarterly.csv", show_col_types = FALSE)
pov  <- read_csv("data/processed/poverty_parent.csv", show_col_types = FALSE)

key <- c("province", "year", "quarter", "ecosystem")
j1 <- inner_join(psa, select(exp_, all_of(key), expected_t, loyo_expected_t), by = key)
cat("Rows: psa_clean", nrow(psa), "| expected", nrow(exp_), "| after joining expected", nrow(j1), "\n")
j2 <- left_join(j1, oni, by = c("year", "quarter"))
cat("After joining ONI:", nrow(j2), "| missing enso_phase:", sum(is.na(j2$enso_phase)), "\n")
j3 <- left_join(j2, select(rain, province, year, quarter, rain_mm, rain_anom_pct, rain_z), by = c("province", "year", "quarter"))
cat("After joining rain:", nrow(j3), "| missing rain_mm:", sum(is.na(j3$rain_mm)), "(expected: 2025 only)\n")
j4 <- left_join(j3, select(pov, province, poverty_pct), by = "province")
cat("After joining poverty:", nrow(j4), "| missing poverty_pct:", sum(is.na(j4$poverty_pct)), "\n")

# z denominator (D53): SD of the honest LOYO anomalies in the series' neutral years, not the in-sample ones.
sd_tab <- j4 |> filter(enso_phase == "Neutral") |>
  summarise(sd_loyo = sd(production_t - loyo_expected_t), sd_insample = sd(production_t - expected_t),
            .by = c(province, quarter, ecosystem))
cat("Series with a z denominator:", nrow(sd_tab), "| median SD ratio LOYO / in-sample:",
    round(median(sd_tab$sd_loyo / sd_tab$sd_insample), 3), "\n")

layer1 <- j4 |>
  left_join(sd_tab, by = c("province", "quarter", "ecosystem")) |>
  mutate(anomaly_t = production_t - expected_t,
         # D56: no % where expected < 500 t (D23's line). A tiny base turns a few tonnes into +1,000s of %.
         anomaly_pct = if_else(expected_t >= 500, 100 * anomaly_t / expected_t, NA_real_),
         z_score = anomaly_t / sd_loyo,
         event_id = NA_character_,                                                         # filled by 4.1
         wet_shock = rain_z >= 2)                                                          # NA in 2025 (D46)

# Bias check: in neutral quarters the anomaly should average near 0. In-sample it is near 0 almost by
# construction (the trend was fit to these points), so the LOYO version is the honest test.
nt <- layer1 |> filter(enso_phase == "Neutral")
loyo_pct <- with(nt, if_else(loyo_expected_t >= 500,100 * (production_t - loyo_expected_t) / loyo_expected_t, NA_real_))
cat("\nBias check, neutral quarters (", nrow(nt), " rows):\n", sep = "")
bias <- tibble(
  version = c("in-sample (expected_t)", "LOYO (loyo_expected_t)"),
  mean_anomaly_pct = c(mean(nt$anomaly_pct, na.rm = TRUE), mean(loyo_pct, na.rm = TRUE)),
  median_anomaly_pct = c(median(nt$anomaly_pct, na.rm = TRUE), median(loyo_pct, na.rm = TRUE)),
  tonne_weighted_pct = c(100 * sum(nt$anomaly_t) / sum(nt$expected_t),
                         100 * sum(nt$production_t - nt$loyo_expected_t) / sum(nt$loyo_expected_t)))
print(as.data.frame(bias), row.names = FALSE, digits = 3)

# z calibration: D31 assumes about 2% of normal quarters fall at z <= -2.
flag_share <- layer1 |> filter(!is.na(z_score)) |>
  summarise(rows = n(), flagged_pct = round(100 * mean(z_score <= -2), 2), .by = enso_phase) |> arrange(enso_phase)
cat("\nShare of quarters at z <= -2 by phase:\n")
print(as.data.frame(flag_share), row.names = FALSE)
# Neutral anomaly_t is in-sample (the trend saw that year), but the SD is out-of-sample, so neutral z is too
# small. El Nino and La Nina years were never in the fit, so their z is already out-of-sample. The fair
# neutral baseline uses the LOYO gap on top of the same LOYO SD.
z_nt_loyo <- with(nt, (production_t - loyo_expected_t) / sd_loyo)
nt_fair <- 100 * mean(z_nt_loyo <= -2)
cat(sprintf("Neutral share at z <= -2 with the LOYO gap (fair baseline, D31 expects about 2%%): %.2f%%. z >= +2: %.2f%%. SD of this z: %.3f\n",
            nt_fair, 100 * mean(z_nt_loyo >= 2), sd(z_nt_loyo)))
cat(sprintf("El Nino flag rate vs the fair neutral baseline: %.1f times\n",
            flag_share$flagged_pct[flag_share$enso_phase == "El Nino"] / nt_fair))
cat("Mean anomaly_pct by phase:\n")
print(layer1 |> summarise(mean_anomaly_pct = round(mean(anomaly_pct, na.rm = TRUE), 2),
                          tonne_weighted_pct = round(100 * sum(anomaly_t) / sum(expected_t), 3), .by = enso_phase) |>
        arrange(enso_phase) |> as.data.frame(), row.names = FALSE)
cat(sprintf("anomaly_pct blank (expected < 500 t, D56): %d rows (%d with expected 0), %.3f%% of all harvest. Their tonnes and z stay.\n",
            sum(layer1$expected_t < 500), sum(layer1$expected_t == 0),
            100 * sum(layer1$production_t[layer1$expected_t < 500]) / sum(layer1$production_t)))
cat("anomaly_pct quantiles (1%, 25%, 50%, 75%, 99%, max):",
    round(quantile(layer1$anomaly_pct, c(.01, .25, .5, .75, .99, 1), na.rm = TRUE), 1), "\n")
cat("wet_shock quarters:", sum(layer1$wet_shock, na.rm = TRUE), "TRUE,", sum(!layer1$wet_shock, na.rm = TRUE), "FALSE,",
    sum(is.na(layer1$wet_shock)), "NA\n")

cols <- c("province", "region", "year", "quarter", "ecosystem", "production_t", "area_ha", "yield_t_ha", "expected_t",
          "anomaly_t", "anomaly_pct", "z_score", "oni_lag", "enso_phase", "event_id", "rain_mm", "rain_anom_pct",
          "wet_shock", "poverty_pct")
layer1 <- layer1 |> select(all_of(cols)) |> arrange(province, ecosystem, year, quarter)
cat("\nMissing values per column:\n")
print(colSums(is.na(layer1)))

stopifnot(
  nrow(layer1) == 480 * 39, nrow(layer1) == nrow(psa), nrow(j4) == nrow(psa),
  anyDuplicated(layer1[key]) == 0,
  !anyNA(layer1$expected_t), all(is.finite(layer1$z_score)),!anyNA(layer1$enso_phase), !anyNA(layer1$poverty_pct),
  isTRUE(all.equal(layer1$anomaly_t, layer1$production_t - layer1$expected_t)),
  identical(is.na(layer1$anomaly_pct), layer1$expected_t < 500),
  identical(is.na(layer1$wet_shock), layer1$year == 2025), identical(is.na(layer1$rain_mm), layer1$year == 2025),
  all(is.na(layer1$event_id)))
cat("CHECKS PASSED: 480 series x 39 years, no repeated keys, no blanks in expected, z, phase or poverty,",
    "anomaly = actual - expected, % blank only where expected < 500 t, rain and wet_shock blank only in 2025\n")

write_csv(layer1, "data/processed/layer1.csv")
cat("Wrote data/processed/layer1.csv:", nrow(layer1), "rows x", ncol(layer1), "columns\n")
