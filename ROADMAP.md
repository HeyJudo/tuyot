# Roadmap

Status: APPROVED 2026-11-29 after grilling all phases. `docs/decisions.md` wins if this file disagrees with it.

Dev handoff to the Docs Team: Monday, Nov 30, night. Presentation: Thursday, Dec 3.

Owners: **J** = Jude (Pipeline Lead). **T** = Analysis and Visuals teammate.

## Definition of done (every task)

A task is ticked only when all of these hold:

1. The script runs clean from a fresh session: `"C:/Program Files/R/R-4.6.1/bin/Rscript.exe" R/<script>.R`. No errors. Any warning is explained in the doc entry.
2. The output file exists at the path named in the task.
3. The script prints row counts before and after every filter, join and reshape, and missing values per key column.
4. The script has at least one `stopifnot()` that fails if the logic breaks.
5. One entry is appended to `PIPELINE.md` (data steps) or `MODEL.md` (stats and model steps), with the printed counts pasted in.
6. Any new decision is added as a row in `docs/decisions.md`.
7. `R/run_all.R` includes the script and still runs end to end.
8. The checkbox below is ticked and the work is committed.
9. The owner can say the entry's "In plain words" and "Panel question" lines without notes.

Each task also has its own **Done when** line. Those checks are on top of the list above.

Figure tasks also need: a PNG in `output/figures/` named by paper section (e.g. `5.3a_regression_summary.png`), a one-line caption in the doc entry, and no raw R console output as the main visual.

## Must ship by Monday night

Phases 0-4, tasks 5.1-5.4, 6.1-6.3, 6.5, 7.1-7.3, 8.1-8.3.

Everything else (5.5, 6.4, 6.6, 7.4, 8.4, Phase 9) may slip to Tuesday, Dec 1. If time runs short, Phase 9 is dropped first.

## Phase 0. Setup

- [x] **0.1 Install packages** | J | `R/00_packages.R`
  - Installs sf, terra, rpart.plot, lme4 if missing.
  - Done when: the script loads tidyverse, sf, terra, rpart, rpart.plot, lme4, httr, jsonlite, readxl with no error and prints each package version.

## Phase 1. Extract (OSEMN: Obtain)

All outputs go to `data/raw/`. Never edited by hand.

- [x] **1.1 PSA palay production and area** | J | `R/01_extract_psa.R` -> `data/raw/psa_production.csv`, `data/raw/psa_area.csv`
  - OpenSTAT API tables `0012E4EVCP0` (production) and `0022E4EAHC0` (area), irrigated and rainfed palay, all geolocations, quarters 1-4, 1987-2025 (D20).
  - Done when: both files have 39 years x 4 quarters x 2 ecosystems for every geolocation. Counts per year printed. 0 duplicate geolocation-year-quarter-ecosystem keys.
- [x] **1.2 NOAA ONI** | J | `R/02_extract_oni.R` -> `data/raw/oni.ascii.txt`
  - Done when: every 3-month season from DJF 1987 to NDJ 2025 is present, no gaps. Spot check: OND 2015 = 2.45 (or the current NOAA value, printed).
- [x] **1.3 CHIRPS monthly rainfall** | J | `R/03_extract_chirps.R` -> `data/raw/chirps_ph_monthly.nc`
  - ERDDAP `chirps20GlobalMonthlyP05`, Philippines box (lon 116-127, lat 4-21.5), Jan 1987 to Feb 2025 (D26).
  - Done when: 458 monthly layers, the box matches, all values >= 0 or NA, file size printed.
- [x] **1.4 Province boundaries** | J | `R/04_extract_boundaries.R` -> `data/raw/boundaries/`
  - faeldon/philippines-json-maps `latest/geojson/regions/lowres/provdists-region-*.json`, all 18 region files (D27, D40).
  - Done when: 18 files saved, combined feature count printed, every feature has a PSGC code.
- [x] **1.5 PSA poverty 2023** | J | `R/05_extract_poverty.R` -> `data/raw/poverty_2023.csv`
  - OpenSTAT `1F/FY` Table 2 (incidence among population) and Table 6 (magnitude of poor population), 2023 (D28).
  - Done when: every province has incidence and magnitude, incidence between 0 and 100.
