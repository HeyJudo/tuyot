# 2.4 Province rainfall (OSEMN: Scrub, ETL). Dissolves boundaries to the 73 parents (D12, D48),
# averages CHIRPS over each parent by area overlap (D26), then builds quarterly rain, % anomaly and z (D46).
library(tidyverse)
library(sf)
library(terra)
options(width = 160)

# ---- 1. Dissolve the 88 boundary shapes to 73 parents, using the crosswalk only ----
xw <- read_csv("data/processed/province_crosswalk.csv", show_col_types = FALSE) |>
  filter(source == "boundary")
cat("Crosswalk boundary rows:", nrow(xw), "| NCR rows (parent NA, out of scope):", sum(is.na(xw$parent)), "\n")

shapes <- list.files("data/raw/boundaries", pattern = "\\.json$", full.names = TRUE) |>
  map(\(f) st_read(f, quiet = TRUE)["adm2_psgc"]) |>
  bind_rows() |>
  mutate(code = as.integer(adm2_psgc))
cat("Shapes read:", nrow(shapes), "\n")

shapes <- shapes |> inner_join(xw, by = "code") |> filter(!is.na(parent))
cat("Shapes after crosswalk join and dropping NCR:", nrow(shapes), "\n")

prov <- shapes |>
  st_make_valid() |>                                   # fix bad rings before the union
  group_by(province = parent, region) |>
  summarise(.groups = "drop") |>                       # summarise on sf = union of the geometries
  st_make_valid()
cat("Dissolved features:", nrow(prov), "| invalid geometries:", sum(!st_is_valid(prov)), "\n")
stopifnot(nrow(prov) == 73, !anyDuplicated(prov$province), all(st_is_valid(prov)))

dir.create("data/processed", showWarnings = FALSE)
geo_file <- "data/processed/boundaries_1987.geojson"
write_sf(prov, geo_file, delete_dsn = TRUE, layer_options = "COORDINATE_PRECISION=5")
cat(sprintf("Wrote %s: %d features, %.0f KB\n", geo_file, nrow(prov), file.size(geo_file) / 1024))

# ---- 2. Province monthly rainfall: area-weighted mean of CHIRPS cells ----
r <- rast("data/raw/chirps_ph_monthly.nc")
months <- as.Date(time(r))
stopifnot(nlyr(r) == 458, length(months) == 458)
cat("CHIRPS layers:", nlyr(r), "|", format(min(months)), "to", format(max(months)), "\n")

# exact = TRUE with fun = "mean": each cell is weighted by the fraction of it inside the polygon (terra help).
# na.rm = TRUE: ocean cells (NA) drop out of both the sum and the weights.
pv <- vect(prov)
monthly <- terra::extract(r, pv, fun = "mean", exact = TRUE, na.rm = TRUE, ID = FALSE)
cat("Extract result (provinces x months):", nrow(monthly), "x", ncol(monthly), "\n")
stopifnot(nrow(monthly) == 73, ncol(monthly) == 458)

# Proof of weighting for one province, one month: fun = NULL returns every touched cell and its covered fraction.
one <- which(prov$province == "Iloilo")
cells <- terra::extract(r[[1]], pv[one], exact = TRUE, ID = FALSE)
names(cells) <- c("rain", "fraction")
cells <- filter(cells, !is.na(rain))
w_manual <- sum(cells$rain * cells$fraction) / sum(cells$fraction)
cat(sprintf("Proof, Iloilo %s: %d land cells | terra weighted mean %.3f | by hand %.3f | unweighted mean %.3f mm\n",
            format(months[1]), nrow(cells), monthly[one, 1], w_manual, mean(cells$rain)))
stopifnot(abs(monthly[one, 1] - w_manual) < 1e-4)

# Parents with no land cell give NaN. Small island provinces must still have a value every month.
no_land <- prov$province[rowSums(is.na(monthly)) > 0]
cat("Parents with a missing monthly value:", length(no_land), "\n")
if (length(no_land)) stop("No land cell for: ", paste(no_land, collapse = ", "))

