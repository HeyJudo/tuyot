# 1.1 Extract PSA palay production and area harvested (OSEMN: Obtain).
# Source: PSA OpenSTAT PX-Web API, database 2E/CS. One POST per table.
# Raw means raw: values stay as PSA's text (".." and "0.00" kept). No cleaning here.
library(tidyverse)
library(httr)
library(jsonlite)

force <- FALSE   # TRUE = download again even if the files exist

out_dir <- "data/raw"
dir.create(out_dir, showWarnings = FALSE, recursive = TRUE)
base   <- "https://openstat.psa.gov.ph/PXWeb/api/v1/en/DB/2E/CS/"
tables <- c(psa_production = "0012E4EVCP0.px",   # volume of production, metric tons
            psa_area       = "0022E4EAHC0.px")   # area harvested, hectares
out_files <- file.path(out_dir, paste0(names(tables), ".csv"))

if (!force && all(file.exists(out_files))) {
  cat("Outputs exist, skipping download (set force <- TRUE to refresh):\n")
  cat(paste0("  ", out_files, collapse = "\n"), "\n")
} else {

  get_text <- function(r) sub("^﻿", "", content(r, "text", encoding = "UTF-8"))

  # Table metadata lists every variable with its codes and labels.
  get_meta <- function(tbl) {
    r <- RETRY("GET", paste0(base, tbl), times = 3, pause_min = 2)
    stop_for_status(r)
    fromJSON(get_text(r), simplifyVector = FALSE)
  }

  # PSA's folder listing carries the "updated" timestamp for each table.
  listing <- fromJSON(get_text(RETRY("GET", base, times = 3, pause_min = 2)))

  fetch_table <- function(tbl) {
    meta <- get_meta(tbl)
    cat("\n=== ", tbl, " ===\n", meta$title, "\n", sep = "")
    cat("PSA last updated:", listing$updated[listing$id == tbl], "\n")
    cat("URL: https://openstat.psa.gov.ph/PXWeb/api/v1/en/DB/2E/CS/", tbl, "\n", sep = "")

    vars <- map(meta$variables, \(v) tibble(code = v$code, value = unlist(v$values),
                                           label = unlist(v$valueTexts)))
    names(vars) <- map_chr(meta$variables, "code")

    # Keep: irrigated + rainfed, every geolocation, 1987-2025, Quarters 1-4 (drop semesters, annual).
    pick <- list(
      `Ecosystem/Croptype` = vars$`Ecosystem/Croptype`$value[vars$`Ecosystem/Croptype`$label %in% c("Irrigated Palay", "Rainfed Palay")],
      Geolocation          = vars$Geolocation$value,
      Year                 = vars$Year$value[as.integer(vars$Year$label) <= 2025],
      Period               = vars$Period$value[str_detect(vars$Period$label, "^Quarter")])
    cat("Cells requested:", prod(lengths(pick)), "\n")

    body <- list(query = imap(pick, \(v, code) list(code = code, selection = list(filter = "item", values = as.list(v)))) |> unname(),
                 response = list(format = "json"))
    r <- RETRY("POST", paste0(base, tbl), body = toJSON(body, auto_unbox = TRUE),
               content_type_json(), times = 3, pause_min = 5)
    stop_for_status(r)
    d <- fromJSON(get_text(r))
    cat("API data rows (before labelling):", nrow(d$data), "\n")

    keys <- do.call(rbind, d$data$key)
    dims <- d$columns$code[d$columns$type == "d"]
    colnames(keys) <- dims
    df <- as_tibble(keys) |> mutate(value = map_chr(d$data$values, 1))   # value stays text

    lab <- \(code) vars[[code]]$label[match(df[[code]], vars[[code]]$value)]
    res <- tibble(
      ecosystem_code = df$`Ecosystem/Croptype`, ecosystem = lab("Ecosystem/Croptype"),
      geo_code = df$Geolocation, geolocation = lab("Geolocation"),
      year = as.integer(lab("Year")), period = lab("Period"),
      quarter = as.integer(str_extract(period, "\\d")), value = df$value) |>
      mutate(across(c(ecosystem_code, geo_code), as.integer)) |>
      arrange(ecosystem_code, geo_code, year, quarter)
    cat("Rows after labelling:", nrow(res), "\n")
    res
  }

  for (i in seq_along(tables)) {
    if (i > 1) Sys.sleep(3)
    write_csv(fetch_table(tables[[i]]), out_files[i])
  }
}

