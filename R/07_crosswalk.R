# 2.1 Province crosswalk (OSEMN: Scrub). Maps every PSA palay row, boundary shape and poverty row
# to its 1987 parent province (D12), with the PSA geolocation rules of D42.
# One row per source x code. `code` is that source's own key: PSA geo_code, boundary adm2_psgc,
# poverty geo_code (poverty codes are not PSA palay codes).
library(tidyverse)
library(sf)
options(width = 160)

# PSA footnote markers ("a/", "1/, 3/", "r1", "d/"), then a trailing "(...)" alias, then case.
fn <- "(,?\\s*(r\\d+|\\d/|[a-d]/))+\\s*$"
norm <- \(x) x |> str_remove("^\\.+") |> str_remove(fn) |> str_remove("\\s*\\(.*\\)$") |>
  str_replace("^Mt\\. ", "Mountain ") |> str_squish() |> str_to_lower()

# Post-1987 provinces (D12), cities PSA or poverty report apart from their province (D42), BARMM SGA (D42 d).
manual <- tribble(
  ~name,                     ~parent,             ~rule,
  "apayao",                  "Kalinga-Apayao",    "split",
  "kalinga",                 "Kalinga-Apayao",    "split",
  "guimaras",                "Iloilo",            "split",
  "biliran",                 "Leyte",             "split",
  "sarangani",               "South Cotabato",    "split",
  "davao de oro",            "Davao del Norte",   "split",
  "zamboanga sibugay",       "Zamboanga del Sur", "split",
  "dinagat islands",         "Surigao del Norte", "split",
  "davao occidental",        "Davao del Sur",     "split",
  "maguindanao del norte",   "Maguindanao",       "split",
  "maguindanao del sur",     "Maguindanao",       "split",
  "maguindanao",             "Maguindanao",       "self",
  "city of davao",           "Davao del Sur",     "city",
  "zamboanga city",          "Zamboanga del Sur", "city",
  "isabela city",            "Basilan",           "city",
  "city of isabela",         "Basilan",           "city",
  "cotabato city",           "Maguindanao",       "city",
  "special geographic area", "Cotabato",          "barmm_sga")
d12 <- manual |> filter(rule == "split")
stopifnot(nrow(d12) == 11)   # the 10 provinces of D12 (Maguindanao counts as del Norte and del Sur)

# ---- PSA palay: level-4 rows (provinces and cities) plus the BARMM region row (D42 d) ----
psa_raw <- read_csv("data/raw/psa_production.csv", col_types = cols(.default = "c"), na = character()) |>
  mutate(geo_code = as.integer(geo_code), year = as.integer(year))
geo <- psa_raw |>
  group_by(geo_code, geolocation) |>
  summarise(all_na = all(value == ".."),
            last_year = suppressWarnings(max(year[!value %in% c("..", "0", "0.00")])), .groups = "drop") |>
  arrange(geo_code) |>
  mutate(level = nchar(str_extract(geolocation, "^\\.*")),
         region = if_else(level == 2, str_squish(str_remove(str_remove(geolocation, "^\\.+"), fn)), NA)) |>
  fill(region)
cat("PSA geolocations:", nrow(geo), "| by level (0 country, 2 region, 4 province/city):\n")
print(table(geo$level))

psa <- geo |>
  filter(level == 4 | geo_code == 102) |>
  transmute(source = "psa", code = geo_code, label = geolocation, name = norm(geolocation),
            region, all_na, last_year) |>
  left_join(manual, by = "name") |>
  mutate(parent = coalesce(parent, str_squish(str_remove(str_remove(str_remove(label, "^\\.+"), fn), "\\s*\\(.*\\)$"))),
         rule = case_when(code == 102 ~ "barmm_residual_2023",            # BARMM total minus its provinces -> Cotabato
                          all_na ~ "drop_all_na",                          # D42 b
                          code %in% 55:57 ~ "nir_2024",                    # D42 a, NIR series from 2024
                          .default = coalesce(rule, "self")),
         parent = case_when(rule == "barmm_residual_2023" ~ "Cotabato",
                            rule == "drop_all_na" ~ NA,
                            .default = parent))
cat("PSA rows kept for the crosswalk (level 4 + BARMM region row):", nrow(psa), "\n")

# Parent list = PSA parents. Region = PSA region of the parent's row with the latest data (NIR for Negros).
parents <- psa |>
  filter(!is.na(parent), rule != "barmm_residual_2023") |>
  slice_max(last_year, by = parent, with_ties = FALSE) |>
  select(parent, region)
cat("Parents (1987 provinces):", nrow(parents), "\n")

# ---- Boundaries: 88 shapes ----
bnd <- list.files("data/raw/boundaries", pattern = "\\.json$", full.names = TRUE) |>
  map(\(f) st_read(f, quiet = TRUE) |> st_drop_geometry()) |>
  bind_rows() |>
  transmute(source = "boundary", code = as.integer(adm2_psgc), label = adm2_en, name = norm(adm2_en),
            ncr = adm1_psgc == 1300000000)
cat("Boundary shapes:", nrow(bnd), "\n")

