# 5.1 Explore Philippine palay production around historical El Nino events.
# Run from the project root. The three PNGs are saved in output/figures.

# Load Layer 1 harvest records and the El Nino event calendar.
harvest <- read.csv("data/processed/layer1.csv")
events <- read.csv(
  "data/processed/events.csv",
  colClasses = c(event_id = "character")
)

# One harvest record per province, year, quarter and farm type.
harvest_keys <- c("province", "year", "quarter", "ecosystem")
checked_columns <- c(harvest_keys, "production_t", "expected_t", "enso_phase")

cat("Harvest rows:", nrow(harvest), "\nEvent rows:", nrow(events), "\n")
cat("Missing harvest values:\n")
print(colSums(is.na(harvest[checked_columns])))
cat("Missing event values:\n")
print(colSums(is.na(events[c("event_id", "start", "end")])))

stopifnot(
  !anyNA(harvest[checked_columns]),
  !anyDuplicated(harvest[harvest_keys]),
  all(harvest$quarter %in% 1:4),
  all(harvest$production_t >= 0),
  all(harvest$expected_t >= 0),
  !anyNA(events[c("event_id", "start", "end")]),
  !anyDuplicated(events$event_id),
  nrow(events) > 0
)

# Give each quarter a consecutive number so event dates match harvest records.
# Q1 starts at four times the year. Q2, Q3 and Q4 add one, two and three.
quarter_index <- function(label) {
  stopifnot(all(grepl("^[0-9]{4} Q[1-4]$", label)))
  4L * as.integer(substr(label, 1, 4)) + as.integer(substr(label, 7, 7)) - 1L
}

harvest$period <- 4L * harvest$year + harvest$quarter - 1L
events$first <- quarter_index(events$start)
events$last <- quarter_index(events$end)

# Sum the retained Layer 1 series across provinces and farm types per quarter.
national <- aggregate(cbind(production_t, expected_t) ~ period, harvest, sum)
cat("National quarterly aggregation:", nrow(harvest), "->", nrow(national), "\n")
stopifnot(
  all(national$period == seq.int(4L * 1987L, 4L * 2025L + 3L)),
  all(events$first <= events$last),
  all(national$expected_t > 0)
)

# Figure 5.1b uses one quarter before, all quarters during, and one quarter after each event.
windows <- do.call(rbind, lapply(seq_len(nrow(events)), function(i) {
  periods <- seq.int(events$first[i] - 1L, events$last[i] + 1L)
  data.frame(
    event_id = events$event_id[i],
    period = periods,
    stage = c("Before", rep("During", length(periods) - 2L), "After")
  )
}))
cat("Event-window reshape:", nrow(events), "->", nrow(windows), "\n")

# A quarter between back-to-back events (2020 Q1: after 2018-19 and before 2019-20) would count twice. Drop it.
shared <- windows$period[duplicated(windows$period)]
cat("Shared before/after quarters dropped:", length(shared), "\n")
stopifnot(all(windows$stage[windows$period %in% shared] != "During"))
windows <- windows[!windows$period %in% shared, ]
cat("Event windows after dropping shared quarters:", nrow(windows), "\n")
stopifnot(!anyDuplicated(windows$period))

# Keep only quarters with harvest totals. The first event's before quarter predates the record.
event_harvest <- merge(windows, national, by = "period")
cat(
  "Event-window join:", nrow(windows), "windows +", nrow(national),
  "quarters ->", nrow(event_harvest), "matched rows\n"
)
cat("Matched event-window quarters by stage:\n")
print(table(event_harvest$stage))
stopifnot(sum(event_harvest$stage == "During") == sum(events$last - events$first + 1L))

# Each dot represents one event and stage. Sum tonnes first, then calculate the percent gap.
event_stage <- aggregate(cbind(production_t, expected_t) ~ event_id + stage, event_harvest, sum)
cat("Event-stage aggregation:", nrow(event_harvest), "->", nrow(event_stage), "\n")
event_stage$anomaly_pct <- 100 * (event_stage$production_t / event_stage$expected_t - 1)
stopifnot(all(is.finite(event_stage$anomaly_pct)))

# Figure 5.1c pools all El Nino quarters in Layer 1. The dry-season paired test is task 5.4.
el_nino <- harvest[harvest$enso_phase == "El Nino", ]
cat("El Nino filter:", nrow(harvest), "->", nrow(el_nino), "\n")
stopifnot(setequal(unique(el_nino$period), windows$period[windows$stage == "During"]))

