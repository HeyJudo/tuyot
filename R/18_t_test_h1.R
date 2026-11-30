# 5.3 H1: Compare El Nino and neutral harvest anomalies within each province.
# Run from the project root. Each province contributes one pair (D06, D30).

harvest <- read.csv("data/processed/layer1.csv")
expected <- read.csv("data/processed/expected.csv")
key <- c("province", "year", "quarter", "ecosystem")
columns <- c(key, "enso_phase", "anomaly_pct", "anomaly_t", "production_t", "expected_t", "wet_shock")

cat("Layer 1 rows:", nrow(harvest), "| missing values:\n")
print(colSums(is.na(harvest[columns])))
cat("Expected harvest rows:", nrow(expected), "| missing values:\n")
print(colSums(is.na(expected[c(key, "loyo_expected_t")])))

stopifnot(
  !anyNA(harvest[setdiff(columns, c("anomaly_pct", "wet_shock"))]),
  !anyNA(expected[key]),
  !anyDuplicated(harvest[key]),
  !anyDuplicated(expected[key]),
  all(is.na(harvest$anomaly_pct) == (harvest$expected_t < 500))
)

# Keep the two H1 phases and apply the standard 500-tonne floor (D56).
phases <- harvest[harvest$enso_phase %in% c("El Nino", "Neutral"), ]
cat("El Nino and neutral filter:", nrow(harvest), "->", nrow(phases), "\n")
eligible <- phases[!is.na(phases$anomaly_pct), ]
cat("Nonmissing anomaly filter:", nrow(phases), "->", nrow(eligible), "\n")

# D46: remove known wet shocks and retain rows with unknown rainfall in 2025.
without_wet <- eligible[is.na(eligible$wet_shock) | !eligible$wet_shock, ]
cat("Known wet-shock exclusion:", nrow(eligible), "->", nrow(without_wet), "\n")
stopifnot(sum(is.na(without_wet$wet_shock)) == sum(is.na(eligible$wet_shock)))

recent <- eligible[eligible$year >= 1990, ]
cat("1987-89 exclusion:", nrow(eligible), "->", nrow(recent), "\n")

# Phase 6 measures loss over Q1-Q2 only (D57). This row shows H1 on the same dry-season quarters.
dry <- eligible[eligible$quarter <= 2, ]
cat("Q1-Q2 filter:", nrow(eligible), "->", nrow(dry), "\n")
dry_recent <- dry[dry$year >= 1990, ]   # no Q1-Q2 is neutral before 1990, so the 1987-89 flat-edge gains sit here (D54)
cat("Q1-Q2 without 1987-89:", nrow(dry), "->", nrow(dry_recent), "\n")

# For the held-out version, reapply the 500-tonne floor to the neutral LOYO estimate.
neutral <- phases[phases$enso_phase == "Neutral", ]
cat("Neutral filter for LOYO:", nrow(phases), "->", nrow(neutral), "\n")
neutral <- merge(neutral, expected[c(key, "loyo_expected_t")], by = key)
cat("Neutral LOYO join:", sum(phases$enso_phase == "Neutral"), "+", nrow(expected),
    "->", nrow(neutral), "\n")
stopifnot(nrow(neutral) == sum(phases$enso_phase == "Neutral"), !anyNA(neutral$loyo_expected_t))

loyo_neutral <- neutral[neutral$loyo_expected_t >= 500, ]
cat("Neutral LOYO 500-tonne floor:", nrow(neutral), "->", nrow(loyo_neutral), "\n")
loyo_neutral$anomaly_pct <- 100 * (loyo_neutral$production_t / loyo_neutral$loyo_expected_t - 1)
el_nino <- eligible[eligible$enso_phase == "El Nino", ]
cat("El Nino filter for LOYO comparison:", nrow(eligible), "->", nrow(el_nino), "\n")
loyo <- rbind(el_nino, loyo_neutral[names(el_nino)])
cat("LOYO phase rows combined:", nrow(el_nino), "+", nrow(loyo_neutral), "->", nrow(loyo), "\n")

