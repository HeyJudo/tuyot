# Pipeline

This file explains every data step in the project, one entry per task in `ROADMAP.md`. It feeds Section 2 of the paper. Anyone on the team should be able to read an entry and explain the step without opening the code.

## How the pipeline is organized

The pipeline follows ETL (Extract, Transform, Load), which is the Obtain and Scrub part of OSEMN.

| Stage | Phase | What happens | Where the files go |
|---|---|---|---|
| Extract (Obtain) | Phase 1 | Download each source once and save it exactly as published. | `data/raw/` (not in git, frozen in OneDrive, D44) |
| Transform (Scrub) | Phase 2 | Clean and reshape the raw files so they line up: same provinces, same quarters, blanks marked as blanks. | `data/processed/` |
| Load | End of Phase 2 | The cleaned tables are written to `data/processed/` and committed. Phases 3-7 and teammate T read only from there. | `data/processed/` (in git) |

Every script is numbered in run order (`R/00_...R`, `R/01_...R`). `R/run_all.R` runs them all. Each script prints its row counts and stops with an error if a check fails, so a clean run is the proof that the step worked.

## Words used in this file

- **Palay**: unmilled rice, as harvested. PSA reports all rice output as palay. Milled rice is about 0.65 of palay by weight (D16).
- **Ecosystem**: irrigated or rainfed farms. PSA reports each one separately.
- **Quarter**: 3 months. Q1 = Jan-Mar, Q2 = Apr-Jun, Q3 = Jul-Sep, Q4 = Oct-Dec.
- **`..`**: PSA's mark for "no data". It is a blank, not a zero.
- **`geo_code`**: the number PSA gives each place in its tables. We match on it because some names repeat.
- **PSGC code**: the official Philippine code for each province. The map shapes carry it.
- **Parent province**: a province as it existed in 1987. Provinces split since then are added back into their parent so every series runs unbroken from 1987 (D12).
- **ONI**: NOAA's El Niño index, how much warmer than normal one patch of the Pacific is over 3 months, in °C.

---

## Dataset Summary

This datasheet overview summarizes every source, boundary rule, coverage limit, and software requirement in the pipeline. Complete column-by-column schemas appear in **Data Dictionaries** at the end of this file (ready for Section 2.5 or Appendix B of the paper).

### Data sources

