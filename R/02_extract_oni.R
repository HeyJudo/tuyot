# Obtain conventional NOAA CPC ONI (D25) and check the seasonal series.
library(httr)

force <- FALSE
oni_url <- "https://www.cpc.ncep.noaa.gov/data/indices/oni.ascii.txt"
oni_path <- "data/raw/oni.ascii.txt"
dir.create(dirname(oni_path), recursive = TRUE, showWarnings = FALSE)

if (force || !file.exists(oni_path)) {
  staged <- tempfile(tmpdir = dirname(oni_path))
  download <- GET(oni_url, write_disk(staged))
  stop_for_status(download)
  stopifnot(file.size(staged) > 0, file.rename(staged, oni_path))
  cat("Downloaded NOAA ONI. Last-Modified:", headers(download)[["last-modified"]], "\n")
} else {
  cat("Using cached NOAA ONI file.\n")
}
cat("Raw file bytes:", file.size(oni_path), "\n")

oni <- read.table(oni_path, header = TRUE,
                  colClasses = c("character", "integer", "numeric", "numeric"))
stopifnot(identical(names(oni), c("SEAS", "YR", "TOTAL", "ANOM")))
cat("Parsed rows:", nrow(oni), "\n")
cat("Missing values:\n")
print(colSums(is.na(oni)))
seasons <- c("DJF", "JFM", "FMA", "MAM", "AMJ", "MJJ",
             "JJA", "JAS", "ASO", "SON", "OND", "NDJ")
season_key <- oni$YR * 12L + match(oni$SEAS, seasons)
stopifnot(!anyNA(oni), !anyNA(season_key), anyDuplicated(season_key) == 0L)

in_scope <- oni$YR >= 1987 & oni$YR <= 2025
expected <- seq.int(1987L * 12L + 1L, 2025L * 12L + 12L)
cat("Rows before and after 1987-2025 filter:", nrow(oni), "->", sum(in_scope), "\n")
stopifnot(identical(sort(season_key[in_scope]), expected))
cat("DJF 1987 through NDJ 2025: 468 seasons, no gaps or duplicate keys.\n")
cat(sprintf("OND 2015: %.2f C\n", oni$ANOM[oni$YR == 2015 & oni$SEAS == "OND"]))
latest <- oni[which.max(season_key), ]
cat(sprintf("Latest season: %s %d = %.2f C\n", latest$SEAS, latest$YR, latest$ANOM))
for (start_year in c(1997L, 2015L)) {
  event <- oni[oni$YR %in% c(start_year, start_year + 1L), ]
  cat("Rows before and after", paste0(start_year, "-", start_year + 1L),
      "filter:", nrow(oni), "->", nrow(event), "\n")
  peak <- event[which.max(event$ANOM), ]
  cat(sprintf("Peak: %s %d = %.2f C\n", peak$SEAS, peak$YR, peak$ANOM))
}
