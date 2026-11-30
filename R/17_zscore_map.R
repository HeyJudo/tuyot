# 5.2 Compare unusual harvest drops by ENSO phase and map raw average event loss.
# Run from the project root. The province map uses the project's sf package.
layer1 <- read.csv("data/processed/layer1.csv")
expected <- read.csv("data/processed/expected.csv")
layer2 <- read.csv("data/processed/layer2.csv")

key <- c("province", "year", "quarter", "ecosystem")
check_columns <- function(data, columns, name) {
  cat(name, "rows:", nrow(data), "| missing values:\n")
  print(colSums(is.na(data[columns])))
}

check_columns(layer1, c(key, "enso_phase", "z_score", "production_t"), "Layer 1")
check_columns(expected, c(key, "loyo_expected_t"), "Expected harvest")
check_columns(layer2, c("province", "ecosystem", "event_id", "loss_t", "expected_t"), "Layer 2")
stopifnot(
  !anyNA(layer1[c(key, "enso_phase", "production_t")]),
  !anyNA(expected[key]),
  !anyDuplicated(layer1[key]),
  !anyDuplicated(expected[key])
)

# D31 and D53: neutral rows need held-out anomalies because the main trend saw those years.
neutral <- layer1[layer1$enso_phase == "Neutral", ]
cat("Neutral filter:", nrow(layer1), "->", nrow(neutral), "\n")
neutral_loyo <- merge(neutral, expected[c(key, "loyo_expected_t")], by = key)
cat("Neutral join:", nrow(neutral), "+", nrow(expected), "->", nrow(neutral_loyo), "\n")
stopifnot(nrow(neutral_loyo) == nrow(neutral), !anyNA(neutral_loyo$loyo_expected_t))
neutral_loyo$loyo_error <- neutral_loyo$production_t - neutral_loyo$loyo_expected_t
series <- c("province", "quarter", "ecosystem")
neutral_sd <- aggregate(loyo_error ~ province + quarter + ecosystem, neutral_loyo, sd)
names(neutral_sd)[names(neutral_sd) == "loyo_error"] <- "loyo_sd"
cat("Neutral SD aggregation:", nrow(neutral_loyo), "->", nrow(neutral_sd), "\n")
neutral_loyo <- merge(neutral_loyo, neutral_sd, by = series)
cat("Neutral SD join:", nrow(neutral), "+", nrow(neutral_sd), "->", nrow(neutral_loyo), "\n")
stopifnot(
  nrow(neutral_loyo) == nrow(neutral),
  all(is.finite(neutral_loyo$loyo_sd)),
  all(neutral_loyo$loyo_sd > 0)
)
neutral_z <- neutral_loyo$loyo_error / neutral_loyo$loyo_sd

# Retain the stored rates for audit and use the held-out neutral rate in the chart.
scored <- layer1[is.finite(layer1$z_score), ]
cat("Finite z-score filter:", nrow(layer1), "->", nrow(scored), "\n")

flag_counts <- function(phase, z) {
  data.frame(
    phase = phase,
    rows = length(z),
    flagged = sum(z <= -2),
    rate_pct = 100 * mean(z <= -2)
  )
}

phases <- c("El Nino", "Neutral", "La Nina")
stopifnot(setequal(unique(scored$enso_phase), phases))
stored <- do.call(rbind, lapply(phases, function(phase) {
  flag_counts(phase, scored$z_score[scored$enso_phase == phase])
}))
fair_neutral <- flag_counts("Neutral (held out)", neutral_z)
cat("Flag counts from stored z-scores and the held-out neutral baseline:\n")
print(rbind(stored, fair_neutral), row.names = FALSE, digits = 4)
comparison <- rbind(stored[1, ], fair_neutral, stored[3, ])
cat(sprintf(
  "El Nino vs held-out neutral: %.2f times the flag rate\n",
  comparison$rate_pct[1] / comparison$rate_pct[2]
))

# D57: Layer 2 contains Q1-Q2 event losses. Pool tonnes across events and farm types.
stopifnot(
  !anyNA(layer2[c("province", "ecosystem", "event_id", "loss_t", "expected_t")]),
  !anyDuplicated(layer2[c("province", "ecosystem", "event_id")]),
  all(layer2$expected_t > 0),
  all(is.finite(layer2$loss_t))
)
loss <- aggregate(cbind(loss_t, expected_t) ~ province, layer2, sum)
loss$loss_pct <- 100 * loss$loss_t / loss$expected_t
cat("Province loss aggregation:", nrow(layer2), "->", nrow(loss), "\n")
top <- head(loss[order(loss$loss_pct, loss$province), ], 10)
stopifnot(nrow(top) == 10, all(is.finite(loss$loss_pct)))
cat("Ten largest raw percentage shortfalls:\n")
print(top[c("province", "loss_pct")], row.names = FALSE, digits = 4)

