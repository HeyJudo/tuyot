# 5.4 H2: Compare rainfed and irrigated dry-season event losses within provinces.
# Run from the project root. Each province with both farm types contributes one pair.
# Main test (D70): the 11 events from 1991-92, the same as Phase 6 (D66), because 1987-88 rests on the flat-edge
# baseline (D54, D60). Within a province, only events with both farm types count, so both averages cover the same
# events and the pair shares the same weather (D30).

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

# Keep only province-event pairs with both farm types.
matched_events <- function(d) {
  both <- aggregate(ecosystem ~ province + event_id, d, function(x) length(unique(x)))
  both <- both[both$ecosystem == 2, c("province", "event_id")]
  out <- merge(d, both, by = c("province", "event_id"))
  cat("  Matched-event filter:", nrow(d), "->", nrow(out), "rows\n")
  stopifnot(sum(out$ecosystem == "irrigated") == sum(out$ecosystem == "rainfed"))
  out
}

# Give each kept event equal weight within its province and farm type, then pair farm types within province.
province_pairs <- function(d) {
  by_type <- aggregate(loss_pct ~ province + ecosystem, d, mean)
  wide <- reshape(by_type, idvar = "province", timevar = "ecosystem", direction = "wide")
  paired <- wide[complete.cases(wide), ]
  cat("  Aggregation:", nrow(d), "->", nrow(by_type), "| reshape ->", nrow(wide),
      "| complete pairs ->", nrow(paired), "\n")
  stopifnot(nrow(paired) > 1, !anyDuplicated(paired$province))
  paired
}

# Negative differences indicate a larger percentage shortfall for rainfed farms.
paired_test <- function(label, rainfed, irrigated, unit) {
  test <- t.test(rainfed, irrigated, paired = TRUE, alternative = "two.sided", conf.level = 0.95)
  data.frame(
    test = label, unit = unit, n = length(rainfed), t = unname(test$statistic), df = unname(test$parameter),
    p = test$p.value, difference_pp = unname(test$estimate), lower_95 = test$conf.int[1], upper_95 = test$conf.int[2],
    irrigated = mean(irrigated), rainfed = mean(rainfed), rainfed_worse = sum(rainfed < irrigated)
  )
}

eleven <- events[events$event_id != "1987-88", ]
cat("Drop 1987-88 (flat-edge baseline, D54, D60, D66):", nrow(events), "->", nrow(eleven), "rows\n")

cat("Main: 11 events, matched events\n")
main_rows <- matched_events(eleven)
main <- province_pairs(main_rows)
cat("Sensitivity: 12 events, matched events\n")
all12 <- province_pairs(matched_events(events))
cat("Sensitivity: 11 events, all events of each farm type (the original 5.4 rule)\n")
unmatched <- province_pairs(eleven)
cat("Sensitivity: 12 events, all events of each farm type\n")
unmatched12 <- province_pairs(events)

# Event as the unit: provinces in one event share its weather, so 49 province pairs are not fully independent.
# One pair per event: the mean irrigated and rainfed loss over that event's matched provinces.
by_event <- aggregate(loss_pct ~ event_id + ecosystem, main_rows, mean)
by_event <- reshape(by_event, idvar = "event_id", timevar = "ecosystem", direction = "wide")
cat("Event-level aggregation:", nrow(main_rows), "->", nrow(by_event), "events\n")
stopifnot(nrow(by_event) == length(unique(eleven$event_id)), !anyNA(by_event))

h2_results <- rbind(
  paired_test("Main: 11 events, matched", main$loss_pct.rainfed, main$loss_pct.irrigated, "province"),
  paired_test("12 events, matched", all12$loss_pct.rainfed, all12$loss_pct.irrigated, "province"),
  paired_test("11 events, unmatched", unmatched$loss_pct.rainfed, unmatched$loss_pct.irrigated, "province"),
  paired_test("12 events, unmatched (original)", unmatched12$loss_pct.rainfed, unmatched12$loss_pct.irrigated, "province"),
  paired_test("Event as unit, 11 events", by_event$loss_pct.rainfed, by_event$loss_pct.irrigated, "event")
)
cat("\nH2 paired tests: rainfed minus irrigated (percentage points)\n")
print(h2_results, row.names = FALSE, digits = 4)
cat("\nEvent-level gap (rainfed minus irrigated, pp):\n")
print(data.frame(event_id = by_event$event_id,
                 gap = round(by_event$loss_pct.rainfed - by_event$loss_pct.irrigated, 2)), row.names = FALSE)
stopifnot(h2_results$n[1] == nrow(main), h2_results$n[5] == 11)

# One dot per province (main test). Dots below the diagonal have lower rainfed anomalies.
irrigated <- main$loss_pct.irrigated
rainfed <- main$loss_pct.rainfed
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
    main = "Paired dry-season palay anomalies by province, 11 El Niño events"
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
