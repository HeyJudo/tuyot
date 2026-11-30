# 7.3 Quadrant chart and top-10 map of the headline priority lists (D14, D37, D38, D73, D74).
# Run from the project root. Uses the typical-loss basis (same for every scenario, D68) and the main list from 7.2.
suppressPackageStartupMessages(library(tidyverse))

pl <- read_csv("data/processed/priority_lists.csv", show_col_types = FALSE)
key_cols <- c("basis", "list", "rank", "province", "tonnes_at_risk", "loss_pct", "poverty_pct", "score", "top10")
cat("Priority list rows:", nrow(pl), "| missing in key columns:\n"); print(colSums(is.na(pl[key_cols])))
main <- filter(pl, basis == "typical", list == "main") |> arrange(rank)
cat("Typical main list filter:", nrow(pl), "->", nrow(main), "| missing top10_share:", sum(is.na(main$top10_share)), "\n")
stopifnot(nrow(main) == 69, !anyDuplicated(main$province), all(main$rank == 1:69),
          !anyNA(main[c("tonnes_at_risk", "loss_pct", "poverty_pct", "score", "top10", "top10_share")]),
          all(main$top10 == (main$rank <= 10)))

figure_dir <- "output/figures"
dir.create(figure_dir, recursive = TRUE, showWarnings = FALSE)
save_figure <- function(filename, draw, width = 9, height = 6.5) {
  path <- file.path(figure_dir, filename)
  png(path, width = width, height = height, units = "in", res = 180)
  on.exit(dev.off())
  draw()
  cat("Saved:", path, "\n")
}
top <- filter(main, top10)

# ---- 5.5a Quadrant: % loss (x) vs tonnes at risk (y, log scale), split at the medians, dots colored by poverty ----
# Tonnes is right-skewed (skewness 2.03), so a log axis spreads the small provinces (Wilke Ch 3).
# Provinces with a typical gain (negative tonnes) cannot go on a log axis. They sit in a separate band, not to scale.
med_t <- median(main$tonnes_at_risk); med_l <- median(main$loss_pct)
main <- main |> mutate(
  quadrant = case_when(tonnes_at_risk >= med_t & loss_pct >= med_l ~ "large and severe",
                       tonnes_at_risk >= med_t ~ "large, milder",
                       loss_pct >= med_l ~ "smaller, severe",
                       TRUE ~ "smaller and milder"),
  poverty_band = cut(poverty_pct, c(-Inf, 10, 20, 30, 40, Inf), right = FALSE,
                     labels = c("under 10%", "10 to <20%", "20 to <30%", "30 to <40%", "40% or more")))
cat(sprintf("Medians | tonnes at risk %.0f t | %% loss %.2f\n", med_t, med_l))
cat("Provinces per quadrant (all / main top 10):\n")
print(table(main$quadrant, main$top10, dnn = c("quadrant", "top10")))
cat("Provinces per poverty band:\n"); print(table(main$poverty_band))
gain <- main$tonnes_at_risk <= 0
cat("Typical-gain provinces in the gain band:", paste(main$province[gain], collapse = ", "),
    sprintf("(%.0f to %.0f t)\n", max(main$tonnes_at_risk[gain]), min(main$tonnes_at_risk[gain])))
x_lim <- c(-15, 25); y_top <- 5e5; band_top <- 6; floor_y <- 3
stopifnot(!anyNA(main$poverty_band), all(between(main$loss_pct, x_lim[1], x_lim[2])),
          all(main$tonnes_at_risk[!gain] > band_top), all(main$tonnes_at_risk < y_top))   # nothing clipped or misplaced

purples <- c("#DADAEB", "#BCBDDC", "#9E9AC8", "#756BB1", "#54278F")   # darker 5 of ColorBrewer Purples (6 class)
plot_y <- ifelse(gain, floor_y, main$tonnes_at_risk)
draw_order <- order(main$top10)                                          # top 10 drawn last, on top

