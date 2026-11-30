# 7.4 Story figures: seven charts that tell the Tuyot story on slides and in the paper (D75).
# Run from the project root. Design: docs/superpowers/specs/2026-12-01-story-figures-design.md.
# Each chart is saved twice: a 16:9 slide with title, and a paper version without title (caption goes under it).
suppressPackageStartupMessages({ library(tidyverse); library(ggtext) })

# ---- Fonts (OFL, stored in fonts/) and theme ----
systemfonts::register_font("Tuyot Head", "fonts/Fraunces72pt-Bold.ttf")
systemfonts::register_font("Tuyot Body", plain = "fonts/Inter-Regular.ttf", bold = "fonts/Inter-SemiBold.ttf")
stopifnot(grepl("Fraunces", systemfonts::match_fonts("Tuyot Head")$path),
          grepl("Inter", systemfonts::match_fonts("Tuyot Body")$path))

col_bg <- "#FBF6EE"; col_ink <- "#2B2622"; col_soft <- "#6B6259"; col_muted <- "#D9CFC2"; col_grid <- "#E9E1D6"
col_nino <- "#D85B21"; col_nino_dk <- "#8D281B"; col_irr <- "#2474A6"; col_rain <- "#955D34"
hue <- \(text, col) sprintf("<span style='color:%s'>%s</span>", col, text)   # colored words replace legends
src <- "Data: PSA, NOAA, CHIRPS  |  Tuyot"

theme_tuyot <- function(base = 17) {
  theme_minimal(base_size = base, base_family = "Tuyot Body") +
    theme(
      plot.background = element_rect(fill = col_bg, colour = NA),
      panel.grid.major.x = element_blank(), panel.grid.minor = element_blank(),
      panel.grid.major.y = element_line(colour = col_grid, linewidth = 0.5),
      axis.text = element_text(colour = col_soft, size = rel(0.8)),
      axis.title = element_text(colour = col_soft, size = rel(0.8)),
      plot.title = element_markdown(family = "Tuyot Head", size = rel(1.75), colour = col_ink,
                                    margin = margin(b = 8), lineheight = 1.1),
      plot.subtitle = element_markdown(colour = col_soft, size = rel(0.95), margin = margin(b = 18)),
      plot.caption = element_text(colour = "#A39889", size = rel(0.6), hjust = 1, margin = margin(t = 12)),
      plot.title.position = "plot", plot.caption.position = "plot",
      plot.margin = margin(28, 36, 18, 32), legend.position = "none")
}

fig_dir <- "output/figures"
dir.create(fig_dir, showWarnings = FALSE, recursive = TRUE)
# Slide: 13.33 x 7.5 in (16:9). The headline and subtitle are drawn as a header across the top, so every slide
# has them in the same place even when the chart has a fixed shape (donut, map). Paper: 6.5 x 3.9 in, chart only.
story_save <- function(p, n, name, title, subtitle) {
  slide_path <- file.path(fig_dir, sprintf("story%d_%s_slide.png", n, name))
  paper_path <- file.path(fig_dir, sprintf("story%d_%s_paper.png", n, name))
  box <- \(text, family, size, col, y) gridtext::textbox_grob(
    text, x = unit(0.55, "in"), y = y, hjust = 0, vjust = 1, halign = 0, width = unit(12.2, "in"),
    gp = grid::gpar(fontfamily = family, fontsize = size, col = col, lineheight = 1.05))
  ragg::agg_png(slide_path, width = 13.33, height = 7.5, units = "in", res = 150, background = col_bg)
  grid::grid.newpage()
  head <- box(title, "Tuyot Head", 30, col_ink, unit(1, "npc") - unit(0.4, "in"))
  sub <- box(subtitle, "Tuyot Body", 16, col_soft, unit(1, "npc") - unit(0.5, "in") - grid::grobHeight(head))
  header <- unit(0.75, "in") + grid::grobHeight(head) + grid::grobHeight(sub)
  grid::pushViewport(grid::viewport(y = unit(0.35, "in"), height = unit(1, "npc") - header - unit(0.35, "in"), just = "bottom"))
  print(p, newpage = FALSE)
  grid::popViewport()
  grid::grid.draw(head); grid::grid.draw(sub)
  grid::grid.text(src, x = unit(1, "npc") - unit(0.5, "in"), y = unit(0.25, "in"), hjust = 1,
                  gp = grid::gpar(fontfamily = "Tuyot Body", fontsize = 10, col = "#A39889"))
  dev.off()
  ggsave(paper_path, p, device = ragg::agg_png, width = 6.5, height = 3.9, units = "in", dpi = 300, scaling = 0.55)
  cat("Saved:", slide_path, "and", basename(paper_path), "\n")
}
no_axes <- theme(axis.text = element_blank(), axis.title = element_blank(),
                 panel.grid.major = element_blank(), panel.grid.major.y = element_blank())


