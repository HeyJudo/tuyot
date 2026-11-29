# 2.2 Clean PSA palay production and harvested area (OSEMN: Scrub).
suppressPackageStartupMessages(library(tidyverse))
options(width = 120)

quarter_key <- c("year", "quarter", "ecosystem")
raw_key <- c("geo_code", quarter_key)
parent_key <- c("province", quarter_key)
measures <- c("production_t", "area_ha")
years <- 1987:2025
quarters_per_series <- length(years) * 4

row_counts <- function(label, before, after) {
  cat(label, "rows:", before, "->", after, "\n")
}

read_psa <- function(path) {
  raw <- read_csv(path, col_types = cols(.default = "c"), na = character())
  parsed <- raw |>
    transmute(across(c(geo_code, year, quarter), as.integer), geolocation,
              ecosystem = str_to_lower(str_remove(ecosystem, " Palay$")),
              value = as.double(na_if(value, "..")))
  scoped <- parsed |> filter(year %in% years)
  cat("\n", path, "\n", sep = "")
  row_counts("D20 year filter", nrow(parsed), nrow(scoped))
  cat("NA counts:\n")
  print(colSums(is.na(parsed)))
  stopifnot(
    !anyNA(parsed[c(raw_key, "geolocation")]),
    !anyDuplicated(scoped[raw_key]),
    all(scoped$quarter %in% 1:4),
    all(scoped$ecosystem %in% c("irrigated", "rainfed")),
    all(table(scoped$geo_code) == quarters_per_series * 2),
    all(is.na(parsed$value) == (raw$value == "..")),
    all(is.finite(parsed$value[!is.na(parsed$value)])),
    all(parsed$value >= 0, na.rm = TRUE)
  )
  scoped
}

production <- read_psa("data/raw/psa_production.csv") |> rename(production_t = value)
area <- read_psa("data/raw/psa_area.csv") |> rename(area_ha = value)
raw <- full_join(production, area, by = c(raw_key, "geolocation"), relationship = "one-to-one")
row_counts("Production + area join", paste(nrow(production), "+", nrow(area)), nrow(raw))
stopifnot(nrow(raw) == nrow(production), nrow(raw) == nrow(area))

crosswalk <- read_csv("data/processed/province_crosswalk.csv", show_col_types = FALSE)
psa <- crosswalk |> filter(source == "psa") |> transmute(geo_code = as.integer(code), parent, region, rule)
row_counts("Crosswalk PSA filter", nrow(crosswalk), nrow(psa))
cat("PSA crosswalk NA counts (parent and region are blank for the all-missing rows):\n")
print(colSums(is.na(psa)))
stopifnot(!anyNA(psa[c("geo_code", "rule")]), !anyDuplicated(psa$geo_code))

# PSA's region headers have two leading dots. Each header applies until the next one.
geo <- raw |> distinct(geo_code, geolocation) |> arrange(geo_code) |>
  mutate(level = nchar(str_extract(geolocation, "^\\.*")),
         region_code = if_else(level == 2, geo_code, NA_integer_)) |>
  fill(region_code)
row_counts("Geolocation lookup", nrow(raw), nrow(geo))
barmm <- psa |> filter(rule == "barmm_residual_2023")
row_counts("BARMM crosswalk rule filter", nrow(psa), nrow(barmm))
stopifnot(!anyDuplicated(geo$geo_code), nrow(barmm) == 1, barmm$geo_code == 102,
          setequal(psa$geo_code, c(geo$geo_code[geo$level == 4], barmm$geo_code)))
barmm_codes <- geo$geo_code[which(geo$region_code == barmm$geo_code)]

