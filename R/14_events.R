# 4.1 Event list (OSEMN: Scrub). An El Nino event is a run of back-to-back El Nino quarters (D29). Strength
# oni_peak = highest 3-month ONI season among the months that feed the run through the 2-quarter lag (D25, D49):
# for a run from quarter s to quarter e, the seasons centered in quarters s-2 .. e-1. Checked against NOAA's own
# episode rule (ONI >= 0.5 for 5+ overlapping seasons) on the same file. Fills event_id in layer1.csv.
library(tidyverse)
options(width = 160)

seasons <- c("DJF", "JFM", "FMA", "MAM", "AMJ", "MJJ", "JJA", "JAS", "ASO", "SON", "OND", "NDJ")
oni <- read.table("data/raw/oni.ascii.txt", header = TRUE,
                  colClasses = c("character", "integer", "numeric", "numeric")) |>
  as_tibble() |>
  transmute(season = paste(SEAS, YR), year = YR, month = match(SEAS, seasons), oni = ANOM,
            qi = year * 4L + (month - 1L) %/% 3L)                    # running quarter index, same as 09
q <- read_csv("data/processed/oni_quarterly.csv", show_col_types = FALSE) |>
  mutate(qi = year * 4L + quarter - 1L, en = enso_phase == "El Nino")
cat("Monthly ONI seasons:", nrow(oni), "| quarters 1987-2025:", nrow(q), "| El Nino quarters:", sum(q$en), "\n")

# Runs: a new run starts at an El Nino quarter whose previous quarter is not El Nino.
q <- q |> arrange(qi) |> mutate(run = if_else(en, cumsum(en & !lag(en, default = FALSE)), NA_integer_))
qlab <- \(i) paste0(i %/% 4L, " Q", i %% 4L + 1L)
enso_year <- \(y, m) if_else(m >= 7, paste0(y, "-", substr(y + 1, 3, 4)), paste0(y - 1, "-", substr(y, 3, 4)))

events <- q |> filter(en) |>
  summarise(start_qi = min(qi), end_qi = max(qi), n_quarters = n(), n_dry_quarters = sum(quarter <= 2),
            last_dry_year = if (any(quarter <= 2)) max(year[quarter <= 2]) else NA_real_, oni_lag_peak = max(oni_lag), .by = run) |>
  mutate(peak_row = map2_int(start_qi, end_qi, \(s, e) {
    w <- which(oni$qi >= s - 2L & oni$qi <= e - 1L)
    w[which.max(oni$oni[w])]                                          # first season if tied
  }))
pk <- oni[events$peak_row, ]
events <- events |>
  mutate(event_id = enso_year(pk$year, pk$month), oni_peak = pk$oni, peak_season = pk$season,
         start = qlab(start_qi), end = qlab(end_qi),
         # Less certain when the Q1-Q2 loss quarters (D57) fall before 1998: 1987-88 sits on the flat-edge
         # baseline (D54), 1991-92 and 1994-95 lose in 1992 and 1995, right beside the 1994 calendar shift (D55).
         # 1997-98 loses in 1998, 4 years after the shift, with no flat-edge rows. No Q1-Q2 quarter = no loss row.
         less_certain = !is.na(last_dry_year) & last_dry_year < 1998,
         certainty_note = case_when(is.na(last_dry_year) ~ "no Q1-Q2 harvest quarter, no loss row (D57)",
                                    last_dry_year <= 1989 ~ "flat-edge baseline 1987-89 (D54)",
                                    last_dry_year < 1998 ~ "near the 1994 harvest-calendar shift (D55)",
                                    .default = ""))

# NOAA's episode rule on the same file: 5+ back-to-back seasons at ONI >= 0.5.
r <- rle(oni$oni >= 0.5)
noaa <- tibble(to_row = cumsum(r$lengths), len = r$lengths, hot = r$values) |>
  mutate(from_row = to_row - len + 1L) |> filter(hot, len >= 5) |>
  mutate(noaa_from = oni$season[from_row], noaa_to = oni$season[to_row],
         noaa_peak = map2_dbl(from_row, to_row, \(a, b) max(oni$oni[a:b])),
         from_qi = oni$qi[from_row], to_qi = oni$qi[to_row])
