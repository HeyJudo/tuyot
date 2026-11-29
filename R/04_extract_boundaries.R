# Obtain the PSGC 3Q 2026 province-level GeoJSON files (D27).
library(httr)
library(sf)

force <- FALSE
boundary_dir <- "data/raw/boundaries"
boundary_pattern <- "^provdists-region-[0-9]+[.]0[.]001[.]json$"
# PSA 3Q 2026 has 18 regions, including Negros Island Region.
region_total <- 18L
dir.create(boundary_dir, recursive = TRUE, showWarnings = FALSE)
boundary_files <- list.files(boundary_dir, boundary_pattern, full.names = TRUE)

if (force || length(boundary_files) != region_total) {
  api <- "https://api.github.com/repos/faeldon/philippines-json-maps"
  folder <- "latest/geojson/regions/lowres"
  # The commit fixes the contents of latest/ to the D27 quarter.
  listing <- GET(paste(api, "contents", folder, sep = "/"),
                 query = list(ref = "680e32e62baeccbcd8845d3b1387bc67c1baf78a"))
  stop_for_status(listing)
  entries <- content(listing, as = "parsed")
  entries <- Filter(function(entry) grepl(boundary_pattern, entry$name), entries)
  stopifnot("Expected all 18 regional files" = length(entries) == region_total)
  for (entry in entries) {
    destination <- file.path(boundary_dir, entry$name)
    if (force || !file.exists(destination)) {
      staged <- tempfile(tmpdir = boundary_dir)
      download <- GET(entry$download_url, write_disk(staged))
      stop_for_status(download)
      stopifnot(file.size(staged) == entry$size, file.rename(staged, destination))
    }
  }
  boundary_files <- list.files(boundary_dir, boundary_pattern, full.names = TRUE)
  cat("Download checked against the GitHub listing.\n")
} else {
  cat("Using cached boundary files.\n")
}

stopifnot(length(boundary_files) == region_total)
cat("Regional files saved:", length(boundary_files), "(PSGC 3Q 2026)\n")
regions <- lapply(boundary_files, st_read, quiet = TRUE)
stopifnot(all(vapply(regions, function(region) st_crs(region) == st_crs(4326),
                    logical(1))))
boundaries <- do.call(rbind, regions)
cat("Combined features:", nrow(boundaries), "\n")
cat("CRS: WGS 84 (EPSG:", st_crs(boundaries)$epsg, ")\n", sep = "")
cat("Features by region (adm1_psgc, bytes):\n")
print(data.frame(region = vapply(regions, function(region) sprintf("%010.0f", unique(region$adm1_psgc)),
                                  character(1)),
                 features = vapply(regions, nrow, integer(1)),
                 bytes = file.size(boundary_files)), row.names = FALSE)

keys <- st_drop_geometry(boundaries)[c("adm1_psgc", "adm2_psgc", "adm2_en", "geo_level")]
cat("Missing key values:\n")
print(vapply(keys, function(column) sum(is.na(column) | trimws(column) == ""),
             integer(1)))
stopifnot(all(!is.na(keys$adm2_psgc) & keys$adm2_psgc > 0),
          anyDuplicated(keys$adm2_psgc) == 0)
cat("Every feature has a unique PSGC code in adm2_psgc.\n")
cat("Feature types: province, NCR district, City of Isabela, or BARMM Special Geographic Area.\n")
print(table(keys$geo_level, useNA = "ifany"))
stopifnot(sum(keys$geo_level == "Prov", na.rm = TRUE) == 82L)
cat("Province count matches PSA 3Q 2026: 82.\n")

split_names <- c("Apayao", "Guimaras", "Biliran", "Sarangani", "Davao de Oro",
                 "Zamboanga Sibugay", "Dinagat Islands", "Davao Occidental",
                 "Maguindanao del Norte", "Maguindanao del Sur")
parent_names <- c("Kalinga-Apayao", "Iloilo", "Leyte", "South Cotabato",
                  "Davao del Norte", "Zamboanga del Sur", "Surigao del Norte",
                  "Davao del Sur", "Maguindanao")
cat("D12 name check (case-insensitive):\n")
print(data.frame(name = c(split_names, parent_names),
                 present = tolower(c(split_names, parent_names)) %in% tolower(keys$adm2_en)),
      row.names = FALSE)
missing_names <- setdiff(tolower(c(split_names, parent_names)), tolower(keys$adm2_en))
cat("Missing D12 names:", paste(c(split_names, parent_names)[tolower(c(split_names, parent_names)) %in% missing_names], collapse = ", "), "\n")
