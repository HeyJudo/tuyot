# 6.6 Satellite check (D59). NOAA STAR Vegetation Health Index (VHI, 0-100, low = stressed), rice pixels only, weekly by
# province, 1987-2025. A check only, never a model input: VHI is observed during the event (D07 logic).
# Steps: download 82 province files -> map to 1987 parents -> quarterly mean -> anomaly vs the 1991-2020 province-quarter
# mean -> compare with Layer 2 event losses (within each event) and with the 6.5 typical losses (across provinces).
suppressPackageStartupMessages({ library(tidyverse); library(httr) })
options(width = 160)

# ---- Obtain: one file per NOAA province ID, cached in data/raw/vhi/ ----
force <- FALSE
raw_dir <- "data/raw/vhi"
dir.create(raw_dir, recursive = TRUE, showWarnings = FALSE)
url <- paste0("https://www.star.nesdis.noaa.gov/smcd/emb/vci/VH/get_TS_admin.php?provinceID=%d&country=PHL",
              "&yearlyTag=Weekly&type=Mean&TagCropland=RICE&year1=1987&year2=2025")
ids <- 1:82                                            # NOAA's Philippine province IDs (83+ return no province name)
for (i in ids) {
  path <- file.path(raw_dir, sprintf("p%02d.txt", i))
  if (force || !file.exists(path)) {
    staged <- tempfile(tmpdir = raw_dir)
    stop_for_status(GET(sprintf(url, i), write_disk(staged), timeout(120)))
    stopifnot(file.size(staged) > 0, file.rename(staged, path))
  }
}
cat("Raw VHI files:", length(list.files(raw_dir, "^p\\d+\\.txt$")), "\n")

read_vhi <- function(i) {
  t <- readLines(file.path(raw_dir, sprintf("p%02d.txt", i)), warn = FALSE)
  name <- str_match(t[1], "Province= *\\d+: *([^,]+),")[, 2]
  rows <- grep("^\\d{4}, *\\d+,", gsub("<[^>]+>", "", t), value = TRUE)
  read_csv(I(rows), col_names = c("year", "week", "smn", "smt", "vci", "tci", "vhi", "x"), show_col_types = FALSE) |>
    transmute(id = i, vhi_name = name, year, week, vhi)
}
v_raw <- map_dfr(ids, read_vhi)
cat("Weekly rows:", nrow(v_raw), "| provinces:", n_distinct(v_raw$vhi_name), "| years", paste(range(v_raw$year), collapse = "-"),
    "| missing names:", sum(is.na(v_raw$vhi_name)), "\n")
stopifnot(!anyNA(v_raw$vhi_name), n_distinct(v_raw$vhi_name) == length(ids), !anyDuplicated(v_raw[c("id", "year", "week")]))
v <- filter(v_raw, !is.na(vhi), vhi >= 0, vhi <= 100)   # NOAA codes no data as -1
cat("Rows before and after dropping no-data weeks (VHI outside 0-100):", nrow(v_raw), "->", nrow(v), "\n")

# ---- Scrub: map NOAA's province polygons to the 1987 parents (D42 crosswalk) ----
cw <- read_csv("data/processed/province_crosswalk.csv", show_col_types = FALSE) |>
  filter(source == "boundary", !is.na(parent)) |> distinct(name, parent)
alias <- c("compostela valley" = "davao de oro", "north cotabato" = "cotabato",         # NOAA uses older names
           "maguindanao" = "maguindanao del norte", "shariff kabunsuan" = "maguindanao del norte")
n_before <- nrow(v)
v <- v |> mutate(name = tolower(vhi_name), name = coalesce(alias[name], name)) |>
  left_join(cw, by = "name", relationship = "many-to-one")
cat("Rows before and after crosswalk join:", n_before, "->", nrow(v), "| unmatched NOAA provinces (dropped):",
    paste(unique(v$vhi_name[is.na(v$parent)]), collapse = ", "), "\n")
stopifnot(nrow(v) == n_before, all(unique(v$vhi_name[is.na(v$parent)]) %in% "Metropolitan Manila"))   # NCR is out of scope (D42)
v <- filter(v, !is.na(parent))
cat("Rows after dropping unmatched:", nrow(v), "\n")

# Quarter = 13-week blocks (week 53 goes to Q4). Each NOAA province is averaged per quarter first, then a parent with
# split children (e.g. Davao del Norte + Davao de Oro) gets the plain mean of its children.
# ponytail: unweighted child mean, weight by child rice area if a split province matters
child <- v |> mutate(quarter = pmin(4L, (week - 1L) %/% 13L + 1L)) |>
  summarise(vhi = mean(vhi), n_weeks = n(), .by = c(parent, vhi_name, year, quarter))