fmt <- \(x) format(round(x), big.mark = ",", trim = TRUE)
l1 <- read_csv("data/processed/layer1.csv", show_col_types = FALSE)
l2 <- read_csv("data/processed/layer2.csv", show_col_types = FALSE)
pl <- read_csv("data/processed/priority_lists.csv", show_col_types = FALSE)
cat("Rows | layer1:", nrow(l1), "| layer2:", nrow(l2), "| priority lists:", nrow(pl), "\n")
cat("Missing | layer1 (rain is blank where CHIRPS ends, 2025):\n")
print(colSums(is.na(l1[c("province", "year", "quarter", "ecosystem", "production_t", "event_id", "rain_anom_pct")])))
cat("Missing | layer2 (irrigated_share is blank for 1987-88, D61 b):\n")
print(colSums(is.na(l2[c("province", "ecosystem", "event_id", "expected_t", "actual_t", "loss_pct", "oni_peak", "irrigated_share")])))
cat("Missing | priority lists:\n"); print(colSums(is.na(pl[c("province", "loss_pct", "tonnes_at_risk", "poverty_pct", "score")])))
stopifnot(!anyDuplicated(l1[c("province", "year", "quarter", "ecosystem")]), !anyDuplicated(l2[c("province", "ecosystem", "event_id")]))
events <- filter(l2, !is.na(irrigated_share))                    # the 11 events of Phase 6 (D66)
cat("Layer 2, 11 events (D61 b):", nrow(l2), "->", nrow(events), "\n")
stopifnot(n_distinct(events$event_id) == 11)

# ---- 1. Rice clock: when the rice comes in ----
recent <- filter(l1, year >= 2016)
cat("Rice clock, 2016-2025 filter:", nrow(l1), "->", nrow(recent), "\n")
clock <- recent |> summarise(t = sum(production_t), .by = quarter) |> arrange(quarter) |>
  mutate(share = 100 * t / sum(t), dry = quarter <= 2,
         label = sprintf("%s\n%.1f%%", c("Jan-Mar", "Apr-Jun", "Jul-Sep", "Oct-Dec")[quarter], share))
dry_share <- sum(clock$share[clock$dry])
cat("Quarter shares", round(clock$share, 2), "| Jan-Jun", round(dry_share, 2), "%\n")
stopifnot(nrow(clock) == 4, abs(sum(clock$share) - 100) < 1e-9, dry_share > 40, dry_share < 50)   # "nearly half"

p1 <- ggplot(clock, aes(x = 1.85, y = share, fill = dry)) +
  geom_col(width = 1.3, colour = col_bg, linewidth = 2.5) +
  geom_text(aes(label = label, colour = dry), position = position_stack(vjust = 0.5), family = "Tuyot Body",
            fontface = "bold", size = 5.2, lineheight = 0.95) +
  annotate("text", x = 0, y = 0, label = sprintf("%.1f%%", dry_share), family = "Tuyot Head", size = 16,
           colour = col_nino, vjust = 0.2) +
  annotate("text", x = 0, y = 0, label = "of the year's palay\nis harvested Jan-Jun", family = "Tuyot Body", size = 4.2,
           colour = col_soft, vjust = 1.5, lineheight = 0.95) +
  scale_fill_manual(values = c(`TRUE` = col_nino, `FALSE` = col_muted)) +
  scale_colour_manual(values = c(`TRUE` = "white", `FALSE` = col_ink)) +
  scale_x_continuous(limits = c(0, 2.5)) +
  coord_polar(theta = "y", direction = 1, clip = "off") +
  theme_tuyot() + no_axes