# ---- Checks (run every time, also when the download is skipped) ----
check_table <- function(name, file) {
  df <- read_csv(file, col_types = cols(.default = "c"), na = character())   # keep ".." as text
  df <- df |> mutate(across(c(ecosystem_code, geo_code, year, quarter), as.integer))
  cat("\n######## ", name, " (", file, ") ########\n", sep = "")
  cat("Rows:", nrow(df), "\n")

  n_geo <- n_distinct(df$geo_code)
  cat("Geolocations (country + regions + provinces + cities):", n_geo, "\n")
  cat("Ecosystems:", paste(unique(df$ecosystem), collapse = ", "), "\n")
  cat("Years:", min(df$year), "-", max(df$year), "(", n_distinct(df$year), "years )\n")

  cat("\nRows per year (expect geolocations x 4 quarters x 2 ecosystems =", n_geo * 8, "):\n")
  print(df |> count(year) |> pull(n) |> table())
  cat("Rows per year, all years:", paste(df |> count(year) |> pull(n), collapse = " "), "\n")

  cat("\nMissing in key columns (empty or NA):\n")
  print(colSums(is.na(df[c("ecosystem", "geo_code", "geolocation", "year", "quarter")]) |
                  df[c("ecosystem", "geo_code", "geolocation", "year", "quarter")] == ""))
  cat("PSA '..' markers in value:", sum(df$value == ".."), "of", nrow(df), "\n")
  odd <- df$value[!str_detect(df$value, "^-?\\d+(\\.\\d+)?$") & df$value != ".."]
  cat("Values that are neither a number nor '..':", length(odd),
      if (length(odd)) paste(unique(odd), collapse = " | "), "\n")

  dup <- df |> count(geo_code, year, quarter, ecosystem_code) |> filter(n > 1)
  cat("Duplicate geolocation-year-quarter-ecosystem keys:", nrow(dup), "\n")

  per_series <- df |> count(geo_code, ecosystem_code)
  cat("Series (geolocation x ecosystem):", nrow(per_series),
      "| rows per series min/max:", min(per_series$n), max(per_series$n), "(expect 156 = 39 x 4)\n")

  stopifnot(
    n_distinct(df$year) == 39, setequal(df$year, 1987:2025),
    setequal(df$quarter, 1:4),
    n_distinct(df$ecosystem) == 2,
    nrow(dup) == 0,
    all(per_series$n == 156),
    nrow(df) == n_geo * 39 * 4 * 2,
    length(odd) == 0)
  cat("CHECKS PASSED: 39 years x 4 quarters x 2 ecosystems for every geolocation, 0 duplicate keys\n")
  df
}

prod_df <- check_table("psa_production", out_files[1])
area_df <- check_table("psa_area", out_files[2])

stopifnot(identical(sort(unique(prod_df$geo_code)), sort(unique(area_df$geo_code))))

# ---- What PSA does for provinces created after 1987 ----
options(width = 160)
newer <- c("Apayao", "Guimaras", "Biliran", "Sarangani", "Davao de Oro", "Zamboanga Sibugay",
           "Dinagat", "Davao Occidental", "Maguindanao del Norte", "Maguindanao del Sur")
for (nm in c("psa_production", "psa_area")) {
  df <- if (nm == "psa_production") prod_df else area_df
  tab <- df |>
    filter(str_detect(geolocation, paste(newer, collapse = "|"))) |>
    group_by(province = str_remove(geolocation, "^\\.+"), ecosystem = str_remove(ecosystem, " Palay")) |>
    summarise(rows = n(), dots = sum(value == ".."), zeros = sum(value %in% c("0", "0.00")),
              first_year_with_value = suppressWarnings(min(year[!value %in% c("..", "0", "0.00")])),
              .groups = "drop")
  cat("\n", nm, ": '..' and '0.00' counts for provinces created after 1987 (", n_distinct(tab$province),
      " provinces present, expect ", length(newer), ")\n", sep = "")
  print(as.data.frame(tab), row.names = FALSE)
  stopifnot(n_distinct(tab$province) == length(newer))
}

# ---- Where PSA uses '..' (any geolocation) ----
cat("\n'..' markers by geolocation (production vs area), geolocations with any:\n")
dots <- bind_rows(production = prod_df, area = area_df, .id = "table") |>
  filter(value == "..") |>
  group_by(geo_code, geolocation = str_remove(geolocation, "^\\.+"), table) |>
  summarise(n = n(), years = paste(range(year), collapse = "-"), .groups = "drop") |>
  pivot_wider(names_from = table, values_from = c(n, years))
print(as.data.frame(dots), row.names = FALSE)

# ---- Negros Island Region: Negros Occidental, Negros Oriental, Siquijor appear twice ----
# Old series (Regions VI/VII) end in 2023, new series (NIR) start in 2024. They must never both hold values.
pairs <- tibble(old = c(53, 62, 63), new = c(55, 56, 57))
overlap <- pmap_int(pairs, \(old, new) {
  both <- inner_join(
    prod_df |> filter(geo_code == old, !value %in% c("..", "0.00")) |> select(ecosystem_code, year, quarter),
    prod_df |> filter(geo_code == new, !value %in% c("..", "0.00")) |> select(ecosystem_code, year, quarter),
    by = c("ecosystem_code", "year", "quarter"))
  nrow(both)
})
cat("\nNegros old vs NIR series, year-quarters where both hold a nonzero value:", overlap, "(expect 0 0 0)\n")
stopifnot(all(overlap == 0))