| Source | Provider and ID | Coverage | Role in pipeline | Frozen raw snapshot |
|---|---|---|---|---|
| Palay production and area harvested | PSA OpenSTAT `0012E4EVCP0` (tonnes), `0022E4EAHC0` (hectares) | 1987-2025, quarterly, irrigated and rainfed | Core outcome and area/yield split (D20, D22) | `psa_production.csv`, `psa_area.csv` (PSA update 2026-10-29) |
| Conventional Oceanic Niño Index (ONI) | NOAA CPC `oni.ascii.txt` (ERSSTv6) | 1950-2026, overlapping 3-month seasons (1987-2025 used) | Lagged ENSO phase labels and event peak strength (D25, D41) | `oni.ascii.txt` (NOAA update 2026-11-03) |
| Monthly gridded rainfall | CHIRPS v2.0 via NOAA ERDDAP `chirps20GlobalMonthlyP05` | Jan 1987-Feb 2025, 0.05° (~5 km) Philippines box | Drought mechanism explanation and `wet_shock` check; never a model input (D07, D26, D46) | `chirps_ph_monthly.nc` (135.54 MB) |
| Province boundaries | faeldon/philippines-json-maps (NAMRIA/PSA PSGC 3Q 2026, release v1.1.1, commit `680e32e`) | 18 regions, 88 shapes (82 provinces + 6 non-provinces) | Dissolved to 73 parent provinces for rainfall extraction and maps (D12, D27, D40) | `data/raw/boundaries/` (18 GeoJSON files) |
| Provincial poverty (2023) | PSA OpenSTAT Table 2 `0031F3DF020` (%), Table 6 `0111F3DF060` (poor, '000) | 2023 full-year, national + 18 regions + 89 areas | Priority-score vulnerability layer only; never a loss predictor (D08, D28, D45) | `poverty_2023.csv` (PSA update 2026-08-03) |
| Per-capita rice consumption | PSA OpenSTAT `0011E5EPCC1` (Survey of Food Demand) | 5 survey periods; latest 2015-2016 national = 109.874 kg/person/yr milled | Converts milled tonnes at risk to people-fed equivalents (D16, D36, D43; paired with 128.43 kg available, D47) | `rice_consumption.csv` (PSA update 2026-07-27) |

- **Independent satellite check (outside Phase 1):** NOAA STAR rice-masked weekly Vegetation Health Index (VHI, 1987-2025, 82 provinces) is extracted and evaluated as an independent check of the loss map in `MODEL.md → 6.6` (`R/31_vhi_check.R`, `data/processed/vhi_quarterly.csv`). It is never a model input (D59, D69).

### Scope and coverage

- **Time span:** 1987-2025 (39 calendar years, 156 quarters). PSA 2025 values are preliminary; 2026 is excluded because harvests are incomplete and an El Niño is underway (D20).
- **Geography:** 73 parent provinces on 1987 boundaries (10 post-1987 split provinces dissolved back into their parents; Metro Manila/NCR excluded for having no palay data — D12, D48).
- **Series retention:** 480 of 584 province x quarter x ecosystem series are kept across 71 provinces, retaining **99.86%** of 1987-2025 national palay production. All 104 dropped series had median quarterly production under 500 t (D52).
- **El Niño events:** 12 events identified matching NOAA's episode rule with identical peaks (D60). Phase 6/7 models and Phase 5 event analyses use the **11 events from 1991-92 to 2023-24**, dropping `1987-88` because it sits on the 1987-89 flat-edge baseline and has no pre-event `irrigated_share` (D54, D61, D66, D70).
- **Unranked provinces (data gap, not safe):** 4 of 73 parent provinces (`Basilan`, `Batanes`, `Sulu`, `Tawi-tawi`) are unranked in dry-season Q1-Q2 analyses and Phase 7 priority lists for data reasons, not because they are low risk (D73). `Basilan` and `Batanes` have no kept series in any quarter; `Sulu` and `Tawi-tawi` keep rainfed series only in Q3.

### Reproducibility

- **Environment:** R 4.6.1 with 11 CRAN packages installed and verified by `R/00_packages.R`: `tidyverse` 2.0.0, `sf` 1.1.3, `terra` 1.9.60, `rpart` 4.1.27, `rpart.plot` 3.1.5, `lme4` 2.1.0, `lmerTest` 3.2.1, `httr` 1.4.9, `jsonlite` 2.0.0, `readxl` 1.5.0, and `ggtext` 0.2.0.
- **Frozen raw snapshots:** Raw files are preserved unchanged in `data/raw/` (OneDrive, excluded from git, D44) so external updates cannot alter results; all cleaned tables are committed in `data/processed/`.
- **Single-command rebuild:** Run `R/run_all.R` from the project root to verify packages and execute every numbered script (`R/00_...R` onward) in order, halting automatically if any `stopifnot` integrity check fails.

---

## Phase 0. Setup

### 0.1 Install packages
- Script: `R/00_packages.R`
- Input -> output: none -> packages installed in the user's R library
- What it does: installs any of the 9 packages the pipeline needs that are missing (from cloud.r-project.org), loads all 9 and prints each version.
- Decisions: sf and terra handle the map shapes and the rainfall grid (D26, D27). rpart.plot draws the decision tree (D33). lme4 fits the mixed-model challenger (D33). No new decision.
- Rows: not applicable. The first run installed sf, terra, rpart.plot and lme4 (plus the packages they depend on). The second run printed "Missing before install: none".
- Versions: tidyverse 2.0.0, sf 1.1.3, terra 1.9.60, rpart 4.1.27, rpart.plot 3.1.5, lme4 2.1.0, httr 1.4.9, jsonlite 2.0.0, readxl 1.5.0. R 4.6.1.
- Later additions: `lmerTest` 3.2.1 (Task 6.1, D62) and `ggtext` 0.2.0 (Task 7.4, D75) were added to `R/00_packages.R`, bringing the full environment to 11 packages.
- Warnings: "package 'sf' was built under R version 4.6.2" (also terra, rpart.plot, lme4). CRAN builds its Windows packages on the newest patch release of R. A patch difference (4.6.1 vs 4.6.2) is harmless.
- Check: `stopifnot(all(pkgs %in% .packages()))` stops the script if any package did not load.
- In plain words: before any analysis, one script makes sure every R tool we use is installed and loads. Anyone can rerun the project on a fresh computer by running it first. It prints the versions so the results can be reproduced with the same tools.
- Panel question: "How would someone else reproduce your results?" Answer: install R 4.6 and run `R/run_all.R`. Script 00 installs the packages and prints their versions, then every later script runs in order.

---

## Phase 1. Extract (OSEMN: Obtain)

Each script downloads one source and saves it unchanged in `data/raw/`. Nothing is cleaned here. If a file already exists, the script skips the download and only reruns its checks.

### 1.1 PSA palay production and area
- Script: `R/01_extract_psa.R`
- Input -> output: PSA OpenSTAT tables `0012E4EVCP0` (production, metric tons) and `0022E4EAHC0` (area harvested, hectares), PSA update of 2026-10-29 -> `data/raw/psa_production.csv` (2.1 MB), `data/raw/psa_area.csv` (2.1 MB)
- What it does: asks PSA's data service once per table for irrigated and rainfed palay, every place, 1987-2025, by quarter. Values are saved as PSA's text, including `..`.
- Decisions: D20 (1987-2025). Quarters only, because PSA's half-year and full-year rows would count the same harvest twice. `geo_code` is the key because names repeat (Negros, Sulu). D42 records the fixes this extract revealed.
- Rows: 34,008 rows per table (109 places x 39 years x 4 quarters x 2 ecosystems). 872 rows in each of the 39 years. 218 series (place x ecosystem), each 156 quarters long. 0 duplicate keys. 0 missing key values. `..` marks: 2,770 (production), 2,776 (area). Values that are neither a number nor `..`: 0.
- Places: 1 national total, 17 regions, 91 provinces, cities and repeated rows. The 10 provinces created after 1987 are all present. 9 of them show `0.00` before they existed. Maguindanao del Norte shows `..` until 2023, while Maguindanao del Sur carries old Maguindanao's history from 1987.
- Checks: `stopifnot` on 39 years, quarters 1-4, 2 ecosystems, 0 duplicates, 156 quarters per series, no stray values, the same places in both tables, all 10 new provinces present, and the old and new Negros rows never both holding data.
- Reliability: our national sums match PSA's published annual palay totals: 19.76M t (2022), 20.06M t (2023), 19.09M t (2024), and 4.82M ha of area (2023). Provinces add up exactly to the national total for 1987-2022. For 2023-2025 they fall 0.23-0.32% short, all of it in BARMM. PSA's table note explains why: the Eight Cluster Areas (63 villages that used to be in Cotabato) are counted in BARMM's total but in no province (D42 d). 2025 values are preliminary.
- In plain words: we pulled every province's quarterly rice harvest straight from PSA, split into irrigated and rainfed farms, and changed nothing. Our national totals match the numbers PSA publishes. PSA reshuffled some provinces over the years (Negros, BARMM, new provinces), and we wrote down how to stitch each one back together in the cleaning step.
- Panel question: "How do you know the PSA data is right?" Answer: our national sum matches PSA's published total every year we checked (20.06M t in 2023, 19.09M t in 2024). The provinces add up exactly to the national total, except for one BARMM gap that PSA itself documents and that we put back.

### 1.2 NOAA ONI
- Script: `R/02_extract_oni.R`
- Input -> output: NOAA Climate Prediction Center `oni.ascii.txt` -> `data/raw/oni.ascii.txt` (23,050 bytes, last changed by NOAA on 2026-11-03)
- What it does: saves NOAA's file unchanged, reads it, and checks that no season is missing or repeated and that the peaks we quote in D35 are right.
- Decisions: D25 (source and El Niño thresholds). D41 (all values are standard ONI from NOAA's ERSSTv6 sea temperatures, not NOAA's newer RONI).
- Rows: 921 seasons read (1950 to Aug-Oct 2026). Keeping 1987-2025: 921 -> 468 (39 years x 12 seasons). Missing: 0 in every column.
- Checks: `stopifnot` on the column names, no blanks, no repeated seasons, and every season from Dec-Feb 1987 to Nov-Jan 2025 present with no gaps.
- Spot checks: Oct-Dec 2015 = 2.45 (matches the roadmap). Peaks: Nov-Jan 1997 = 2.37, Nov-Jan 2015 = 2.59 (match D35). Latest: Aug-Oct 2026 = 2.46.
- Reliability: NOAA's Climate Prediction Center is the official ONI source. NOAA revises past values when it updates its sea temperature dataset (the older ERSSTv5 had Nov-Jan 2015 at 2.8, ERSSTv6 has 2.59), and the last 2 months can still change. In Feb 2026 NOAA switched its official monitoring to RONI (Aug-Oct 2026 RONI = 2.0).
- In plain words: ONI is NOAA's thermometer for El Niño. It is how much warmer than normal one patch of the Pacific was over 3 months. We saved NOAA's file and checked that every season from 1987 to 2025 is there exactly once, and that the record peaks match what we quote.
- Panel question: "NOAA now reports RONI. Why use ONI?" Answer: our whole history and our scenarios use one index, standard ONI. RONI runs about 0.4 lower right now, so mixing the two would make 2026 look weaker than past events. When we cite NOAA's forecast, we say which index it is in.

### 1.3 CHIRPS monthly rainfall
- Script: `R/03_extract_chirps.R`
- Input -> output: NOAA ERDDAP dataset `chirps20GlobalMonthlyP05` (variable `precip`, mm per month) -> `data/raw/chirps_ph_monthly.nc` (135.54 MB, a gridded map file)
- What it does: one download of monthly CHIRPS v2.0 rainfall on a 0.05° grid (about 5 km cells) for a box around the Philippines (longitude 116-127, latitude 4-21.5), Jan 1987 to Feb 2025, then checks it with terra.
- Decisions: D26 (source and box). D07 (rainfall explains why harvests drop, it is never used to predict). ERDDAP's last month is Feb 2025.
- Rows: 458 monthly maps, each 351 x 221 = 77,571 cells. 60,453 cells are sea and blank in every map (77.9%), which leaves 17,118 land cells. Values 0.00 to 1,850.32 mm per month, average 221.37.
- Checks: `stopifnot` on 458 maps, one for every month Jan 1987 to Feb 2025 with no gaps or repeats, the box within one cell of what we asked for, all values >= 0, and no map fully blank. Every province shape from 1.4 lies inside the box (0 km² outside).
- Reliability: CHIRPS is made by the Climate Hazards Center at UC Santa Barbara (Funk et al. 2015). We compared Jan 2016 cell by cell with the Center's own file: identical over all 17,118 land cells. Over Philippine land, the 1991-2020 average is 2,704 mm per year, vs 2,626 mm in the World Bank Climate Knowledge Portal (3% higher). Jan-Apr rainfall fell 70% below normal in 1998, 65% in 2016 and 43% in 2024, all El Niño dry seasons.
- Limits: few PAGASA weather stations feed CHIRPS, and most are on the coast, so inland areas rely more on satellite estimates. Satellites tend to underestimate rain on mountains (Cordillera, Sierra Madre). The Mar-Dec 2025 gap does not matter because rainfall is never a model input (D07).
- Warning: "package 'terra' was built under R version 4.6.2". Harmless (see 0.1).
- In plain words: we downloaded monthly rainfall maps of the Philippines on a 5 km grid, from Jan 1987 to Feb 2025. Each map shows how many millimeters of rain fell on land. In past El Niño dry seasons, rain dropped 40-70% below normal, which is the drought that hurts rainfed rice.
- Panel question: "Why trust satellite rainfall instead of PAGASA stations?" Answer: CHIRPS combines PAGASA station data with satellite estimates, so it covers every province, including those with no station. Its long-term average is within 3% of the World Bank figure for the Philippines.

### 1.4 Province boundaries
- Script: `R/04_extract_boundaries.R`
- Input -> output: faeldon/philippines-json-maps, low-detail province shapes, PSGC 3Q 2026 -> `data/raw/boundaries/` (18 files, 622,337 bytes)
- What it does: lists the folder on GitHub at a fixed version, downloads each region's file unchanged, checks each file's size against the listing, then checks codes, map projection and names.
- Decisions: D27 (shapes that carry PSGC codes). D40 (18 regions, not 17, because the Negros Island Region was re-created in 2024). The 1987 parent shapes are built later in task 2.4.
- Rows: 18 files -> 88 shapes. 82 provinces, 4 Metro Manila districts, and 2 shapes with no level (City of Isabela, BARMM Special Geographic Area). Coordinates in WGS 84 (EPSG:4326), the standard latitude and longitude. Missing: 0 codes, 0 names, 2 levels (the 2 shapes above).
- Checks: `stopifnot` on 18 files, a unique PSGC code on every shape, all files in EPSG:4326, and exactly 82 provinces.
- D12 names: all 10 split provinces and 7 of the 9 parents are present. Kalinga-Apayao and Maguindanao are missing by design. They no longer exist and are rebuilt by joining their current parts.
- Reliability: made by faeldon from NAMRIA and PSA shapes. Release v1.1.1 (2026-11-07). The province count matches PSA's official 82 for 30 Sep 2026 (psa.gov.ph/classification/psgc/summary). The low-detail coastlines are simplified, which affects rainfall a little in small island provinces.
- Warning: "package 'sf' was built under R version 4.6.2". Harmless (see 0.1).
- In plain words: we downloaded the outlines of every Philippine province, each tagged with its official PSA code. The code lets us match shapes to PSA data without relying on spelling. Two old provinces (Kalinga-Apayao, Maguindanao) are rebuilt later by joining their current parts.
- Panel question: "Why 88 shapes when PSA lists 82 provinces?" Answer: the extra 6 are 4 Metro Manila districts, Isabela City and the BARMM Special Geographic Area. None of them is a province.

### 1.5 PSA poverty 2023
- Script: `R/05_extract_poverty.R`
- Input -> output: PSA OpenSTAT Table 2 `0031F3DF020` (share of people who are poor, %) and Table 6 `0111F3DF060` (number of poor people, thousands), PSA update of 2026-08-03 -> `data/raw/poverty_2023.csv` (8.6 KB)
- What it does: pulls both 2023 values for every place and joins the two tables on PSA's place code. Values and PSA's footnote marks are kept as published.
- Decisions: D28 (Tables 2 and 6, 2023). D08 (poverty is used only to decide who gets help first). We use the plain tables, not the "a" versions, because in the plain tables each province includes its cities.
- Rows: 108 (Table 2) and 108 (Table 6) -> 108 joined. 1 national, 18 regions, 89 areas (80 provinces, 4 Metro Manila districts, Isabela City, Cotabato City, and Maguindanao plus its two halves, del Norte and del Sur). Names agree across the two tables: 108 of 108. Missing: 0. Values that are not numbers: 0.
- Checks: `stopifnot` on 108 unique rows, matching names, both values for every area, the poverty share between 0 and 100, and a number of poor people above 0.
- Values: from 0.5% poor (Ilocos Norte) to 47.6% (Zamboanga del Norte). National: 15.5%, 17.54M poor people, matching PSA's 2023 press release.
- Notes for 2.1 and 2.5: total population = number poor ÷ share poor. Task 2.5 needs it to combine merged provinces (D28). Isabela City goes to Basilan and Cotabato City to Maguindanao. Use the Maguindanao row or its two halves, never both, so nobody is counted twice. These are survey estimates, so small provinces carry more sampling error.
- In plain words: for each province, PSA tells us what share of people are poor and how many poor people there are. We use it only to decide who should get help first, not to predict rice loss. Our national number matches PSA's official 15.5%.
- Panel question: "Why 2023 poverty for a 2026-27 forecast?" Answer: 2023 is PSA's latest full-year estimate by province. Poverty changes slowly and only ranks who is most vulnerable (D08), so the latest year is the right one.

### 1.6 PSA per-capita rice consumption
- Script: `R/06_extract_consumption.R`
- Input -> output: PSA OpenSTAT table `0011E5EPCC1` (Survey of Food Demand, yearly food eaten per person), PSA update of 2026-07-27 -> `data/raw/rice_consumption.csv` (34 KB)
- What it does: pulls rice eaten per person for every place and all 5 survey periods. It also reads the unit from the table's description and saves it as a column.
- Decisions: D36 (people-fed formula), D43 (value 109.874 kg). The similar table `0011E5EPCC0` stops at 2012, so we use this one.
- Rows: 550 rows (110 places x 5 periods). Missing key values: 0. Duplicate keys: 0. Values that are not numbers: 43 (`.`, old region groupings and some cities).
- Checks: `stopifnot` on one unit that says "kilogram", the item "Rice", 5 periods per place, 0 duplicates, and a latest national value between 60 and 200.
- Values: national 104.273 kg (1995), 105.768 (1999-2000), 119.080 (2008-2009), 114.265 (2012), 109.874 (2015-2016). Unit (from PSA): kilograms per person per year, milled rice as eaten.
- Reliability: PSA is the official source. The 2012 and 2015-2016 values match figures from PSA's survey quoted in the press. Limits: the survey is about 10 years old, and it leaves out leftovers and waste. PSA's supply figure is higher, about 119 kg, because it counts all rice available, not only rice eaten.
- In plain words: this is how much rice an average Filipino eats in a year, about 110 kg, from a PSA household survey. We use it to turn lost tonnes of rice into the number of people that rice would have fed for a year.
- Panel question: "Why a 2015-2016 number?" Answer: it is the latest in PSA's survey table. Eating habits change slowly. A newer supply-based figure (about 119 kg) would lower people fed by about 8%, which does not change which provinces rank first.

---

## Phase 2. Transform (OSEMN: Scrub)

This is the cleaning step of ETL. Each source arrives in its own shape: PSA counts by place code and quarter, the map shapes use PSGC codes and today's 82 provinces, rainfall comes as a grid of 5 km cells, ONI comes as overlapping 3-month seasons, and poverty uses its own place list. Phase 2 makes them line up on the same 73 parent provinces and the same 156 quarters (1987 Q1 to 2025 Q4). Blanks stay blank. Nothing is guessed or filled in. The cleaned tables in `data/processed/` are the "Load" step: every later phase and teammate T read only from there.

### 2.1 Province crosswalk
- Script: `R/07_crosswalk.R`
- Input -> output: `data/raw/psa_production.csv`, `data/raw/boundaries/` (18 files), `data/raw/poverty_2023.csv` -> `data/processed/province_crosswalk.csv` (269 rows, 73 parents)
- What it does: gives every PSA row, map shape and poverty row its 1987 parent province, its region, and a `rule` that says why it maps there. The `code` column is each source's own key (PSA `geo_code`, map PSGC code, poverty `geo_code`). Poverty codes are not the same numbers as PSA harvest codes.
- Decisions: D12 (split provinces), D42 (Negros, empty city rows, BARMM gap), D48 (parent names, regions, cities, Maguindanao in poverty).
- Rows: PSA 109 places -> 92 kept (91 provinces and cities + the BARMM region row). Map shapes 88. Poverty 108 -> 89 area rows. Crosswalk 269 = 92 + 88 + 89. Missing `parent` and `region`: 12 each, all on purpose (4 empty PSA rows, 4 Metro Manila shapes, 4 Metro Manila poverty rows). 0 repeated source x code rows.
- Rules (rows): PSA self 71, split 11, city 2, nir_2024 3, drop_all_na 4, barmm_residual_2023 1. Map shapes self 71, split 11, city 1 (Isabela City), barmm_sga 1, Metro Manila 4. Poverty self 72, split 9, city 2 (Isabela City, Cotabato City), child_of_parent_row 2 (Maguindanao del Norte and del Sur), Metro Manila 4.
- Merged parents (PSA codes): Kalinga-Apayao 3+6, Iloilo 51+52, Leyte 65+67, South Cotabato 92+93, Davao del Norte 84+85, Davao del Sur 86+87+89, Zamboanga del Sur 74+75+76, Surigao del Norte 98+99, Maguindanao 105+106, Cotabato 91+102 (the BARMM gap), Negros Occidental 53+55, Negros Oriental 62+56, Siquijor 63+57.
- Checks: `stopifnot` on 0 unmatched names, 0 rows mapped to a name outside the parent list, all 11 split-province rows found in PSA and in the map shapes and mapped to the right parent (poverty: 11, also right), every parent present in all 3 sources, exactly the 4 empty PSA rows of D42 b, 3 Negros Island Region rows, and 73 parents.
- In plain words: provinces were split and renamed after 1987, and each source spells them its own way. This table is the translator. It says which of the 73 provinces of 1987 every data row and every map shape belongs to, so later steps can add the pieces back together.
- Panel question: "Why merge new provinces back into old ones instead of keeping 82?" Answer: a province like Davao de Oro has no harvest record before 1998, so it has no normal to compare El Niño against. Merging it into its 1987 parent keeps one unbroken 1987-2025 series per province (D12).

### 2.2 Clean PSA
- Script: `R/08_clean_psa.R`
- Input -> output: `data/raw/psa_production.csv`, `data/raw/psa_area.csv`, `data/processed/province_crosswalk.csv` -> `data/processed/psa_clean.csv` (18,720 rows: `province, region, year, quarter, ecosystem, production_t, area_ha, yield_t_ha`), `data/processed/dropped_series.csv` (104 rows)
- What it does: puts harvest and area side by side, turns PSA's `..` into blanks, adds every province and city into its 1987 parent, and puts back the BARMM gap. It then checks the result against PSA's national total and leaves out series too small to give a fair % loss.
- Decisions: D12 and D48 (parents from the crosswalk), D20 (1987-2025), D42 (Negros, empty rows, pre-split zeros, BARMM gap, national check), D22 (loss is measured on tonnes), D23 and D52 (small-series rule, applied per province x quarter x ecosystem).
- How the D42 rules are applied: the 4 empty city rows are dropped. A split province's `0.00` before it existed adds 0 to its parent, and so does Maguindanao del Norte's `..` before 2024. For Negros, the old rows count to 2023 and the Negros Island Region rows from 2024, and the unused side counts as 0. From 2023 Q1, BARMM's total minus its provinces goes to Cotabato: 45,159 t (2023), 61,083 t (2024), 62,659 t (2025).
- Rows: each raw file 34,008 -> 34,008 joined (harvest + area). 34,008 -> 28,704 rows for provinces, cities and the BARMM total -> 27,456 after dropping the 4 empty rows -> 27,144 without the BARMM total row -> 27,168 with the 24 BARMM gap rows (2023-2025 x 4 quarters x 2 ecosystems) -> 22,776 after adding up into 73 parents (73 x 156 x 2). Blank parent quarters: 0. Small-series rule: 584 series -> 480 kept, 104 dropped -> 18,720 rows (480 x 39 years).
- Cotabato with and without the BARMM gap (t): 2023 498,892 vs 544,051. 2024 483,867 vs 544,950. 2025 474,184 vs 536,843. Without it, Cotabato would show a false drop right in the 2023-24 test event. PSA does not say whether its own Cotabato figure still includes these villages (D42).
- Checks: `stopifnot` that the 73 parents add up to PSA's national total in all 312 quarter x ecosystem cells, for harvest and for area. The largest gap is 0.02 t and 0.02 ha (PSA's own rounding), allowed up to 0.03. The script also checks no repeated keys, no negative values, 39 years in every kept series, and that yield = harvest ÷ area wherever area > 0.
- Dropped series (all for a median under 500 t, none for blanks): 84 rainfed (Q1 24, Q2 33, Q3 19, Q4 8) and 20 irrigated. Most are off-season quarters where rainfed farms harvest nothing, such as Nueva Ecija rainfed Q1-Q3. Basilan and Batanes have no series left, and Sulu and Tawi-tawi keep only rainfed. The kept series hold 99.86% of all 1987-2025 harvest. 71 provinces remain: 69 with irrigated and 67 with rainfed series.
- Blanks in the output: 298 in `yield_t_ha` only. These quarters have 0 t on 0 ha, so there is no yield to compute.
- Review note (orchestrator): the first version applied D23 to whole province x ecosystem series, using the median over all 156 quarters. That dropped big rainfed series that harvest mainly in Q3-Q4, such as Nueva Ecija (117k t a year), Occidental Mindoro (94k) and Ilocos Sur (71k), because half their quarters are 0. Per quarter, the rule keeps 99.86% of the harvest instead of 97.18% and keeps rainfed data for 67 provinces instead of 50 (D52).
- In plain words: this step turns PSA's table into one clean list: 73 provinces, every quarter from 1987 to 2025, irrigated and rainfed apart. Split provinces are added back together, and the province totals still add up to PSA's national total every quarter. We leave out quarters where a province grows almost no rice of that kind, because a tiny harvest makes the % changes jump around for no real reason.
- Panel question: "Why add part of BARMM's harvest to Cotabato?" Answer: from 2023, PSA counts 63 villages that used to be in Cotabato in BARMM's total but in no province. Without them, Cotabato's rice would seem to drop by about 45-63k t a year in exactly the El Niño we test on. Adding them back makes the provinces sum to the national total again (D42).