story_save(p1, 1, "rice_clock",
           paste("Nearly half the year's rice is harvested in the months", hue("El Niño dries out", col_nino)),
           "Share of the national palay harvest by quarter, 2016-2025")

# ---- 2. Where it hurts: typical El Nino loss by province ----
typ <- filter(pl, basis == "typical", list == "main")
cat("Typical main list filter:", nrow(pl), "->", nrow(typ), "\n")
boundaries <- sf::st_read("data/processed/boundaries_1987.geojson", quiet = TRUE)
cat("Boundaries:", nrow(boundaries), "| missing province:", sum(is.na(boundaries$province)), "\n")
map <- left_join(boundaries, select(typ, province, loss_pct), by = "province") |> sf::st_transform(32651)
cat("Map join:", nrow(boundaries), "boundaries +", nrow(typ), "provinces ->", nrow(map), "| not ranked:", sum(is.na(map$loss_pct)), "\n")
stopifnot(nrow(typ) == 69, !anyNA(boundaries$province), nrow(map) == 73, sum(!is.na(map$loss_pct)) == 69)
steps <- c("Gain", "0-5%", "5-10%", "10-15%", "15%+")
map$step <- cut(map$loss_pct, c(-Inf, 0, 5, 10, 15, Inf), labels = steps, right = FALSE)
map_cols <- c(Gain = "#CFDCCB", `0-5%` = "#FBD3AE", `5-10%` = "#F5A36B", `10-15%` = col_nino, `15%+` = col_nino_dk)
cat("Provinces per step:\n"); print(table(map$step, useNA = "ifany"))

# Two notes, placed by hand in the sea (offsets in metres): the worst province, and Eastern Visayas (Samar) at the other end.
worst <- slice_max(typ, loss_pct, n = 1)
notes <- map |> filter(province %in% c(worst$province, "Samar")) |>
  mutate(text = if_else(province == worst$province, sprintf("%s\n%.1f%% lost", province, loss_pct),
                        "Eastern Visayas\nlittle or no loss"),
         xy = sf::st_coordinates(sf::st_point_on_surface(geometry)), x = xy[, 1], y = xy[, 2],
         lx = x + if_else(province == worst$province, -380000, 330000), ly = y + if_else(province == worst$province, -60000, 40000),
         hj = if_else(province == worst$province, 1, 0)) |> sf::st_drop_geometry()
stopifnot(nrow(notes) == 2, worst$province == "Zamboanga del Norte")
bb <- sf::st_bbox(map)

p2 <- ggplot(map) +
  geom_sf(aes(fill = step), colour = col_bg, linewidth = 0.25) +
  geom_segment(data = notes, aes(x = x, y = y, xend = lx, yend = ly), colour = col_soft, linewidth = 0.4) +
  geom_text(data = notes, aes(x = lx, y = ly, label = text, hjust = hj), family = "Tuyot Body", fontface = "bold",
            size = 4.6, colour = col_ink, lineheight = 0.95, nudge_x = c(-25000, 25000)[1 + (notes$hj == 0)]) +
  scale_fill_manual(values = map_cols, na.value = "#CFC7BC", drop = FALSE, name = "Harvest lost",
                    labels = c(steps, "Not ranked")) +
  guides(fill = guide_legend(override.aes = list(colour = NA))) +
  coord_sf(xlim = c(bb["xmin"] - 520000, bb["xmax"] + 520000), ylim = c(bb["ymin"], bb["ymax"]), expand = FALSE, clip = "off") +
  theme_tuyot() + no_axes +
  theme(legend.position = "inside", legend.position.inside = c(0.04, 0.55), legend.justification = c(0, 0.5),
        legend.title = element_text(size = rel(0.85), colour = col_ink, face = "bold"),
        legend.text = element_text(size = rel(0.8), colour = col_soft), legend.key.size = unit(1.3, "lines"))
story_save(p2, 2, "loss_map",
           paste("El Niño cuts deepest in", hue("Mindanao, Panay and Bohol", col_nino_dk)),
           "Share of the dry-season harvest lost in a typical El Niño, by province")