monthly_long <- monthly |>
  set_names(format(months)) |>
  mutate(province = prov$province) |>
  pivot_longer(-province, names_to = "month", values_to = "rain_mm") |>
  mutate(month = as.Date(month), year = year(month), quarter = quarter(month))
cat("Monthly long rows:", nrow(monthly_long), "(73 x 458 =", 73 * 458, ")\n")

# ---- 3. Quarterly rain: sum of 3 monthly means, only for complete quarters ----
quarterly <- monthly_long |>
  summarise(rain_mm = sum(rain_mm), n_months = n(), .by = c(province, year, quarter)) |>
  filter(n_months == 3) |>
  select(-n_months)
cat("Quarterly rows (complete quarters only):", nrow(quarterly), "| 458 months = 152 complete quarters + Jan-Feb 2025\n")

# Full grid so 2025 exists with NA rain (CHIRPS on ERDDAP ends Feb 2025, so 2025 Q1 is incomplete).
grid <- expand_grid(province = prov$province, year = 1987:2025, quarter = 1:4)
rain <- grid |>
  left_join(quarterly, by = c("province", "year", "quarter")) |>
  mutate(rain_note = if_else(year == 2025, "CHIRPS on ERDDAP ends Feb 2025, quarter incomplete or missing", NA_character_))
cat("Grid rows:", nrow(grid), "-> after join:", nrow(rain), "(73 x 156 =", 73 * 156, ")\n")

# ---- 4. Anomaly and z vs the 1991-2020 mean and SD of the same province and quarter (D26, D46) ----
clim <- rain |>
  filter(between(year, 1991, 2020)) |>
  summarise(clim_mean = mean(rain_mm), clim_sd = sd(rain_mm), n = n(), .by = c(province, quarter))
cat("Climatology rows:", nrow(clim), "(73 x 4 =", 73 * 4, ") | years per row:", unique(clim$n), "\n")
stopifnot(nrow(clim) == 292, all(clim$n == 30), all(clim$clim_mean > 0), all(clim$clim_sd > 0))

rain <- rain |>
  left_join(clim, by = c("province", "quarter")) |>
  mutate(rain_anom_pct = (rain_mm - clim_mean) / clim_mean * 100,
         rain_z = (rain_mm - clim_mean) / clim_sd) |>
  select(province, year, quarter, rain_mm, rain_anom_pct, rain_z, rain_note)
cat("Rows after climatology join:", nrow(rain), "\n")

# ---- 5. Checks and sanity prints ----
cat("\nNA per column (2025 = 73 x 4 = 292 rows expected NA in rain):\n")
print(colSums(is.na(rain)))

cat("\nMean rain_anom_pct over provinces, El Nino dry seasons (PIPELINE 1.3: Jan-Apr fell 70%, 65%, 43%):\n")
rain |>
  filter(quarter == 1, year %in% c(1998, 2016, 2024)) |>
  summarise(mean_anom_pct = round(mean(rain_anom_pct), 1), provinces = n(), .by = year) |>
  arrange(year) |>
  as.data.frame() |> print(row.names = FALSE)

cat("\nProvince-quarters with rain_z >= 2 (D46 wet_shock):", sum(rain$rain_z >= 2, na.rm = TRUE),
    "of", sum(!is.na(rain$rain_z)), "\n")

stopifnot(
  nrow(rain) == 73 * 156,
  !anyDuplicated(rain[c("province", "year", "quarter")]),
  !anyNA(rain$rain_mm[rain$year <= 2024]),
  all(rain$rain_mm >= 0, na.rm = TRUE),
  all(is.na(rain$rain_mm[rain$year == 2025])),
  all(is.na(rain$rain_anom_pct[rain$year == 2025]), is.na(rain$rain_z[rain$year == 2025])),
  !anyNA(rain$rain_note[rain$year == 2025]),
  setequal(rain$province, prov$province))
cat("CHECKS PASSED: 73 unique parents, every parent has every quarter 1987-2024, rain >= 0, 2025 rain NA, 0 duplicate keys\n")

write_csv(rain, "data/processed/rain_quarterly.csv")
cat("Wrote data/processed/rain_quarterly.csv:", nrow(rain), "rows\n")