### 2.3 Quarterly ONI
- Script: `R/09_oni_quarterly.R`
- Input -> output: `data/raw/oni.ascii.txt` -> `data/processed/oni_quarterly.csv` (156 rows: `year, quarter, oni_lag, enso_phase`)
- What it does: reads each 3-month ONI season as the value of its middle month (Dec-Feb = Jan). Then each quarter's `oni_lag` is the average of the 6 months in the 2 quarters before it, and the quarter is labeled El Nino, La Nina or Neutral.
- Decisions: D25 (the lag and the ±0.5 °C lines), D05 (why a lag), D49 (middle-month reading).
- Rows: 921 monthly values -> 308 lagged quarters -> 156 after keeping 1987-2025. Every value averages exactly 6 months. Missing: 0 in `oni_lag`, 0 in `enso_phase`.
- Phases: El Nino 41 quarters, La Nina 40, Neutral 75. El Nino quarters by quarter of the year: Q1 12, Q2 14, Q3 8, Q4 7. Most fall in Q1-Q2 because the lag moves the Nov-Jan peak onto the next dry-season harvest.
- Spot check: 2024 Q1 `oni_lag` = 1.5633, the average of 1.00, 1.25, 1.50, 1.74, 1.90 and 1.99 for Jul-Dec 2023. Highest values: 2016 Q2 2.29, 2016 Q1 2.09, 1998 Q2 2.08, 1998 Q1 2.04, 2024 Q2 1.70.
- Checks: `stopifnot` on 156 rows, no repeated year-quarter, 6 months behind every value, no blanks, and the spot check within 0.01.
- Note for 4.1 and 7.1: `oni_lag` is a 6-month average, so its peaks (highest 2.29) sit below the 3-month season peaks (2.59 in 2015-16). The D35 scenarios (2.4, 2.6, 3.0) use the 3-month season scale. Task 4.1 must take `oni_peak` from the 3-month seasons, or the scenarios would be compared with a smaller number.
- In plain words: rice harvested in Jan-Mar grew in the months before, so we measure El Niño by how warm the Pacific was in the 6 months before each harvest quarter. A quarter counts as El Niño when that average is at least 0.5 °C above normal, which is NOAA's own line.
- Panel question: "Why not use the ONI of the same quarter?" Answer: damage shows up at harvest, months after the dry spell. El Niño peaks in Nov-Jan and the losses land in the Jan-Jun harvests, so a 2-quarter lag lines the cause up with the effect (D05).