# ---- 3. Drought drives it: dry-season rain deficit vs national loss, 11 El Ninos ----
ev <- events |> summarise(lost_pct = -100 * sum(actual_t - expected_t) / sum(expected_t), oni = first(oni_peak), .by = event_id)
# Rain is one value per province-quarter, repeated on its irrigated and rainfed rows: count each province-quarter once.
rain_rows <- filter(l1, !is.na(event_id), quarter <= 2)
rain_pq <- distinct(rain_rows, province, year, quarter, event_id, rain_anom_pct)
cat("Rain, El Nino Q1-Q2 rows:", nrow(l1), "->", nrow(rain_rows), "-> unique province-quarters", nrow(rain_pq), "\n")
stopifnot(!anyDuplicated(rain_pq[c("province", "year", "quarter")]))
rain_ev <- rain_pq |> summarise(deficit = -mean(rain_anom_pct, na.rm = TRUE), n_pq = sum(!is.na(rain_anom_pct)), .by = event_id)
ev <- inner_join(ev, rain_ev, by = "event_id")
r_rain <- cor(ev$deficit, ev$lost_pct)
r_rain_no97 <- with(filter(ev, event_id != "1997-98"), cor(deficit, lost_pct))
cat(sprintf("Rain deficit vs national loss: r = %.2f | without 1997-98: %.2f\n", r_rain, r_rain_no97))
print(arrange(ev, -lost_pct), n = 11)
stopifnot(nrow(ev) == 11, !anyNA(ev$deficit), r_rain > 0.5, all(between(ev$deficit, 5, 55)), all(between(ev$lost_pct, -2, 32)))
ev <- ev |> mutate(key = case_when(event_id == "1997-98" ~ "worst", event_id == "2015-16" ~ "odd", TRUE ~ "other"))
# Label offsets placed by hand after viewing the chart (x in rain points, y in loss points; hj = 0 left, 0.5 centre, 1 right).
lab3 <- tribble(~event_id, ~dx, ~dy, ~hj,
  "1997-98", -1.6, 1.4, 1,   "1991-92", 0, 1.8, 0.5,  "2002-03", -1.4, 0, 1,   "2009-10", 0, 1.8, 0.5,
  "2023-24", 0, 1.8, 0.5,    "2004-05", -1.4, 0, 1,   "1994-95", 0.6, 1.7, 0,  "2018-19", 0, -1.8, 0.5,
  "2019-20", 0, 1.8, 0.5,    "2006-07", 1.4, -0.8, 0, "2015-16", 1.4, 0, 0)
ev <- inner_join(ev, lab3, by = "event_id") |>
  mutate(label = if_else(key == "odd", "2015-16: record-strength El Niño,\nbut a small loss", event_id))
stopifnot(nrow(ev) == 11)

p3 <- ggplot(ev, aes(deficit, lost_pct)) +
  geom_smooth(method = "lm", formula = y ~ x, se = FALSE, colour = col_muted, linewidth = 1, linetype = "22") +
  geom_point(aes(size = key == "worst", colour = key)) +
  geom_text(aes(x = deficit + dx, y = lost_pct + dy, label = label, colour = key, hjust = hj), family = "Tuyot Body",
            fontface = "bold", size = 4.5, lineheight = 0.95) +
  scale_colour_manual(values = c(worst = col_nino_dk, odd = col_ink, other = col_nino)) +
  scale_size_manual(values = c(`TRUE` = 7, `FALSE` = 4.5)) +
  scale_x_continuous(labels = \(x) paste0(x, "%"), limits = c(5, 55)) +
  scale_y_continuous(labels = \(x) paste0(x, "%"), limits = c(-2, 32), breaks = seq(0, 30, 10)) +
  labs(x = "Dry-season rain below normal", y = "Harvest lost") +
  theme_tuyot()
story_save(p3, 3, "rain_vs_loss",
           paste(hue("Drier", col_nino), "dry seasons tended to bring bigger harvest losses"),
           sprintf("Each dot is one El Niño, 1991-2024. Correlation r = %.2f (%.2f without 1997-98)", r_rain, r_rain_no97))