figure_dir <- "output/figures"
dir.create(figure_dir, recursive = TRUE, showWarnings = FALSE)

save_figure <- function(filename, draw, height = 5) {
  path <- file.path(figure_dir, filename)
  png(path, width = 9, height = height, units = "in", res = 180)
  on.exit(dev.off())
  draw()
  cat("Saved:", path, "\n")
}

save_figure("5.2a_flag_counts.png", function() {
  par(mar = c(5, 5, 3, 1), las = 1, bty = "l")
  bars <- barplot(
    comparison$rate_pct, names.arg = c("El Nino", "Neutral\n(held out)", "La Nina"),
    col = c("#D85B21", "#687481", "#2474A6"), border = NA,
    ylim = c(0, max(comparison$rate_pct) * 1.25),
    ylab = "Observations flagged (%)",
    main = "Unusually low palay harvests by ENSO phase"
  )
  labels <- sprintf(
    "%.2f%% (%s of %s)", comparison$rate_pct,
    format(comparison$flagged, trim = TRUE, big.mark = ","),
    format(comparison$rows, trim = TRUE, big.mark = ",")
  )
  text(bars, comparison$rate_pct, labels, pos = 3, cex = 0.85)
})

# D38: five map colors and direct labels for the ten largest shortfalls.
if (!requireNamespace("sf", quietly = TRUE)) {
  stop("Install the project's sf package before generating the province map.")
}
boundaries <- sf::st_read("data/processed/boundaries_1987.geojson", quiet = TRUE)
check_columns(sf::st_drop_geometry(boundaries), "province", "Boundaries")
stopifnot(
  !anyNA(boundaries$province),
  !anyDuplicated(boundaries$province),
  all(loss$province %in% boundaries$province)
)
map <- merge(boundaries, loss, by = "province", all.x = TRUE, sort = FALSE)
cat("Boundary join:", nrow(boundaries), "+", nrow(loss), "->", nrow(map), "\n")
cat("Provinces without Layer 2 estimates:", sum(is.na(map$loss_pct)), "\n")
stopifnot(nrow(map) == nrow(boundaries), sum(!is.na(map$loss_pct)) == nrow(loss))
map <- sf::st_transform(map, 32651)
colors <- c("#8D281B", "#D0532D", "#F39B60", "#FBD8B7", "#C0DCD5")
bands <- cut(map$loss_pct, c(-Inf, -25, -20, -10, 0, Inf), right = FALSE)
fills <- colors[as.integer(bands)]
fills[is.na(fills)] <- "#E6E6E6"

save_figure("5.2b_raw_average_loss_map.png", function() {
  par(mar = c(1, 1, 3, 1))
  geometry <- sf::st_geometry(map)
  bounds <- sf::st_bbox(geometry)
  width <- unname(bounds["xmax"] - bounds["xmin"])
  plot(
    geometry, col = fills, border = "white", lwd = 0.55,
    xlim = c(bounds["xmin"] - 0.45 * width, bounds["xmax"] + 0.4 * width),
    main = "Raw average El Nino palay loss"
  )

  # Use side labels with leader lines to keep nearby provinces readable.
  label_rows <- match(top$province, map$province)
  label_text <- sprintf("%s (%.2f%%)", top$province, top$loss_pct)
  anchors <- sf::st_coordinates(sf::st_point_on_surface(geometry[label_rows]))
  for (side in c("left", "right")) {
    indices <- if (side == "left")
      which(anchors[, 1] < mean(bounds[c("xmin", "xmax")])) else
      which(anchors[, 1] >= mean(bounds[c("xmin", "xmax")]))
    if (!length(indices)) next
    indices <- indices[order(anchors[indices, 2])]
    target_y <- seq(
      bounds["ymin"] + 0.24 * diff(bounds[c("ymin", "ymax")]),
      bounds["ymax"] - 0.08 * diff(bounds[c("ymin", "ymax")]),
      length.out = length(indices)
    )
    label_x <- if (side == "left") bounds["xmin"] - 0.06 * width else bounds["xmax"] + 0.06 * width
    segments(anchors[indices, 1], anchors[indices, 2], label_x, target_y, col = "#555555")
    points(anchors[indices, , drop = FALSE], pch = 19, cex = 0.45)
    text(label_x, target_y, label_text[indices], pos = if (side == "left") 2 else 4, cex = 0.72)
  }
  legend(
    "bottomleft",
    legend = c("Below -25%", "-25% to < -20%", "-20% to < -10%",
               "-10% to < 0%", "0% or above", "No estimate"),
    fill = c(colors, "#E6E6E6"), border = NA, bty = "n", cex = 0.82,
    title = "Deviation from expected harvest"
  )
}, height = 8)