mapped <- inner_join(raw, psa, by = "geo_code", relationship = "many-to-one", unmatched = c("drop", "error"))
row_counts("Geolocation join (provinces, cities and BARMM total)", paste(nrow(raw), "+", nrow(psa)), nrow(mapped))
stopifnot(all(is.na(as.matrix(mapped[mapped$rule == "drop_all_na", measures]))))
active <- mapped |> filter(rule != "drop_all_na")
row_counts("D42b all-missing geolocation filter", nrow(mapped), nrow(active))
stopifnot(!anyNA(active[c("parent", "region")]))

nir_parents <- psa$parent[psa$rule == "nir_2024"]
# Pre-split numeric zeros already contribute zero. Only code 105 needs its NA replaced.
active <- active |>
  mutate(inactive_nir = (rule == "nir_2024" & year < 2024) |
           (parent %in% nir_parents & rule != "nir_2024" & year >= 2024),
         across(all_of(measures), ~ case_when(
           inactive_nir ~ 0,
           geo_code == 105 & year < 2024 & is.na(.x) ~ 0,
           .default = .x
         )))

# D42d: use PSA's reporting region, since the crosswalk assigns the residual to Cotabato.
barmm_rows <- active |> filter(geo_code %in% barmm_codes, year >= 2023)
row_counts("BARMM 2023 onward filter", nrow(active), nrow(barmm_rows))
residual <- barmm_rows |>
  summarise(across(all_of(measures), ~ .x[geo_code == barmm$geo_code] -
                     sum(.x[geo_code != barmm$geo_code])), .by = all_of(quarter_key)) |>
  mutate(parent = barmm$parent, region = barmm$region)
row_counts("BARMM quarter-by-ecosystem residual", nrow(barmm_rows), nrow(residual))
stopifnot(nrow(residual) == sum(years >= 2023) * 4 * 2)
annual_residual <- residual |> summarise(across(all_of(measures), sum), .by = year) |> arrange(year)
row_counts("BARMM annual residual", nrow(residual), nrow(annual_residual))
print(as.data.frame(annual_residual), row.names = FALSE)

parts <- active |> filter(rule != "barmm_residual_2023") |>
  select(parent, region, all_of(quarter_key), all_of(measures))
row_counts("BARMM region total filter", nrow(active), nrow(parts))
components <- bind_rows(list(province = parts, residual = residual), .id = "part")
row_counts("Add BARMM residual", paste(nrow(parts), "+", nrow(residual)), nrow(components))
cotabato <- components |> filter(parent == barmm$parent, year >= 2021)
row_counts("Cotabato 2021 onward filter", nrow(components), nrow(cotabato))
comparison <- cotabato |>
  summarise(without_residual_t = sum(production_t[part == "province"]),
            with_residual_t = sum(production_t), .by = year) |> arrange(year)
row_counts("Cotabato annual production", nrow(cotabato), nrow(comparison))
print(as.data.frame(comparison), row.names = FALSE, digits = 11)

parents <- components |>
  summarise(across(all_of(measures), sum), .by = c(parent, region, all_of(quarter_key))) |>
  rename(province = parent)
row_counts("Sum to 1987 parent provinces", nrow(components), nrow(parents))
missing <- parents |> filter(if_any(all_of(measures), is.na))
row_counts("Parent-quarter-ecosystem filter for NA production or area", nrow(parents), nrow(missing))
if (nrow(missing) > 0) print(as.data.frame(missing), row.names = FALSE)

# D42e: check all parents before D23. Allow 0.03 tonne or hectare for rounding.
tolerance <- 0.03
national <- raw |> filter(geo_code == 0) |> select(all_of(c(quarter_key, measures)))
row_counts("National total filter", nrow(raw), nrow(national))
parent_totals <- parents |> summarise(across(all_of(measures), sum), .by = all_of(quarter_key))
row_counts("Sum parents to national totals", nrow(parents), nrow(parent_totals))
reconciled <- full_join(parent_totals, national, by = quarter_key,
                        suffix = c("_parents", "_psa"), relationship = "one-to-one")