# ---- 4. The bite in tonnes: normal vs El Nino dry-season harvest, 12 largest shortfalls ----
per_event <- events |> summarise(expected = sum(expected_t), actual = sum(actual_t), .by = c(province, event_id))
cat("Dumbbell: province x farm type x event", nrow(events), "-> province x event", nrow(per_event), "\n")
bite <- per_event |> summarise(expected = mean(expected), actual = mean(actual), n_events = n(), .by = province) |>
  mutate(short = expected - actual, short_pct = 100 * short / expected) |> slice_max(short, n = 12) |>
  mutate(province = fct_reorder(province, short))
print(bite)
stopifnot(nrow(bite) == 12, all(bite$actual < bite$expected), all(bite$n_events == 11))
top_bite <- slice_max(bite, short, n = 1)
key4 <- tibble(x = c(top_bite$actual, top_bite$expected) / 1000 + c(6, -6), label = c("El Niño year", "Normal year"),
               col = c(col_nino, "#8C8174"), hj = c(1, 0))

p4 <- ggplot(bite, aes(y = province)) +
  geom_segment(aes(x = actual / 1000, xend = expected / 1000, yend = province), colour = col_muted, linewidth = 3.2) +
  geom_point(aes(x = expected / 1000), colour = "#A39889", size = 5) +
  geom_point(aes(x = actual / 1000), colour = col_nino, size = 5) +
  geom_text(aes(x = expected / 1000, label = sprintf("-%s t (%.0f%%)", fmt(round(short, -2)), short_pct)),
            hjust = 0, nudge_x = 9, family = "Tuyot Body", size = 4.2, colour = col_soft) +
  geom_text(data = key4, aes(x = x, y = 12.6, label = label, colour = I(col), hjust = hj), family = "Tuyot Body",
            fontface = "bold", size = 4.2, vjust = 0) +
  scale_x_continuous(labels = \(x) paste0(x, "k"), limits = c(0, NA), expand = expansion(mult = c(0, 0.2))) +
  scale_y_discrete(expand = expansion(add = c(0.6, 1.1))) +
  labs(x = "Dry-season palay harvest (tonnes)", y = NULL) +
  theme_tuyot() +
  theme(panel.grid.major.y = element_blank(), panel.grid.major.x = element_line(colour = col_grid, linewidth = 0.5),
        axis.text.y = element_text(colour = col_ink, size = rel(0.85)))
story_save(p4, 4, "dumbbell",
           sprintf("An average El Niño took %s t of palay from %s alone", fmt(round(top_bite$short, -2)),
                   hue(top_bite$province, col_nino)),
           "Dry-season harvest in a normal year vs an El Niño year, average of 11 El Niños, 12 largest shortfalls")

# ---- 5. Irrigation is a shield: national loss by El Nino strength, per farm type ----
# National tonne-weighted totals, so 2019-20 also flips (5.4 counts 10 of 11 with matched provinces).
# Lines show the H3 direction only: the widening of the gap was not significant (H4, 6.1), and the subtitle says so.
shield <- events |> summarise(lost_pct = -100 * sum(actual_t - expected_t) / sum(expected_t), oni = first(oni_peak),
                               .by = c(event_id, ecosystem))
gap <- shield |> select(event_id, ecosystem, lost_pct) |> pivot_wider(names_from = ecosystem, values_from = lost_pct)
n_rain_worse <- sum(gap$rainfed > gap$irrigated)
cat("Shield: event x farm type", nrow(events), "->", nrow(shield), "| rainfed lost more in", n_rain_worse, "of", nrow(gap), "events\n")
stopifnot(nrow(shield) == 22, nrow(gap) == 11, !anyNA(gap))
ends5 <- shield |> group_by(ecosystem) |> summarise(fit = list(lm(lost_pct ~ oni))) |>
  mutate(y = map_dbl(fit, \(f) predict(f, data.frame(oni = 2.62))), label = str_to_sentence(ecosystem))

