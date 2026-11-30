# 5.4 H2: Compare rainfed and irrigated dry-season event losses within provinces.
# Run from the project root. Each province with both farm types contributes one pair.

events <- read.csv("data/processed/layer2.csv")
key <- c("province", "ecosystem", "event_id")
columns <- c(key, "loss_pct")

cat("Layer 2 rows:", nrow(events), "| missing values:\n")
print(colSums(is.na(events[columns])))
stopifnot(
  !anyNA(events[columns]),
  !anyDuplicated(events[key]),
  all(is.finite(events$loss_pct)),
  setequal(unique(events$ecosystem), c("irrigated", "rainfed"))
)

# Give each available event equal weight within its province and farm type.
# Layer 2 already limits event losses to the dry-season quarters (D57).
by_type <- aggregate(loss_pct ~ province + ecosystem, events, mean)
cat("Province and farm-type aggregation:", nrow(events), "->", nrow(by_type), "\n")

wide <- reshape(by_type, idvar = "province", timevar = "ecosystem", direction = "wide")
cat("Province reshape:", nrow(by_type), "->", nrow(wide), "\n")
paired <- wide[complete.cases(wide), ]
cat("Complete-pair filter:", nrow(wide), "->", nrow(paired), "\n")
cat("Provinces without both farm types:", nrow(wide) - nrow(paired), "\n")
stopifnot(nrow(paired) > 1, !anyDuplicated(paired$province))

# Negative differences indicate a larger percentage shortfall for rainfed farms.
rainfed <- paired$loss_pct.rainfed
irrigated <- paired$loss_pct.irrigated
test <- t.test(rainfed, irrigated, paired = TRUE, alternative = "two.sided", conf.level = 0.95)
h2_results <- data.frame(
  provinces = nrow(paired),
  t = unname(test$statistic),
  df = unname(test$parameter),
  p = test$p.value,
  difference_pp = unname(test$estimate),
  lower_95 = test$conf.int[1],
  upper_95 = test$conf.int[2]
)
cat("\nH2 paired test: rainfed minus irrigated (percentage points)\n")
print(h2_results, row.names = FALSE, digits = 6)
cat(sprintf("Mean province anomalies: irrigated %.2f%% | rainfed %.2f%%\n",
            mean(irrigated), mean(rainfed)))
cat("Provinces with a larger rainfed shortfall:", sum(rainfed < irrigated), "\n")

# One dot per province. Dots below the diagonal have lower rainfed anomalies.
figure_dir <- "output/figures"
dir.create(figure_dir, recursive = TRUE, showWarnings = FALSE)
path <- file.path(figure_dir, "5.2d_h2_rainfed_vs_irrigated.png")
local({
  png(path, width = 8, height = 6, units = "in", res = 180)
  on.exit(dev.off())
  par(mar = c(5, 5, 3, 1), las = 1, bty = "l")
  limits <- extendrange(c(irrigated, rainfed, 0), f = 0.08)
  ticks <- pretty(limits)
  ticks <- ticks[ticks >= limits[1] & ticks <= limits[2]]
  plot(
    irrigated, rainfed, type = "n", xlim = limits, ylim = limits, asp = 1,
    xaxt = "n", yaxt = "n", xlab = "", ylab = "",
    main = "Paired dry-season palay anomalies by province"
  )
  axis(1, at = ticks)
  axis(2, at = ticks)
  title(xlab = "Irrigated deviation from expected (%)", col.lab = "#2474A6")
  title(ylab = "Rainfed deviation from expected (%)", col.lab = "#955D34")
  abline(a = 0, b = 1, col = "#687481", lty = 2)
  points(irrigated, rainfed, pch = 19, col = "#394754")
  legend("topleft", legend = "Equal deviations", lty = 2, col = "#687481", bty = "n")
})
cat("Saved:", path, "\n")
