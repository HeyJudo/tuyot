# 5.5 Check H1 by shuffling complete years of ENSO labels (D30).
# Run from the project root. Each shuffle assigns one calendar to all provinces.

harvest <- read.csv("data/processed/layer1.csv")
key <- c("province", "year", "quarter", "ecosystem")
columns <- c(key, "enso_phase", "anomaly_pct", "expected_t")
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
phase_by_year <- matrix(calendar$enso_phase, ncol = 4, byrow = TRUE)

# Precompute sums and counts by province and quarter for fast reassignment.
# All original phases supply outcomes. Only reassigned El Nino and neutral labels enter H1.
eligible <- harvest[is.finite(harvest$anomaly_pct), ]
cat("Finite anomaly filter:", nrow(harvest), "->", nrow(eligible), "\n")
period_levels <- with(calendar, 4L * year + quarter)
eligible$period <- factor(4L * eligible$year + eligible$quarter, levels = period_levels)
sums <- xtabs(anomaly_pct ~ province + period, eligible)
counts <- xtabs(~ province + period, eligible)
cat("Province-quarter reshape:", nrow(eligible), "->", nrow(counts), "provinces x",
    ncol(counts), "quarters | populated cells:", sum(counts > 0), "\n")
stopifnot(sum(counts) == nrow(eligible), identical(dimnames(sums), dimnames(counts)))

province_differences <- function(labels) {
  el_nino <- labels == "El Nino"
  neutral <- labels == "Neutral"
  rowSums(sums[, el_nino, drop = FALSE]) / rowSums(counts[, el_nino, drop = FALSE]) -
    rowSums(sums[, neutral, drop = FALSE]) / rowSums(counts[, neutral, drop = FALSE])
}

observed_pairs <- province_differences(calendar$enso_phase)
stopifnot(all(is.finite(observed_pairs)))
observed <- mean(observed_pairs)
paired_p <- t.test(observed_pairs, mu = 0)$p.value
cat("Observed phase filter:", nrow(eligible), "->",
    sum(counts[, calendar$enso_phase != "La Nina"]), "rows\n")
cat("Observed provinces:", length(observed_pairs), "\n")

set.seed(55)
n_shuffles <- 10000L
shuffled <- replicate(n_shuffles, {
  labels <- as.vector(t(phase_by_year[sample.int(length(years)), , drop = FALSE]))
  differences <- province_differences(labels)
  stopifnot(all(is.finite(differences)))
  mean(differences)
})

# Use the same two-sided direction as the paired t-test and include the observed draw.
extreme <- sum(abs(shuffled) >= abs(observed))
permutation_p <- (extreme + 1) / (n_shuffles + 1)
stopifnot(length(shuffled) == n_shuffles, all(is.finite(shuffled)))
cat("Shuffles:", n_shuffles, "| at least as extreme:", extreme, "\n")
cat(sprintf("Observed difference: %.4f percentage points\n", observed))
print(
  data.frame(paired_t_p = paired_p, permutation_p = permutation_p),
  row.names = FALSE, digits = 6
)

figure_dir <- "output/figures"
dir.create(figure_dir, recursive = TRUE, showWarnings = FALSE)
path <- file.path(figure_dir, "5.2e_h1_permutation.png")
local({
  png(path, width = 9, height = 5, units = "in", res = 180)
  on.exit(dev.off())
  par(mar = c(5, 5, 3, 1), las = 1, bty = "l")
  hist(
    shuffled, breaks = 32, col = "#D2D9DF", border = "white",
    xlim = extendrange(c(shuffled, observed), f = 0.09),
    main = "H1 under 10,000 year-label shuffles",
    xlab = "El Nino minus neutral harvest anomaly (percentage points)",
    ylab = "Number of shuffles"
  )
  abline(v = observed, col = "#D85B21", lwd = 2.5)
  legend("topright", sprintf("Observed: %.2f points", observed),
         col = "#D85B21", lwd = 2.5, bty = "n")
})
cat("Saved:", path, "\n")