q <- child |> summarise(vhi = mean(vhi), n_weeks = min(n_weeks), n_children = n(), .by = c(parent, year, quarter)) |>
  rename(province = parent) |>
  mutate(vhi_anom = vhi - mean(vhi[year >= 1991 & year <= 2020]), .by = c(province, quarter)) |>
  arrange(province, year, quarter)
cat("Child-quarter rows:", nrow(child), "-> parent-quarter rows:", nrow(q), "| parents:", n_distinct(q$province),
    "| missing vhi_anom:", sum(is.na(q$vhi_anom)), "\n")
gaps <- expand_grid(year = 1987:2025, quarter = 1:4) |> anti_join(distinct(q, year, quarter), by = c("year", "quarter"))
part <- q |> filter(n_weeks < 10) |> count(year, quarter, name = "provinces")
cat("Quarters with no VHI anywhere:", paste(gaps$year, gaps$quarter, sep = " Q", collapse = ", "),
    "| quarters with < 10 of 13 weeks:", paste(part$year, part$quarter, sep = " Q", collapse = ", "), "\n")
stopifnot(!anyDuplicated(q[c("province", "year", "quarter")]), !anyNA(q$vhi_anom), all(q$vhi >= 0 & q$vhi <= 100))
write_csv(q, "data/processed/vhi_quarterly.csv")
cat("Wrote data/processed/vhi_quarterly.csv\n")

# ---- Explore: VHI over the exact Layer 1 quarters behind each Layer 2 loss (D57) ----
key <- c("province", "ecosystem", "event_id")
l1 <- read_csv("data/processed/layer1.csv", show_col_types = FALSE)
l2 <- read_csv("data/processed/layer2.csv", show_col_types = FALSE) |> filter(event_id != "1987-88")   # same 11 events as 6.5 (D66)
rows <- l1 |> filter(!is.na(event_id), quarter <= 2) |> semi_join(l2, by = key) |> select(all_of(key), year, quarter)
cat("Layer 1 quarters behind the", nrow(l2), "Layer 2 losses:", nrow(rows), "\n")
stopifnot(identical(count(rows, across(all_of(key)), name = "n_quarters") |> arrange(across(all_of(key))),
                    l2 |> select(all_of(key), n_quarters) |> mutate(n_quarters = as.integer(n_quarters)) |> arrange(across(all_of(key)))))
# Sensitivity: the crop harvested in Q1-Q2 grew one quarter earlier (Q1 -> previous Q4, Q2 -> Q1).
lag_q <- function(d) d |> mutate(t = year * 4 + quarter - 2, year = t %/% 4, quarter = t %% 4 + 1) |> select(-t)
vhi_at <- function(r) r |>
  left_join(select(q, province, year, quarter, vhi_anom), by = c("province", "year", "quarter"), relationship = "many-to-one") |>
  summarise(vhi = if (all(is.na(vhi_anom))) NA_real_ else mean(vhi_anom, na.rm = TRUE),
            q_req = n(), q_used = sum(!is.na(vhi_anom)), .by = all_of(key))
main <- vhi_at(rows)
lag <- vhi_at(lag_q(rows))
cat("Quarters requested -> used: main", sum(main$q_req), "->", sum(main$q_used), "| lag", sum(lag$q_req), "->", sum(lag$q_used), "\n")
cat("Lag rows with a partial window (dropped from lag r):", sum(lag$q_used > 0 & lag$q_used < lag$q_req), "in events",
    paste(unique(lag$event_id[lag$q_used > 0 & lag$q_used < lag$q_req]), collapse = ", "), "\n")
d <- l2 |> select(all_of(key), region, loss_pct) |>
  left_join(select(main, all_of(key), vhi_anom = vhi), by = key, relationship = "one-to-one") |>
  left_join(lag |> transmute(across(all_of(key)), vhi_anom_lag = if_else(q_used == q_req, vhi, NA_real_)),
            by = key, relationship = "one-to-one")
cat("Missing per key column:", paste(c(key, "loss_pct", "vhi_anom", "vhi_anom_lag"),
                                    colSums(is.na(d[c(key, "loss_pct", "vhi_anom", "vhi_anom_lag")])), sep = "=", collapse = " "), "\n")