p5 <- ggplot(shield, aes(oni, lost_pct, colour = ecosystem)) +
  geom_hline(yintercept = 0, colour = col_muted) +
  geom_smooth(method = "lm", formula = y ~ x, se = FALSE, linewidth = 1.4) +
  geom_point(size = 4.5, alpha = 0.9) +
  geom_text(data = ends5, aes(x = 2.66, y = y, label = label), hjust = 0, family = "Tuyot Body", fontface = "bold", size = 4.8) +
  geom_text(data = filter(shield, event_id %in% c("1997-98", "2015-16"), ecosystem == "rainfed"), aes(label = event_id),
            colour = col_ink, hjust = 1.25, family = "Tuyot Body", size = 4.2) +
  scale_colour_manual(values = c(irrigated = col_irr, rainfed = col_rain)) +
  scale_x_continuous(expand = expansion(mult = c(0.03, 0.14))) +
  scale_y_continuous(labels = \(x) paste0(x, "%")) +
  labs(x = "El Niño peak strength (ONI)", y = "Harvest lost") +
  theme_tuyot()
story_save(p5, 5, "irrigation_shield",
           sprintf("Nationally, %s farms lost less than %s farms in %d of %d El Niños",
                   hue("irrigated", col_irr), hue("rainfed", col_rain), n_rain_worse, nrow(gap)),
           "Share of the dry-season harvest lost, by El Niño strength. Lines: average trend (the widening is not significant)")

# ---- 6. We can't pick next year's victim: predicted vs actual 2023-24 (model from 6.1, trained on earlier events) ----
fit <- readRDS("data/processed/model_lm.rds")
test <- filter(events, event_id == "2023-24") |> mutate(ecosystem = factor(ecosystem, c("irrigated", "rainfed")))
cat("2023-24 filter:", nrow(events), "->", nrow(test), "\n")
test$pred <- predict(fit, newdata = test)
rho <- cor(test$pred, test$loss_pct, method = "spearman")
lim6 <- c(-60, 105)
cat(sprintf("Spearman rho predicted vs actual = %.2f | actual lost range %.1f to %.1f\n", rho, min(-test$loss_pct), max(-test$loss_pct)))
stopifnot(nrow(test) == 117, !anyNA(test$pred), abs(rho) < 0.3,                  # title: the model could not rank provinces
          all(between(-test$loss_pct, lim6[1], lim6[2])), all(between(-test$pred, lim6[1], lim6[2])))   # no point clipped
key6 <- test |> summarise(x = median(-pred), .by = ecosystem) |>
  mutate(label = str_to_sentence(as.character(ecosystem)), hj = if_else(ecosystem == "irrigated", 1, 0), x = x + if_else(hj == 1, 4, -4))

p6 <- ggplot(test, aes(-pred, -loss_pct)) +
  geom_hline(yintercept = 0, colour = col_muted) +
  geom_abline(slope = 1, intercept = 0, colour = col_ink, linewidth = 0.6, linetype = "22") +
  annotate("text", x = 78, y = 84, label = "perfect prediction", angle = 45, family = "Tuyot Body", size = 4.2,
           colour = col_ink, hjust = 0.5) +
  geom_point(aes(colour = ecosystem), size = 3.6, alpha = 0.75) +
  geom_text(data = key6, aes(x = x, y = 86, label = label, colour = ecosystem, hjust = hj), family = "Tuyot Body",
            fontface = "bold", size = 4.6) +
  scale_colour_manual(values = c(irrigated = col_irr, rainfed = col_rain)) +
  scale_x_continuous(labels = \(x) paste0(x, "%")) + scale_y_continuous(labels = \(x) paste0(x, "%")) +
  coord_equal(xlim = lim6, ylim = lim6) +   # same scale on both axes, so the diagonal is honest
  labs(x = "Predicted harvest lost", y = "Actual harvest lost (negative = gain)") +
  theme_tuyot()
story_save(p6, 6, "predicted_vs_actual",
           "Our model could not tell which provinces 2023-24 would hit hardest",
           sprintf("Each dot is a province's irrigated or rainfed farms. Rank correlation = %.2f", rho))

# ---- 7. Where help goes first: priority quadrant (typical El Nino, D73, D74) ----
q <- typ |> mutate(core = score >= 2.5, band = cut(poverty_pct, c(-Inf, 10, 20, 30, 40, Inf), right = FALSE,
                                                   labels = c("<10%", "10-20%", "20-30%", "30-40%", "40%+")))
