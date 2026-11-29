# Pipeline

Data steps, one entry per `ROADMAP.md` task. Feeds paper Section 2.

### 0.1 Install packages
- Script: `R/00_packages.R`
- Input -> output: none -> packages installed in the user R library
- What it does: installs any of the 9 pipeline packages that are missing (from cloud.r-project.org), loads all 9 and prints each version.
- Decisions: sf and terra handle boundaries and CHIRPS rainfall (D26, D27). rpart.plot draws the tree (D33). lme4 fits the mixed-model challenger (D33). No new decision.
- Rows: not applicable. First run installed sf, terra, rpart.plot, lme4 (plus their dependencies). Second run: "Missing before install: none".
- Versions: tidyverse 2.0.0, sf 1.1.3, terra 1.9.60, rpart 4.1.27, rpart.plot 3.1.5, lme4 2.1.0, httr 1.4.9, jsonlite 2.0.0, readxl 1.5.0. R 4.6.1.
- Warnings: "package 'sf' was built under R version 4.6.2" (also terra, rpart.plot, lme4). CRAN builds Windows binaries on the newest patch release. A patch difference (4.6.1 vs 4.6.2) is harmless.
- Check: `stopifnot(all(pkgs %in% .packages()))` fails if any package did not load.
- In plain words: before any analysis, one script makes sure every R tool we use is installed and loads. Anyone can rerun the project on a fresh computer by running it first. It prints the versions so the results can be reproduced with the same tools.
- Panel question: "How would someone else reproduce your results?" Answer: install R 4.6, run `R/run_all.R`. Script 00 installs the exact packages and prints their versions, then every later script runs in order.

### 1.4 Province boundaries
- Script: `R/04_extract_boundaries.R`
- Input -> output: faeldon/philippines-json-maps, low-res province GeoJSON, PSGC 3Q 2026 -> `data/raw/boundaries/` (18 files, 622,337 bytes)
- What it does: lists the folder through the GitHub API at a pinned commit, downloads each region file unchanged and checks its size against the listing, then checks codes, CRS and names.
- Decisions: D27 (PSGC-coded shapes). D40 (18 regions, not 17, because Negros Island Region was re-created in 2024). D12 parents are rebuilt later in task 2.4.
- Rows: 18 files -> 88 features. 82 provinces (`geo_level = Prov`), 4 NCR districts, 2 with no level (City of Isabela, BARMM Special Geographic Area). CRS WGS 84 (EPSG:4326). Missing: `adm1_psgc` 0, `adm2_psgc` 0, `adm2_en` 0, `geo_level` 2.
- Checks: `stopifnot` on 18 files, every feature has a unique `adm2_psgc` code, all files in EPSG:4326, exactly 82 provinces.
- D12 names: all 10 split provinces and 7 of 9 parents present. Kalinga-Apayao and Maguindanao are absent by design. They no longer exist and are rebuilt by dissolving their parts.
- Reliability: community-made by faeldon from NAMRIA and PSA shapes. Release v1.1.1 (commit of 2026-11-07). Province count matches PSA's official 82 for 30 Sep 2026 (psa.gov.ph/classification/psgc/summary). Low-res coastlines are simplified, which matters a little for rainfall in small island provinces.
- Warning: "package 'sf' was built under R version 4.6.2". Harmless patch difference (see 0.1).
- In plain words: we downloaded the outlines of every Philippine province, each tagged with its official PSA code. The code lets us match shapes to PSA data without relying on spelling. Two old provinces (Kalinga-Apayao, Maguindanao) are rebuilt later by joining their current parts.
- Panel question: "Why 88 shapes when PSA lists 82 provinces?" Answer: the extra 6 are 4 Metro Manila districts, Isabela City and the BARMM Special Geographic Area. None of them is a province.