cat("Provinces with no VHI (dropped):", paste(unique(d$province[is.na(d$vhi_anom)]), collapse = ", "), "\n")
d <- filter(d, !is.na(vhi_anom))
cov <- d |> count(ecosystem, event_id) |> left_join(count(l2, ecosystem, event_id, name = "n_l2"), by = c("ecosystem", "event_id"))
cat("Layer 2 rows:", nrow(l2), "-> with VHI:", nrow(d), "| provinces with VHI:", n_distinct(d$province), "of",
    n_distinct(l2$province), "| lowest event x ecosystem coverage:", sprintf("%.1f%%", 100 * min(cov$n / cov$n_l2)), "\n")
stopifnot(n_distinct(d$province) >= 65, nrow(cov) == nrow(distinct(l2, ecosystem, event_id)), all(cov$n >= 0.95 * cov$n_l2))

# ---- Within-event check: in the same El Nino, do provinces with lower VHI lose more? ----
# The unit is the event (11 per farm type): one rank r per event, then the mean and the count of positive events.
spear <- function(x, y, ok = TRUE) cor(x[ok], y[ok], method = "spearman")
per_event <- d |> summarise(n = n(), r = spear(vhi_anom, loss_pct), r_lag = spear(vhi_anom_lag, loss_pct, !is.na(vhi_anom_lag)),
                            .by = c(ecosystem, event_id)) |> arrange(ecosystem, event_id)
cat("\nWithin-event rank r (VHI anomaly vs loss_pct), per event (lag NA = window incomplete):\n")
print(per_event |> mutate(across(starts_with("r"), \(x) round(x, 2))) |>
        pivot_wider(names_from = ecosystem, values_from = c(n, r, r_lag)), n = Inf)
within <- per_event |>
  summarise(events = n(), mean_r = mean(r), events_r_pos = sum(r > 0),
            lag_events = sum(!is.na(r_lag)), mean_r_lag = mean(r_lag, na.rm = TRUE), lag_r_pos = sum(r_lag > 0, na.rm = TRUE),
            .by = ecosystem) |>
  mutate(sign_test_p = map2_dbl(events_r_pos, events, \(k, n) binom.test(k, n, 0.5)$p.value))
cat("\nWithin-event summary by ecosystem (sign test p assumes events are independent):\n")
print(within |> mutate(across(where(is.double), \(x) round(x, 3))), width = Inf)

# ---- Map check: does the 6.5 typical loss line up with the typical VHI anomaly? ----
# Typical VHI = mean over the same province x farm type's loss events (rainfed records span fewer events).
typ_vhi <- d |> summarise(typical_vhi = mean(vhi_anom), n_vhi_events = n(), .by = c(province, ecosystem))
tl <- read_csv("data/processed/province_typical_loss.csv", show_col_types = FALSE)
m <- tl |> inner_join(typ_vhi, by = c("province", "ecosystem"), relationship = "one-to-one")
cat("\n6.5 rows:", nrow(tl), "-> with VHI:", nrow(m), "| missing typical_vhi:", sum(is.na(m$typical_vhi)), "\n")
stopifnot(nrow(m) >= 0.95 * nrow(tl), !anyNA(m$typical_vhi), all(m$n_vhi_events == m$n_events))
reg <- m |> summarise(vhi = mean(typical_vhi), region_pct = first(region_pct), .by = c(ecosystem, region))
wr <- m |> mutate(v = typical_vhi - mean(typical_vhi), l = typical_pct - mean(typical_pct), .by = c(ecosystem, region))
rank_r <- m |> summarise(provinces = n(), r_typical = spear(typical_vhi, typical_pct), r_raw = spear(typical_vhi, raw_mean),
                         .by = ecosystem) |>
  left_join(reg |> summarise(regions = n(), r_region = spear(vhi, region_pct), .by = ecosystem), by = "ecosystem") |>
  left_join(wr |> summarise(r_within_region = spear(v, l), .by = ecosystem), by = "ecosystem")
cat("Rank r, typical VHI anomaly vs 6.5 typical loss (province, raw mean, region level, province after removing region means):\n")
print(rank_r |> mutate(across(where(is.double), \(x) round(x, 3))), width = Inf)
cat("\nTypical VHI anomaly by 6.5 tier (mean, provinces):\n")
print(m |> summarise(provinces = n(), mean_vhi = round(mean(typical_vhi), 2), .by = c(ecosystem, tier)) |> arrange(ecosystem, mean_vhi))
cat("\nLikely-high provinces and their VHI rank within the farm type (1 = most stressed):\n")
print(m |> mutate(vhi_rank = rank(typical_vhi), of = n(), .by = ecosystem) |> filter(tier == "likely high") |>
        transmute(ecosystem, province, typical_pct = round(typical_pct, 1), typical_vhi = round(typical_vhi, 2), vhi_rank, of) |>
        arrange(ecosystem, typical_pct), n = Inf)