### 2.4 Province rainfall
- Script: `R/10_rain_province.R`
- Input -> output: `data/raw/chirps_ph_monthly.nc`, `data/raw/boundaries/` (18 files), `data/processed/province_crosswalk.csv` -> `data/processed/rain_quarterly.csv` (11,388 rows: `province, year, quarter, rain_mm, rain_anom_pct, rain_z, rain_note`), `data/processed/boundaries_1987.geojson` (73 shapes, 372 KB)
- What it does: merges today's province shapes into the 73 parent shapes, then works out each parent's rainfall every month. Each 5 km cell counts in proportion to how much of it lies inside the border, and sea cells are left out. The 3 months of each quarter are added up and compared with that province's normal for the same quarter in 1991-2020.
- Decisions: D12 and D48 (parents come from the crosswalk). D26 (area-weighted average, 1991-2020 normal). D46 (`rain_z` feeds the wet-shock check). D07 (rainfall explains, it never predicts). D50 (calendar quarters, incomplete quarters left blank).
- Rows: 88 shapes -> 84 after dropping the 4 Metro Manila shapes -> 73 parents. 73 parents x 458 months = 33,434 monthly values -> 11,096 complete quarters (1987 Q1 to 2024 Q4) -> 11,388 rows (73 x 156) after adding the 2025 rows. Normals: 292 (73 provinces x 4 quarters), 30 years each. Blanks: 292 in `rain_mm`, `rain_anom_pct` and `rain_z`, all of them 2025. 0 blanks in the key columns. 0 repeated keys.
- Columns: `rain_anom_pct` = how far the quarter was above or below normal, in %. `rain_z` = the same gap measured in standard deviations, so 2 means "unusually wet, about 1 quarter in 40". `rain_note` explains the blank 2025 rows.
- Checks: `stopifnot` on 73 unique valid shapes, the area weighting proven by hand for Iloilo, Jan 1987 (weighted 36.537 mm = by hand 36.537 mm, vs 38.353 mm unweighted), every parent with land cells, 73 x 156 rows, no repeated keys, no blanks in 1987-2024, rain >= 0, and all of 2025 blank with a note.
- Review checks (orchestrator): merged areas match the sum of their parts (291,746 vs 291,878 km²). The gap is all in Cotabato (-2.3%) and Basilan (-0.2%), where the BARMM Special Geographic Area and Isabela City shapes overlap their province, and the merge counts the overlap once. The average province gets 2,746 mm per year in 1991-2020, close to the 2,704 mm land average in 1.3.
- Sanity: in Q1 (Jan-Mar) the average province was 64.2% drier than normal in 1998, 55.8% in 2016 and 30.1% in 2024. These differ from the national Jan-Apr drops in 1.3 (70%, 65%, 43%) because Q1 has one month less and this is an average of 73 provinces, not one national total. 348 of 11,096 province-quarters (3.1%) have `rain_z` >= 2. That is a little above the 2.3% a bell curve gives, as expected for rainfall, which has more very wet quarters than very dry ones.
- Limits: the smallest provinces still get a value every month (Batanes about 7 cells, Camiguin 8, Siquijor 11). Shape coordinates are rounded to 5 decimals (about 1 m) to keep the file small for the website.
- In plain words: for each of the 73 provinces we worked out how much rain fell each quarter, and how that compares with the province's own normal for that quarter. In the El Niño dry seasons of 1998, 2016 and 2024 the average province got 64%, 56% and 30% less rain than normal. 2025 stays blank because the rainfall data stops in Feb 2025.
- Panel question: "Why weight by area instead of taking the cell at the province's center?" Answer: a province covers many 5 km cells and some sit only partly inside the border. Counting each cell by its share inside gives the rain the whole province received. One center cell could sit on a mountain or the coast and misrepresent the province (D26).