save_figure("5.5a_priority_quadrant.png", function() {
  par(mar = c(5, 5.5, 5.5, 13.5), las = 1, bty = "n")
  plot(main$loss_pct, plot_y, log = "y", type = "n", xlim = x_lim, ylim = c(floor_y * 0.7, y_top), axes = FALSE,
       xlab = "Typical El Niño loss (% of normal dry-season harvest; negative = gain)", ylab = "",
       main = "", cex.lab = 0.95)
  title("Where help should go first: 2027 dry-season rice at risk by province", line = 3.2)
  mtext(sprintf("Typical El Niño (same for ONI 2.4 / 2.6 / 3.0). Dashed lines = medians of 69 provinces (%s t, %.1f%%).",
                format(round(med_t), big.mark = ","), med_l), side = 3, line = 1.2, cex = 0.8, col = "#555555")
  mtext("Quadrant labels are illustrative aid types, not model outputs. Numbers = main top 10.",
        side = 3, line = 0.2, cex = 0.8, col = "#555555")
  usr <- par("usr")
  rect(usr[1], 10^usr[3], usr[2], band_top, col = "#F2F2F2", border = NA)
  text(x_lim[1] + 0.3, floor_y * 1.35, "Typical gain (not to scale)", adj = 0, cex = 0.72, col = "#555555")
  ticks <- c(10, 100, 1000, 1e4, 1e5)
  axis(1, cex.axis = 0.85)
  axis(2, at = ticks, labels = c("10", "100", "1,000", "10,000", "100,000"), cex.axis = 0.85)
  mtext("Palay at risk (tonnes, log scale)", side = 2, line = 4, las = 0, cex = 0.95)
  abline(h = ticks, col = "#EEEEEE"); abline(v = 0, col = "#CCCCCC")
  abline(v = med_l, col = "#687481", lty = 2); segments(usr[1], med_t, usr[2], med_t, col = "#687481", lty = 2)
  text(24.5, 4.6e5, "Large and severe loss\nPriority: planting support and relief", adj = c(1, 1), cex = 0.8, col = "#8D281B", font = 2)
  text(-14.5, 4.6e5, "Large, milder loss\nWatch national supply and irrigation", adj = c(0, 1), cex = 0.8, col = "#394754", font = 2)
  text(24.5, 9, "Smaller volume, higher %\nTargeted local farm support", adj = c(1, 0), cex = 0.8, col = "#8D281B", font = 2)
  text(-14.5, 9, "Smaller and milder loss\nMonitor", adj = c(0, 0), cex = 0.8, col = "#394754", font = 2)
  i <- draw_order
  points(main$loss_pct[i], plot_y[i], pch = ifelse(gain[i], 24, 21), bg = purples[as.integer(main$poverty_band[i])],
         col = "#333333", cex = ifelse(main$top10[i], 1.6, 1.05), lwd = ifelse(main$top10[i], 1.4, 0.6))
  text(top$loss_pct, top$tonnes_at_risk, top$rank, pos = ifelse(top$province == "Sultan Kudarat", 1, 3),
       offset = 0.5, cex = 0.82, font = 2)
  legend("topleft", inset = c(1.02, 0), xpd = TRUE, bty = "n", cex = 0.85, title = "Main top 10", title.adj = 0,
         legend = sprintf("%2d. %s", top$rank, top$province))
  legend("bottomleft", inset = c(1.02, 0), xpd = TRUE, bty = "n", cex = 0.85, title = "Poverty incidence\n(PSA 2023)",
         title.adj = 0, legend = c(rev(levels(main$poverty_band)), "triangle = typical gain"),
         pt.bg = c(rev(purples), NA), pch = c(rep(21, 5), 24), col = "#333333", pt.cex = 1.4)
}, width = 10.5, height = 7)

# ---- 5.5b Map: main priority score in 5 bands, top 10 labeled (D38, D74) ----
# Score = z(tonnes) + z(% loss) + z(poverty), 0 = average province. Bands follow the 7.2 draw shares:
# >= 2.5 holds the firm core (in the top 10 in 70-100% of redraws), 1.5 to 2.5 the margin (25-50%).
boundaries <- sf::st_read("data/processed/boundaries_1987.geojson", quiet = TRUE)
cat("Boundaries:", nrow(boundaries), "| missing province:", sum(is.na(boundaries$province)), "\n")
stopifnot(!anyNA(boundaries$province), !anyDuplicated(boundaries$province), all(main$province %in% boundaries$province))
map <- merge(boundaries, select(main, province, rank, top10, top10_share, score), by = "province", all.x = TRUE, sort = FALSE)
cat("Boundary join:", nrow(boundaries), "+", nrow(main), "->", nrow(map), "| unranked:",
    paste(map$province[is.na(map$rank)], collapse = ", "), "\n")