farm_type <- aggregate(cbind(production_t, expected_t) ~ ecosystem, el_nino, sum)
cat("Farm-type aggregation:", nrow(el_nino), "->", nrow(farm_type), "\n")
stopifnot(
  identical(farm_type$ecosystem, c("irrigated", "rainfed")),
  all(farm_type$expected_t > 0)
)
farm_type$anomaly_pct <- 100 * (farm_type$production_t / farm_type$expected_t - 1)

# Print the numbers the MODEL.md entry quotes.
during <- event_stage[event_stage$stage == "During", ]
cat("Events with harvest below expected during the event:", sum(during$anomaly_pct < 0), "of", nrow(during), "\n")
cat("Median deviation by stage (%):\n")
print(round(tapply(event_stage$anomaly_pct, event_stage$stage, median), 2))
cat("Pooled El Nino deviation by farm type (%):\n")
print(data.frame(ecosystem = farm_type$ecosystem, anomaly_pct = round(farm_type$anomaly_pct, 2)), row.names = FALSE)

# Use the same PNG size and margins for all three figures.
figure_dir <- "output/figures"
dir.create(figure_dir, recursive = TRUE, showWarnings = FALSE)

save_figure <- function(filename, draw) {
  path <- file.path(figure_dir, filename)
  png(path, width = 9, height = 5, units = "in", res = 180)
  on.exit(dev.off())
  par(mar = c(4.7, 5, 3, 1), las = 1, bty = "l")
  draw()
  cat("Saved:", path, "\n")
}

# 5.1a National quarterly output. Shade the full event and center points within each quarter.
orange <- "#D85B21"
save_figure("5.1a_national_output.png", function() {
  par(mar = c(4.7, 5, 5.5, 1))
  year <- national$period / 4
  output <- national$production_t / 1e6
  plot(
    year, output, type = "n", ylim = c(0, max(output) * 1.1),
    xlab = "Year", ylab = "Palay production (million tonnes)",
    main = ""
  )
  title("Philippine quarterly palay harvest, 1987-2025", line = 3.5)
  rect(
    events$first / 4, 0, (events$last + 1L) / 4, par("usr")[4],
    col = adjustcolor(orange, alpha.f = 0.23), border = NA
  )
  lines(year + 0.125, output, col = "#26364A", lwd = 1.6)

  # Anchor the bottom of the legend above the top edge of the plotting area.
  plot_bounds <- par("usr")
  legend(
    plot_bounds[1], plot_bounds[4] + 0.02 * diff(plot_bounds[3:4]),
    xjust = 0, yjust = 0, xpd = NA, legend = "El Ni\u00f1o harvest quarters",
    fill = adjustcolor(orange, alpha.f = 0.23), border = NA, bty = "n"
  )
})

# 5.1b Event-stage deviations. Zero means actual harvest matched expected harvest.
save_figure("5.1b_before_during_after.png", function() {
  stages <- c("Before", "During", "After")
  values <- lapply(stages, function(stage) event_stage$anomaly_pct[event_stage$stage == stage])
  plot(
    NA, xlim = c(0.6, 3.4), ylim = extendrange(c(0, unlist(values)), f = 0.1),
    xaxt = "n", xlab = "Timing relative to El Ni\u00f1o", ylab = "Deviation from expected (%)",
    main = "Palay harvest before, during and after El Ni\u00f1o"
  )
  axis(1, at = 1:3, labels = paste0(stages, " (n = ", lengths(values), ")"))
  abline(h = 0, col = "#687481", lty = 2)
  for (i in seq_along(values)) {
    stripchart(
      values[[i]], at = i, vertical = TRUE, method = "stack", offset = 0.6,
      add = TRUE, pch = 19, col = c("#596C7A", orange, "#596C7A")[i]
    )
    segments(i - 0.25, median(values[[i]]), i + 0.25, median(values[[i]]), lwd = 2)   # median mark
  }
  legend("bottomright", legend = "Median", lwd = 2, bty = "n")
})

# 5.1c Compare each farm type's actual tonnes with its own expected tonnes.
save_figure("5.1c_irrigated_vs_rainfed.png", function() {
  values <- farm_type$anomaly_pct
  bars <- barplot(
    values, names.arg = c("Irrigated", "Rainfed"),
    col = c("#2474A6", "#955D34"), border = NA,
    ylim = extendrange(c(0, values), f = 0.2),
    ylab = "Deviation from expected (%)",
    main = "Palay harvest by farm type during El Ni\u00f1o"
  )
  abline(h = 0, col = "#687481")
  text(bars, values, sprintf("%+.1f%%", values), pos = ifelse(values < 0, 1, 3))
})
