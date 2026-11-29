# 1.5 Extract PSA 2023 full-year poverty (OSEMN: Obtain).
# Source: PSA OpenSTAT PX-Web API, database 1F/FY.
#   Table 2 = poverty incidence among population (%), Table 6 = magnitude of poor population ('000).
# Raw means raw: values stay as PSA's text, labels keep PSA's footnote markers. One row per geolocation.
library(tidyverse)
library(httr)
library(jsonlite)

force <- FALSE   # TRUE = download again even if the file exists

out_file <- "data/raw/poverty_2023.csv"
dir.create("data/raw", showWarnings = FALSE, recursive = TRUE)
base <- "https://openstat.psa.gov.ph/PXWeb/api/v1/en/DB/1F/FY/"
tbl2 <- "0031F3DF020.px"   # Table 2, incidence among population
tbl6 <- "0111F3DF060.px"   # Table 6, magnitude of poor population

if (!force && file.exists(out_file)) {
  cat("Output exists, skipping download (set force <- TRUE to refresh):", out_file, "\n")
} else {

  get_text <- function(r) sub("^﻿", "", content(r, "text", encoding = "UTF-8"))
  listing <- fromJSON(get_text(RETRY("GET", base, times = 3, pause_min = 2)))

  # Returns one row per geolocation: code, PSA label, raw value text.
  # `param` = the variable that picks the measure; `measure` = the label wanted.
  fetch_table <- function(tbl, param, measure) {
    meta <- fromJSON(get_text(RETRY("GET", paste0(base, tbl), times = 3, pause_min = 2)), simplifyVector = FALSE)
    cat("\n=== ", tbl, " ===\n", meta$title, "\n", sep = "")
    cat("PSA last updated:", listing$updated[listing$id == tbl], "\n")
    cat("URL: https://openstat.psa.gov.ph/PXWeb/api/v1/en/DB/1F/FY/", tbl, "\n", sep = "")
    vars <- map(meta$variables, \(v) tibble(value = unlist(v$values), label = unlist(v$valueTexts)))
    names(vars) <- map_chr(meta$variables, "code")
    pick <- list(Geolocation = vars$Geolocation$value,
                 vars[[param]]$value[vars[[param]]$label == measure],
                 Year = vars$Year$value[vars$Year$label == "2023"])
    names(pick)[2] <- param
    stopifnot(lengths(pick) > 0)
    cat("Cells requested:", prod(lengths(pick)), "\n")
    body <- list(query = imap(pick, \(v, code) list(code = code, selection = list(filter = "item", values = as.list(v)))) |> unname(),
                 response = list(format = "json"))
    r <- RETRY("POST", paste0(base, tbl), body = toJSON(body, auto_unbox = TRUE),
               content_type_json(), times = 3, pause_min = 5)
    stop_for_status(r)
    d <- fromJSON(get_text(r))
    cat("API data rows (before labelling):", nrow(d$data), "\n")
    geo <- map_chr(d$data$key, \(k) k[1])
    res <- tibble(geo_code = as.integer(geo),
                  label = vars$Geolocation$label[match(geo, vars$Geolocation$value)],
                  value = map_chr(d$data$values, 1))
    cat("Rows after labelling:", nrow(res), "\n")
    res
  }

  t2 <- fetch_table(tbl2, "Parameters", "Poverty Incidence among Population (%)")
  Sys.sleep(3)
  t6 <- fetch_table(tbl6, "Estimates/Measures of Precision", "Estimate ('000)")

  out <- full_join(t2, t6, by = "geo_code", suffix = c("_t2", "_t6")) |>
    transmute(geo_code, year = 2023L,
              geolocation_t2 = label_t2, geolocation_t6 = label_t6,
              poverty_incidence_pct = value_t2, poor_population_000 = value_t6) |>
    arrange(geo_code)
  cat("\nRows: Table 2 =", nrow(t2), "| Table 6 =", nrow(t6), "| joined on geo_code =", nrow(out), "\n")
  write_csv(out, out_file)
}

# ---- Checks (run every time) ----
options(width = 160)
df <- read_csv(out_file, col_types = cols(.default = "c"), na = character()) |>
  mutate(geo_code = as.integer(geo_code))
cat("\n######## poverty_2023 (", out_file, ") ########\n", sep = "")
cat("Rows (geolocations):", nrow(df), "| distinct geo_code:", n_distinct(df$geo_code), "\n")

# Footnote markers (e.g. "1/, 3/, a/", "r1") are PSA's. Strip only to compare names across the two tables.
fn <- "(,?\\s+(r\\d+|\\d/|[a-d]/))+\\s*$"
base_name <- \(x) str_trim(str_remove(x, fn))
df <- df |> mutate(name = base_name(geolocation_t2), level = nchar(str_extract(geolocation_t2, "^\\.*")))
cat("Table 2 and Table 6 labels agree (after removing footnote markers):",
    sum(df$name == base_name(df$geolocation_t6)), "of", nrow(df), "\n")

cat("\nMissing in key columns (empty or NA):\n")
print(colSums(is.na(df[c("geo_code", "geolocation_t2", "poverty_incidence_pct", "poor_population_000")]) |
                df[c("geo_code", "geolocation_t2", "poverty_incidence_pct", "poor_population_000")] == ""))
cat("PSA markers in values (not a number):\n")
bad <- df |> filter(!str_detect(poverty_incidence_pct, "^\\d+(\\.\\d+)?$") | !str_detect(poor_population_000, "^\\d+(\\.\\d+)?$"))
print(as.data.frame(bad |> select(geo_code, name, poverty_incidence_pct, poor_population_000)), row.names = FALSE)

# Area rows: level 4+ dots = province, city or NCR district. Level 2 = region, 0 = country.
areas <- df |> filter(level >= 4)
cat("\nRows by level (0 = country, 2 = region, 4 = province/city/district, 6 = Maguindanao children):\n")
print(table(df$level))
cat("Area rows (level >= 4):", nrow(areas), "\n")
inc <- suppressWarnings(as.numeric(areas$poverty_incidence_pct))
mag <- suppressWarnings(as.numeric(areas$poor_population_000))
cat("Area rows with incidence:", sum(!is.na(inc)), "| with magnitude:", sum(!is.na(mag)), "| of", nrow(areas), "\n")
cat("Incidence range (%):", range(inc, na.rm = TRUE), "| magnitude range ('000):", range(mag, na.rm = TRUE), "\n")
nat <- df |> filter(level == 0)
cat("National (PHILIPPINES): incidence", nat$poverty_incidence_pct, "% | poor population", nat$poor_population_000, "thousand\n")

stopifnot(nrow(df) == 108, n_distinct(df$geo_code) == 108,
          all(df$name == base_name(df$geolocation_t6)),
          !anyNA(inc), !anyNA(mag),
          all(inc >= 0 & inc <= 100), all(mag > 0))
cat("CHECKS PASSED: every area has incidence and magnitude, incidence between 0 and 100\n")