stopifnot(nrow(map) == nrow(boundaries), sum(!is.na(map$rank)) == 69)
map <- sf::st_transform(map, 32651)   # same projection as 5.2b
bands <- cut(map$score, c(-Inf, -1.5, 0, 1.5, 2.5, Inf), right = FALSE)
cat("Provinces per score band:\n"); print(table(bands, useNA = "ifany"))
stopifnot(!anyNA(bands[!is.na(map$rank)]))
oranges <- c("#FDD0A2", "#FDAE6B", "#FD8D3C", "#E6550D", "#A63603")   # darker 5 of ColorBrewer Oranges (6 class)
fills <- oranges[as.integer(bands)]; fills[is.na(fills)] <- "#D9D9D9"

# Label side and top-to-bottom order chosen so leader lines stay short and do not cross (checked visually).
label_side <- c(`Nueva Ecija` = "left", Iloilo = "left", `Zamboanga del Norte` = "left", `Zamboanga del Sur` = "left",
                Masbate = "right", Bohol = "right", Maguindanao = "right", Cotabato = "right",
                `Sultan Kudarat` = "right", `South Cotabato` = "right")
stopifnot(setequal(names(label_side), top$province))

save_figure("5.5b_priority_map.png", function() {
  par(mar = c(1, 1, 4, 1))
  geometry <- sf::st_geometry(map)
  bounds <- sf::st_bbox(geometry)
  width <- unname(bounds["xmax"] - bounds["xmin"])
  plot(geometry, col = fills, border = "#BBBBBB", lwd = 0.4,
       xlim = c(bounds["xmin"] - 0.5 * width, bounds["xmax"] + 0.5 * width),
       main = "Priority for El Niño rice help, 2026-27 (main list, typical El Niño)")
  mtext("Label: rank, province, % of 5,000 typical-loss redraws in the top 10 (long-run ranking, not 2027 odds)",
        side = 3, line = 0.3, cex = 0.8, col = "#555555")
  rows <- match(top$province, map$province)
  label_text <- sprintf("%d %s (%.0f%%)", top$rank, top$province, 100 * top$top10_share)
  anchors <- sf::st_coordinates(sf::st_point_on_surface(geometry[rows]))
  gap <- 0.05 * diff(bounds[c("ymin", "ymax")])
  for (side in c("left", "right")) {
    idx <- which(label_side[top$province] == side)
    idx <- idx[order(anchors[idx, 2])]
    if (side == "right") {   # Cotabato sits just north-east of Maguindanao: label Maguindanao above it so lines do not cross
      m <- which(top$province[idx] == "Maguindanao"); c <- which(top$province[idx] == "Cotabato")
      if (m < c) idx[c(m, c)] <- idx[c(c, m)]
    }
    target_y <- anchors[idx, 2]
    for (k in seq_along(target_y)[-1]) target_y[k] <- max(target_y[k], target_y[k - 1] + gap)
    label_x <- if (side == "left") bounds["xmin"] - 0.06 * width else bounds["xmax"] + 0.06 * width
    segments(anchors[idx, 1], anchors[idx, 2], label_x, target_y, col = "#555555")
    points(anchors[idx, , drop = FALSE], pch = 19, cex = 0.45)
    text(label_x, target_y, label_text[idx], pos = if (side == "left") 2 else 4, cex = 0.82)
  }
  legend("bottomleft", legend = c("2.5 or more: firm core", "1.5 to <2.5: margin", "0 to <1.5: above average",
                                  "-1.5 to <0: below average", "Below -1.5", "Not ranked: no dry-season rice series"),
         fill = c(rev(oranges), "#D9D9D9"), border = NA, bty = "n", cex = 0.82,
         title = "Main priority score (0 = average province)")
}, height = 8)