shown <- filter(q, tonnes_at_risk > 0)            # log axis: the typical-gain provinces are left out and noted on the chart
n_core <- sum(q$core); n_gain <- nrow(q) - nrow(shown)
cat("Quadrant: provinces", nrow(q), "-> shown (tonnes > 0)", nrow(shown), "| left out (gain)", n_gain, "| firm core", n_core, "\n")
stopifnot(nrow(q) == 69, n_core == 7, n_gain == 4, all(q$province[q$core] %in% shown$province),
          all(between(shown$loss_pct, 0, 23)), all(between(shown$tonnes_at_risk, 10, 1e5)))
purples <- c("#DADAEB", "#BCBDDC", "#9E9AC8", "#756BB1", "#54278F")
# Core labels placed by hand in clear space after viewing the chart (x in % points, y as a multiple of the dot's tonnes).
lab7 <- tribble(~province, ~lx, ~ly_mult, ~hj,
  "Iloilo", 19.2, 1.75, 0.5,  "Zamboanga del Norte", 22.6, 0.55, 1,  "Maguindanao", 14.2, 3.0, 0.5,
  "Cotabato", 17.7, 1.8, 0.5, "Zamboanga del Sur", 10.2, 2.6, 0.5,   "Bohol", 21.0, 1.0, 0,
  "Sultan Kudarat", 14.2, 0.55, 0)
core_lab <- inner_join(filter(shown, core), lab7, by = "province") |> mutate(ly = tonnes_at_risk * ly_mult)
stopifnot(nrow(core_lab) == 7)

p7 <- ggplot(shown, aes(loss_pct, tonnes_at_risk)) +
  geom_vline(xintercept = median(q$loss_pct), colour = col_muted, linetype = "22") +
  geom_hline(yintercept = median(q$tonnes_at_risk), colour = col_muted, linetype = "22") +
  geom_segment(data = core_lab, aes(xend = lx, yend = ly), colour = col_soft, linewidth = 0.35) +
  geom_point(aes(fill = band, size = core), shape = 21, colour = col_ink, stroke = 0.4) +
  geom_label(data = core_lab, aes(x = lx, y = ly, label = province, hjust = hj), family = "Tuyot Body", fontface = "bold",
             size = 4.5, colour = col_ink, fill = col_bg, linewidth = 0, label.padding = unit(0.12, "lines")) +
  annotate("text", x = 23, y = 4e5, label = "Big and deep losses", family = "Tuyot Body", fontface = "bold",
           size = 4.6, colour = col_nino_dk, hjust = 1) +
  annotate("text", x = 0.3, y = 4e5, label = "Big harvest, milder %", family = "Tuyot Body", size = 4.3, colour = col_soft, hjust = 0) +
  annotate("text", x = 23, y = 14, label = "Smaller harvest, deep %", family = "Tuyot Body", size = 4.3, colour = col_soft, hjust = 1) +
  annotate("text", x = 0.3, y = 14, label = "Smaller, milder losses", family = "Tuyot Body", size = 4.3, colour = col_soft, hjust = 0) +
  annotate("text", x = 4.3, y = 22, hjust = 0, family = "Tuyot Body", size = 3.8, colour = col_soft,
           label = sprintf("Not plotted: %d provinces that typically gain (Eastern Visayas, Caraga)", n_gain)) +
  scale_fill_manual(values = setNames(purples, levels(q$band)), name = "Poverty") +
  scale_size_manual(values = c(`TRUE` = 6.5, `FALSE` = 3.6), guide = "none") +
  scale_y_log10(labels = \(x) format(x, big.mark = ",", scientific = FALSE, trim = TRUE), limits = c(10, 5e5)) +
  scale_x_continuous(labels = \(x) paste0(x, "%"), limits = c(0, 23)) +
  guides(fill = guide_legend(nrow = 1, override.aes = list(size = 5))) +
  labs(x = "Share of dry-season harvest lost", y = "Palay at risk (tonnes, log scale)") +
  theme_tuyot() +
  theme(legend.position = "inside", legend.position.inside = c(0.98, 0.12), legend.justification = c(1, 0),
        legend.title = element_text(size = rel(0.8), colour = col_soft), legend.text = element_text(size = rel(0.75), colour = col_soft))
story_save(p7, 7, "priority_quadrant",
           "Seven provinces stand out for El Niño rice help in 2026-27",
           "Typical El Niño, by province. Named: the firm core of the priority list")