cat("NOAA-rule episodes in the whole file:", nrow(noaa), "\n")

# Match: the NOAA episode that contains our peak season.
events$noaa_match <- map_int(events$peak_row, \(p) { m <- which(noaa$from_row <= p & noaa$to_row >= p); if (length(m)) m else NA_integer_ })
events <- events |> mutate(noaa_from = noaa$noaa_from[noaa_match], noaa_to = noaa$noaa_to[noaa_match],
                           noaa_peak = noaa$noaa_peak[noaa_match])
in_win <- which(noaa$to_qi >= 1987 * 4L - 2L & noaa$from_qi <= 2025 * 4L + 3L - 1L)   # can feed 1987-2025 harvests
unmatched <- setdiff(in_win, events$noaa_match)
cat("NOAA-rule episodes that can feed 1987-2025 harvests:", length(in_win), "| not matched to a run:",
    if (length(unmatched)) paste(noaa$noaa_from[unmatched], collapse = ", ") else "none",
    "| after 2025 (outside harvest data):", paste(noaa$noaa_from[noaa$from_qi > 2025 * 4L + 2L], collapse = ", "), "\n")

out <- events |>
  transmute(event_id, start, end, n_quarters, n_dry_quarters, oni_peak, peak_season, oni_lag_peak = round(oni_lag_peak, 4),
            less_certain, certainty_note, noaa_from, noaa_to, noaa_peak)
cat("\nEvents (", nrow(out), "):\n", sep = "")
print(as.data.frame(out), row.names = FALSE)

# event_id into Layer 1.
# Read as text so every other column is written back byte-identical (parsing doubles and writing them again
# changes the last digits).
layer1 <- read_csv("data/processed/layer1.csv", col_types = cols(.default = col_character()))
n0 <- nrow(layer1)
ids <- q |> filter(en) |> left_join(select(events, run, event_id), by = "run") |>
  transmute(year = as.character(year), quarter = as.character(quarter), event_id)
layer1 <- layer1 |> select(-event_id) |> left_join(ids, by = c("year", "quarter")) |> relocate(event_id, .after = enso_phase)
cat("\nlayer1 rows before and after event_id join:", n0, "->", nrow(layer1), "| missing event_id:", sum(is.na(layer1$event_id)),
    "| El Nino rows:", sum(layer1$enso_phase == "El Nino"), "\n")
cat("Layer 1 rows per event:\n")
print(table(layer1$event_id))

stopifnot(
  nrow(out) == 12, anyDuplicated(out$event_id) == 0, "2023-24" %in% out$event_id,
  all(diff(q$qi) == 1L), all(events$end_qi - events$start_qi + 1L == events$n_quarters),   # runs have no gaps
  all(!is.na(events$noaa_match)), anyDuplicated(events$noaa_match) == 0,
  setequal(events$noaa_match, in_win),                               # every in-window NOAA episode is one run
  isTRUE(all.equal(out$oni_peak, out$noaa_peak)),                    # same peak as NOAA's rule
  all(out$oni_peak >= out$oni_lag_peak),                             # a 3-month peak beats a 6-month average
  nrow(layer1) == n0, identical(!is.na(layer1$event_id), layer1$enso_phase == "El Nino"),
  out$event_id[out$oni_peak == max(out$oni_peak)] == "2015-16", abs(max(out$oni_peak) - 2.59) < 1e-9)
cat("CHECKS PASSED: 12 events with unique ids, 2023-24 present, every El Nino quarter in exactly one event,",
    "each event matches one NOAA-rule episode with the same peak, event_id filled exactly on El Nino rows\n")

write_csv(out, "data/processed/events.csv")
write_csv(layer1, "data/processed/layer1.csv")
cat("Wrote data/processed/events.csv:", nrow(out), "rows | rewrote layer1.csv:", nrow(layer1), "rows x", ncol(layer1), "columns\n")