### 1.2 NOAA ONI
- Script: `R/02_extract_oni.R`
- Input -> output: NOAA CPC `oni.ascii.txt` -> `data/raw/oni.ascii.txt` (23,050 bytes, Last-Modified 2026-11-03)
- What it does: saves the file unchanged, parses it, and checks season coverage, duplicates and the peaks quoted in D35.
- Decisions: D25 (source and thresholds). D41 (all values are conventional ERSSTv6 ONI, not NOAA's new RONI).
- Rows: 921 seasons parsed (1950 to ASO 2026). 1987-2025 filter: 921 -> 468 (39 years x 12 seasons). Missing: SEAS 0, YR 0, TOTAL 0, ANOM 0.
- Checks: `stopifnot` on column names, no NA, no duplicate season keys, and the 1987-2025 seasons equal the full expected sequence (no gaps).
- Spot checks: OND 2015 = 2.45 (matches roadmap). Peaks: NDJ 1997 = 2.37, NDJ 2015 = 2.59 (match D35). Latest: ASO 2026 = 2.46.
- Reliability: NOAA Climate Prediction Center, the official ONI source. Values get revised when NOAA updates its sea-temperature dataset (ERSSTv5 had NDJ 2015 at 2.8, ERSSTv6 has 2.59), and the last 2 months can still change. CPC switched official monitoring to RONI in Feb 2026 (ASO 2026 RONI = 2.0).
- In plain words: ONI is NOAA's thermometer for El Niño. It is how much warmer than normal one patch of the Pacific was over 3 months. We saved NOAA's file and checked that every season from 1987 to 2025 is there exactly once, and that the record peaks match what we quote.
- Panel question: "NOAA now reports RONI. Why use ONI?" Answer: our whole history and our scenarios use one index, conventional ONI. RONI runs about 0.4 lower right now, so mixing the two would make 2026 look weaker than past events. When we cite NOAA's forecast, we say which index it is in.

### 1.1 PSA palay production and area
- Script: `R/01_extract_psa.R`
- Input -> output: PSA OpenSTAT `2E/CS` tables `0012E4EVCP0` (production, metric tons) and `0022E4EAHC0` (area harvested, ha), PSA update of 2026-10-29 -> `data/raw/psa_production.csv` (2.1 MB), `data/raw/psa_area.csv` (2.1 MB)
- What it does: one API request per table for irrigated and rainfed palay, every geolocation, 1987-2025, quarters only. Values stay as PSA's text, including `..`.
- Decisions: D20 (1987-2025). Quarters only, because semester and annual rows would double count. `geo_code` is the key because names repeat (Negros, Sulu). D42 records the geolocation fixes this extract revealed.
- Rows: 34,008 API rows per table -> 34,008 labelled (109 geolocations x 39 years x 4 quarters x 2 ecosystems). 872 rows in each of the 39 years. 218 series, each 156 quarters. 0 duplicate keys. Missing key values: 0 in every key column. `..` markers: 2,770 (production), 2,776 (area). Values neither a number nor `..`: 0.
- Geolocations: 1 national, 17 regions, 91 provinces, cities and duplicates. The 10 post-1987 provinces are all present. 9 show `0.00` before they existed, and Maguindanao del Norte shows `..` until 2023, while Maguindanao del Sur carries old Maguindanao's history from 1987.
- Checks: `stopifnot` on 39 years, quarters 1-4, 2 ecosystems, 0 duplicates, 156 quarters per series, no stray values, same geolocations in both tables, all 10 new provinces present, Negros old and new series never overlap.
- Reliability: national sums match PSA's published annual palay totals: 19.76M t (2022), 20.06M t (2023), 19.09M t (2024), area 4.82M ha (2023). Provinces sum exactly to the national total for 1987-2022. For 2023-2025 they fall 0.23-0.32% short, all in BARMM. PSA's table note explains why: the Eight Cluster Areas (63 barangays from Cotabato) are in BARMM's total but in no province row (D42 d). 2025 values are preliminary.
- In plain words: we pulled every province's quarterly rice harvest straight from PSA, split into irrigated and rainfed farms, and changed nothing. Our national totals match the numbers PSA publishes. PSA reshuffled some provinces over the years (Negros, BARMM, new provinces), and we wrote down how to stitch each one back together in the cleaning step.
- Panel question: "How do you know the PSA data is right?" Answer: our national sum matches PSA's published total every year we checked (20.06M t in 2023, 19.09M t in 2024). The provinces add up exactly to the national total, except one BARMM gap that PSA itself documents and that we put back.

### 1.5 PSA poverty 2023
- Script: `R/05_extract_poverty.R`
- Input -> output: PSA OpenSTAT `1F/FY` Table 2 `0031F3DF020` (poverty incidence among population, %) and Table 6 `0111F3DF060` (magnitude of poor population, thousands), PSA update of 2026-08-03 -> `data/raw/poverty_2023.csv` (8.6 KB)
- What it does: pulls both 2023 values for every geolocation and joins the two tables on `geo_code`. Values and PSA footnote markers are kept as returned.
- Decisions: D28 (Table 2 and Table 6, 2023). D08 (poverty feeds only the priority score). The plain tables are used, not the "a" versions, because their provinces include their cities.
- Rows: 108 (Table 2) and 108 (Table 6) -> 108 joined. 1 national, 18 regions, 89 areas (80 provinces, 4 NCR districts, Isabela City, Cotabato City, Maguindanao plus del Norte and del Sur). Labels agree across tables: 108 of 108. Missing: 0 in every key column. Non-numeric values: 0.
- Checks: `stopifnot` on 108 unique rows, matching labels, every area has both values, incidence between 0 and 100, magnitude > 0.
- Values: incidence 0.5% (Ilocos Norte) to 47.6% (Zamboanga del Norte). National 15.5%, 17.54M poor. This matches PSA's 2023 full-year press release (15.5%, 17.54M).
- Notes for 2.1 and 2.5: total population = poor ÷ incidence, needed for D28's merged parents. Isabela City goes to Basilan and Cotabato City to the Maguindanao parent. Use the Maguindanao parent row or its two children, never both, so nothing is double counted. These are survey estimates, so small provinces carry sampling error.
- In plain words: for each province, PSA tells us what share of people are poor and how many poor people there are. We use it only to decide who should get help first, not to predict rice loss. Our national number matches PSA's official 15.5%.
- Panel question: "Why 2023 poverty for a 2026-27 forecast?" Answer: 2023 is PSA's latest full-year provincial estimate. Poverty changes slowly and only ranks vulnerability (D08), so the latest year is the right one.

### 1.6 PSA per-capita rice consumption
- Script: `R/06_extract_consumption.R`
- Input -> output: PSA OpenSTAT `1E/FD` table `0011E5EPCC1` (Survey of Food Demand, annual per capita consumption), PSA update of 2026-07-27 -> `data/raw/rice_consumption.csv` (34 KB)
- What it does: pulls rice consumption per person for every geolocation and all 5 survey periods, all barangays. It also reads the unit from the table's PX metadata and saves it as a column.
- Decisions: D36 (people-fed formula), D43 (value 109.874 kg). The sibling table `0011E5EPCC0` stops at 2012, so this one is used.
- Rows: 550 API rows -> 550 (110 geolocations x 5 periods). Missing key values: 0. Duplicate keys: 0. Non-numeric values: 43 (`.`, old region groupings and some cities).
- Checks: `stopifnot` on one unit containing "kilogram", commodity "Rice", 5 periods per geolocation, 0 duplicates, latest national value between 60 and 200.
- Values: national 104.273 (1995), 105.768 (1999-2000), 119.080 (2008-2009), 114.265 (2012), 109.874 (2015-2016). Unit (PSA): kilograms per person per year, rice as eaten (milled).
- Reliability: PSA is the official source. The 2012 and 2015-2016 values match figures quoted in the press from PSA's survey. Limits: the survey is about 10 years old, and it excludes leftovers and waste. PSA's supply-based figure (Supply Utilization Accounts) is higher, about 119 kg, because it counts all rice available, not only rice eaten.
- In plain words: this is how much rice an average Filipino eats in a year, about 110 kg, from a PSA household survey. We use it to turn lost tonnes of rice into the number of people that rice would have fed for a year.
- Panel question: "Why a 2015-2016 number?" Answer: it is the latest in PSA's survey table. Eating habits change slowly. A newer supply-based figure (about 119 kg) would lower people fed by about 8%, which does not change which provinces rank first.

### 1.3 CHIRPS monthly rainfall
- Script: `R/03_extract_chirps.R`
- Input -> output: NOAA ERDDAP `chirps20GlobalMonthlyP05` (variable `precip`, mm/month) -> `data/raw/chirps_ph_monthly.nc` (135.54 MB)
- What it does: one ERDDAP request for monthly 0.05° CHIRPS v2.0 rainfall over the Philippines box (lon 116-127, lat 4-21.5), Jan 1987 to Feb 2025, saved as NetCDF, then checked with terra.
- Decisions: D26 (source, box, no `chirps` or `exactextractr` package). D07 (rainfall explains the mechanism only, it is not a forecast input). ERDDAP's last month is Feb 2025 (dataset runs 1981-01 to 2025-02).
- Rows: 458 monthly layers x 77,571 cells (351 x 221). 60,453 ocean cells are NA in every layer (77.9%), leaving 17,118 land cells. Values 0.00 to 1,850.32 mm/month, mean 221.37.
- Checks: `stopifnot` on 458 layers, dates equal to every month Jan 1987 to Feb 2025 with no gaps or duplicates, extent within one cell of the box, all values >= 0, no layer fully NA. Every province boundary from 1.4 lies inside the box (0 km² outside).
- Reliability: CHIRPS is made by the UCSB Climate Hazards Center (Funk et al. 2015). Jan 2016 was compared pixel by pixel with CHC's official file: identical, max difference 0.00 mm over 17,118 land cells. Over Philippine land, the 1991-2020 mean is 2,704 mm/year, vs 2,626 mm in the World Bank Climate Knowledge Portal (+3%). Jan-Apr rainfall fell 70% below normal in 1998, 65% in 2016 and 43% in 2024, all El Niño dry seasons.
- Limits: few PAGASA stations feed CHIRPS, mostly coastal, so interiors rely on satellite estimates. Satellite rain tends to be underestimated on mountains (Cordillera, Sierra Madre). The Mar-Dec 2025 gap does not matter because rainfall is never a model input (D07).
- Warning: "package 'terra' was built under R version 4.6.2". Harmless patch difference (see 0.1).
- In plain words: we downloaded monthly rainfall maps of the Philippines on a 5 km grid, from Jan 1987 to Feb 2025. Each map shows how many millimeters of rain fell on land. In past El Niño dry seasons, rain dropped 40-70% below normal, which is the drought that hurts rainfed rice.
- Panel question: "Why trust satellite rainfall instead of PAGASA stations?" Answer: CHIRPS blends PAGASA station data with satellite estimates, so it covers every province, including those with no station. Its long-term average is within 3% of the World Bank figure for the Philippines.

### 2.1 Province crosswalk
- Script: `R/07_crosswalk.R`
- Input -> output: `data/raw/psa_production.csv`, `data/raw/boundaries/` (18 files), `data/raw/poverty_2023.csv` -> `data/processed/province_crosswalk.csv` (269 rows, 73 parents)
- What it does: gives every PSA palay row, boundary shape and poverty row its 1987 parent province, region and a `rule` that says why. `code` is each source's own key (PSA `geo_code`, boundary `adm2_psgc`, poverty `geo_code`).
- Decisions: D12 (split list), D42 (Negros, dropped city rows, BARMM residual), D48 (names, region, cities, Maguindanao in poverty).
- Rows: PSA 109 geolocations -> 92 kept (91 level-4 rows + BARMM region row). Boundaries 88. Poverty 108 -> 89 area rows. Crosswalk 269 = 92 + 88 + 89. Missing `parent` and `region`: 12 each, all by design (4 all-`..` PSA rows, 4 NCR shapes, 4 NCR poverty rows). 0 duplicate source x code rows.
- Rules (rows): PSA self 71, split 11, city 2, nir_2024 3, drop_all_na 4, barmm_residual_2023 1. Boundary self 71, split 11, city 1 (Isabela City), barmm_sga 1, NCR 4. Poverty self 72, split 9, city 2 (Isabela City, Cotabato City), child_of_parent_row 2 (Maguindanao del Norte/Sur), NCR 4.
- Merged parents (PSA codes): Kalinga-Apayao 3+6, Iloilo 51+52, Leyte 65+67, South Cotabato 92+93, Davao del Norte 84+85, Davao del Sur 86+87+89, Zamboanga del Sur 74+75+76, Surigao del Norte 98+99, Maguindanao 105+106, Cotabato 91+102 (residual), Negros Occidental 53+55, Negros Oriental 62+56, Siquijor 63+57.
- Checks: `stopifnot` on 0 unmatched names, 0 names mapped outside the parent list, all 11 D12 split rows found in PSA and boundaries and mapped to the right parent (poverty: 11, also right), every parent present in all 3 sources, exactly the 4 D42 b drop codes, 3 NIR rows, 73 parents.
- In plain words: provinces got split and renamed since 1987, and each source spells them its own way. This table is the translator. It says which of today's 73 1987-era provinces every row and every map shape belongs to, so later steps can add the pieces back together.
- Panel question: "Why merge new provinces back into old ones instead of keeping 82?" Answer: a province like Davao de Oro has no harvest record before 1998, so it has no normal to compare El Niño against. Merging into the 1987 parent keeps one unbroken 1987-2025 series per province (D12).

### 2.3 Quarterly ONI
- Script: `R/09_oni_quarterly.R`
- Input -> output: `data/raw/oni.ascii.txt` -> `data/processed/oni_quarterly.csv` (156 rows: `year, quarter, oni_lag, enso_phase`)
- What it does: treats each 3-month ONI season as the value of its middle month, then sets each quarter's `oni_lag` to the mean of the 6 months in the 2 quarters before it and labels the phase.
- Decisions: D25 (lag and ±0.5 thresholds), D05 (why lag), D49 (middle-month convention).
- Rows: 921 monthly values -> 308 lagged quarters -> 156 after the 1987-2025 filter. Every value uses exactly 6 months. Missing: `oni_lag` 0, `enso_phase` 0.
- Phases: El Nino 41, La Nina 40, Neutral 75. El Nino quarters by quarter of the year: Q1 12, Q2 14, Q3 8, Q4 7. More in Q1-Q2 because the lag pushes Nov-Jan peaks into the next dry season.
- Spot check: 2024 Q1 `oni_lag` = 1.5633 = mean(1.00, 1.25, 1.50, 1.74, 1.90, 1.99) for Jul-Dec 2023. Highest: 2016 Q2 2.29, 2016 Q1 2.09, 1998 Q2 2.08, 1998 Q1 2.04, 2024 Q2 1.70.
- Checks: `stopifnot` on 156 rows, 0 duplicate year-quarters, 6 months behind every value, no NA, spot check within 0.01.
- Note for 4.1 and 7.1: `oni_lag` is a 6-month mean, so its peaks (max 2.29) sit below seasonal ONI peaks (2.59 in 2015-16). The D35 scenarios (2.4, 2.6, 3.0) are on the seasonal scale. 4.1 must compute `oni_peak` from seasonal ONI, or the scenarios would be compared with a smaller number.
- In plain words: rice harvested in Jan-Mar was planted and grown in the months before, so we measure El Niño by how hot the Pacific was in the 6 months before each harvest quarter. A quarter is El Niño when that average is at least 0.5 °C above normal, NOAA's own line.
- Panel question: "Why not use the ONI of the same quarter?" Answer: damage shows up at harvest, months after the dry spell. El Niño peaks in Nov-Jan and the losses land in the Jan-Jun harvests, so a 2-quarter lag lines the cause up with the effect (D05).