- [x] **1.6 PSA per-capita rice consumption** | J | `R/06_extract_consumption.R` -> `data/raw/rice_consumption.csv`
  - OpenSTAT `FD` database (D36).
  - Done when: the latest national per-capita rice value is printed with its year and unit (kg per year, milled).

## Phase 2. Transform (OSEMN: Scrub, ETL)

All outputs go to `data/processed/`.

- [x] **2.1 Province crosswalk** | J | `R/07_crosswalk.R` -> `data/processed/province_crosswalk.csv`
  - Maps every PSA name, boundary PSGC code and poverty name to its 1987 parent province (D12).
  - Done when: every PSA province maps to exactly one parent, 0 unmatched names in any source, and every province in the D12 split list maps to its parent. Unmatched names print if any exist.
- [x] **2.2 Clean PSA** | J | `R/08_clean_psa.R` -> `data/processed/psa_clean.csv`, `data/processed/dropped_series.csv`
  - Long format. `..` becomes NA (no imputation). Splits are summed into parents. Regions, the national total and NCR are dropped. The small-series filter is applied (D23).
  - Done when: 0 duplicate province-year-quarter-ecosystem keys, 0 negative values, `yield_t_ha = production_t / area_ha` where area > 0, and the dropped series are printed with their median quarterly tonnes.
- [x] **2.3 Quarterly ONI** | J | `R/09_oni_quarterly.R` -> `data/processed/oni_quarterly.csv`
  - `oni_lag` = mean of the 6 monthly ONI values from the 2 previous quarters. Phase is El Niño at >= 0.5, La Niña at <= -0.5, neutral otherwise (D25).
  - Done when: one row per year-quarter 1987-2025, counts per phase printed, and the spot check passes: 2024 Q1 `oni_lag` is about 1.56 (`stopifnot` within 0.01).
- [x] **2.4 Province rainfall** | J | `R/10_rain_province.R` -> `data/processed/rain_quarterly.csv`, `data/processed/boundaries_1987.geojson`
  - Boundaries are dissolved to 1987 parents. Monthly province mean by area overlap with `terra::extract(exact = TRUE)`. Quarterly totals and % anomaly vs the 1991-2020 mean for the same province and quarter (D26).
  - Done when: every parent province has every quarter from 1987 Q1 to 2024 Q4, rainfall >= 0, and 2025 is NA and says why. The dissolved file has one feature per parent.
- [x] **2.5 Poverty to parents** | J | `R/11_poverty_parent.R` -> `data/processed/poverty_parent.csv`
  - Merged provinces get total poor ÷ total population (D28).
  - Done when: one row per parent, incidence between 0 and 100, 0 missing parents.

## Phase 3. Layer 1: province x quarter x ecosystem

- [x] **3.1 Expected harvest** | J | `R/12_expected_harvest.R` -> `data/processed/expected.csv`
  - One fit per province x quarter x ecosystem, on neutral quarters only. Loess and a linear trend are scored by leave-one-year-out RMSE on neutral years, and the lower one is kept (D24).
  - Done when: the RMSE comparison table is printed with the winner named, every kept series has an expected value for every year, and expected >= 0.
