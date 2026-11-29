# 4.2 Build Layer 2: one row per province x ecosystem x El Nino event (D09). Event loss is summed over the
# event's El Nino quarters that fall in Q1-Q2 (D57). irrigated_share = province mean of irrigated / total
# harvested area over the 3 calendar years before the event's start year (D32). high_risk = loss <= -10% (D33).
library(tidyverse)
options(width = 160)

l1 <- read_csv("data/processed/layer1.csv", show_col_types = FALSE)
ev <- read_csv("data/processed/events.csv", show_col_types = FALSE) |>
  mutate(start_year = as.integer(substr(start, 1, 4)))

dry <- l1 |> filter(!is.na(event_id), quarter <= 2)
cat("Layer 1 rows:", nrow(l1), "| El Nino rows:", sum(!is.na(l1$event_id)), "| of those in Q1-Q2:", nrow(dry), "\n")

key <- c("province", "ecosystem", "event_id")
grp <- dry |>
  summarise(region = first(region), n_quarters = n(), expected_t = sum(expected_t), actual_t = sum(production_t),
            .by = all_of(key)) |>
  mutate(loss_t = actual_t - expected_t)
# Small-base rule: D23 / D56's 500 t line per quarter used. A tiny base turns a few tonnes into huge %.
keep <- grp$expected_t >= 500 * grp$n_quarters
cat("Province x ecosystem x event groups:", nrow(grp), "-> kept with expected >= 500 t per quarter:", sum(keep),
    "| dropped:", sum(!keep), sprintf("(%.3f%% of expected tonnes)\n", 100 * sum(grp$expected_t[!keep]) / sum(grp$expected_t)))
partial <- grp$n_quarters < ev$n_dry_quarters[match(grp$event_id, ev$event_id)]
cat("Rows with fewer quarters than the event's Q1-Q2 quarters (series dropped by D52 in that quarter):",
    sum(partial), "before the small-base rule,", sum(partial & keep), "after\n")

# irrigated_share (D32): years strictly before the event's start year, so the event cannot leak in.
share_year <- l1 |>
  summarise(irr_ha = sum(area_ha[ecosystem == "irrigated"]), total_ha = sum(area_ha), .by = c(province, year)) |>
  mutate(share = if_else(total_ha > 0, irr_ha / total_ha, NA_real_))
share_ev <- ev |> select(event_id, start_year) |>
  cross_join(distinct(share_year, province)) |>
  left_join(share_year, by = "province", relationship = "many-to-many") |>
  filter(year >= start_year - 3, year <= start_year - 1) |>
  summarise(irrigated_share = mean(share, na.rm = TRUE), share_years = sum(!is.na(share)),
            share_max_year = max(year), start_year = first(start_year), .by = c(province, event_id)) |>
  mutate(irrigated_share = if_else(share_years > 0, irrigated_share, NA_real_))
cat("Province-event shares:", nrow(share_ev), "| events with no earlier year (blank share):",
    paste(setdiff(ev$event_id, share_ev$event_id), collapse = ", "), "\n")

layer2 <- grp[keep, ] |>
  left_join(select(ev, event_id, oni_peak, less_certain), by = "event_id") |>
  left_join(select(share_ev, province, event_id, irrigated_share, share_max_year, start_year), by = c("province", "event_id")) |>
  mutate(loss_pct = 100 * loss_t / expected_t, high_risk = loss_pct <= -10)
cat("Rows after joining events and irrigated_share:", nrow(layer2), "| missing irrigated_share:", sum(is.na(layer2$irrigated_share)),
    "(", paste(unique(layer2$event_id[is.na(layer2$irrigated_share)]), collapse = ", "), ")\n")

cat("\nRows per event and ecosystem:\n")
print(table(layer2$event_id, layer2$ecosystem))
cat(sprintf("\nHigh-risk share (loss <= -10%%): %.1f%% of %d rows | irrigated %.1f%% | rainfed %.1f%%\n",
            100 * mean(layer2$high_risk), nrow(layer2),
            100 * mean(layer2$high_risk[layer2$ecosystem == "irrigated"]), 100 * mean(layer2$high_risk[layer2$ecosystem == "rainfed"])))
cat("loss_pct quantiles (0, 1, 5, 25, 50, 75, 95, 99, 100%):",
    round(quantile(layer2$loss_pct, c(0, .01, .05, .25, .5, .75, .95, .99, 1)), 1), "\n")
