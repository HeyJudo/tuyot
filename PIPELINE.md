# Tuyot — Data Pipeline & Data Dictionaries

**Feeds:** Paper Section 2 (Dataset & Data Pipeline), Appendix A (Reproducibility), and Appendix B (Data Dictionaries).  
**Format:** Clean, Google Docs-ready guide covering only what is needed to write the paper and defend the data methodology. *(Full script-by-script developer build logs are archived separately in `docs/dev-logs/pipeline-build-log.md`.)*

---

## 1. Plain-English Glossary

- **Palay:** Unmilled rice as harvested. PSA reports all rice production in metric tons of palay; milled rice equals `palay × 0.65` by weight.
- **Ecosystem:** Farm water type — **irrigated** or **rainfed** — reported separately by PSA.
- **Quarter:** Calendar harvest quarter (`Q1` = Jan–Mar, `Q2` = Apr–Jun, `Q3` = Jul–Sep, `Q4` = Oct–Dec). El Niño dry-season damage lands in **Q1–Q2**.
- **Parent province (1987 borders):** A province as it existed in 1987. The 10 provinces created after 1987 are summed back into their parent provinces so every time series runs unbroken across all 39 years.
- **ONI (Oceanic Niño Index):** NOAA's 3-month rolling sea-surface temperature anomaly (°C) in the central equatorial Pacific. Values `≥ +0.5 °C` mark El Niño; `≤ −0.5 °C` mark La Niña. All project series use **conventional ONI (ERSSTv6)**; NOAA's 2026 operational advisories use **RONI**, which runs ~0.4 °C lower.
- **`..` (PSA blank):** PSA's marker for missing/unreported data. Treated strictly as `NA` (blank), never imputed as zero.
- **`geo_code` / PSGC:** Official numeric place codes used to join PSA tables and NAMRIA map polygons reliably even when province names repeat or shift regions.

---

## 2. Dataset Summary & Sources

### Data Sources