### 2.5 Poverty to parents
- Script: `R/11_poverty_parent.R`
- Input -> output: `data/raw/poverty_2023.csv`, `data/processed/province_crosswalk.csv` -> `data/processed/poverty_parent.csv` (73 rows: `province, region, poverty_pct, poor_000, population_000, n_source_rows`)
- What it does: gives each poverty row its parent province, works out each area's population (number poor ÷ share poor), then adds up poor people and population per parent and divides. Metro Manila is left out (no rice data) and so are Maguindanao del Norte and del Sur, because the Maguindanao row already holds both.
- Decisions: D28 (add people up first, never average percentages), D08 and D45 (poverty only feeds the priority score), D48 (crosswalk rules), D51 (the BARMM Special Geographic Area's poor stay unassigned).
- Rows: 108 poverty rows -> 89 area rows after the crosswalk join (19 national and region rows drop out) -> 83 after leaving out 4 Metro Manila rows and the 2 Maguindanao halves -> 73 parents (63 from one row, 10 merged from two). Blanks in the output: 0.
- Checks: `stopifnot` on 73 unique parents equal to the crosswalk's list, `poverty_pct` between 0 and 100, no blanks, and single-row parents equal to PSA's published value (largest difference 0.000). The Maguindanao row (597.49k poor) equals del Norte + del Sur (262.76k + 334.73k), so Cotabato City (140.92k) is not inside it and can be added without counting anyone twice.
- Totals: all areas together (Metro Manila included) have 17,450k poor and 112.6M people, vs PSA's national 17,539k poor and 113.2M people (-0.5%). Every region adds up within 0.01k poor except BARMM, which is 88.84k poor short. That gap is the BARMM Special Geographic Area, which has a regional total but no row of its own, the same gap found in the rice data (D42 d).
- Merged parents (share poor): Basilan 38.75% (with Isabela City), Davao del Norte 10.72%, Davao del Sur 14.53%, Iloilo 14.60%, Kalinga-Apayao 4.84%, Leyte 26.50%, Maguindanao 40.01% (with Cotabato City), South Cotabato 18.43%, Surigao del Norte 13.74%, Zamboanga del Sur 26.04%.
- Limits: PSA publishes the share poor with 1 decimal, so derived population carries rounding error. For merged parents it moves the share poor by at most 0.06 points (Basilan). These are survey estimates, and PSA advises against ranking provinces by them alone (D45).
- In plain words: PSA reports poverty for today's provinces and some cities, so we put the pieces back together into our 73 provinces. We add up poor people and total people first and then divide, so a small split-off province does not count as much as a big one.
- Panel question: "Why not just average the poverty rates of merged provinces?" Answer: an average treats a small province and a big one as equal. Guimaras (6.5% poor, about 190k people) and Iloilo (15.2%, about 2.6M people) average to 10.9%, but the true share for the two together is 14.6% (D28).

---

## Phase 3. Layer 1: province x quarter x ecosystem

Layer 1 is one row per province, year, quarter and ecosystem. It sets each harvest next to the harvest that was normal for it, so the gap can be read as El Niño's damage (D04, D09).

### 3.1 Expected harvest
- Script: `R/12_expected_harvest.R`
- Input -> output: `data/processed/psa_clean.csv`, `data/processed/oni_quarterly.csv` -> `data/processed/expected.csv` (18,720 rows: `province, year, quarter, ecosystem, expected_t, method, held_flat, loyo_expected_t`)
- What it does: for each of the 480 series (province x quarter x ecosystem), it fits a trend through the neutral years only. Three candidates compete: a straight line, a straight line with a jump in 1994, and a loess curve. Each is scored by leave-one-year-out (LOYO) RMSE: hide one neutral year, fit on the rest, predict the hidden year, and repeat for every neutral year. The best candidate is refit on all neutral years and gives the expected harvest for all 39 years.
- Decisions: D24 (neutral years only, scored by LOYO), D53 (winner per series, a tie keeps the simpler one), D54 (flat edges, fits below 0 set to 0), D55 (1994 step), D22 (tonnes, not yield). Loess uses `degree = 1` and `span = 0.75`, so each point is fit by a local straight line through the nearest 75% of years. That is steadier than the default curved fit with only 11-24 points per series. Bruce et al. ch4: choose models by out-of-sample RMSE, because in-sample fit always favors the more flexible model.
- Lookup: R's `predict.loess` help (via Context7) states that loess returns NA outside its data unless `surface = "direct"`. Flat edges (D54) make that setting unnecessary.
- Rows: 18,720 -> 18,720 after the ONI join (0 missing phase, 0 missing harvest). 480 series fit, 18,720 rows out (480 x 39). Neutral years per series: 11 to 24, median 24 (Q2 has only 11). 0 warnings from `lm` or `loess`.
- LOYO RMSE, as % of each series' mean neutral harvest:

  | Method | Series won | Median RMSE | Mean RMSE |
  |---|---|---|---|
  | Linear trend | 84 | 34.5% | 43.4% |
  | Linear + 1994 step | 86 | 34.2% | 42.5% |
  | Loess | 310 | 31.5% | 38.7% |
  | Kept winner per series | 480 | 30.7% | 37.6% |
  | Flat neutral mean (reference, never kept) | - | 49.1% | 56.9% |

  Loess wins most series in every quarter x ecosystem group, but each series keeps its own winner. The flat mean beats the kept winner in only 30 of 480 series. Biggest series: Nueva Ecija Q2 irrigated (loess 54,723 t vs line 76,443 t), Nueva Ecija Q4 irrigated (loess 82,100 vs line 82,421), Isabela Q4 irrigated (step wins, 82,614 vs line 82,941).
- 1994 check: in neutral years, the gap between actual and expected harvest should be near 0 both before and after 1994. With the step candidate (1990-93 / 1994-2000): Q1 +2.0% / -4.6%, Q2 -3.3% / +4.3%, Q3 -10.0% / +0.3%, Q4 +6.8% / -8.2%. Without it (review finding), Q2 was -7.9% / +11.0% and Q3 -16.5% / +6.8%.
- Flat edges: 1,064 values sit outside their series' neutral years and are held flat (1987: 480, 1988: 359, 1989: 225). No Q1 or Q2 is neutral before 1990. The first version extended the slope instead, which sent 1987-89 to 0 t in 74 series, e.g. Leyte Q2 irrigated harvested 56,655 t in 1987-88 against 0 t expected. That would have turned the 1987 El Niño into a fake gain.
- Zeros: 176 values in 45 series still fit below 0 and are set to 0. Most are pre-1994 Q2-Q3 series that grew from almost nothing. They hold 185,135 t, 0.032% of all 1987-2025 harvest, and get no % anomaly in 3.2.
- Checks: `stopifnot` on 480 series x 39 rows, no repeated keys, `expected_t` >= 0 with no blanks, a LOYO prediction for every neutral year and nowhere else (`loyo_expected_t` is blank in the 9,540 non-neutral rows by design), and LOYO differing from the full fit in more than 90% of neutral rows (it is 99.3%). That last check fails if the hidden year leaks into its own fit. 3.2 uses `loyo_expected_t` for the honest bias check and the z-score SD (D53).
- Review (Antigravity Claude Opus 5.5): rebuilt the fits and LOYO for 8 random series from scratch (same to 0.005 t) and confirmed no El Niño, La Niña or hidden year enters any fit or score. It found the 1994 calendar bias (fixed by D55) and the missing leak check (added).
- Limits: (1) Q3 and Q4 keep a neutral-year gap of up to 10% before 1994, so early El Niño losses in those quarters are less certain. Most El Niño quarters are Q1-Q2 (26 of 41), where the gap is under 5%. (2) Q2 has only 11 neutral years (1990, 1991, 1993, 1994, 1997, 2002, 2004, 2013, 2014, 2017, 2025), with long gaps (1998-2001, 2005-2012, 2018-2024). Its expected values there are interpolated between few points. The 2023-24 test event falls in the last gap, between 2017 and 2025. (3) The 1986-88 El Niño has no neutral years before it, so its expected harvest rests on the flat edge from about 1990. Task 4.1 should mark events before 1998 as less certain.
- In plain words: to measure a loss, we first need to know what a normal harvest would have been. For each province, quarter and farm type we draw a trend through the normal (neutral) years only, so El Niño cannot drag "normal" down. We test three trend shapes by hiding one year at a time and checking which one guesses it best. Each series keeps its best shape, and the smooth curve won most (310 of 480).
- Panel question: "Why not just use the average harvest as normal?" Answer: palay output more than doubled, from 8.5 million t in 1987 to 19.6 million t in 2025 (kept series), so an average would call every early year a loss and every recent year a gain. We tested it: the average misses a hidden normal year by 49% of the series' harvest, our trends by 31%.

### 3.2 Build Layer 1
- Script: `R/13_layer1.R`
- Input -> output: `data/processed/psa_clean.csv`, `expected.csv`, `oni_quarterly.csv`, `rain_quarterly.csv`, `poverty_parent.csv` -> `data/processed/layer1.csv` (18,720 rows x 19 columns: `province, region, year, quarter, ecosystem, production_t, area_ha, yield_t_ha, expected_t, anomaly_t, anomaly_pct, z_score, oni_lag, enso_phase, event_id, rain_mm, rain_anom_pct, wet_shock, poverty_pct`)
- What it does: puts every harvest next to its expected value, the El Niño reading for that quarter, the rainfall and the province's poverty. It then measures how far each harvest fell from normal, in tonnes (`anomaly_t`), in % (`anomaly_pct`) and in standard deviations (`z_score`).
- Decisions: D09 (Layer 1 grain), D31 and D53 (z = anomaly ÷ SD of the series' LOYO neutral anomalies), D46 (`wet_shock` = `rain_z` >= 2, blank in 2025), D56 (no % where expected < 500 t), D07 and D08 (rain and poverty are carried for explanation and the priority score, not as model inputs). `event_id` is blank until 4.1.
- Rows: 18,720 in `psa_clean` -> 18,720 after joining `expected` (inner join, every row matched) -> 18,720 after ONI (0 missing phase) -> 18,720 after rain (480 missing, all 2025) -> 18,720 after poverty (0 missing). 480 series x 39 years.
- Blanks per column: `anomaly_pct` 634 (expected < 500 t, D56), `yield_t_ha` 298 (0 t on 0 ha, from 2.2), `rain_mm`, `rain_anom_pct` and `wet_shock` 480 each (2025, no CHIRPS), `event_id` 18,720 (filled in 4.1). Every other column 0.
- Bias check (neutral quarters, 9,180 rows). The in-sample version is close to 0 almost by construction, because the trend was fit to these points. The LOYO version tests the trend on years it never saw.

  | Version | Mean % | Median % | Tonne-weighted % |
  |---|---|---|---|
  | In-sample (`expected_t`) | -0.60 | -0.83 | +0.38 |
  | LOYO (`loyo_expected_t`) | +1.32 | -1.08 | +0.52 |

  Both stay within about 1% of 0, so the expected harvest is not biased up or down.
- By phase: El Niño quarters average -7.02% (tonne-weighted -5.74%), La Niña +6.98% (+0.62%), neutral -0.60% (+0.38%). This is a first look, not the H1 test. 5.3 does the paired test by province.
- z-score flags (z <= -2) in `z_score`: El Niño 5.79% of quarters, La Niña 2.48%, neutral 0.74%. The neutral figure is too low to use as a baseline. A neutral year's gap is in-sample (the trend was fit to that year), so it sits close to the line, while the SD comes from hidden years (D53, a median 1.18 times the in-sample SD). El Niño and La Niña years were never in the fit, so their z is already out-of-sample. The fair neutral baseline uses the hidden-year gap: 1.74% at z <= -2 (D31 expected about 2%), 3.13% at z >= +2, SD 0.975. El Niño quarters are flagged 3.3 times as often as neutral ones on that baseline.
- Notes for 5.2 and 5.3 (from review): (1) Compare El Niño flag counts with the fair neutral baseline (1.74%), not with neutral `z_score` (0.74%). (2) The D56 floor blanks 4.4% of El Niño rows vs 3.2% of neutral, mostly 1987-89 flat-edge gains, so it slightly favors H1. The reviewer's version of the H1 paired test still found El Niño minus neutral = -5.0 points at a 100 t floor (p = 0.0006) and -6.3 at 500 t (p = 8e-6). It flipped to +59.7 (p = 0.33) only with no floor. 5.3 should print the tonne-weighted, per-province median and without-1987-89 versions next to the main result. (3) Neutral `anomaly_pct` is in-sample, which makes H1 slightly conservative. Using `loyo_expected_t` on the neutral side moves the difference from -6.3 to -8.0, so this goes in 5.3 as a robustness row. (4) Q2 SDs rest on 11 neutral years, so Q2 z-scores are noisier.
- D56 in numbers: with only expected = 0 blanked, the El Niño mean `anomaly_pct` was +77% and the largest value +219,900%, all from tiny bases (median expected 657 t among rows above +200%, most in 1987-89). The 500 t floor blanks 634 rows (176 of them expected 0) holding 0.073% of all harvest. Their `anomaly_t` and `z_score` stay. Largest remaining value: +1,622%. Middle 50%: -22.1% to +14.7%.
- `wet_shock`: 553 TRUE, 17,687 FALSE, 480 blank (2025).
- Review (Antigravity Claude Opus 5.5): reran the script into a scratch folder and got a byte-identical `layer1.csv`. It confirmed the join keys and types, the z denominator (smallest SD 163 t) and every number in this entry and D56. It found the wrong neutral flag baseline (fixed above) and a missing finite-z check (added). Basilan and Batanes are in the rain and poverty files but have no kept series (2.2), so the left joins drop them as intended.
- Checks: `stopifnot` on 480 x 39 rows, every join keeping all rows, no repeated keys, no blanks in `expected_t`, `enso_phase` or `poverty_pct`, every `z_score` finite, `anomaly_t` = actual - expected, `anomaly_pct` blank exactly where expected < 500 t, and rain and `wet_shock` blank exactly in 2025.
- In plain words: Layer 1 is one big table where every row is one province, one quarter and one kind of farm. Each row shows the actual harvest, the harvest we expected, and the gap between them. In normal years the gap averages about 0, which shows our "expected" is fair. In El Niño quarters the average gap is -7%, and 5.8% of them are unusually bad drops, about 3 times the share in normal quarters (1.7%).
- Panel question: "Why measure the drop in standard deviations as well as in %?" Answer: a 20% drop is ordinary for a province whose harvest swings a lot and alarming for a steady one. The z-score divides each gap by that series' own normal swing, so -2 means unusually bad for that place. We use the swing from years the trend never saw, so the line is not drawn too tight.

---

## Phase 4. Layer 2: province x ecosystem x El Niño event

### 4.1 Event list
- Script: `R/14_events.R`
- Input -> output: `data/processed/oni_quarterly.csv`, `data/raw/oni.ascii.txt`, `data/processed/layer1.csv` -> `data/processed/events.csv` (12 rows: `event_id, start, end, n_quarters, n_dry_quarters, oni_peak, peak_season, oni_lag_peak, less_certain, certainty_note, noaa_from, noaa_to, noaa_peak`). Also fills `event_id` in `layer1.csv`.
- What it does: groups back-to-back El Niño quarters into events and gives each one its strength, the highest 3-month ONI season among the months that feed the event's harvests. It then checks the list against NOAA's own episode rule.
- Decisions: D29 (event = run of El Niño quarters, strength = peak), D60 (peak window, event names, less-certain line), D35 and D41 (`oni_peak` is on the same 3-month conventional ONI scale as the 2.4 / 2.6 / 3.0 scenarios).
- Rows: 156 quarters -> 41 El Niño quarters -> 12 events. `layer1.csv` 18,720 -> 18,720. `event_id` is filled on the 4,822 El Niño rows and blank on the other 13,898. Every other column is byte-identical to 3.2's output, because Layer 1 is read and written back as text.
- Events, side by side with NOAA's rule (ONI >= 0.5 for 5 or more overlapping seasons) applied to the same file:

  | event_id | Harvest quarters | Quarters (Q1-Q2) | oni_peak (season) | NOAA episode | NOAA peak | Less certain |
  |---|---|---|---|---|---|---|
  | 1987-88 | 1987 Q1 to 1988 Q2 | 6 (4) | 1.49 (ASO 1987) | ASO 1986 to DJF 1988 | 1.49 | yes, flat-edge baseline |
  | 1991-92 | 1991 Q4 to 1992 Q4 | 5 (2) | 1.54 (DJF 1992) | MJJ 1991 to MJJ 1992 | 1.54 | yes, 1994 shift |
  | 1994-95 | 1995 Q1 to Q2 | 2 (2) | 0.97 (NDJ 1994) | SON 1994 to JFM 1995 | 0.97 | yes, 1994 shift |
  | 1997-98 | 1997 Q4 to 1998 Q3 | 4 (2) | 2.37 (NDJ 1997) | AMJ 1997 to MAM 1998 | 2.37 | no |
  | 2002-03 | 2003 Q1 to Q2 | 2 (2) | 1.19 (OND 2002) | JJA 2002 to JFM 2003 | 1.19 | no |
  | 2004-05 | 2005 Q1 to Q2 | 2 (2) | 0.71 (NDJ 2004) | JAS 2004 to JFM 2005 | 0.71 | no |
  | 2006-07 | 2007 Q1 to Q2 | 2 (2) | 0.88 (OND 2006) | ASO 2006 to DJF 2007 | 0.88 | no |
  | 2009-10 | 2010 Q1 to Q3 | 3 (2) | 1.50 (NDJ 2009) | JJA 2009 to FMA 2010 | 1.50 | no |
  | 2015-16 | 2015 Q2 to 2016 Q3 | 6 (3) | 2.59 (NDJ 2015) | SON 2014 to AMJ 2016 | 2.59 | no |
  | 2018-19 | 2019 Q1 to Q4 | 4 (2) | 1.05 (NDJ 2018) | ASO 2018 to MJJ 2019 | 1.05 | no |
  | 2019-20 | 2020 Q2 | 1 (1) | 0.75 (NDJ 2019) | SON 2019 to FMA 2020 | 0.75 | no |
  | 2023-24 | 2023 Q4 to 2024 Q3 | 4 (2) | 1.99 (NDJ 2023) | MJJ 2023 to MAM 2024 | 1.99 | no |

  All 12 NOAA-rule episodes that can feed 1987-2025 harvests match one event each, with the same peak. The 2026 episode (AMJ 2026 onward, 2.46 so far) is outside the harvest data.
- Things to know: (1) 2018-19 and 2019-20 are split by 2020 Q1, whose `oni_lag` is 0.4783, only 0.02 below the line. NOAA's rule also splits them, so we keep the rule and do not merge by hand. (2) The 1986-88 episode starts in ASO 1986, but our first El Niño harvest quarter is 1987 Q1 (`oni_lag` 1986 Q4 = 0.18), so the 1987 data edge cuts nothing off. (3) `oni_peak` is higher than `oni_lag_peak` for every event, because a 6-month average sits below its highest 3-month season (2.3 note). (4) 2006-07 ties between OND and NDJ 2006 at 0.88. The first is kept, and the name is the same either way.
- Review (Antigravity Gemini 4 Neon): reran the script in a temp folder and got byte-identical outputs. It found no off-by-one error in the quarter index, the feeding window or the names, and confirmed the `layer1.csv` change is exactly the 4,822 El Niño rows. Peak window alternatives: adding the run's own quarters or using only the Q1-Q2 feeding quarters changes 0 of 12 peaks, while dropping the lag (seasons in the run's own quarters) lowers 7 of 12 (2019-20 falls from 0.75 to 0.33). It found 3 weak checks and 1 latent bug, all fixed with no change to the outputs: a check that every in-window NOAA episode is matched (a merged 2018-20 run would have passed before), a no-gap check that replaces a check that was true by construction, an event with no Q1-Q2 quarter no longer gets marked "flat-edge", and the unmatched-episode printout now leaves out 2026.
- Checks: `stopifnot` on 12 events with unique names, 2023-24 present, no gaps in the quarters or inside runs, every event matched to its own NOAA-rule episode and every in-window episode matched, the same peak as NOAA, `oni_peak` >= `oni_lag_peak`, 2015-16 the strongest at 2.59, and `event_id` filled exactly on El Niño rows.
- In plain words: an El Niño event is a stretch of back-to-back El Niño harvest quarters. We found 12 from 1987 to 2025, the same 12 NOAA's own rule finds, with the same peak strength. The strongest are 2015-16 (2.59) and 1997-98 (2.37), the two events the 2026-27 scenarios compare against. The first 3 events are marked less certain because their expected harvest rests on weaker ground.
- Panel question: "Why is 2015-16's strength 2.59 when your El Niño reading never goes above 2.29?" Answer: the 2.29 is a 6-month average used to label quarters. Strength uses the highest 3-month season, which is how NOAA reports events and how the 2026-27 scenarios are written. Mixing the two scales would make next year look stronger than any past event.

### 4.2 Build Layer 2
- Script: `R/15_layer2.R`
- Input -> output: `data/processed/layer1.csv`, `events.csv` -> `data/processed/layer2.csv` (1,376 rows x 13 columns: `province, region, ecosystem, event_id, n_quarters, expected_t, actual_t, loss_t, loss_pct, oni_peak, less_certain, irrigated_share, high_risk`)
- What it does: for each province, farm type and El Niño event, it adds up the actual and expected harvest over the event's Q1-Q2 quarters and measures the gap in tonnes and %. It adds the event's strength, the province's irrigated share before the event and a high-risk flag. It also splits each event's national loss into less area harvested and lower yield.
- Decisions: D09 (Layer 2 grain), D57 (Q1-Q2 quarters only), D32 and D61 b (`irrigated_share`), D33 (`high_risk` = loss <= -10%), D61 a (small-base rule), D61 c (area vs yield split), D61 d (2015 Q2 kept), D58 (the main model reads `loss_pct`).
- Rows: 4,822 El Niño rows in Layer 1 -> 2,916 in Q1-Q2 -> 1,406 province x ecosystem x event groups -> 1,376 after the small-base rule (30 dropped, 0.016% of expected tonnes). 69 provinces (Sulu and Tawi-tawi harvest only in Q3). 821 irrigated and 555 rainfed rows. 98 rows sum fewer quarters than their event because D52 dropped that province's Q1 or Q2 series. Missing: `irrigated_share` 109 (all of 1987-88, on purpose). Every other column 0.
- Results:
  - `loss_pct`: median -8.0%, middle 50% -24.0% to +4.6%. 3 rows are -100% (no harvest at all).
  - High risk (loss <= -10%): 45.3% of rows. Irrigated 39.1%, rainfed 54.4%. This supports H2.
  - `irrigated_share`: median 0.705.
- National loss per event (Q1-Q2 El Niño quarters, tonnes), split into area harvested and yield:

  | Event | Quarters | Loss % | Area % | Yield % | Bigger |
  |---|---|---|---|---|---|
  | 1987-88 | 1987 Q1-Q2, 1988 Q1-Q2 | +0.08 | +2.77 | -2.61 | (no loss, flat-edge baseline) |
  | 1991-92 | 1992 Q1-Q2 | -10.41 | -7.22 | -3.44 | area |
  | 1994-95 | 1995 Q1-Q2 | -5.25 | -1.21 | -4.09 | yield |
  | 1997-98 | 1998 Q1-Q2 | -29.54 | -20.38 | -11.51 | area |
  | 2002-03 | 2003 Q1-Q2 | -9.55 | -6.78 | -2.97 | area |
  | 2004-05 | 2005 Q1-Q2 | -5.32 | -7.93 | +2.83 | area |
  | 2006-07 | 2007 Q1-Q2 | -0.38 | -3.68 | +3.42 | area |
  | 2009-10 | 2010 Q1-Q2 | -9.42 | -6.52 | -3.11 | area |
  | 2015-16 | 2015 Q2, 2016 Q1-Q2 | -4.31 | -4.54 | +0.24 | area |
  | 2018-19 | 2019 Q1-Q2 | -4.56 | -1.63 | -2.98 | yield |
  | 2019-20 | 2020 Q2 | -3.18 | -0.71 | -2.49 | yield |
  | 2023-24 | 2024 Q1-Q2 | -8.29 | -4.57 | -3.90 | area |

  All events together: area -4.87%, yield -2.08%, total -6.85%. Area is the bigger channel in 8 of the 11 losing events, which matches Roberts et al. 2009. Expected yield uses the D53 rule, and loess won in both quarters (LOYO RMSE Q1 0.089 vs line 0.106 t/ha, Q2 0.136 vs 0.154). Neutral years sit within 0.3% of expected yield. Area % and yield % multiply to the loss: (1 + area) x (1 + yield) = 1 + loss.
- 2015 Q2 (D61 d): 2015-16 is -4.31% nationally with 2015 Q2 and -7.32% without. 2015 Q2 alone was +2.11%, because the damage had not landed yet. The province median for 2015-16 is -8.15%. Its 10 rainfed series that only have a Q1 quarter skip 2015 Q2 and average -25.0%, against -9.4% for series with all 3 quarters (from review).
- Notes for 6.1-6.5:
  - (1) 45% high risk is not rare. In the 11 years where Q1 and Q2 are both neutral, the same -10% line flags 27.1% of rows (irrigated 21.8%, rainfed 34.8%), so normal year-to-year swing explains much of the 45%. D33's extra weight (only under 15%) will not switch on. `MODEL.md` should say that D11's "high-risk cases are rare" does not hold, and compare tree recall with this 27% neutral rate.
  - (2) `lm` drops 1987-88 because its `irrigated_share` is blank, so 6.1 trains on 1,150 rows and 6.4 cannot score `lm` on a held-out 1987-88. `lmer` (6.5) has no `irrigated_share` and keeps all 1,376 rows.
  - (3) Layer 2 has no `wet_shock` column. The D46 rerun in 6.1 rebuilds event losses from `layer1.csv`. Only 5 of the 2,916 Q1-Q2 El Niño rows are `wet_shock`.
  - (4) Cebu, Misamis Oriental and Siquijor show `irrigated_share` 1.0 because D52 dropped all their rainfed series. The review rebuilt the share from raw PSA area: Cebu is really 0.48 in 1991-92 and 0.90 in 2023-24. The effect on the 6.1 regression is under 0.01 RMSE points (D61 b).
- Review (Antigravity Gemini 4 Neon): reran the script in a temp folder and got a byte-identical `layer2.csv`. It recomputed the 1997-98 (-29.54%), 2023-24 (-8.29%) and 2015-16 numbers and the high-risk share, and confirmed no event year enters any `irrigated_share` window. It found:
  - The straight-line yield trend misread the area vs yield split. Fixed with the D53 rule, and 2023-24 changed from yield-led to area-led.
  - Two checks were true by construction and could not catch a leak. Replaced by a leakage check against each event's first year taken directly from Layer 1, an independent recompute of the 2023-24 shares, and a check that expected area x expected yield = expected tonnes.
  - The Cebu share bias, the high-risk base rate and the 2015-16 quarter mix (notes above).
  - The small-base rule was not written down. It is now D61 a.

  I checked the LOYO scores, the 2023-24 split, the Cebu shares and the 27.1% neutral rate myself. `layer2.csv` did not change.
- Checks: `stopifnot` on:
  - no repeated province x ecosystem x event, and expected >= 500 t per quarter on every row;
  - tonnes adding up to Layer 1's Q1-Q2 El Niño gap, both by row and nationally;
  - every `irrigated_share` window ending before the event's first year (from Layer 1), the 2023-24 shares matching a recompute from 2020-22, blanks only in 1987-88, and shares between 0 and 1;
  - expected area x expected yield = expected tonnes, with neutral yield within 2% of expected;
  - no blank `loss_pct` or `oni_peak`.
- In plain words: Layer 2 has one row per province, farm type and El Niño event, 1,376 rows in all. Each row says how much rice that province lost in the dry-season harvest of that event, against what we expected. The typical row lost 8%. Rainfed farms crossed the -10% line more often than irrigated ones (54% vs 39%). Nationally, most of the loss came from fewer hectares harvested, not from lower yield per hectare.
- Panel question: "Why is the irrigated share taken from the years before the event instead of the event itself?" Answer: during El Niño, farmers leave dry rainfed fields unplanted, so the event-year share rises because of the drought itself. Using it to explain the loss would let the answer leak into the input. The 3 years before show how protected the province was going in.

---

## Data Dictionaries

Complete column schemas for the two primary analytical tables (`layer1.csv` and `layer2.csv`) and a catalog of supporting processed tables in `data/processed/`. All types, ranges, and missing counts are verified directly against the committed CSV files.

### Layer 1: `data/processed/layer1.csv` (18,720 rows x 19 columns)

- **Grain:** one row per `province` x `year` x `quarter` x `ecosystem` (480 kept series x 39 years across 71 parent provinces; `Basilan` and `Batanes` have no kept series).
- **Primary key:** `(province, year, quarter, ecosystem)`.

| Column | Type | Units / Values | Missing | Meaning & Source |
|---|---|---|---|---|
| `province` | character | 71 parent provinces (1987 borders) | 0 | 1987 parent province name from `province_crosswalk.csv` (D12, D48). |
| `region` | character | 17 PSA regions | 0 | PSA region of the parent province's latest assignment, including NIR (D48). |
| `year` | integer | 1987 to 2025 | 0 | Calendar year of harvest (D20); 2025 PSA values are preliminary. |
| `quarter` | integer | 1 to 4 (Q1=Jan-Mar to Q4=Oct-Dec) | 0 | Calendar quarter of harvest. |
| `ecosystem` | character | `irrigated`, `rainfed` | 0 | Farm type reported by PSA (D03). |
| `production_t` | numeric | metric tons; 0 to 820,877 | 0 | Quarterly unmilled palay harvest from PSA OpenSTAT `0012E4EVCP0`, aggregated to 1987 parents with BARMM residual restored to Cotabato (D42). |
| `area_ha` | numeric | hectares; 0 to 130,169 | 0 | Quarterly area harvested from PSA OpenSTAT `0022E4EAHC0`, aggregated to 1987 parents. |
| `yield_t_ha` | numeric | metric tons/ha; 0.157 to 7.472 | 298 | `production_t / area_ha`; blank where 0 t harvested on 0 ha (Task 2.2). |
| `expected_t` | numeric | metric tons; 0 to 856,594.6 | 0 | Normal harvest from each series' best neutral-year trend (`linear`, `step`, or `loess`) chosen by LOYO RMSE with flat edges (D24, D53-D55). |
| `anomaly_t` | numeric | metric tons; -206,187.5 to +184,512.6 | 0 | Harvest gap `production_t - expected_t`; negative values indicate loss (D22). |
| `anomaly_pct` | numeric | percent; -100.0 to +1,622.2 | 634 | `100 * anomaly_t / expected_t`; blank where `expected_t < 500 t` to prevent tiny-base distortion (D56). |
| `z_score` | numeric | standard deviations; -8.03 to +20.45 | 0 | `anomaly_t` divided by the series' LOYO neutral-anomaly SD; `z <= -2` flags an unusual drop (D31, D53). |
| `oni_lag` | numeric | °C; -1.568 to +2.287 | 0 | Mean of the 6 monthly conventional ONI values (NOAA CPC ERSSTv6) from the 2 preceding quarters (D25, D41, D49). |
| `enso_phase` | character | `El Nino`, `La Nina`, `Neutral` | 0 | ENSO phase from `oni_lag`: `>= 0.5` El Niño, `<= -0.5` La Niña, otherwise Neutral (D25). |
| `event_id` | character | 12 IDs (`1987-88` to `2023-24`) | 13,898 | El Niño event identifier populated on all 4,822 El Niño rows; blank on Neutral and La Niña rows (Task 4.1, D60). |
| `rain_mm` | numeric | millimeters; 4.2 to 3,233.3 | 480 | Quarterly area-weighted CHIRPS v2.0 rainfall total per parent province; blank in 2025 because ERDDAP CHIRPS ends Feb 2025 (D26, D50). |
| `rain_anom_pct` | numeric | percent; -84.0 to +284.8 | 480 | Percent deviation of `rain_mm` from the province-quarter 1991-2020 normal; blank in 2025 (D26). |
| `wet_shock` | logical | `TRUE` (553), `FALSE` (17,687) | 480 | `TRUE` where quarterly rainfall `rain_z >= 2` (typhoon/flood sensitivity flag, D46); blank in 2025. |
| `poverty_pct` | numeric | percent; 0.5 to 47.6 | 0 | PSA 2023 population poverty incidence, population-weighted to 1987 parents (D28, D45); priority score only, never a model input (D08). |

### Layer 2: `data/processed/layer2.csv` (1,376 rows x 13 columns)

- **Grain:** one row per `province` x `ecosystem` x `event_id` over each event's Q1-Q2 dry-season El Niño quarters (69 provinces x 12 events, after dropping 30 rows below the 500 t/quarter floor; `Basilan`, `Batanes`, `Sulu`, and `Tawi-tawi` have no dry-season series).
- **Primary key:** `(province, ecosystem, event_id)`.

| Column | Type | Units / Values | Missing | Meaning & Source |
|---|---|---|---|---|
| `province` | character | 69 parent provinces | 0 | 1987 parent province name (D12, D48). Four provinces (`Basilan`, `Batanes`, `Sulu`, `Tawi-tawi`) are unranked in Q1-Q2 (D73). |
| `region` | character | 17 PSA regions | 0 | PSA region of the parent province (D48). |
| `ecosystem` | character | `irrigated` (821), `rainfed` (555) | 0 | Farm type (D03). |
| `event_id` | character | 12 IDs (`1987-88` to `2023-24`) | 0 | El Niño event identifier from `events.csv` (D29, D60). |
| `n_quarters` | integer | 1 to 4 quarters | 0 | Count of Q1-Q2 dry-season El Niño quarters summed for the row (D57). |
| `expected_t` | numeric | metric tons; 500.1 to 1,599,055 | 0 | Sum of `expected_t` across the row's Q1-Q2 quarters; all rows meet `>= 500 t * n_quarters` (D61 a). |
| `actual_t` | numeric | metric tons; 0 to 1,784,118 | 0 | Sum of actual `production_t` across the row's Q1-Q2 quarters (D57). |
| `loss_t` | numeric | metric tons; -224,116.5 to +185,062.9 | 0 | `actual_t - expected_t` over the event's Q1-Q2 quarters; negative values indicate loss. |
| `loss_pct` | numeric | percent; -100.0 to +600.5 | 0 | `100 * loss_t / expected_t`; primary outcome variable modeled in Phase 6 (D57, D58). |
| `oni_peak` | numeric | °C; 0.71 to 2.59 | 0 | Peak 3-month conventional ONI (ERSSTv6) in the event's feeding window (D60). |
| `less_certain` | logical | `TRUE` (335), `FALSE` (1,041) | 0 | `TRUE` for pre-1998 events (`1987-88`, `1991-92`, `1994-95`) affected by flat-edge baselines or the 1994 calendar shift (D60). |
| `irrigated_share` | numeric | proportion (0-1); 0.025 to 1.000 | 109 | Province irrigated share of harvested area over the 3 calendar years before the event (D32, D61 b); blank on all 109 rows of `1987-88`. |
| `high_risk` | logical | `TRUE` (623), `FALSE` (753) | 0 | `TRUE` when `loss_pct <= -10%`; classification target for the Task 6.2 decision tree (D33). |

### Other processed files

| File | Grain | Rows x Cols | Purpose |
|---|---|---|---|
| `events.csv` | El Niño event | 12 x 13 | Master catalog of 1987-2025 El Niño runs, Q1-Q2 counts, peak conventional ONI, certainty flags, and NOAA episode match (Task 4.1). |
| `province_crosswalk.csv` | Source x place code | 269 x 7 | Maps PSA harvest codes, PSGC map polygons, and PSA poverty rows to the 73 parent provinces of 1987 with explicit merge rules (Task 2.1). |
| `expected.csv` | Province x year x quarter x ecosystem | 18,720 x 8 | Neutral-year trend baselines (`expected_t`), winning method (`linear`, `step`, `loess`), flat-edge flag, and LOYO predictions (Task 3.1). |
| `province_typical_loss.csv` | Province x ecosystem | 118 x 14 | Mixed-model typical dry-season El Niño loss %, 80% typical and next-event intervals, regional means, and risk tiers across 11 events (Task 6.5, `MODEL.md → 6.5`). |
| `scenarios.csv` | Scenario x province x ecosystem | 354 x 21 | 2027 Q1-Q2 tonnes at risk, milled rice, people-fed equivalents (eaten and available), and ONI 2.4 / 2.6 / 3.0 what-if sensitivities (Task 7.1, `MODEL.md → 7.1`). |
| `priority_lists.csv` | Basis x scenario x list x province | 1,104 x 16 | Province-level priority rankings (`main`, `tonnes`, `loss_pct`, `tonnes_x_poverty`), robust flags, and 5,000-draw stability shares (Task 7.2, `MODEL.md → 7.2`). |
| `vhi_quarterly.csv` | Province x year x quarter | 10,850 x 7 | NOAA STAR rice-masked quarterly VHI and 1991-2020 anomalies for 70 parents; independent satellite validation of the loss map (Task 6.6, `MODEL.md → 6.6`). |

Phase 2 also saves six intermediate tables documented in Sections 2.2-2.5 (`psa_clean.csv` 18,720 x 8; `dropped_series.csv` 104 x 6; `oni_quarterly.csv` 156 x 4; `rain_quarterly.csv` 11,388 x 7; `poverty_parent.csv` 73 x 6; and `boundaries_1987.geojson`, 73 parent polygons), and Phase 6 saves three fitted model objects (`model_lm.rds`, `model_tree.rds`, `model_mixed.rds`).