cat("Rows with total loss (-100%, no harvest):", sum(layer2$loss_pct == -100), "| median expected_t of those:",
    median(layer2$expected_t[layer2$loss_pct == -100]), "t\n")
cat("irrigated_share quantiles (0, 25, 50, 75, 100%):", round(quantile(layer2$irrigated_share, c(0, .25, .5, .75, 1), na.rm = TRUE), 3), "\n")

# National loss per event split into area harvested and yield. Expected yield per quarter uses the same rule as
# expected harvest (D53, D54, D55): linear, linear with a 1994 step, or loess, fit on neutral years, flat edges,
# the lowest leave-one-year-out RMSE wins. Expected area = expected tonnes / expected yield, so
# ln(actual / expected tonnes) = ln(area ratio) + ln(yield ratio).
natq <- l1 |> summarise(production_t = sum(production_t), area_ha = sum(area_ha), expected_t = sum(expected_t),
                        enso_phase = first(enso_phase), event_id = first(event_id), .by = c(year, quarter)) |>
  mutate(yield = production_t / area_ha)
yfit <- function(method, train) {
  if (method == "step" && any(train$year < 1994) && any(train$year >= 1994)) lm(yield ~ year + I(year >= 1994), data = train)
  else if (method == "loess") loess(yield ~ year, data = train, span = 0.75, degree = 1)
  else lm(yield ~ year, data = train)
}
ypred <- function(m, train, years) as.numeric(predict(m, newdata = data.frame(year = pmin(pmax(years, min(train$year)), max(train$year)))))
methods <- c("linear", "step", "loess")                              # simplest first, so a tie keeps the simpler one
ytab <- map_dfr(1:2, \(qq) {
  nt <- filter(natq, quarter == qq, enso_phase == "Neutral")
  rmse <- sapply(methods, \(m) sqrt(mean(sapply(seq_len(nrow(nt)), \(i) nt$yield[i] - ypred(yfit(m, nt[-i, ]), nt[-i, ], nt$year[i]))^2)))
  win <- methods[which.min(rmse)]
  tibble(quarter = qq, neutral_years = nrow(nt), rmse_linear = rmse[[1]], rmse_step = rmse[[2]], rmse_loess = rmse[[3]], winner = win,
         fit = list(yfit(win, nt)), train = list(nt))
})
cat("\nNational expected yield (t/ha), LOYO RMSE per candidate on neutral years:\n")
print(ytab |> select(-fit, -train) |> mutate(across(starts_with("rmse"), \(x) round(x, 4))) |> as.data.frame(), row.names = FALSE)
natq <- natq |> filter(quarter <= 2) |>
  mutate(exp_yield = map2_dbl(quarter, year, \(q, y) ypred(ytab$fit[[q]], ytab$train[[q]], y)),
         exp_area_ha = expected_t / exp_yield)
nt_gap <- natq |> filter(enso_phase == "Neutral") |> summarise(gap = 100 * (sum(yield * area_ha) / sum(exp_yield * area_ha) - 1), .by = quarter)
cat("Neutral-year yield gap vs expected, area-weighted % (should be near 0):", paste0("Q", nt_gap$quarter, " ", round(nt_gap$gap, 2), collapse = ", "), "\n")
split <- function(d) d |>
  summarise(quarters = paste0(year, " Q", quarter, collapse = ", "), actual_t = sum(production_t), expected_t = sum(expected_t),
            area_ha = sum(area_ha), exp_area_ha = sum(exp_area_ha), .by = event_id) |>
  mutate(loss_pct = 100 * (actual_t / expected_t - 1), area_pct = 100 * (area_ha / exp_area_ha - 1),
         yield_pct = 100 * ((actual_t / area_ha) / (expected_t / exp_area_ha) - 1),
         log_total = log(actual_t / expected_t), log_area = log(area_ha / exp_area_ha),
         log_yield = log((actual_t / area_ha) / (expected_t / exp_area_ha)),
         bigger = if_else(abs(log_area) > abs(log_yield), "area", "yield"))
nat <- split(filter(natq, !is.na(event_id), quarter <= 2))
cat("\nNational loss per event, Q1-Q2 El Nino quarters, split into area harvested and yield (bigger = channel with the larger change):\n")
print(nat |> select(event_id, quarters, loss_pct, area_pct, yield_pct, bigger) |>
        mutate(across(c(loss_pct, area_pct, yield_pct), \(x) round(x, 2))) |> as.data.frame(), row.names = FALSE)
