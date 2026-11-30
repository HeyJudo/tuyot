# 5.5 Check H1 by shuffling complete years of ENSO labels (D30, D71).
# Run from the project root. Each shuffle assigns one calendar to all provinces.

harvest <- read.csv("data/processed/layer1.csv")
key <- c("province", "year", "quarter", "ecosystem")
columns <- c(key, "enso_phase", "anomaly_pct", "anomaly_t", "expected_t")
cat("Layer 1 rows:", nrow(harvest), "| missing values:\n")
print(colSums(is.na(harvest[columns])))
stopifnot(
  !anyNA(harvest[setdiff(columns, "anomaly_pct")]),
  !anyDuplicated(harvest[key]),
  all(is.na(harvest$anomaly_pct) == (harvest$expected_t < 500))
)

# Keep Q1 through Q4 together when reassigning a year's labels.
calendar <- unique(harvest[c("year", "quarter", "enso_phase")])
calendar <- calendar[order(calendar$year, calendar$quarter), ]
years <- sort(unique(calendar$year))
cat("Distinct calendar rows:", nrow(harvest), "->", nrow(calendar),
    "| years:", length(years), "\n")
stopifnot(
  identical(calendar$year, rep(years, each = 4)),
  identical(calendar$quarter, rep(1:4, times = length(years))),
  setequal(calendar$enso_phase, c("El Nino", "Neutral", "La Nina"))
)

# All original phases supply outcomes. La Nina quarters stay in the shuffled pool,
# so the null is "ENSO labels do not matter" (D71). Only El Nino and neutral labels enter H1.
eligible <- harvest[is.finite(harvest$anomaly_pct), ]
cat("Finite anomaly filter:", nrow(harvest), "->", nrow(eligible), "\n")

n_shuffles <- 10000L

# Precompute province x quarter totals once, then each shuffle only relabels quarters.
# Unweighted (5.3 main): sum of % anomalies / record count. Tonne-weighted: 100 x sum anomaly_t / sum expected_t.
run_permutation <- function(label, first_year = min(years), weighted = FALSE) {
  cal <- calendar[calendar$year >= first_year, ]
  data <- eligible[eligible$year >= first_year, ]
  block_years <- sort(unique(cal$year))
  phase_by_year <- matrix(cal$enso_phase, ncol = 4, byrow = TRUE)
  data$period <- factor(4L * data$year + data$quarter, levels = 4L * cal$year + cal$quarter)
  if (weighted) {
    top <- 100 * xtabs(anomaly_t ~ province + period, data)
    bottom <- xtabs(expected_t ~ province + period, data)
  } else {
    top <- xtabs(anomaly_pct ~ province + period, data)
    bottom <- xtabs(~ province + period, data)
  }
  cat(label, "| province-quarter reshape:", nrow(data), "->", nrow(bottom), "provinces x",
      ncol(bottom), "quarters | populated cells:", sum(bottom > 0), "\n")
  stopifnot(identical(dimnames(top), dimnames(bottom)),
            weighted || sum(bottom) == nrow(data))

  differences <- function(labels) {
    el_nino <- labels == "El Nino"
    neutral <- labels == "Neutral"
    rowSums(top[, el_nino, drop = FALSE]) / rowSums(bottom[, el_nino, drop = FALSE]) -
      rowSums(top[, neutral, drop = FALSE]) / rowSums(bottom[, neutral, drop = FALSE])
  }

  observed_pairs <- differences(cal$enso_phase)
  stopifnot(all(is.finite(observed_pairs)))
  observed <- mean(observed_pairs)

  set.seed(55)   # same seed per row, so the main row reproduces the first run
  shuffled <- replicate(n_shuffles, {
    labels <- as.vector(t(phase_by_year[sample.int(length(block_years)), , drop = FALSE]))
    shuffled_pairs <- differences(labels)
    stopifnot(all(is.finite(shuffled_pairs)))
    mean(shuffled_pairs)
  })
  stopifnot(length(shuffled) == n_shuffles, all(is.finite(shuffled)))

  # Two-sided matches the 5.3 t-test. One-sided matches the direction H1 predicts (El Nino lower).
  lower <- sum(shuffled <= observed)
  two_sided <- sum(abs(shuffled) >= abs(observed))
  list(
    shuffled = shuffled,
    row = data.frame(
      check = label, years = length(block_years), provinces = length(observed_pairs),
      difference_pp = observed, paired_t_p = t.test(observed_pairs)$p.value,
      shuffles_lower = lower, shuffles_two_sided = two_sided,
      perm_p_one_sided = (lower + 1) / (n_shuffles + 1),
      perm_p_two_sided = (two_sided + 1) / (n_shuffles + 1),
      null_mean = mean(shuffled)
    )
  )
}

cat("Observed phase filter:", nrow(eligible), "->",
    sum(eligible$enso_phase != "La Nina"), "rows\n")

# Main row first. The checks mirror 5.3 (D70 b): without the 1987-89 flat-edge baseline (D54), tonne-weighted.
main <- run_permutation("Main")
results <- rbind(
  main$row,
  run_permutation("Without 1987-89", first_year = 1990)$row,
  run_permutation("Tonne-weighted", weighted = TRUE)$row
)
stopifnot(abs(results$difference_pp[1] - (-6.3112)) < 1e-4)   # equals the 5.3 main row
cat("\nH1 year-block permutation tests:", n_shuffles, "shuffles each, El Nino minus neutral (pp)\n")
print(results, row.names = FALSE, digits = 4)

figure_dir <- "output/figures"
dir.create(figure_dir, recursive = TRUE, showWarnings = FALSE)
path <- file.path(figure_dir, "5.2e_h1_permutation.png")
local({
  png(path, width = 9, height = 5, units = "in", res = 180)
  on.exit(dev.off())
  par(mar = c(5, 5, 3, 1), las = 1, bty = "l")
  observed <- results$difference_pp[1]
  breaks <- hist(main$shuffled, breaks = 32, plot = FALSE)
  hist(
    main$shuffled, breaks = breaks$breaks, col = "#D2D9DF", border = "white",
    xlim = extendrange(c(main$shuffled, observed), f = 0.09),
    ylim = c(0, max(breaks$counts) * 1.12),
    main = "H1 under 10,000 year-label shuffles",
    xlab = "El Niño minus neutral harvest anomaly (percentage points)",
    ylab = "Number of shuffles"
  )
  abline(v = observed, col = "#D85B21", lwd = 2.5)
  legend("topright", sprintf("Observed: %.2f points\nOne-sided p = %.3f\nTwo-sided p = %.3f",
                             observed, results$perm_p_one_sided[1], results$perm_p_two_sided[1]),
         col = "#D85B21", lwd = 2.5, bty = "n")
})
cat("Saved:", path, "\n")
