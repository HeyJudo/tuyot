# 2.5 Poverty to parents (OSEMN: Scrub). Maps PSA 2023 poverty to 1987 parent provinces using
# the crosswalk (D12, D48). Merged parents use sum(poor) / sum(derived population) * 100 (D28),
# never an average of incidences. Feeds the priority score only, not the loss model (D08, D45).
library(tidyverse)
options(width = 160)

# ---- 1. Load raw poverty and crosswalk ----
pov <- read_csv("data/raw/poverty_2023.csv", show_col_types = FALSE) |>
  mutate(geo_code = as.integer(geo_code),
         pop_000 = poor_population_000 / poverty_incidence_pct * 100)
cat("Raw poverty rows:", nrow(pov), "\n")
cat("Missing in raw key columns:\n")
print(colSums(is.na(pov[c("geo_code", "geolocation_t2", "poverty_incidence_pct", "poor_population_000")])))

xwalk <- read_csv("data/processed/province_crosswalk.csv", show_col_types = FALSE)
all_parents <- xwalk |> filter(!is.na(parent)) |> distinct(parent) |> pull(parent)
xw_pov <- xwalk |> filter(source == "poverty") |> mutate(code = as.integer(code))
cat("\nCrosswalk rows (all -> source == 'poverty'):", nrow(xwalk), "->", nrow(xw_pov),
    "| distinct parents in crosswalk:", length(all_parents), "\n")

# ---- 2. Join on geo_code = code and check Maguindanao before filtering ----
joined <- inner_join(pov, xw_pov, by = c("geo_code" = "code"))
cat("\nJoin poverty (", nrow(pov), ") x crosswalk (", nrow(xw_pov), ") -> ", nrow(joined),
    " area rows (dropped ", nrow(pov) - nrow(joined), " national/region rows)\n", sep = "")
cat("Missing in joined key columns:\n")
print(colSums(is.na(joined[c("geo_code", "parent", "region", "rule", "poverty_incidence_pct", "poor_population_000")])))
cat("Joined rows per rule:\n")
print(as.data.frame(count(joined, rule)), row.names = FALSE)

# Check (b): does the parent row of child_of_parent_row (Maguindanao) equal the sum of its children?
# If it already included Cotabato City (rule == "city"), adding the city would double count.
child_rows <- joined |> filter(rule == "child_of_parent_row")
parent_of_children <- unique(child_rows$parent)
mag_self <- joined |> filter(parent %in% parent_of_children, rule == "self")
mag_city <- joined |> filter(parent %in% parent_of_children, rule == "city")
mag_diff <- mag_self$poor_population_000 - sum(child_rows$poor_population_000)
cat("\nCheck (b) parent row vs child_of_parent_row (", paste(parent_of_children, collapse = ", "), "):\n", sep = "")
cat(sprintf("  Parent row (%s): poor = %.2f '000 | incidence = %.1f%%\n",
            mag_self$name, mag_self$poor_population_000, mag_self$poverty_incidence_pct))
cat(sprintf("  Sum of children (%s): poor = %.2f '000 (diff = %.2f '000)\n",
            paste(child_rows$name, collapse = " + "), sum(child_rows$poor_population_000), mag_diff))
cat(sprintf("  City row (%s): poor = %.2f '000 | incidence = %.1f%% (excluded from parent row -> safe to add)\n",
            mag_city$name, mag_city$poor_population_000, mag_city$poverty_incidence_pct))
stopifnot(nrow(mag_self) == 1, nrow(child_rows) == 2, abs(mag_diff) < 0.05)

# Check (c): sum of derived population over all non-overlapping area rows (including NCR) vs national row.
areas_all <- joined |> filter(rule != "child_of_parent_row")
nat <- pov |> filter(!str_starts(geolocation_t2, "\\."))
regs <- pov |> filter(str_detect(geolocation_t2, "^\\.\\.[^.]"))
cat("\nCheck (c) all area rows (incl. NCR, excl. children; n =", nrow(areas_all), ") vs national row:\n")
cat(sprintf("  Areas sum:    poor = %.2f '000 | derived pop = %.1f '000\n",
            sum(areas_all$poor_population_000), sum(areas_all$pop_000)))
cat(sprintf("  Regions sum:  poor = %.2f '000 | derived pop = %.1f '000 (n = %d regions)\n",
            sum(regs$poor_population_000), sum(regs$pop_000), nrow(regs)))
cat(sprintf("  National row: poor = %.2f '000 at %.1f%% | derived pop = %.1f '000\n",
            nat$poor_population_000, nat$poverty_incidence_pct, nat$pop_000))
cat(sprintf("  Areas - National: poor = %.2f '000 | derived pop = %.1f '000 (%.2f%%)\n",
            sum(areas_all$poor_population_000) - nat$poor_population_000,
            sum(areas_all$pop_000) - nat$pop_000,
            (sum(areas_all$pop_000) / nat$pop_000 - 1) * 100))
reg_gaps <- pov |>
  mutate(lvl = nchar(str_extract(geolocation_t2, "^\\.*")),
         reg_row = if_else(lvl == 2, geolocation_t2, NA_character_)) |>
  fill(reg_row) |>
  filter(lvl %in% c(2, 4)) |>
  summarise(reg_poor = sum(poor_population_000[lvl == 2]),
            area_poor = sum(poor_population_000[lvl == 4]),
            diff = area_poor - reg_poor, .by = reg_row) |>
  filter(abs(diff) > 0.05)