cat("Events with a loss:", sum(nat$loss_pct < 0), "| area the bigger channel in", sum(nat$loss_pct < 0 & nat$bigger == "area"), "of them\n")
cat(sprintf("Across all events: area %.2f%%, yield %.2f%%, total %.2f%%\n",
            100 * (sum(nat$area_ha) / sum(nat$exp_area_ha) - 1),
            100 * ((sum(nat$actual_t) / sum(nat$area_ha)) / (sum(nat$expected_t) / sum(nat$exp_area_ha)) - 1),
            100 * (sum(nat$actual_t) / sum(nat$expected_t) - 1)))

# 2015 Q2 is El Nino by D25 (oni_lag 0.685) but comes before the damage. Reported, not tuned.
n15 <- split(filter(natq, event_id == "2015-16", quarter <= 2, !(year == 2015 & quarter == 2)))
cat(sprintf("\n2015-16 national loss: %.2f%% with 2015 Q2, %.2f%% without | 2015 Q2 alone: %+.2f%%\n",
            nat$loss_pct[nat$event_id == "2015-16"], n15$loss_pct,
            with(filter(natq, year == 2015, quarter == 2), 100 * (production_t / expected_t - 1))))
cat("2015-16 Layer 2 median loss_pct:", round(median(layer2$loss_pct[layer2$event_id == "2015-16"]), 2), "\n")

layer2 <- layer2 |>
  select(province, region, ecosystem, event_id, n_quarters, expected_t, actual_t, loss_t, loss_pct, oni_peak, less_certain,
         irrigated_share, high_risk, share_max_year, start_year) |>
  arrange(province, ecosystem, event_id)
cat("\nMissing values per written column:\n")
print(colSums(is.na(select(layer2, -share_max_year, -start_year))))

# Independent leakage check: the first calendar year of each event comes straight from Layer 1's event rows,
# and 2023-24's share is recomputed from 2020-22 only.
ev_first <- l1 |> filter(!is.na(event_id)) |> summarise(ev_first_year = min(year), .by = event_id)
chk <- layer2 |> filter(event_id != "1987-88") |> left_join(ev_first, by = "event_id")
s23 <- l1 |> filter(year %in% 2020:2022) |>
  summarise(s = sum(area_ha[ecosystem == "irrigated"]) / sum(area_ha), .by = c(province, year)) |>
  summarise(s = mean(s), .by = province)
c23 <- layer2 |> filter(event_id == "2023-24") |> left_join(s23, by = "province")

stopifnot(
  !anyNA(chk$share_max_year), all(chk$share_max_year < chk$ev_first_year),
  isTRUE(all.equal(c23$irrigated_share, c23$s)),
  all(is.finite(natq$exp_yield) & natq$exp_yield > 0), isTRUE(all.equal(natq$exp_area_ha * natq$exp_yield, natq$expected_t)),
  all(abs(nt_gap$gap) < 2),
  anyDuplicated(layer2[key]) == 0, nrow(layer2) == sum(keep),
  all(layer2$expected_t >= 500 * layer2$n_quarters),
  all(layer2$n_quarters <= ev$n_dry_quarters[match(layer2$event_id, ev$event_id)]),
  # tonnes add up: kept + dropped groups = every Q1-Q2 El Nino row in Layer 1
  isTRUE(all.equal(sum(grp$loss_t), sum(dry$production_t - dry$expected_t))),
  isTRUE(all.equal(sum(nat$actual_t - nat$expected_t), sum(dry$production_t - dry$expected_t))),
  identical(is.na(layer2$irrigated_share), layer2$event_id == "1987-88"),
  all(between(layer2$irrigated_share, 0, 1), na.rm = TRUE),
  !anyNA(layer2$loss_pct), !anyNA(layer2$oni_peak))
cat("CHECKS PASSED: no repeated province x ecosystem x event, expected >= 500 t per quarter, tonnes add up to Layer 1,",
    "irrigated_share uses only years before each event's first year (blank only for 1987-88, 2023-24 recomputed),",
    "expected area x expected yield = expected tonnes, neutral yield gap within 2%\n")

write_csv(select(layer2, -share_max_year, -start_year), "data/processed/layer2.csv")
cat("Wrote data/processed/layer2.csv:", nrow(layer2), "rows x", ncol(layer2) - 2, "columns\n")