- [x] **3.2 Build Layer 1** | J | `R/13_layer1.R` -> `data/processed/layer1.csv`
  - Joins clean PSA, expected harvest, ONI, rainfall and poverty. Adds `anomaly_t`, `anomaly_pct` and `z_score` (z = anomaly ÷ SD of the series' neutral anomalies, flag at z <= -2, D31).
  - Columns: `province, region, year, quarter, ecosystem, production_t, area_ha, yield_t_ha, expected_t, anomaly_t, anomaly_pct, z_score, oni_lag, enso_phase, event_id, rain_mm, rain_anom_pct, wet_shock, poverty_pct`. `event_id` is filled in task 4.1. `wet_shock` is TRUE when rainfall z >= 2 for that province and quarter (D46).
  - Done when: rows = kept province x quarter x ecosystem series x 39 years (D52), 0 duplicate keys, NA counts per column printed, and the mean `anomaly_pct` in neutral quarters is close to 0 (printed). That last check shows the expected harvest is unbiased.

## Phase 4. Layer 2: province x ecosystem x El Niño event

- [x] **4.1 Event list** | J | `R/14_events.R` -> `data/processed/events.csv`, updates `event_id` in `layer1.csv`
  - An event is a run of back-to-back El Niño quarters. Strength = the peak ONI in the run (D29), taken from the 3-month seasons (see the 2.3 note in `PIPELINE.md`).
  - Done when: about 10-12 events are printed with start, end and peak ONI, the 2023-24 event is present, the list is compared side by side with NOAA's event list in the doc entry, and events before 1998 are marked less certain (flat edges and the 1994 calendar shift, see 3.1).
- [x] **4.2 Build Layer 2** | J | `R/15_layer2.R` -> `data/processed/layer2.csv`
  - Per province x ecosystem x event: `loss_pct = sum(actual - expected) / sum(expected)` over the event's Q1-Q2 quarters (D57), `loss_t`, `oni_peak`, `irrigated_share` (province mean over the 3 years before the event, D32), `high_risk` (loss_pct <= -10%, D33).
  - Done when: 0 duplicate keys, a `stopifnot` proves `irrigated_share` uses only years before each event, the high-risk share (%) is printed, and the national loss per event is printed split into area harvested and yield (Roberts et al. 2009 found area was the main channel).
## Phase 5. Statistical tests (Chapter 4: z-scores, t-test)

Start here: `docs/handoff-phase5.md` (context, data, setup and steps for T).

- [ ] **5.1 EDA figures** | T | `R/16_eda.R` -> `output/figures/5.1*`
  - National rice output 1987-2025 with El Niño shaded. Harvest before, during and after events. Irrigated vs rainfed.
  - Done when: at least 3 figures meet the figure rules above.
- [ ] **5.2 z-score flags and loss map** | T | `R/17_zscore_map.R` -> `output/figures/5.2*`
  - Counts of flagged quarters (z <= -2) by phase. Province map of mean El Niño loss (5 color steps, top 10 labeled, D38).
  - Done when: the flag counts table is printed and the map meets the figure rules.
- [ ] **5.3 H1 paired t-test** | T | `R/18_t_test_h1.R` -> `output/figures/5.2*`
  - Per province: mean `anomaly_pct` in El Niño quarters vs neutral quarters, ecosystems combined, La Niña excluded (D06, D30).
  - Done when: t, df, p, mean difference and 95% CI are printed, and the p-value is explained in one plain sentence in `MODEL.md`. The test is rerun without `wet_shock` quarters and both results are printed side by side (D46).
- [ ] **5.4 H2 paired t-test** | T | `R/19_t_test_h2.R` -> `output/figures/5.2*`
  - Within each province: rainfed vs irrigated event loss. Only provinces with both series (D30).
  - Done when: t, df, p, mean difference, 95% CI and the number of provinces used are printed.
- [ ] **5.5 H1 permutation test** (may slip) | T | `R/20_permutation_h1.R` -> `output/figures/5.2*`
  - Shuffle which years count as El Niño, 10,000 times (D30).
  - Done when: the permutation p-value is printed next to the t-test p-value, with a histogram of shuffled results and the real value marked.

## Phase 6. Models and validation (Chapter 5: regression, decision tree, train/test)

Train on events before 2023. Test on 2023-24 (D10, D34).

- [x] **6.1 Baseline and regression** | J | `R/21_regression.R` -> `output/figures/5.3*`, `data/processed/model_lm.rds`
  - Null baseline: each province-ecosystem's own mean past loss. Model: `lm(loss_pct ~ oni_peak * ecosystem + irrigated_share)` (D32).
  - Done when: RMSE and MAE on 2023-24 are printed for both the baseline and the regression, the H3 (`oni_peak`) and H4 (`oni_peak:ecosystem`) coefficients are printed with p-values, and a predicted vs actual figure exists. If the regression does not beat the baseline, `MODEL.md` says so. Event losses are also printed without `wet_shock` quarters (D46).
- [ ] **6.2 Decision tree** | J | `R/22_tree.R` -> `output/figures/5.4*`, `data/processed/model_tree.rds`
  - `rpart`, depth <= 3, same inputs as 6.1. Rare high-risk cases get extra weight if they are under 15% of rows (D33).
  - Done when: the confusion matrix and recall on 2023-24 are printed, the tree is drawn with `rpart.plot`, and its rules are written in plain words in `MODEL.md`.
- [ ] **6.3 Top-10 hit rate** | J | `R/23_top10_hit.R`
  - Predicted top 10 by tonnes lost in 2023-24 vs the actual top 10 (D34).
  - Done when: the overlap count (x of 10) and both lists are printed.
- [ ] **6.4 Leave-one-event-out** (may slip) | J | `R/24_loeo.R`
  - A plain loop that holds out each event in turn, for the baseline, the regression and the tree.
  - Done when: per-event RMSE (regression) and recall (tree) are printed, with the averages.
- [ ] **6.5 Typical province loss (mixed model)** | J | `R/25_mixed_model.R` -> `data/processed/province_typical_loss.csv`
  - `lme4::lmer(loss_pct ~ ecosystem + (1 | region/province) + (1 | event))`. Challenger adds `oni_peak * ecosystem`, kept only if its leave-one-event-out score is better (D58, D19). Output per province x ecosystem: typical loss, 80% interval, tier (likely high / uncertain / likely low), and the raw mean next to it so real hotspots are not hidden by pooling.
  - Done when: leave-one-event-out RMSE is printed for the model and 3 baselines (0, province own mean, region mean), 80% interval coverage is printed, split-half reliability of province estimates is printed (early vs late and 200 random halves), 2023-24 is reported as a retrospective case study, region estimates are printed, and `MODEL.md` states plainly that next-event province hits cannot be forecast (D58).
- [ ] **6.6 Satellite check** (may slip) | J | `R/31_vhi_check.R` -> `data/raw/vhi/`, `data/processed/vhi_quarterly.csv`
  - NOAA STAR rice-masked weekly VHI by province, 1987-2025, mapped to 1987 parents. Quarterly mean and anomaly vs 1991-2020 (D59). A check only, never a model input. Numbered 31 so `run_all.R` runs it after 6.5.
  - Done when: VHI covers at least 65 parents, the within-event correlation of VHI anomaly with `loss_pct` is printed by ecosystem, and the province typical loss from 6.5 is compared with typical VHI anomaly (rank correlation printed).

## Phase 7. 2026-27 scenarios and priority

- [ ] **7.1 Scenario forecast** | J | `R/26_scenarios.R` -> `data/processed/scenarios.csv`
  - Before running, check NOAA's current forecast peak and record it in the doc entry. Scenarios: ONI 2.4 ("like 1997-98"), 2.6 ("like 2015-16"), 3.0 ("beyond any past event", labeled as extrapolation) (D35).
  - Window: 2027 Q1-Q2. Expected = mean of the last 5 neutral years per province x quarter x ecosystem. `tonnes_at_risk` = predicted % loss x expected, where predicted % loss is the province's typical loss from 6.5 at the scenario's ONI (D58). Each row carries the 80% interval. `people_fed` = tonnes x 0.65 ÷ per-capita consumption (D36, D16).
  - Done when: one row per province x ecosystem x scenario, national tonnes at risk per scenario are printed in both palay and milled rice, and national tonnes at risk carry the 80% interval from 6.5 (D58). People fed is printed at 109.874 kg (eaten) and 128.43 kg (available) per person (D47).
- [ ] **7.2 Priority lists** | T | `R/27_priority.R` -> `data/processed/priority_lists.csv`
  - Main: z(tonnes at risk) + z(% loss) + z(poverty), equal weights. Alternates: by tonnes at risk, by % loss, by tonnes at risk x poverty. Robust list: provinces in 3 or more of the 4 lists. Every list is built for every scenario (D37).
  - Done when: all lists are printed for the 2.6 scenario, the robust list is printed, and each list has exactly 10 provinces per scenario (`stopifnot`).
- [ ] **7.3 Quadrant chart and top-10 map** | T | `R/28_quadrant_map.R` -> `output/figures/5.5*`
  - Quadrant: tonnes at risk vs % loss, median lines, dots colored by poverty, aid label per quadrant (D37). Map: 5 color steps, top 10 labeled (D38).
  - Done when: both figures meet the figure rules and use the project colors (El Niño orange/red, irrigated blue, rainfed brown).
- [ ] **7.4 Storytelling figures** (may slip) | T | `R/29_story_figures.R` -> `output/figures/`
  - The 7-chapter arc, one chart each: rice clock, loss map, rainfall deficit vs loss, dumbbell (normal vs El Niño per province), irrigation shield lines by strength, predicted vs actual 2023-24, quadrant + top 10. Reuse figures from Phases 5-7 where they exist. The chapter 1 hook numbers come from our data, not quoted figures.
  - Done when: all 7 exist and each uses a different chart type per idea.

## Phase 8. Handoff

- [ ] **8.1 PIPELINE.md and MODEL.md** | J
  - Done when: every ticked task has an entry, `PIPELINE.md` has a data dictionary for `layer1.csv` and `layer2.csv`, and `MODEL.md` covers inputs, target, high-risk definition, train/test split, metrics and judgment calls (500 t, -10%, 3-year window, equal weights).
- [ ] **8.2 findings.md** | T
  - Done when: it has key numbers, every top-10 list, a supported / not supported verdict for H1-H4 with the p-value or metric behind each, and the units stated (palay or milled) for every number (D16).
- [ ] **8.3 R screenshots** | T | `output/figures/`
  - Done when: every Section 5 subsection has its screenshots, named by subsection.
- [ ] **8.4 Clean run** (may slip) | J | `R/run_all.R`
  - Done when: deleting `data/processed/` and running `run_all.R` rebuilds every output with the same printed counts.

## Phase 9. Website (extra, not required by the brief)

Built after the must-ship list. R does all analysis. The site only displays files that R exports (D39).

- [ ] **9.1 Export web data** | J | `R/30_export_web.R` -> `web/public/data/`
  - Done when: JSON for scenarios, priority lists and province harvest lines, plus GeoJSON for the 1987 boundaries, are written, and a `stopifnot` checks the province keys match across all files.
- [ ] **9.2 Build the site** | J | `web/`
  - Stack: chosen by Jude (open). Scope: scenario picker, province map, quadrant chart, top-10 list tabs, province harvest line.
  - Done when: it runs locally from a production build and every number shown matches `findings.md`.
- [ ] **9.3 Deploy and backup** | J
  - Done when: it is live on Vercel, a local copy runs offline, and a backup demo video is recorded (Wednesday).

## Notes for the Docs Team

- Outline Section 4.5 is out of date. Poverty and rainfall are not model inputs (D07, D08, D32). The scenarios are now ONI 2.4 / 2.6 / 3.0 (D35).
- Section 5.6 describes a website, not a Shiny app (D39).
- Section 3 should add David et al. (2007, province drought vulnerability) and the Stanford Luzon ENSO-rice study (authors to verify). Section 1 can cite PAGASA's drought outlook and DA's priority areas as existing tools that do not rank provinces by rice loss.
- Extras are Future Work (D21, D59): typhoon tracks (IBTrACS), SPEI drought index, ERA5-Land soil moisture, PAGASA and C3S seasonal forecasts, PhilRice PRiSM satellite rice maps, DA, PCIC and NIA records.
- The main question changed (D58): provinces' and regions' TYPICAL El Niño loss, with uncertainty. Section 1 and the Abstract use the new wording. Section 6 states that next-event province hits could not be forecast and how that was tested.
- Notes for 5.2 and 5.3 (from the 3.2 review): compare El Niño z-flags with the fair neutral baseline (1.74%), not neutral `z_score` (0.74%). Print H1 also tonne-weighted, by per-province median, without 1987-89, and with `loyo_expected_t` on the neutral side.
- Section 6 limitations: typhoons are not in the data. The defense is the drought fingerprint (dry-season timing, rain deficit, rainfed worse than irrigated, bigger loss with stronger events) plus the wet-shock check (D46). PSA advises against ranking provinces by poverty point estimates, so the priority score states this and leans on the robust list (D45).
