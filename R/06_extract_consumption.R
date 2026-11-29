# 1.6 Extract PSA per-capita rice consumption (OSEMN: Obtain).
# Source: PSA OpenSTAT PX-Web API, database 1E/FD, table 0011E5EPCC1
# (Survey of Food Demand: annual per capita consumption by barangay class, geolocation, reference period, commodity).
# Rice only, ALL BARANGAYS, every geolocation and every reference period. One request.
# Raw means raw: values stay as PSA's text. The JSON format has no unit, so the unit is read from the
# table's PX metadata (UNITS line) and saved as a column.
library(tidyverse)
library(httr)
library(jsonlite)

force <- FALSE   # TRUE = download again even if the file exists

out_file <- "data/raw/rice_consumption.csv"
dir.create("data/raw", showWarnings = FALSE, recursive = TRUE)
base <- "https://openstat.psa.gov.ph/PXWeb/api/v1/en/DB/1E/FD/"
tbl  <- "0011E5EPCC1.px"

if (!force && file.exists(out_file)) {
  cat("Output exists, skipping download (set force <- TRUE to refresh):", out_file, "\n")
} else {

  get_text <- function(r) sub("^﻿", "", content(r, "text", encoding = "UTF-8"))
  listing <- fromJSON(get_text(RETRY("GET", base, times = 3, pause_min = 2)))
  meta <- fromJSON(get_text(RETRY("GET", paste0(base, tbl), times = 3, pause_min = 2)), simplifyVector = FALSE)
  cat("=== ", tbl, " ===\n", meta$title, "\n", sep = "")
  cat("PSA last updated:", listing$updated[listing$id == tbl], "\n")
  cat("URL: https://openstat.psa.gov.ph/PXWeb/api/v1/en/DB/1E/FD/", tbl, "\n", sep = "")

  vars <- map(meta$variables, \(v) tibble(value = unlist(v$values), label = unlist(v$valueTexts)))
  names(vars) <- map_chr(meta$variables, "code")
  pick <- list(`Classification of Barangays` = vars$`Classification of Barangays`$value[vars$`Classification of Barangays`$label == "ALL BARANGAYS"],
               Geolocation = vars$Geolocation$value,
               `Reference Period` = vars$`Reference Period`$value,
               Commodity = vars$Commodity$value[vars$Commodity$label == "Rice"])
  stopifnot(lengths(pick) > 0)
  cat("Cells requested:", prod(lengths(pick)), "\n")

  body <- list(query = imap(pick, \(v, code) list(code = code, selection = list(filter = "item", values = as.list(v)))) |> unname(),
               response = list(format = "json"))
  r <- RETRY("POST", paste0(base, tbl), body = toJSON(body, auto_unbox = TRUE),
             content_type_json(), times = 3, pause_min = 5)
  stop_for_status(r)
  d <- fromJSON(get_text(r))
  cat("API data rows (before labelling):", nrow(d$data), "\n")

  keys <- do.call(rbind, d$data$key)
  colnames(keys) <- d$columns$code[d$columns$type == "d"]
  res <- tibble(geo_code = as.integer(keys[, "Geolocation"]),
                geolocation = vars$Geolocation$label[match(keys[, "Geolocation"], vars$Geolocation$value)],
                reference_period = vars$`Reference Period`$label[match(keys[, "Reference Period"], vars$`Reference Period`$value)],
                commodity = vars$Commodity$label[match(keys[, "Commodity"], vars$Commodity$value)],
                barangay_class = vars$`Classification of Barangays`$label[match(keys[, "Classification of Barangays"], vars$`Classification of Barangays`$value)],
                value = map_chr(d$data$values, 1)) |>
    arrange(geo_code, reference_period)

  # Unit: same query in PX format, which carries UNITS="...".
  Sys.sleep(2)
  body$response$format <- "px"
  px <- RETRY("POST", paste0(base, tbl), body = toJSON(body, auto_unbox = TRUE),
              content_type_json(), times = 3, pause_min = 5)
  stop_for_status(px)
  px_text <- content(px, "text", encoding = "latin1")
  res$unit <- str_match(px_text, 'UNITS="([^"]*)"')[, 2]
  cat("Rows after labelling:", nrow(res), "\n")
  write_csv(res, out_file)
}

# ---- Checks (run every time) ----
options(width = 160)
df <- read_csv(out_file, col_types = cols(.default = "c"), na = character()) |>
  mutate(geo_code = as.integer(geo_code))
cat("\n######## rice_consumption (", out_file, ") ########\n", sep = "")
cat("Rows:", nrow(df), "| geolocations:", n_distinct(df$geo_code),
    "| reference periods:", paste(sort(unique(df$reference_period)), collapse = ", "), "\n")
cat("Commodity:", unique(df$commodity), "| barangay class:", unique(df$barangay_class), "\n")

cat("\nMissing in key columns (empty or NA):\n")
keys <- c("geo_code", "geolocation", "reference_period", "value")
print(colSums(is.na(df[keys]) | df[keys] == ""))
dup <- df |> count(geo_code, reference_period) |> filter(n > 1)
cat("Duplicate geolocation-period keys:", nrow(dup), "\n")

num <- str_detect(df$value, "^\\d+(\\.\\d+)?$")
cat("Non-numeric values:", sum(!num), "of", nrow(df), "| markers:", paste(unique(df$value[!num]), collapse = " | "), "\n")
cat("Non-numeric values by reference period:\n"); print(table(df$reference_period[!num]))

nat <- df |> filter(geo_code == min(geo_code), str_detect(geolocation, "^PHILIPPINES")) |> arrange(reference_period)
cat("\nNational rice per capita, all periods (value as PSA returns it):\n")
print(as.data.frame(nat |> select(geolocation, reference_period, value)), row.names = FALSE)
latest <- nat |> slice_max(reference_period, n = 1)
cat("\nLATEST NATIONAL VALUE:", latest$value, "| reference period:", latest$reference_period,
    "| unit (PSA):", unique(df$unit), "per capita per year, commodity", unique(df$commodity),
    "(rice as eaten = milled, not palay)\n")

stopifnot(n_distinct(df$unit) == 1, str_detect(df$unit[1], "kilogram"),
          unique(df$commodity) == "Rice",
          nrow(df) == n_distinct(df$geo_code) * 5, nrow(dup) == 0,
          nrow(nat) == 5, !is.na(as.numeric(latest$value)),
          between(as.numeric(latest$value), 60, 200))
cat("CHECKS PASSED: 5 reference periods per geolocation, 0 duplicates, latest national value is numeric and between 60 and 200\n")