cat("  Regions where |sum(level-4 areas) - region poor| > 0.05 '000 (all others within +-0.01):\n")
print(as.data.frame(reg_gaps), row.names = FALSE)

# ---- 3. Filter out NCR and child_of_parent_row, then aggregate to 1987 parents ----
kept <- joined |> filter(!rule %in% c("ncr_out_of_scope", "child_of_parent_row"))
cat("\nFilter skip ncr_out_of_scope & child_of_parent_row:", nrow(joined), "->", nrow(kept), "rows\n")

out <- kept |>
  summarise(
    poor_000 = sum(poor_population_000),
    population_000 = sum(pop_000),
    poverty_pct = poor_000 / population_000 * 100,
    n_source_rows = n(),
    .by = c(parent, region)
  ) |>
  transmute(
    province = parent,
    region,
    poverty_pct = round(poverty_pct, 2),
    poor_000 = round(poor_000, 2),
    population_000 = round(population_000, 2),
    n_source_rows
  ) |>
  arrange(province)

cat("Aggregate to 1987 parents:", nrow(kept), "->", nrow(out), "rows\n")
cat("Missing in output columns:\n")
print(colSums(is.na(out)))

# ---- 4. Verification checks ----
# Check (a): single-row parents match PSA's published incidence (to rounding).
single <- out |>
  filter(n_source_rows == 1) |>
  left_join(kept |> select(province = parent, psa_inc = poverty_incidence_pct), by = "province") |>
  mutate(diff = abs(poverty_pct - psa_inc))
cat(sprintf("\nCheck (a) single-row parents: n = %d | max |poverty_pct - PSA incidence| = %.6f\n",
            nrow(single), max(single$diff)))

# Check (d): merged parents with source rows and before/after incidence.
merged <- out |>
  filter(n_source_rows > 1) |>
  left_join(
    kept |> summarise(
      source_rows = paste(sprintf("%s [%s]: %.1f%% (%.2fk)", name, rule, poverty_incidence_pct, poor_population_000),
                          collapse = " + "),
      .by = parent
    ),
    by = c("province" = "parent")
  ) |>
  select(province, n_source_rows, poverty_pct, poor_000, population_000, source_rows)
cat("\nCheck (d) merged parents (n =", nrow(merged), "):\n")
print(as.data.frame(merged), row.names = FALSE)

# Rounding error from 1-decimal incidence (incidence +- 0.05 percentage points).
err_tbl <- kept |>
  mutate(pop_lo = poor_population_000 / (poverty_incidence_pct + 0.05) * 100,
         pop_hi = poor_population_000 / (poverty_incidence_pct - 0.05) * 100,
         half_width_000 = (pop_hi - pop_lo) / 2,
         rel_err_pct = half_width_000 / pop_000 * 100)
smallest <- slice_min(err_tbl, pop_000, n = 1)
most_rel <- slice_max(err_tbl, rel_err_pct, n = 1)
merged_shift <- err_tbl |>
  filter(parent %in% merged$province) |>
  summarise(pct = sum(poor_population_000) / sum(pop_000) * 100,
            pct_lo = sum(poor_population_000) / sum(pop_hi) * 100,
            pct_hi = sum(poor_population_000) / sum(pop_lo) * 100,
            max_shift = pmax(abs(pct - pct_lo), abs(pct_hi - pct)),
            .by = parent)
cat("\nRounding error on derived population (at published incidence +- 0.05 pp):\n")
cat(sprintf("  Smallest province by pop (%s, inc %.1f%%, poor %.2fk): pop %.2fk, range [%.2fk, %.2fk] (+-%.2fk, +-%.2f%%)\n",
            smallest$parent, smallest$poverty_incidence_pct, smallest$poor_population_000,
            smallest$pop_000, smallest$pop_lo, smallest$pop_hi, smallest$half_width_000, smallest$rel_err_pct))
cat(sprintf("  Largest relative pop error (%s, inc %.1f%%, poor %.2fk): pop %.2fk, range [%.2fk, %.2fk] (+-%.2fk, +-%.2f%%; single-row so incidence unaffected)\n",
            most_rel$parent, most_rel$poverty_incidence_pct, most_rel$poor_population_000,
            most_rel$pop_000, most_rel$pop_lo, most_rel$pop_hi, most_rel$half_width_000, most_rel$rel_err_pct))
cat(sprintf("  Max shift in merged-parent poverty_pct from +-0.05 pp rounding: %.3f pp (%s)\n",
            max(merged_shift$max_shift), merged_shift$parent[which.max(merged_shift$max_shift)]))

cat(sprintf("\nOutput summary: poverty_pct range [%.2f%%, %.2f%%] | poor_000 sum = %.2f | population_000 sum = %.1f\n",
            min(out$poverty_pct), max(out$poverty_pct), sum(out$poor_000), sum(out$population_000)))

stopifnot(
  nrow(joined) == nrow(xw_pov),
  anyDuplicated(joined$geo_code) == 0,
  nrow(out) == 73,
  anyDuplicated(out$province) == 0,
  setequal(out$province, all_parents),
  all(out$poverty_pct >= 0 & out$poverty_pct <= 100),
  all(out$poor_000 > 0 & out$population_000 > 0),
  !anyNA(out),
  max(single$diff) < 1e-6
)
cat("CHECKS PASSED: 73 parents, 0 missing vs crosswalk, poverty_pct in [0, 100], 0 NA, single-row incidences exact\n")

dir.create("data/processed", showWarnings = FALSE)
write_csv(out, "data/processed/poverty_parent.csv")
cat("Wrote data/processed/poverty_parent.csv:", nrow(out), "rows\n")