# ---- Poverty: level-4 and level-6 rows ----
pov <- read_csv("data/raw/poverty_2023.csv", col_types = cols(.default = "c"), na = character()) |>
  mutate(geo_code = as.integer(geo_code), level = nchar(str_extract(geolocation_t2, "^\\.*"))) |>
  arrange(geo_code) |>
  mutate(region = if_else(level == 2, norm(geolocation_t2), NA)) |>
  fill(region)
cat("Poverty rows:", nrow(pov), "| by level:\n")
print(table(pov$level))
pov <- pov |>
  filter(level >= 4) |>
  transmute(source = "poverty", code = geo_code, label = geolocation_t2, name = norm(geolocation_t2),
            ncr = str_detect(region, "^national capital region"), level)
cat("Poverty area rows (level >= 4):", nrow(pov), "\n")

# Boundaries and poverty: NCR is out of scope (no palay rows). Maguindanao del Norte/Sur in poverty are
# children of the Maguindanao row, so 2.5 uses the parent row and skips them (never both).
other <- bind_rows(bnd, pov) |>
  left_join(manual, by = "name") |>
  mutate(parent = if_else(is.na(parent),
                          parents$parent[match(name, str_to_lower(parents$parent))], parent),
         rule = case_when(ncr ~ "ncr_out_of_scope",
                          source == "poverty" & level == 6 ~ "child_of_parent_row",
                          .default = coalesce(rule, "self")),
         parent = if_else(ncr, NA, parent))

xwalk <- bind_rows(psa, other) |>
  left_join(parents, by = "parent", suffix = c("_psa", "")) |>
  transmute(source, code, label, name, parent, region, rule) |>
  arrange(source, parent, code)

# ---- Checks ----
cat("\nRows per source and rule:\n")
print(as.data.frame(count(xwalk, source, rule)), row.names = FALSE)

unmatched <- xwalk |> filter(is.na(parent), !rule %in% c("drop_all_na", "ncr_out_of_scope"))
cat("\nUnmatched names (no parent):", nrow(unmatched), "\n")
if (nrow(unmatched)) print(as.data.frame(unmatched), row.names = FALSE)

not_parent <- xwalk |> filter(!is.na(parent), !parent %in% parents$parent)
cat("Mapped to a name that is not a PSA parent:", nrow(not_parent), "\n")

d12_check <- xwalk |> inner_join(d12, by = "name", suffix = c("", "_d12")) |>
  summarise(n = n(), wrong = sum(parent != parent_d12), .by = source)
cat("D12 split provinces found and mapped (wrong = maps to the wrong parent):\n")
print(as.data.frame(d12_check), row.names = FALSE)

coverage <- parents |>
  mutate(psa = parent %in% xwalk$parent[xwalk$source == "psa"],
         boundary = parent %in% xwalk$parent[xwalk$source == "boundary"],
         poverty = parent %in% xwalk$parent[xwalk$source == "poverty"])
cat("Parents present in each source:", sum(coverage$psa), sum(coverage$boundary), sum(coverage$poverty),
    "of", nrow(parents), "(psa, boundary, poverty)\n")

dup <- xwalk |> count(source, code) |> filter(n > 1)
cat("Duplicate source x code rows:", nrow(dup), "\n")
cat("Missing per column:\n")
print(colSums(is.na(xwalk)))

psa_prov <- xwalk |> filter(source == "psa", rule != "drop_all_na")
cat("\nPSA rows per parent (more than 1 = merged):\n")
print(as.data.frame(psa_prov |> summarise(rows = n(), codes = paste(code, collapse = " "), .by = parent) |>
                      filter(rows > 1)), row.names = FALSE)

stopifnot(
  nrow(unmatched) == 0, nrow(not_parent) == 0, nrow(dup) == 0,
  all(d12_check$wrong == 0), all(table(d12$name) == 1),
  sum(d12_check$n[d12_check$source == "psa"]) == 11,
  sum(d12_check$n[d12_check$source == "boundary"]) == 11,
  all(coverage$psa), all(coverage$boundary), all(coverage$poverty),
  !anyNA(xwalk$region[!is.na(xwalk$parent)]),
  sum(xwalk$rule == "drop_all_na") == 4,
  setequal(xwalk$code[xwalk$rule == "drop_all_na"], c(39, 58, 72, 101)),
  nrow(xwalk |> filter(source == "psa", rule == "nir_2024", parent %in% c("Negros Occidental", "Negros Oriental", "Siquijor"))) == 3,
  nrow(parents) == 73)
cat("CHECKS PASSED: every PSA province maps to one parent, 0 unmatched names, D12 splits map to their parents,",
    "every parent has PSA rows, a boundary shape and a poverty row\n")

dir.create("data/processed", showWarnings = FALSE)
write_csv(xwalk, "data/processed/province_crosswalk.csv")
cat("Wrote data/processed/province_crosswalk.csv:", nrow(xwalk), "rows,", nrow(parents), "parents\n")
cat("\nParents and regions:\n")
print(as.data.frame(parents |> arrange(region, parent)), row.names = FALSE)