row_counts("National totals join", paste(nrow(parent_totals), "+", nrow(national)), nrow(reconciled))
prod_diff <- abs(reconciled$production_t_parents - reconciled$production_t_psa)
area_diff <- abs(reconciled$area_ha_parents - reconciled$area_ha_psa)
cat("National check:", nrow(reconciled), "quarter-ecosystem totals per measure,",
    "tolerance", tolerance, "t or ha,",
    "maximum differences", format(max(prod_diff), digits = 3), "t and",
    format(max(area_diff), digits = 3), "ha\n")
stopifnot(nrow(reconciled) == quarters_per_series * 2,
          all(prod_diff <= tolerance), all(area_diff <= tolerance))

parents <- parents |>
  mutate(yield_t_ha = if_else(area_ha > 0, production_t / area_ha, NA_real_))
stopifnot(!anyDuplicated(parents[parent_key]), !anyNA(parents[c(parent_key, "region")]),
          all(as.matrix(parents[c(measures, "yield_t_ha")]) >= 0, na.rm = TRUE))

# D23 per province x quarter x ecosystem over its 39 years (D52), the unit of the expected-harvest fit (D24).
# A whole-year median would drop big rainfed series that harvest only in Q3-Q4 (half their quarters are 0).
# Missing is counted on production, the measure used for loss (D22).
series_key <- c("province", "quarter", "ecosystem")
series <- parents |>
  summarise(years = n(), median_quarterly_t = median(production_t, na.rm = TRUE),
            pct_na_quarters = 100 * mean(is.na(production_t)), .by = all_of(series_key))
row_counts("Province-quarter-ecosystem series summary", nrow(parents), nrow(series))
stopifnot(all(series$years == length(years)))
dropped <- series |>
  mutate(small = !is.na(median_quarterly_t) & median_quarterly_t < 500,
         sparse = pct_na_quarters > 10) |>
  filter(small | sparse) |>
  mutate(reason = case_when(
    small & sparse ~ "Median production < 500 t and > 10% missing quarters",
    small ~ "Median production < 500 t",
    sparse ~ "> 10% missing quarters"
  )) |>
  select(all_of(series_key), median_quarterly_t, pct_na_quarters, reason) |>
  arrange(province, ecosystem, quarter)
row_counts("D23 dropped series filter", nrow(series), nrow(dropped))
print(as.data.frame(dropped), row.names = FALSE)
clean <- anti_join(parents, dropped, by = series_key) |>
  select(province, region, all_of(quarter_key), all_of(measures), yield_t_ha) |>
  arrange(province, year, quarter, ecosystem)
row_counts("D23 exclude dropped series", nrow(parents), nrow(clean))
cat("Share of 1987-2025 production kept:",
    round(100 * sum(clean$production_t) / sum(parents$production_t), 2), "%\n")
cat("Kept series by ecosystem and quarter:\n")
print(table(distinct(clean, province, quarter, ecosystem)[c("ecosystem", "quarter")]))
cat("Clean PSA NA counts:\n")
print(colSums(is.na(clean)))

kept <- count(clean, province, quarter, ecosystem)
has_yield <- !is.na(clean$area_ha) & clean$area_ha > 0 & !is.na(clean$production_t)
stopifnot(nrow(kept) == nrow(series) - nrow(dropped), all(kept$n == length(years)),
          all(is.na(clean$yield_t_ha) == !has_yield),
          all(clean$yield_t_ha[has_yield] == clean$production_t[has_yield] / clean$area_ha[has_yield]))
cat("CHECKS PASSED: national totals, 0 duplicate keys, 0 negatives,",
    nrow(kept), "kept province-quarter-ecosystem series with", length(years), "years each, and yield\n")

write_csv(clean, "data/processed/psa_clean.csv")
write_csv(dropped, "data/processed/dropped_series.csv")
cat("Wrote", nrow(clean), "rows to data/processed/psa_clean.csv and",
    nrow(dropped), "rows to data/processed/dropped_series.csv\n")