run_h1 <- function(data, label, statistic = mean, tonne_weighted = FALSE) {
  if (tonne_weighted) {
    summary <- aggregate(cbind(anomaly_t, expected_t) ~ province + enso_phase, data, sum)
    summary$anomaly_pct <- 100 * summary$anomaly_t / summary$expected_t
  } else {
    summary <- aggregate(anomaly_pct ~ province + enso_phase, data, statistic)
  }
  cat(label, "province-phase aggregation:", nrow(data), "->", nrow(summary), "\n")

  # Reshape by province so the two inputs to the paired test are in the same order.
  wide <- reshape(summary[c("province", "enso_phase", "anomaly_pct")],
                  idvar = "province", timevar = "enso_phase", direction = "wide")
  cat(label, "province reshape:", nrow(summary), "->", nrow(wide), "\n")
  paired <- wide[complete.cases(wide), ]
  cat(label, "complete-pair filter:", nrow(wide), "->", nrow(paired), "\n")
  stopifnot(nrow(paired) > 1, !anyDuplicated(paired$province))

  test <- t.test(paired[["anomaly_pct.El Nino"]], paired[["anomaly_pct.Neutral"]],
                 paired = TRUE, alternative = "two.sided", conf.level = 0.95)
  data.frame(
    check = label, provinces = nrow(paired), t = unname(test$statistic),
    df = unname(test$parameter), p = test$p.value, difference_pp = unname(test$estimate),
    lower_95 = test$conf.int[1], upper_95 = test$conf.int[2]
  )
}

# The tonne-weighted variant uses the same eligible rows as the main test.
h1_results <- rbind(
  run_h1(eligible, "Main"),
  run_h1(without_wet, "Without wet shocks"),
  run_h1(eligible, "Tonne-weighted", tonne_weighted = TRUE),
  run_h1(eligible, "Province medians", statistic = median),
  run_h1(recent, "Without 1987-89"),
  run_h1(loyo, "Neutral held out"),
  run_h1(dry, "Dry season (Q1-Q2)"),
  run_h1(dry_recent, "Dry season, no 1987-89")
)
cat("\nH1 paired tests: El Nino minus neutral (percentage points)\n")
print(h1_results, row.names = FALSE, digits = 5)

# Show the estimated differences and confidence intervals together.
figure_dir <- "output/figures"
dir.create(figure_dir, recursive = TRUE, showWarnings = FALSE)
path <- file.path(figure_dir, "5.2c_h1_paired_differences.png")
local({
  png(path, width = 9, height = 5, units = "in", res = 180)
  on.exit(dev.off())
  par(mar = c(5, 11, 3, 2), las = 1, bty = "l")
  positions <- rev(seq_len(nrow(h1_results)))
  x_limits <- extendrange(c(h1_results$lower_95, h1_results$upper_95, 0), f = 0.08)
  plot(
    h1_results$difference_pp, positions, type = "n", xlim = x_limits, ylim = c(0.7, max(positions) + 0.4), yaxt = "n",
    xlab = "El Niño minus neutral harvest anomaly (percentage points)", ylab = "",
    main = "H1 paired differences and 95% confidence intervals"
  )
  axis(2, at = positions, labels = h1_results$check, tick = FALSE)
  abline(v = 0, col = "#687481", lty = 2)
  colors <- c("#D85B21", rep("#596C7A", nrow(h1_results) - 1L))
  segments(h1_results$lower_95, positions, h1_results$upper_95, positions,
           col = colors, lwd = 2)
  points(h1_results$difference_pp, positions, col = colors, pch = 19)
  text(h1_results$difference_pp, positions, sprintf("%.1f", h1_results$difference_pp), pos = 3, cex = 0.8, col = colors)
})
cat("Saved:", path, "\n")