| Source | Official Provider & Table ID | Coverage | Role in Study | Frozen Snapshot (`data/raw/`) |
|---|---|---|---|---|
| **Palay production & area harvested** | PSA OpenSTAT `0012E4EVCP0` (tonnes), `0022E4EAHC0` (hectares) | 1987–2025, quarterly, irrigated & rainfed | Core harvest outcome and area-vs.-yield split | `psa_production.csv`, `psa_area.csv` (PSA update 2026-10-29) |
| **Conventional ONI** | NOAA CPC `oni.ascii.txt` (ERSSTv6) | 1950–2026 overlapping 3-month seasons (1987–2025 used) | 2-quarter lagged ENSO phase labels and event peak strength | `oni.ascii.txt` (NOAA update 2026-11-03) |
| **Monthly gridded rainfall** | CHIRPS v2.0 via NOAA ERDDAP (`chirps20GlobalMonthlyP05`) | Jan 1987–Feb 2025, 0.05° (~5 km) Philippines grid | Drought mechanism explanation and typhoon `wet_shock` check only (**never** a model predictor) | `chirps_ph_monthly.nc` (135.54 MB) |
| **Province boundaries** | `faeldon/philippines-json-maps` (NAMRIA/PSA PSGC 3Q 2026, v1.1.1) | 18 regions, 88 shapes (82 provinces + 6 non-provinces) | Dissolved to 73 parent provinces for area-weighted rainfall and choropleth maps | `data/raw/boundaries/` (18 GeoJSON files) |
| **Provincial poverty (2023)** | PSA OpenSTAT Table 2 `0031F3DF020` (%), Table 6 `0111F3DF060` (poor, '000) | 2023 full-year, national + 18 regions + 89 areas | Priority-score vulnerability layer only (**never** a loss predictor) | `poverty_2023.csv` (PSA update 2026-08-03) |
| **Per-capita rice consumption** | PSA OpenSTAT `0011E5EPCC1` (Survey of Food Demand) | Latest 2015–16 national = **109.874 kg/person/yr** milled (paired with **128.43 kg** available) | Converts milled tonnes at risk into people-fed equivalents | `rice_consumption.csv` (PSA update 2026-07-27) |
| **Rice-masked VHI (independent check)** | NOAA STAR Weekly Vegetation Health Index | 1987–2025 weekly, 82 provinces (70 parent provinces) | Independent satellite confirmation of the loss map only (**never** a model predictor) | `data/raw/vhi/` (82 CSV files) |

### Scope & Coverage

- **Time span:** 1987–2025 (39 calendar years, 156 quarters). PSA 2025 figures are preliminary; 2026 is excluded because harvests are incomplete and an El Niño is actively unfolding.
- **Geography:** **73 parent provinces** on 1987 boundaries (Metro Manila / NCR excluded for having no palay production).
- **Series retention:** **480 of 584** province × quarter × ecosystem series are kept across **71 provinces**, retaining **99.86%** of 1987–2025 national palay output. All 104 dropped series had median quarterly output under 500 t.
- **El Niño events:** **12 historical events** match NOAA's official episode list with identical 3-month `oni_peak` values. Event-level models and maps use the **11 events from 1991–92 to 2023–24** (dropping `1987–88`, which sits on a flat-edge baseline and lacks 3 pre-event years for `irrigated_share`).
- **Four unranked provinces (data gap, not safe):** `Basilan`, `Batanes`, `Sulu`, and `Tawi-tawi` are unranked in dry-season Q1–Q2 analyses and 2027 priority lists because they have no kept dry-season palay series (`Basilan` and `Batanes` drop in all quarters; `Sulu` and `Tawi-tawi` keep rainfed Q3 only). High poverty in `Tawi-tawi` (41.8%) and `Basilan` (38.8%) means unranked never equals safe.

### Reproducibility

- **Software environment:** **R 4.6.1** with 11 CRAN packages installed and verified by `R/00_packages.R` (`tidyverse`, `sf`, `terra`, `rpart`, `rpart.plot`, `lme4`, `lmerTest`, `httr`, `jsonlite`, `readxl`, `ggtext`).
- **One-command clean rebuild:** Raw downloads are frozen in `data/raw/` so external revisions cannot alter results. Running `R/run_all.R` from the project root executes all 31 numbered scripts (`R/00`–`R/31`) sequentially with automated integrity checks (`stopifnot`), rebuilding every table in `data/processed/` and all 26 PNGs in `output/figures/` identically.

---

## 3. Pipeline Walkthrough (OSEMN in 5 Steps)

| Stage | OSEMN Step | Scripts | What Happens | Verified Output & Row Counts |
|---|---|---|---|---|
| **1. Setup & Extract** | Obtain | `R/00`–`R/06` | Installs/verifies all 11 R packages and downloads each public dataset once unchanged into frozen `data/raw/`. Checks national PSA sums against official annual totals (20.06M t in 2023; 19.09M t in 2024). | Raw PSA tables: `34,008` rows each; NOAA ONI `1950–2026`; CHIRPS `135.5 MB`; `88` boundary shapes; `89` poverty areas; consumption table. |
| **2. Crosswalk & Scrub** | Scrub | `R/07`–`R/11` | Maps all 3 geography sources to 73 unbroken 1987 parent provinces; fixes PSA regional/BARMM quirks; applies the 500 t small-series filter; computes 2-quarter lagged ONI, area-weighted CHIRPS rainfall (`wet_shock` flag), and population-weighted 2023 poverty. | `province_crosswalk.csv` (`269` rows → `73` parents); `psa_clean.csv` (`18,720` rows); `oni_quarterly.csv` (`156`); `rain_quarterly.csv` (`11,388`); `poverty_parent.csv` (`73`); `boundaries_1987.geojson` (`73` polygons). |
| **3. Expected Harvest & Layer 1** | Transform / Feature | `R/12`–`R/13` | Fits each series' normal growth trend on **neutral years only** (competing linear, linear + 1994 step, and loess via leave-one-year-out RMSE); computes harvest anomalies, `%` gaps, and out-of-sample z-scores; joins ONI, rainfall, and poverty into **Layer 1**. | `expected.csv` (`18,720` rows); **`layer1.csv`** (`18,720 × 19`: `480` series × `39` years across `71` provinces). |
| **4. Dry-Season Events & Layer 2** | Transform / Feature | `R/14`–`R/15` | Groups consecutive El Niño harvest quarters into 12 discrete events matching NOAA's episode list; sums actual and expected Q1–Q2 dry-season harvests per province × ecosystem × event; computes 3-year pre-event `irrigated_share` and `high_risk` (`≤ −10%`). | `events.csv` (`12` events); **`layer2.csv`** (`1,376 × 13`: `69` provinces × `12` events; `1,267` rows across the 11 modeled events). |
| **5. Analysis, Validation & VHI** | Explore / Model / Interpret | `R/16`–`R/31` | Runs EDA, z-score maps, H1–H4 hypothesis tests, regression & decision tree validation, per-farm-type mixed models, 2027 exposure scenarios, 5,000-draw priority rankings, 26 paper/slide figures, and the independent NOAA STAR VHI satellite check. | `province_typical_loss.csv` (`118`), `scenarios.csv` (`354`), `priority_lists.csv` (`1,104`), `vhi_quarterly.csv` (`10,850`), and `26` PNGs in `output/figures/`. |

---

## 4. Key Data Engineering Fixes & Why They Matter

- **1987 Parent-Province Crosswalk:** Ten Philippine provinces were split after 1987 (including Davao de Oro, Apayao, Guimaras, Biliran, Sarangani, Zamboanga Sibugay, Dinagat Islands, and Maguindanao del Norte/Sur). Merging each child back into its 1987 parent keeps every provincial time series continuous from 1987 to 2025 without artificial cliff drops.
- **PSA Structural Quirks Fixed:** Negros provinces shifted into the Negros Island Region (NIR) in 2024 under new labels — joining via `geo_code` stitched pre-2024 and 2024+ records cleanly. In 2023–25, PSA's BARMM regional total exceeded the sum of BARMM provinces by 45k–63k t/year due to the **Eight Cluster Areas** (63 villages formerly part of Cotabato); restoring that residual to Cotabato brings provincial sums within **0.02 t** of PSA's national total.
- **500 t Small-Series Filter:** Dropping province × quarter × ecosystem series with a 39-year median below 500 t (104 tiny off-season series) prevents near-zero denominators from exploding percentage anomalies (previously up to `+219,900%`), while preserving **99.86%** of national palay output.
- **Population-Weighted Poverty & Area-Weighted Rainfall:** When child provinces merge into a 1987 parent, poverty is combined as `total poor ÷ total population` — never a simple average of percentages (e.g., Guimaras + Iloilo = **14.6%**, not 10.9%). CHIRPS rainfall pixels are extracted with exact polygon-fraction weighting over the dissolved 73 parent shapes.
- **Neutral-Year LOYO Expected Harvest:** Philippine palay output more than doubled from 8.5M t (1987) to 19.6M t (2025). Fitting expected harvest strictly on **neutral years** prevents El Niño droughts from dragging "normal" downward. Competing 3 trend shapes per series by leave-one-year-out RMSE (loess won 310/480, 1994-step 86, linear 84) cut median prediction error from **49.1%** (flat mean) to **30.7%**. Flat edges prevent backward slopes from collapsing 1987–89 baselines to zero.
- **Dry-Season Q1–Q2 Window & Zero-Leakage `irrigated_share`:** Summing losses over Q1–Q2 aligns measurement with the actual El Niño drought harvest lag and the 2027 Q1–Q2 exposure window. `irrigated_share` is averaged strictly over the **3 calendar years before each event** because rainfed fields go unplanted during drought, which would otherwise leak the outcome into the predictor.
- **Area vs. Yield Decomposition:** Across all 12 events, dry-season palay losses broke down to **−4.87% area harvested** versus **−2.08% yield** (−6.85% total), with area harvested driving the larger share in **8 of 11** losing events.

---

## 5. Complete Data Dictionaries

All column types, ranges, and missing counts are verified directly against the committed CSV files in `data/processed/`.

### Layer 1: `data/processed/layer1.csv` (`18,720 rows × 19 columns`)

- **Grain:** One row per `province × year × quarter × ecosystem` (`480` kept series × `39` years across `71` parent provinces).
- **Primary key:** `(province, year, quarter, ecosystem)`.

| Column | Type | Units / Values | Missing | Meaning & Source |
|---|---|---|---:|---|
| `province` | character | 71 parent provinces (1987 borders) | 0 | 1987 parent province name from `province_crosswalk.csv`. |
| `region` | character | 17 PSA regions | 0 | Latest PSA region assignment (including NIR). |
| `year` | integer | 1987 to 2025 | 0 | Calendar year of harvest (2025 PSA values are preliminary). |
| `quarter` | integer | 1 to 4 (`Q1`–`Q4`) | 0 | Calendar quarter of harvest. |
| `ecosystem` | character | `irrigated`, `rainfed` | 0 | Farm water type reported by PSA. |
| `production_t` | numeric | metric tons (`0` to `820,877`) | 0 | Quarterly unmilled palay harvest (PSA `0012E4EVCP0`), summed to 1987 parents with BARMM residual restored to Cotabato. |
| `area_ha` | numeric | hectares (`0` to `130,169`) | 0 | Quarterly area harvested (PSA `0022E4EAHC0`), summed to 1987 parents. |
| `yield_t_ha` | numeric | metric tons/ha (`0.157` to `7.472`) | 298 | `production_t / area_ha`; blank where 0 t harvested on 0 ha. |
| `expected_t` | numeric | metric tons (`0` to `856,594.6`) | 0 | Normal harvest from each series' best neutral-year trend (`linear`, `step`, or `loess`) chosen by LOYO RMSE with flat edges. |
| `anomaly_t` | numeric | metric tons (`−206,187.5` to `+184,512.6`) | 0 | Harvest gap `production_t − expected_t` (negative = loss). |
| `anomaly_pct` | numeric | percent (`−100.0` to `+1,622.2`) | 634 | `100 × anomaly_t / expected_t`; blank where `expected_t < 500 t` to prevent tiny-base distortion. |
| `z_score` | numeric | standard deviations (`−8.03` to `+20.45`) | 0 | `anomaly_t` divided by the series' LOYO neutral-anomaly SD; `z ≤ −2` flags an unusual drop. |
| `oni_lag` | numeric | °C (`−1.568` to `+2.287`) | 0 | Mean of the 6 monthly conventional ONI values (NOAA ERSSTv6) from the 2 preceding quarters. |
| `enso_phase` | character | `El Nino`, `La Nina`, `Neutral` | 0 | Phase from `oni_lag`: `≥ 0.5` El Niño, `≤ −0.5` La Niña, otherwise Neutral. |
| `event_id` | character | 12 IDs (`1987-88` to `2023-24`) | 13,898 | Event identifier on all 4,822 El Niño rows; blank on Neutral and La Niña rows. |
| `rain_mm` | numeric | millimeters (`4.2` to `3,233.3`) | 480 | Quarterly area-weighted CHIRPS v2.0 rainfall total; blank in 2025 (ERDDAP CHIRPS ends Feb 2025). |
| `rain_anom_pct` | numeric | percent (`−84.0` to `+284.8`) | 480 | Percent deviation of `rain_mm` from the 1991–2020 province-quarter normal; blank in 2025. |
| `wet_shock` | logical | `TRUE` (`553`), `FALSE` (`17,687`) | 480 | `TRUE` where quarterly rainfall `rain_z ≥ 2` (typhoon/flood robustness flag); blank in 2025. |
| `poverty_pct` | numeric | percent (`0.5` to `47.6`) | 0 | PSA 2023 population poverty incidence, population-weighted to 1987 parents (priority score only; never a model input). |

### Layer 2: `data/processed/layer2.csv` (`1,376 rows × 13 columns`)

- **Grain:** One row per `province × ecosystem × event_id` summed over each event's Q1–Q2 dry-season El Niño quarters (`69` provinces × `12` events; `1,267` rows across the 11 post-1987 modeled events).
- **Primary key:** `(province, ecosystem, event_id)`.

| Column | Type | Units / Values | Missing | Meaning & Source |
|---|---|---|---:|---|
| `province` | character | 69 parent provinces | 0 | 1987 parent province name (4 provinces unranked in Q1–Q2). |
| `region` | character | 17 PSA regions | 0 | PSA region of the parent province. |
| `ecosystem` | character | `irrigated` (`821`), `rainfed` (`555`) | 0 | Farm water type. |
| `event_id` | character | 12 IDs (`1987-88` to `2023-24`) | 0 | El Niño event identifier from `events.csv`. |
| `n_quarters` | integer | 1 to 4 quarters | 0 | Number of Q1–Q2 dry-season El Niño quarters summed in the row. |
| `expected_t` | numeric | metric tons (`500.1` to `1,599,055`) | 0 | Summed `expected_t` across Q1–Q2 quarters; all rows meet `≥ 500 t × n_quarters`. |
| `actual_t` | numeric | metric tons (`0` to `1,784,118`) | 0 | Summed actual `production_t` across Q1–Q2 quarters. |
| `loss_t` | numeric | metric tons (`−224,116.5` to `+185,062.9`) | 0 | `actual_t − expected_t` over the event's Q1–Q2 quarters (negative = loss). |
| `loss_pct` | numeric | percent (`−100.0` to `+600.5`) | 0 | `100 × loss_t / expected_t`; primary outcome variable modeled in `MODEL.md`. |
| `oni_peak` | numeric | °C (`0.71` to `2.59`) | 0 | Peak 3-month conventional ONI (ERSSTv6) in the event's feeding window. |
| `less_certain` | logical | `TRUE` (`335`), `FALSE` (`1,041`) | 0 | `TRUE` for pre-1998 events (`1987-88`, `1991-92`, `1994-95`) affected by flat-edge baselines or the 1994 calendar shift. |
| `irrigated_share` | numeric | proportion `0–1` (`0.025` to `1.000`) | 109 | Province irrigated share of harvested area over the 3 calendar years strictly before the event; blank only on `1987-88`. |
| `high_risk` | logical | `TRUE` (`623`), `FALSE` (`753`) | 0 | `TRUE` when `loss_pct ≤ −10%`; classification target for the decision tree. |

### Supporting Processed Tables (`data/processed/`)

| File | Grain | Rows × Cols | Purpose |
|---|---|---:|---|
| `events.csv` | El Niño event | `12 × 13` | Master catalog of 1987–2025 El Niño runs, Q1–Q2 counts, peak conventional ONI, certainty flags, and NOAA episode match. |
| `province_crosswalk.csv` | Source × place code | `269 × 7` | Maps PSA harvest codes, NAMRIA PSGC polygons, and PSA poverty rows to the 73 parent provinces of 1987. |
| `expected.csv` | Province × year × qtr × eco | `18,720 × 8` | Neutral-year trend baselines (`expected_t`), winning method, flat-edge flag, and LOYO predictions. |
| `province_typical_loss.csv` | Province × ecosystem | `118 × 14` | Mixed-model typical dry-season El Niño loss `%`, 80% typical and next-event intervals, regional means, and risk tiers. |
| `scenarios.csv` | Scenario × province × eco | `354 × 21` | 2027 Q1–Q2 tonnes at risk (palay & milled), people-fed equivalents, and ONI 2.4 / 2.6 / 3.0 what-if sensitivities. |
| `priority_lists.csv` | Basis × scenario × list × prov | `1,104 × 16` | Province priority rankings (`main`, `tonnes`, `loss_pct`, `tonnes_x_poverty`), robust flags, and 5,000-draw stability shares. |
| `vhi_quarterly.csv` | Province × year × quarter | `10,850 × 7` | NOAA STAR rice-masked quarterly VHI and 1991–2020 anomalies for 70 parents (independent satellite check). |

Six intermediate cleaning outputs (`psa_clean.csv`, `dropped_series.csv`, `oni_quarterly.csv`, `rain_quarterly.csv`, `poverty_parent.csv`, `boundaries_1987.geojson`) and three fitted R model objects (`model_lm.rds`, `model_tree.rds`, `model_mixed.rds`) are also saved in `data/processed/`.
