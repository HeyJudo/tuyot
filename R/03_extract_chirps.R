# 1.3 Extract CHIRPS v2.0 monthly rainfall (0.05 deg) for the Philippines from NOAA ERDDAP (D26)

force <- FALSE

suppressPackageStartupMessages({
  library(httr)
  library(terra)
})

out_dir  <- "data/raw"
out_file <- file.path(out_dir, "chirps_ph_monthly.nc")
dir.create(out_dir, recursive = TRUE, showWarnings = FALSE)

lon_min <- 116.0
lon_max <- 127.0
lat_min <- 4.0
lat_max <- 21.5
start_time <- "1987-01-01T00:00:00Z"
end_time   <- "2025-02-01T00:00:00Z"

# ERDDAP griddap chirps20GlobalMonthlyP05 axis order: precip[time][latitude][longitude]
# Verified from ERDDAP DDS/DAS and coordinate queries: all three axes are ascending.
base_url <- "https://coastwatch.pfeg.noaa.gov/erddap/griddap/chirps20GlobalMonthlyP05.nc"
query <- sprintf(
  "precip[(%s):1:(%s)][(%.1f):1:(%.1f)][(%.1f):1:(%.1f)]",
  start_time, end_time, lat_min, lat_max, lon_min, lon_max
)
url <- paste0(base_url, "?", query)

if (file.exists(out_file) && !force) {
  cat("Skipping download (file exists; set force <- TRUE to overwrite):", out_file, "\n")
} else {
  tmp_file <- file.path(out_dir, "chirps_ph_monthly.nc.tmp")
  on.exit(if (file.exists(tmp_file)) unlink(tmp_file), add = TRUE)

  max_tries <- 3L
  downloaded <- FALSE
  for (attempt in seq_len(max_tries)) {
    if (attempt > 1L) Sys.sleep(2)
    cat(sprintf("Downloading CHIRPS from NOAA ERDDAP (attempt %d/%d)...\n", attempt, max_tries))
    resp <- tryCatch(
      GET(url, write_disk(tmp_file, overwrite = TRUE), timeout(300)),
      error = function(e) e
    )
    if (!inherits(resp, "error") && status_code(resp) == 200L && file.size(tmp_file) > 0) {
      downloaded <- TRUE
      break
    }
    msg <- if (inherits(resp, "error")) conditionMessage(resp) else paste("HTTP", status_code(resp))
    cat("Attempt failed:", msg, "\n")
  }
  stopifnot(downloaded)

  if (file.exists(out_file)) unlink(out_file)
  stopifnot(file.rename(tmp_file, out_file))
  cat("Saved:", out_file, "\n")
}

# Verify and report diagnostics
stopifnot(file.exists(out_file))
r <- rast(out_file)

dates <- as.Date(time(r))
expected_dates <- seq.Date(as.Date("1987-01-01"), as.Date("2025-02-01"), by = "month")
e <- as.vector(ext(r))
res_xy <- res(r)
crs_info <- crs(r, describe = TRUE)
size_mb <- file.size(out_file) / 1024^2

stats_mm <- global(r, fun = c("min", "max", "mean"), na.rm = TRUE)
na_counts <- global(r, fun = "isNA")[[1]]
valid_counts <- ncell(r) - na_counts

val_min  <- min(stats_mm$min, na.rm = TRUE)
val_max  <- max(stats_mm$max, na.rm = TRUE)
val_mean <- weighted.mean(stats_mm$mean, w = valid_counts)

cat("\n--- CHIRPS Philippines Monthly Rainfall Diagnostics ---\n")
cat(sprintf("File:        %s (%.2f MB)\n", out_file, size_mb))
cat(sprintf("Layers:      %d (%s to %s)\n", nlyr(r), format(min(dates)), format(max(dates))))
cat(sprintf("Grid:        %d rows x %d cols = %d cells/layer\n", nrow(r), ncol(r), ncell(r)))
cat(sprintf("Extent:      xmin=%.6f, xmax=%.6f, ymin=%.6f, ymax=%.6f\n",
            e["xmin"], e["xmax"], e["ymin"], e["ymax"]))
cat(sprintf("Resolution:  x=%.6f, y=%.6f deg\n", res_xy[1], res_xy[2]))
cat(sprintf("CRS:         %s (%s:%s)\n", crs_info$name, crs_info$authority, crs_info$code))
cat(sprintf("Values (mm): min=%.2f, mean=%.2f, max=%.2f\n", val_min, val_mean, val_max))
cat(sprintf("NA cells/layer (ocean expected): min=%d, median=%.0f, max=%d (%.1f%% of %d cells)\n",
            min(na_counts), median(na_counts), max(na_counts),
            100 * median(na_counts) / ncell(r), ncell(r)))

stopifnot(
  nlyr(r) == 458L,
  length(dates) == 458L,
  !anyNA(dates),
  !anyDuplicated(dates),
  identical(dates, expected_dates),
  abs(e["xmin"] - lon_min) <= 0.05,
  abs(e["xmax"] - lon_max) <= 0.05,
  abs(e["ymin"] - lat_min) <= 0.05,
  abs(e["ymax"] - lat_max) <= 0.05,
  all(is.finite(stats_mm$min)),
  all(stats_mm$min >= 0),
  all(na_counts < ncell(r))
)

cat("All stopifnot() checks passed.\n")
