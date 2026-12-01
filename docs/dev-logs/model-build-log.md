# Model

This file explains every statistics and model step, one entry per task in `ROADMAP.md`. It feeds Section 4.5 of the paper. Data steps are in `PIPELINE.md`.

## Words used in this file

- **Train / test split**: the model learns from some events (train) and is scored on an event it never saw (test). We split by whole event, never by random rows, because every province in one event shares the same weather (D34).
- **Baseline**: a simple guess a model must beat to show it learned anything.
- **RMSE / MAE**: average prediction error in loss % points. RMSE punishes big misses more. MAE is the plain average miss. Lower is better.
- **Pseudo-replication**: counting rows as independent evidence when they share one cause. All provinces in an event share one `oni_peak`, so 1,267 rows carry only 11 strength values.
- **Mixed model**: a regression with extra terms for groups (events, provinces). It lets each group have its own level, so the p-value counts events, not rows.

---

## Model Card & Methodology Overview

### Primary research question (D58)

"Which provinces and regions typically lose the most rice when El Niño hits, and where should help go first in 2026–27?" The modeling pipeline estimates each province's and region's **typical** El Niño dry-season palay loss with uncertainty (`80%` intervals and tiers), then combines typical exposure with 2023 poverty to prioritize pre-positioned aid. It explicitly does **not** claim to forecast which individual province will be hit hardest in the next single El Niño event.

### Model specification summary

- **Regression (`lm`, 6.1) and decision tree (`rpart`, 6.2) inputs:** `oni_peak * ecosystem + irrigated_share`, where `irrigated_share` is each province's mean irrigated share of harvested area over the 3 calendar years strictly before the event (`D32`, `D61b`).
- **Typical-loss hierarchical mixed model (`lmer`, 6.5, kept):** Fit separately by farm type (754 irrigated rows; 513 rainfed rows) as `loss_pct ~ 1 + (1 | region/province) + (1 | event_id)` over the 11 events from 1991–92 to 2023–24 (`D66`). Partial pooling shrinks noisy province averages toward their region's mean while accounting for shared event-level shocks.
- **Explicit input exclusions:**
  - **CHIRPS rainfall (`D07`):** Explains the drought mechanism and runs the typhoon wet-shock check (`D46`) only; excluded from models because future rainfall is unknown at prediction time.
  - **2023 provincial poverty (`D08`):** Used in the composite priority ranking (`7.2`) only; measures household vulnerability rather than agronomic yield loss.
  - **NOAA STAR rice-masked VHI (`D59`):** Used as an independent satellite check of historical and typical loss maps (`6.6`) only; observed during the event, never as a predictor.
- **Target (`D57`):** `loss_pct = 100 × sum(actual − expected) / sum(expected)` summed over each event's dry-season (`Q1–Q2`) quarters, matching both the El Niño harvest lag (`D05`) and the 2027 `Q1–Q2` forecast window (`D36`).
- **High-risk definition (`D33`):** `loss_pct <= -10%` from observed event loss (never built from inputs, `D11`). High risk is **not** rare: **46.5%** of training rows (1,150 rows) and **46.2%** of 2023–24 test rows (54 of 117) cross `-10%`, and **27.1%** of rows cross `-10%` even in neutral years (`6.2`). Consequently, the `<15%` rare-class weighting rule stayed off in every fold (`6.2`, `6.4`).

### Validation design and baselines

All predictive checks split by whole El Niño event rather than random rows, because provinces in the same event share one climate shock (`D34`).

- **Event-level 2023–24 holdout (`D34`):** Train on 10 events (1991–92 to 2019–20; 1,150 rows), test on 2023–24 (117 rows: 68 irrigated, 49 rainfed).
- **11-fold leave-one-event-out (LOEO, `D10`, `D65`):** Hold out each of the 11 events (1,267 rows total) in turn, refitting every model and nested event-fold tree pruning (`D63`) on the other 10 events.
- **8-event forward-only check (`D65`):** Predict each event from 2002–03 to 2023–24 strictly from earlier events (926 held-out rows; 923 scored with prior province history).
- **Uncertainty and stability checks (`D58`, `D66`, `D73`):** 80% next-event interval coverage in LOEO (`77.5%`) and forward-only (`84.5%`), split-half rank reliability (early 5 vs. late 6 events and 200 random 5/6 splits), independent satellite VHI validation (`6.6`), and a **5,000-draw covariance simulation** of typical losses to test priority-list stability (`7.2`).
- **Honest baselines (`D34`, `D58`, `D64`, `D65`):** Predict 0 (no loss), farm-type mean (2 numbers: irrigated mean and rainfed mean), region mean (LOEO RMSE `29.6`, forward-only `27.5`), province own-past mean (in LOEO: province mean of the other events), and size-only top-10 (ranking provinces strictly by expected harvest for `6.3`, which matches `lm`'s 5 of 10 hits with the exact same 10 provinces).

### Model performance summary

Continuous models are scored in dry-season `loss_pct` error points (RMSE / MAE; lower is better). The classification tree is scored on high-risk (`<= -10%`) balanced accuracy and recall (higher is better).

| Model / Baseline | 2023–24 Holdout | LOEO (11 events) | Forward-only (8 events) | Verdict |
|---|---|---|---|---|
| Predict 0 (reference) | RMSE 21.92 (MAE 16.09) | RMSE 32.02 / MAE 22.16 | RMSE 27.88 | Reference; beats `lm` and own-past mean on 2023–24 |
| Farm-type mean (2 numbers) | RMSE 21.1 | RMSE 30.12 / MAE 20.43 | RMSE 26.91 | Honest bar; beats `lm` and raw province mean overall |
| Province own-past mean | RMSE 26.37 (MAE 18.41) | RMSE 30.25 / MAE 20.39 | RMSE 29.73 | Too noisy in raw %; worse than predict 0 forward-only |
| Regression (`lm`) | RMSE 23.56 (MAE 17.38) | RMSE 30.48 / MAE 20.85 | RMSE 28.21 | Fails vs. farm-type mean; kept for H3/H4 inference only |
| Pruned `rpart` tree (1 split) | Bal. acc. 0.455 / Recall 0.370 | Bal. acc. 0.563 / Recall 0.502 | Bal. acc. 0.575 | Rejected; trails province-history rule in 11/11 LOEO folds |
| Per-farm-type `lmer` (**kept**) | RMSE 23.4 | RMSE 29.2 / MAE 19.6 | RMSE 26.6 | **Kept**; best across LOEO (10/11) & forward-only (6/8) |
| `lmer + ONI` challenger (**rejected**) | — | RMSE 29.5 / MAE 20.2 | RMSE 27.9 | **Rejected**; ONI hurts error (worst in 2015–16); what-if only |

### Intended use vs. out-of-scope uses

- **Intended use:** Estimating typical province and region El Niño dry-season palay losses with uncertainty (`80%` intervals and tiers), sizing national typical exposure for 2027 `Q1–Q2`, and prioritizing a firm core plus margin of provinces for pre-positioned agricultural preparedness and relief.
- **Out-of-scope uses:** Predicting which specific province will suffer the worst loss in a single upcoming El Niño (`D58`), reading priority redraw shares as 2027 hit probabilities (`D73`), treating unvalidated ONI 2.4 / 2.6 / 3.0 what-if scalings as forecasts (`D68`), ranking provinces by 2023 poverty point estimates alone (`D45`), or assuming unranked provinces (Basilan, Batanes, Sulu, Tawi-tawi) are safe (`D73`).

---

## Key Judgment Calls & Rationale

| Judgment call | Rule / choice | Rationale & safeguard | Decisions |
|---|---|---|---|
| `500 t` harvest floor | Drop per-quarter series with 39-year median `< 500 t` or `> 10%` blank; blank Layer 1 `anomaly_pct` where `expected_t < 500 t`; drop Layer 2 rows where summed `expected_t < 500 t × n_quarters`. | Prevents tiny bases from exploding % swings (up to `+219,900%` in Layer 1 and `+3,898%` in Layer 2). Keeps `99.86%` of harvest (`D52`); Layer 1 floor blanks `634` rows (`0.073%` of harvest) and Layer 2 floor drops `30/1,406` rows (`0.016%` of expected tonnes). | D23, D52, D56, D61a |
| `-10%` high-risk cutoff & `<15%` weight rule | Define `high_risk` as observed `loss_pct <= -10%`; apply extra class weight only if high-risk share `< 15%`. | Observed-loss labels avoid circularity (`D11`). Actual share is `46.5%` in training (`46.2%` test; `27.1%` neutral), so weighting stayed off in every fold (`6.2`, `6.4`). Evaluated with recall, balanced accuracy, and confusion matrices. | D33 |
| 3-year pre-event `irrigated_share` | Province irrigated ÷ total harvested area across kept Layer 1 series, averaged over the 3 calendar years strictly before the event's first year. | Event-time share leaks the answer because rainfed fields go unplanted during El Niño (`D32`); area avoids mixing in yield. `stopifnot()` enforces strictly pre-event years; leaves 1987–88 blank (`< 0.01` RMSE impact from kept-series filter). | D32, D61b |
| 1994 calendar step & 1987–89 flat edges | Select per-series expected harvest among linear, linear + 1994 step, and loess by LOYO RMSE on neutral years; hold edges flat outside neutral span and clamp negative fits to `0`. | National Q2–Q3 share jumped around 1994 (`30%` to `38%`); the step wins `86/480` series and cuts Q2 neutral bias (`-7.9%/+11.0%` to `-3.3%/+4.3%`). No Q1–Q2 is neutral before 1990, so flat edges stop backward slopes sending 74 series to `0 t`. 1994 was chosen visually and is flagged as a judgment call. | D54, D55 |
| 11-event main scope (drop 1987–88) | Event-level analyses (5.2 map, 5.4 H2, 6.1–6.6 models & VHI) use the 11 events from 1991–92 to 2023–24; events before 1998 are flagged `less_certain`. | 1987–88 has no pre-event `irrigated_share` (`D61b`) and rests on flat-edge baselines (`D54`), creating fake rainfed gains up to `+600%` that halve H2 (`-4.89` vs. `-12.15` pts) and erase 10/11 likely-high tiers (`6.5`). Both 12-event and 9-event (no pre-1998) sensitivities are printed alongside main results. | D60, D66, D70 |
| Q1–Q2 dry-season event window | Measure `loss_pct` over each event's Q1–Q2 quarters only while keeping `oni_peak` as the peak 3-month ONI feeding the whole run (`D60`). | Summing all quarters in long runs diluted damage (e.g., 2015–16 across 6 quarters appeared as `-4.9%`). Q1–Q2 matches the dry-season damage lag (`D05`) and the 2027 `Q1–Q2` forecast window (`D36`), aligning training and target quantities. | D57 |
| Per-farm-type `lmer` & exact `w'Sw` intervals | Fit separate irrigated and rainfed mixed models; build typical 80% intervals from exact joint covariance `S` and national intervals via `w'Sw` at 2025 neutral-trend harvest. | Rainfed variance is ~2× irrigated (`residual SD 35.1 vs. 23.2`), so one shared model distorted irrigated tiers and raised AIC by `94`. Exact `w'Sw` avoids ~30% wider province intervals and `2.75×` too-wide summed national intervals (`7.1`). Prints the correlation-1 worst case (`458,915–1,095,418 t`) and replayed one-event spread (`0.30–1.26 Mt` middle 80%). | D66, D72 |
| Validated typical loss vs. ONI what-if | Report validated typical El Niño loss as the single 2027 headline across ONI 2.4 / 2.6 / 3.0; show ONI-scaled numbers below as an unvalidated what-if using 6.1 H3 slopes from mean ONI `1.413`. | The `lmer + ONI` challenger failed validation (`LOEO 29.5 vs. 29.2`; `forward-only 27.9 vs. 26.6`) because record ONI 2015–16 (`2.59`) lost far less than 1997–98 (`2.37`). Honors `D19` while still showing directional H3 sensitivity (`p = 0.025`, largely 1997–98) and labeling ONI `3.0` as extrapolation. | D68 |
| Equal priority weights + rank-sum & 5,000 redraws | Main score = `z(tonnes at risk) + z(% loss) + z(poverty)` with equal weights; pair with 3 alternate lists, a robust list (`>= 3/4`), a rank-sum check, and 5,000 covariance redraws. | Equal weights are transparent but arbitrary; tonnes is right-skewed (`skewness 2.03`) and `% loss` enters twice (`38.6%` of score variance). Rank-sum keeps `9/10` (dropping only Nueva Ecija, present via size alone), and 5,000 redraws separate the firm core (ranks 1–7 in `70–100%` of draws; 6 core provinces robust in `60–95%`) from the margin (ranks 8–14, `26–50%`), respecting PSA's poverty caution (`D45`). | D37, D45, D73 |

---

## Phase 5. Statistical tests

### 5.1 Exploratory data analysis
- Script: `R/16_eda.R`
- Input -> output: `data/processed/layer1.csv` and `data/processed/events.csv` -> three PNGs listed below.
- What it does: It sums actual palay production by calendar quarter for the national time series and shades the El Niño harvest quarters. For the other charts, it sums actual and expected tonnes within each plotted group, then calculates `100 × (actual / expected − 1)`.
- Decisions: Use the historical scope in D20 and the filtered Layer 1 series in D52. These series represent 99.86% of production over 1987–2025, as documented in `PIPELINE.md`. The before and after stages each use the immediately adjacent quarter. The during stage uses all quarters in the event. The first event has no before observation because 1986 Q4 falls outside the record. 2020 Q1 sits between back-to-back events (after 2018-19 and before 2019-20), so it is dropped rather than counted twice (D70). The farm-type chart pools all El Niño quarters, while Task 5.4 compares dry-season event losses within provinces.
- Rows:

  | Step | Printed counts |
  |---|---|
  | Inputs | 18,720 harvest rows and 12 event rows |
  | National quarterly aggregation | 18,720 → 156 |
  | Event-window expansion | 12 → 65 |
  | Drop the shared before/after quarter (2020 Q1) | 65 → 63 |
  | Join to quarterly totals | 63 event-quarter rows + 156 harvest quarters → 62 matches |
  | Matched quarters by stage | 10 before, 41 during, 11 after |
  | Event-stage aggregation | 62 → 33 |
  | El Niño filter | 18,720 → 4,822 |
  | Farm-type aggregation | 4,822 → 2 |

- Checks: The script ran in R 4.6.1 and produced all three PNGs. The seven checked harvest columns and three checked event columns each had zero missing values. The checks passed for unique harvest keys, complete quarterly coverage, and agreement between event dates and El Niño quarter labels.

- Figures and captions:
  - `output/figures/5.1a_national_output.png` — Quarterly palay production across the retained Layer 1 series, 1987–2025, with El Niño harvest quarters shaded in orange.
  - `output/figures/5.1b_before_during_after.png` — Percentage deviation from expected palay production before, during, and after each historical El Niño event.
  - `output/figures/5.1c_irrigated_vs_rainfed.png` — Percentage deviation from expected palay production across all El Niño harvest quarters, separately for irrigated and rainfed farms.
- Printed results: 11 of 12 events below expected during the event. Median deviation +0.59% before, −5.07% during, −2.96% after. Pooled El Niño quarters: irrigated −4.76%, rainfed −9.01%. Two after quarters need care: 2010 Q4 is a La Niña quarter, and 1988 Q3 (+27%) sits on the flat-edge baseline (D54).
- Review fixes (Antigravity Gemini 4 Neon): the script now prints these numbers, drops the double-counted 2020 Q1, marks medians on 5.1b, and spells El Niño with ñ.
- In plain words: Harvest fell below expected in 11 of the 12 event windows. The median deviation was +0.6% before, −5.1% during, and −3.0% after. Across all El Niño harvest quarters pooled together, irrigated harvest was 4.8% below expected and rainfed harvest was 9.0% below expected. The paired hypothesis tests follow in Tasks 5.3 and 5.4.
- Panel question: "Why compare actual harvest against expected harvest?" Answer: A low output can be normal for a particular season. The expected harvest accounts for the season and historical trend, so the percentage shows how far production was above or below that benchmark.

### 5.2 Z-score flags and raw average loss map
- Script: `R/17_zscore_map.R`
- Input -> output: `layer1.csv`, `expected.csv`, `layer2.csv`, and `boundaries_1987.geojson` from `data/processed/` -> flag counts in the Console and two PNGs listed below.
- What it does: Count unusually low harvest observations by ENSO phase and map each province’s raw average percentage loss across historical El Niño dry-season quarters.
- Decisions: Flag observations at `z ≤ −2` (D31). For neutral quarters, divide the gap from `loyo_expected_t` by the standard deviation of held-out neutral errors for the same province, calendar quarter, and farm type (D53). For the map, calculate `100 × sum(loss_t) / sum(expected_t)` within each province, pooling farm types and dry-season event rows (D57). The map uses the same 11 events as the 6.5 typical-loss map, without 1987-88 (D70). Label the ten largest percentage shortfalls and use five color bands (D38). The band cutoffs are −20%, −15%, −10% and −5%, even 5-point steps (D70). Gray shows provinces without a Layer 2 estimate.
- Rows:

  | Step | Printed counts |
  |---|---|
  | Neutral filter | 18,720 → 9,180 |
  | Join to expected harvest | 9,180 neutral rows + 18,720 expected harvest rows → 9,180 matches |
  | Neutral standard deviation aggregation | 9,180 → 480 |
  | Join to neutral standard deviations | 9,180 neutral rows + 480 series → 9,180 matches |
  | Finite z-score filter | 18,720 → 18,720 |
  | Drop 1987-88 (D70) | 1,376 → 1,267 |
  | Province loss aggregation | 1,267 → 69 |
  | Boundary join | 73 boundaries + 69 estimates → 73 map rows, including 4 without estimates |

- Checks: The script ran in R 4.6.1 with `sf` and generated both figures. The checked columns had zero missing values except for the 9,540 intentional blanks in `loyo_expected_t` for El Niño and La Niña rows. Checks confirmed that every neutral row matched its held-out estimate, each neutral series had a positive standard deviation, and all 69 loss estimates matched a province boundary.

- Flag rates: El Niño 279/4,822 (5.79%), held-out neutral 160/9,180 (1.74%), and La Niña 117/4,718 (2.48%). The stored neutral scores flagged 68/9,180 (0.74%). The held-out rate is used for the comparison.
- Limitation: Q2 has only 11 neutral years for estimating the standard deviation, so Q2 z-scores are less stable.
- Figures and captions:
  - `output/figures/5.2a_flag_counts.png` — Share of province-quarter-farm-type harvest records flagged at z ≤ −2 by ENSO phase, using held-out estimates for neutral quarters.
  - `output/figures/5.2b_raw_average_loss_map.png` — Raw percentage deviation from expected palay harvest by province across 11 El Niño dry seasons (1991-92 to 2023-24), with the ten largest shortfalls labeled.
- Map results: provinces per band (below −20 / −20 to −15 / −15 to −10 / −10 to −5 / −5 or above / no estimate): 5 / 5 / 9 / 23 / 27 / 4. Top 10: Zamboanga del Norte −28.1%, Bohol −27.8%, Iloilo −24.7%, Masbate −23.1%, Occidental Mindoro −22.5%, South Cotabato −19.2%, Cotabato −17.2%, Antique −16.9%, La Union −15.2%, Palawan −15.2%. Adding 1987-88 swaps Cotabato, La Union and Palawan for Batangas, Negros Oriental and Agusan del Norte (printed as a sensitivity).
- Review fixes (Antigravity Gemini 4 Neon): 1987-88 removed to match 6.5, even bands (59% of provinces had sat in one band), labels split at the median so leader lines do not cross, La Niña drawn in teal instead of the irrigated blue.
- In plain words: Unusually low harvests were flagged 3.32 times as often during El Niño as during neutral quarters. Zamboanga del Norte (−28.1%), Bohol (−27.8%) and Iloilo (−24.7%) had the largest historical percentage shortfalls on the raw average map.
- Panel question: "Why use 1.74% as the neutral baseline?" Answer: The original trend was fitted using neutral harvests, so those harvests tend to sit closer to it. Estimating each neutral harvest without seeing its own result makes the flag rates more comparable across phases.

### 5.3 H1 paired t-test
- Script: `R/18_t_test_h1.R`
- Input -> output: `data/processed/layer1.csv` and `data/processed/expected.csv` -> eight paired t-test results in the Console and `output/figures/5.2c_h1_paired_differences.png`.
- What it does: Average quarterly percentage anomalies within each province and ENSO phase, pooling irrigated and rainfed records. Subtract the neutral average from the El Niño average and run a two-sided paired t-test across provinces.
- Decisions: Use one pair per province and exclude La Niña (D06, D30). Use the 500-tonne expected-harvest floor (D56). Exclude only known wet shocks in the D46 rerun and keep rows with missing wet-shock status. The tonne-weighted check uses the main test’s eligible rows and computes the ratio of summed anomalies to summed expected tonnes within each province and phase. The held-out neutral check applies the same 500-tonne floor to `loyo_expected_t` before calculating neutral anomalies.
- Rows:

  | Step | Printed counts |
  |---|---|
  | Keep El Niño and neutral observations | 18,720 → 14,002 |
  | Keep observations with a percentage anomaly | 14,002 → 13,499 |
  | Exclude known wet shocks | 13,499 → 13,333 |
  | Exclude 1987–89 | 13,499 → 12,693 |
  | Keep dry-season quarters (Q1–Q2) | 13,499 → 5,726, then without 1987–89 → 5,348 |
  | Select neutral observations for the held-out check | 14,002 → 9,180 |
  | Join neutral observations to held-out estimates | 9,180 neutral rows + 18,720 expected-harvest rows → 9,180 matches |
  | Apply the 500-tonne floor to held-out neutral estimates | 9,180 → 8,884 |
  | Select eligible El Niño observations for the held-out check | 13,499 → 4,612 |
  | Combine rows for the held-out check | 4,612 El Niño + 8,884 neutral → 13,496 |
  | Aggregate by province and phase | Main, tonne-weighted, and median: 13,499 → 142 each. Without wet shocks: 13,333 → 142. Without 1987–89: 12,693 → 142. Held-out neutral: 13,496 → 142. Dry season: 5,726 → 138, without 1987–89: 5,348 → 138. |
  | Reshape and keep complete pairs in each test | 142 → 71 provinces → 71 pairs (dry season: 138 → 69 → 69) |

- Checks: R 4.6.1 ran the script and produced the figure. Layer 1 had 634 missing percentage anomalies and 480 missing wet-shock flags. The expected-harvest table had 9,540 intentional blanks in `loyo_expected_t`. The other checked columns had zero blanks. Checks passed for unique join keys, the 500-tonne floor, retention of unknown wet-shock flags, complete matches for neutral held-out estimates, and unique province pairs.
- Results: Differences and confidence intervals are in percentage points. The six full-year tests used 71 province pairs (df 70). The two dry-season tests used 69 (df 68).

  | Comparison | t | p | Mean paired difference | 95% CI |
  |---|---:|---:|---:|---:|
  | Main | −4.83 | 7.77 × 10⁻⁶ | −6.31 | [−8.92, −3.71] |
  | Without wet shocks | −4.84 | 7.55 × 10⁻⁶ | −6.32 | [−8.92, −3.71] |
  | Tonne-weighted | −9.43 | 4.32 × 10⁻¹⁴ | −6.75 | [−8.18, −5.32] |
  | Province medians | −9.32 | 6.74 × 10⁻¹⁴ | −8.95 | [−10.87, −7.04] |
  | Without 1987–89 | −9.51 | 3.06 × 10⁻¹⁴ | −10.30 | [−12.46, −8.14] |
  | Neutral held out | −5.89 | 1.23 × 10⁻⁷ | −8.01 | [−10.72, −5.30] |
  | Dry season (Q1–Q2) | −2.48 | 0.016 | −4.25 | [−7.67, −0.82] |
  | Dry season, without 1987–89 | −7.15 | 7.59 × 10⁻¹⁰ | −10.64 | [−13.62, −7.67] |

- Why the rows differ:
  - Without 1987–89 the gap grows from −6.3 to −10.3 points. 1987–89 lie before every series' first neutral dry season, so expected harvest is held flat there (D54), and some rainfed quarters show fake gains (Camarines Sur rainfed +1,622% in 1988 Q2). The main row keeps them, so it is the cautious estimate.
  - H1 uses all four quarters. Phase 6 measures loss over Q1–Q2 only (D57). On Q1–Q2 alone the gap looks smaller (−4.2 points) because no Q1 or Q2 is neutral before 1990 (D54), so the flat-edge fake gains of 1987–89 sit in the dry-season quarters and weigh more when Q3–Q4 are removed. Without 1987–89 the dry-season gap is −10.6 points, in line with −10.3 for all quarters.
  - All 71 provinces share the same 41 El Niño and 75 neutral quarters, so the province pairs are not fully independent. Task 5.5 shuffles whole years to check the p-value (D30).
- Figure caption: Mean paired differences in harvest anomaly between El Niño and neutral quarters, with 95% confidence intervals for the main test and seven sensitivity checks.
- In plain words: El Niño quarters were associated with harvest anomalies averaging 6.31 percentage points lower than neutral quarters across provinces. The very small p-value (0.0000078) means a result this far from zero would be very unusual if the true average harvest gap were the same in El Niño and neutral quarters and the test’s assumptions held. Provinces share climate events, so Task 5.5 checks H1 by shuffling whole years (D30).
- Panel question: "Did unusually wet quarters drive the result?" Answer: The estimate was −6.31 percentage points in the main analysis and −6.32 after excluding known wet shocks. The result changed very little under that check.

### 5.4 H2 paired t-test
- Script: `R/19_t_test_h2.R`
- Input -> output: `data/processed/layer2.csv` -> paired t-test results in the Console and `output/figures/5.2d_h2_rainfed_vs_irrigated.png`.
- What it does: Average dry-season event losses for each province and farm type, subtract irrigated from rainfed within each province, and run a two-sided paired t-test. A second test uses the event as the unit.
- Decisions: Include provinces with both farm types (D30). Use the Q1–Q2 event losses in Layer 2 (D57). The main test uses the 11 events from 1991-92, the same as Phase 6 (D66, D70). Within a province, only events with both farm types count, so both averages cover the same events (D70). The old rule (12 events, all events of each farm type) is printed as a sensitivity row.
- Rows:

  | Step | Printed counts |
  |---|---|
  | Drop 1987-88 | 1,376 → 1,267 event rows |
  | Keep events with both farm types | 1,267 → 1,024 |
  | Aggregate by province and farm type | 1,024 → 98 summaries |
  | Reshape to one row per province, keep complete pairs | 98 → 49 provinces → 49 pairs |
  | Event-level aggregation | 1,024 → 11 events |
  | Sensitivity runs | 12 matched: 1,376 → 1,106 → 98 → 49. 11 unmatched: 1,267 → 118 → 69 → 49. 12 unmatched: 1,376 → 118 → 69 → 49 |

- Checks: Province, farm type, event ID and loss had zero missing values. `stopifnot` on unique event keys, finite losses, equal irrigated and rainfed row counts after matching, unique province pairs, and 11 event pairs.
- Results: rainfed minus irrigated, percentage points.

  | Test | Unit, n | t | df | p | Mean difference | 95% CI | Rainfed worse |
  |---|---|---:|---:|---:|---:|---:|---:|
  | Main: 11 events, matched | province, 49 | −6.01 | 48 | 2.4 × 10⁻⁷ | −12.15 | [−16.21, −8.09] | 42 of 49 |
  | 12 events, matched | province, 49 | −2.33 | 48 | 0.024 | −4.89 | [−9.10, −0.67] | 28 of 49 |
  | 11 events, unmatched | province, 49 | −6.11 | 48 | 1.7 × 10⁻⁷ | −12.03 | [−15.99, −8.07] | 41 of 49 |
  | 12 events, unmatched (original) | province, 49 | −2.32 | 48 | 0.025 | −4.84 | [−9.05, −0.64] | 28 of 49 |
  | Event as unit, 11 events | event, 11 | −4.52 | 10 | 0.0011 | −12.84 | [−19.17, −6.51] | 10 of 11 |

  Main-test means: irrigated −4.48%, rainfed −16.63%. Per-event gap: 1997-98 is the largest (−38.0 points). 2023-24 is the only event where rainfed lost less (+1.5 points), the same exception 6.1 and 6.2 found.
- Why 1987-88 matters: its flat-edge baseline (D54, D60) shows fake rainfed gains (South Cotabato +600%, Maguindanao +592%, Cotabato +400%). That single event cut the rainfed loss in half and made the gap look small. Without it, H2 agrees with 6.5 (typical loss irrigated −5.8%, rainfed −18.8%).
- Review fixes (Antigravity Gemini 4 Neon): 1987-88 dropped from the main test, events matched within province, event-level test added.
- Figure caption: Mean dry-season El Niño harvest loss for irrigated and rainfed farms in each of 49 paired provinces, 11 events, with a dashed diagonal marking equal losses.
- In plain words: In El Niño dry seasons, rainfed farms lost about 12 percentage points more than irrigated farms in the same province. That held in 42 of 49 provinces and in 10 of 11 events. The one exception was 2023-24.
- Panel question: "Why did you drop the 1987-88 event?" Answer: its expected harvest is a flat line copied from later years, because no earlier neutral year exists to fit a trend. That makes some rainfed provinces show +400% to +600% "gains" that never happened. Phase 6 drops it for the same reason (D66), and we print the result with it so nothing is hidden.

### 5.5 H1 permutation test
- Script: `R/20_permutation_h1.R`
- Input -> output: `data/processed/layer1.csv` -> paired t-test and permutation p-values for three rows in the Console and `output/figures/5.2e_h1_permutation.png`.
- What it does: Reproduce the 5.3 H1 province-paired difference, then shuffle the ENSO calendar across years 10,000 times and recalculate the difference after each shuffle. Repeat for two 5.3 checks: without 1987–89 and tonne-weighted.
- Decisions: Apply D30 by moving each year's four quarter labels together, keeping their quarter positions and using the same reassignment for every province. All three phases move, so La Niña quarters stay in the shuffled pool and the null is "ENSO labels do not matter". Keep the prepared anomalies and D56 floor fixed. Report one-sided p (H1 predicts El Niño lower) beside two-sided p (matches the 5.3 t-test), each with the plus-one adjustment. Main row is all years unweighted, checks mirror 5.3 (D70 b, D71).
- Rows:

  | Step | Printed counts |
  |---|---|
  | Extract the ENSO calendar | 18,720 harvest records → 156 distinct quarters across 39 years |
  | Keep records with a usable percentage anomaly | 18,720 → 18,086 harvest records |
  | Keep El Niño and neutral records for the observed comparison | 18,086 → 13,499 harvest records |
  | Summarize by province and quarter, main and tonne-weighted | 18,086 → 71 provinces × 156 quarters, 10,534 cells populated |
  | Same, without 1987–89 | 16,872 → 71 provinces × 144 quarters, 9,775 cells populated |

- Checks: R 4.6.1 ran with seed 55 per row. 634 intentional missing percentage anomalies, zero blanks in the other checked columns. Checks passed for unique harvest keys, complete four-quarter year blocks, record counts kept after reshaping, finite province differences in every shuffle, and the main difference equal to 5.3 (−6.31).
- Results (10,000 shuffles per row, 71 provinces, percentage points):

  | Row | Years | El Niño − neutral | Paired t p | Shuffles ≤ observed | Permutation p, one-sided | Permutation p, two-sided |
  |---|---:|---:|---:|---:|---:|---:|
  | Main | 39 | −6.31 | 7.77 × 10⁻⁶ | 280 | 0.028 | 0.069 |
  | Without 1987–89 | 36 | −10.30 | 3.06 × 10⁻¹⁴ | 3 | 0.0004 | 0.0004 |
  | Tonne-weighted | 39 | −6.75 | 4.32 × 10⁻¹⁴ | 2 | 0.0003 | 0.0003 |

- Why the main row is weaker: the 1987–89 flat-edge gains (D54) shrink the observed gap and widen the shuffled spread. The shuffled main results also center at +0.31, not 0, so 412 shuffles land at +6.31 or above versus 280 at −6.31 or below. That is why two-sided p (0.069) is more than twice one-sided p (0.028).
- Review: Gemini 4 Neon reviewed the first version. It confirmed the 5.3 match to machine precision and no indexing or leakage bug. It found calendar-year blocks more conservative than July–June ENSO years (two-sided p 0.005 there). Adopted: one-sided p, the two 5.3 checks, a La Niña note, figure fixes (ñ, y-axis, p in legend).
- Figure caption: Distribution of the H1 difference under 10,000 year-label shuffles, with the observed −6.31 percentage points marked in orange and both permutation p-values.
- In plain words: If El Niño labels were handed to random years, a gap as negative as the real one would appear in about 3 of 100 tries (one-sided). Drop the three flawed 1987–89 years, or weight provinces by harvest size, and it appears in fewer than 1 in 1,000. So H1 holds when climate timing is treated honestly, but the year shuffle gives weaker evidence than the paired t-test.
- Limitation: Assumes year blocks can be swapped. It breaks runs that span two years, and the expected-harvest model stays fixed during the shuffle. With 1987–89 the yearly anomalies are autocorrelated (lag-1 0.45 vs 0.08 from 1990), which breaks that assumption for the main row.
- Panel question: "Why is your permutation p-value so much bigger than the t-test's?" Answer: the t-test treats 71 provinces as 71 independent results. But every province gets the same El Niño years, so the real sample is closer to 39 years. Shuffling whole years respects that. The one-sided p is 0.028 on all years, and 0.0004 without the three years whose baseline we know is flawed.

---

## Phase 6. Models and validation

### 6.1 Baseline and regression
- Script: `R/21_regression.R`
- Input -> output: `data/processed/layer2.csv`, `data/processed/layer1.csv` (wet-shock check) -> `data/processed/model_lm.rds`, `output/figures/5.3a_predicted_vs_actual_2023-24.png`
- What it does: trains a baseline and `lm(loss_pct ~ oni_peak * ecosystem + irrigated_share)` on events before 2023 and scores both on 2023-24. Tests H3 and H4 on all events with p-values that count events, not rows.
- Decisions: D32 (inputs), D34 (split, baseline), D46 (wet-shock check), D62 (new: H3/H4 use all 11 events and mixed-model p-values, "predict 0" added as a reference). New package `lmerTest`: it adds p-values to `lme4` models with degrees of freedom on the event scale. Bruce et al. Ch 4 (RMSE on a holdout, interaction terms, Cook's distance) shaped the scoring and diagnostics.
- Rows: Layer 2 1,376 -> 1,267 with `irrigated_share` (1987-88 dropped, D61 b) -> train 1,150 (10 events, 1991-92 to 2019-20) + test 117 (2023-24: 68 irrigated, 49 rainfed). Every test row has a baseline (3 to 10 past events, median 10). 0 missing in key columns.
- Scores on 2023-24 (loss % points):

  | Model | RMSE | MAE | Irrigated RMSE | Rainfed RMSE |
  |---|---|---|---|---|
  | Predict 0 (reference) | 21.92 | 16.09 | 18.71 | 25.73 |
  | Baseline: own past mean | 26.37 | 18.41 | 18.39 | 34.52 |
  | Regression (`lm`) | 23.56 | 17.38 | 15.73 | 31.34 |

  The regression beats the D34 baseline on both RMSE and MAE. It does not beat predicting 0. It wins on irrigated farms and loses on rainfed farms. 2023-24 was mild for its strength: actual mean loss -9.5%, `lm` predicted -17.5%, and rainfed rows came in around -8% against a predicted -27%. Every province in an event gets the same `oni_peak`, so the model can only shift by ecosystem and irrigated share. That shows as two vertical stripes in the figure. Training R-squared is 0.088. A baseline that also uses 1987-88 scores 24.74 / 17.43, so `lm` still beats it. 62 of 1,150 training rows are influential (Cook's D > 4/(n-p-1)), so MAE is printed next to RMSE.
- H3 and H4 (all 11 events with inputs, 1,267 rows, loss % points per 1 ONI):

  | Test | Estimate | SE | df | p (mixed) | p (`lm`) |
  |---|---|---|---|---|---|
  | H3, both ecosystems | -9.64 | 3.58 | 9.0 | 0.025 | 2e-11 |
  | H3, irrigated only | -7.60 | 2.45 | 9.0 | 0.013 | 2e-7 |
  | H3, rainfed only | -12.9 | 5.84 | 9.0 | 0.056 | 9e-6 |
  | H3, both, without 1997-98 | -4.77 | 2.52 | 7.8 | 0.096 | 0.003 |
  | H4, extra rainfed slope | -5.05 | 4.07 | 9.0 | 0.246 | 0.099 |

  - H3 is supported, with a caveat. Each extra 1.0 of peak ONI goes with about 10 more points of dry-season loss (p 0.025, counting 11 events). The slope halves and loses significance without 1997-98, so one very strong event carries much of it. Wording is "associated with" (D15).
  - H4 is not supported, and the estimate points the other way. Rainfed losses rise faster with strength than irrigated ones, so irrigation's protection grows from 10 points at ONI 1.0 to 15 at 2.0 and 18 at 2.6 instead of shrinking. That difference is not significant either (p 0.25).
  - The `lm` p-values are 1,000 to 100,000,000 times smaller because they count 1,267 rows as independent (pseudo-replication). They are printed only to show the gap.
  - Mixed-model SDs (H4 model): event 6.58, event x ecosystem 4.52, province 9.79, residual 28.65. Most variation is province-by-event noise.
- Wet-shock check (D46): 5 of 2,916 Q1-Q2 El Niño rows are `wet_shock`, all in 2003 Q2. The rebuild from Layer 1 matches Layer 2 exactly (1,376 rows). National loss changes only for 2002-03 (-9.55% -> -9.53%). H3 and H4 barely move (H3 both -9.61, p 0.026; H4 -5.08, p 0.243). Typhoon-style wet quarters do not drive the result.
- Figure 5.3a caption: "Predicted vs actual dry-season loss in 2023-24, one dot per province and farm type. The regression (RMSE 23.6) beats each province's own past average (26.4) but not a guess of zero loss (21.9)."
- Warnings: `lmerTest` and `lme4` were built under R 4.6.2. This is harmless on 4.6.1.
- Checks: `stopifnot` on a non-empty test set, exactly one event held out, train + test = all rows, test ONI inside the training range, no missing baseline or `lm` prediction, `nobs` = train rows, every H3/H4 test with df below 2 x the number of events (the event terms worked), and the wet-shock rebuild matching Layer 2 row for row.
- For 6.3: `model_lm.rds` is the training fit (events before 2023). Use it for 2023-24 predictions.
- Review (Antigravity Gemini 4 Neon): confirmed no leakage, a fair baseline and the H4 sign reading. It found:
  - H3 was first reported from the interaction model, where `oni_peak` is the irrigated slope only and one shared residual SD inflated its SE (p 0.095). Fixed with the both-ecosystems and per-ecosystem models above.
  - The national wet-shock table summed after the D61 a floor and disagreed with the 4.2 table for 1987-88. Fixed.
  - Three checks were true by construction. They were replaced.
  - The figure did not show the predict-0 score. Added to the subtitle.

  I reran the script and got the reviewer's irrigated (p 0.013), rainfed (p 0.056), H4 (p 0.246) and without-1997-98 numbers.
- In plain words: we trained a model on 10 past El Niños and asked it to guess each province's loss in 2023-24. It guessed better than "same as this province's past average", but worse than simply guessing "no loss". So the model cannot tell in advance which province gets hit hardest. Across events, stronger El Niños do go with bigger losses: about 10 more points of loss per 1.0 of ONI. The test that counts events instead of rows still finds this (p 0.025). Irrigation's protection does not shrink in strong events, so H4 fails.
- Panel question: "Your `lm` says p = 0.00000000002 for El Niño strength. Why do you report 0.025?" Answer: all provinces in one event share the same El Niño strength, so 1,267 rows hold only 11 strength values. `lm` counts every row as new evidence and is far too confident. The mixed model counts events, which is the honest sample size.

### 6.2 Decision tree
- Script: `R/22_tree.R`
- Input -> output: `data/processed/layer2.csv` -> `data/processed/model_tree.rds` (pruned tree), `output/figures/5.4a_decision_tree.png`
- What it does: trains an `rpart` classification tree (depth <= 3) to label each province x farm type x event as high risk (loss <= -10%) from `oni_peak`, `ecosystem` and `irrigated_share`. Prunes it with leave-one-event-out CV and scores it on 2023-24.
- Decisions: D33 (rpart, depth <= 3, -10% label, weight rule), D34 (event split, baseline), D63 (new: event-fold pruning, classification baseline, references, grown tree drawn with pruned parts grey). Bruce et al. Ch 5 (recall, precision, specificity, confusion matrix, never trust accuracy alone) and Ch 6 (prune at the CV-error minimum) shaped scoring and pruning. No new package.
- Rows: Layer 2 1,376 -> 1,267 with `irrigated_share` -> train 1,150 (10 events) + test 117 (2023-24). 0 missing in key columns. Every test row has a baseline. 14 test rows sit on an exact 50% past rate and count as high.
- High risk is not rare: 46.5% of training rows and 46.2% of test rows. D11's "high-risk cases are rare" does not hold, so the D33 extra weight (only under 15%) stayed off. In neutral years the same -10% line flags 27.1% of rows (4.2 note), so normal year-to-year swing explains much of the label.
- Pruning (xerror = leave-one-event-out error, 1.0 = always guessing the majority class): 0 splits 1.000, 1 split 0.882, 3 splits 0.914, 5 splits 0.897. The 1-split tree wins. The 1-SE rule picks the same tree. `xstd` (0.031) treats rows as independent, so it understates the real uncertainty. The review's event-clustered SE for the first split's gain is 0.090 (1.3 SEs). Much of that gain comes from 1997-98.
- Tree rules in plain words:
  - Kept (pruned tree): "Rainfed farms are high risk. Irrigated farms are low risk." In training, rainfed rows crossed -10% in 59.5% of cases and irrigated rows in 37.8%. El Niño strength and irrigated share did not survive pruning.
  - Pruned away (grey in the figure, shown only to explain the method): irrigated farms in provinces under 67.3% irrigated go high risk when peak ONI >= 1.52. Rainfed farms go high risk when peak ONI >= 1.96 or when the province is over 74.1% irrigated. That last split reflects tiny, noisy rainfed bases in mostly irrigated provinces (review: median expected 4,828 t vs 21,348 t), not irrigation harming rainfed rice.
- Scores on 2023-24 (54 of 117 rows high risk):

  | Model | Recall | Precision | Specificity | Accuracy | Balanced acc. |
  |---|---|---|---|---|---|
  | Always low (majority class) | 0.000 | - | 1.000 | 0.538 | 0.500 |
  | Always high (reference) | 1.000 | 0.462 | 0.000 | 0.462 | 0.500 |
  | Baseline: own past (>= half high) | 0.481 | 0.500 | 0.587 | 0.538 | 0.534 |
  | Tree (pruned, the model) | 0.370 | 0.408 | 0.540 | 0.462 | 0.455 |
  | Tree (grown, depth 3, not used) | 0.667 | 0.480 | 0.381 | 0.513 | 0.524 |

  Confusion matrix, pruned tree (rows predicted, columns actual): low/low 34, low/high 34, high/low 29, high/high 20. Recall by farm type: irrigated 0.000 (0 of 34), rainfed 1.000 (20 of 20).
- The tree does not beat the baseline on any measure, and its balanced accuracy is below a coin flip (0.455). 2023-24 is the only event since 1991 where irrigated rows crossed -10% more often than rainfed rows (50.0% vs 40.8%, mean loss -10.4% vs -8.2%). A rule that says "rainfed = high" misses every irrigated loss that year. This is single-event noise (D10, D58). It does not mean irrigation failed, and it does not overturn H2, which T tests over all events.
- The grown tree's higher recall (0.667) must not be used to pick it. Choosing it after seeing 2023-24 would tune to the test set. It flags 64% of rows only because 2023-24's ONI (1.99) crosses both of its strength thresholds, which rest on 2 training events (1997-98, 2015-16). Its accuracy (0.513) still trails always-low (0.538).
- Figure 5.4a caption: "Decision tree for high-risk dry-season loss (<= -10%), grown to depth 3 on 10 El Niño events. Leave-one-event-out CV keeps only the first split: rainfed farms high risk, irrigated low. Grey parts were pruned away."
- Warnings: `rpart.plot` was built under R 4.6.2. This is harmless on 4.6.1.
- Checks: `stopifnot` on the label matching `loss_pct <= -10` (it comes from observed loss, D11), a non-empty test set with 2023-24 absent from training, factor levels low/high (the plot colors depend on it), one CV fold per training event and fold length = training rows, the pruned tree's root holding all training rows, its split count matching the CV-best row, and no missing baseline or prediction.
- Review (Antigravity Gemini 4 Neon): confirmed no leakage, that the event folds are really used (the CV table is identical across seeds and matches a manual leave-one-event-out loop), and correct metrics and confusion-matrix layout. It found:
  - The figure rounded the 1.955 split to "2", which visually misrouted 2023-24 (ONI 1.99). Fixed with 3 digits.
  - The grown tree was drawn in full color. Pruned parts are now grey.
  - The always-low reference and balanced accuracy were missing. Added.
  - Two checks were true by construction. They were replaced.
  - The prune cutoff sat on a CP boundary. It now uses the geometric mean.

  I reran the script. The scores did not change, and I confirmed the 2023-24 irrigated/rainfed flip from the test counts.
- In plain words: the tree tried to sort province-events into "high risk" (lost 10% or more) and "low risk". Tested event by event, the only rule worth keeping was "rainfed farms are high risk". In 2023-24 that rule backfired, because irrigated farms happened to lose more that year. So the tree did worse than simply assuming each province will repeat its own past. Like the regression in 6.1, it shows that which province crosses the line in a given El Niño cannot be predicted from our inputs.
- Panel question: "Your tree has 1 split. Isn't that too simple?" Answer: we grew it to 3 levels and let leave-one-event-out validation decide. Every deeper split made predictions on unseen events worse, so they were cut. A small tree that is honest about what the data supports beats a big one that memorizes past events.

### 6.3 Top-10 hit rate
- Script: `R/23_top10_hit.R`
- Input -> output: `data/processed/layer2.csv`, `data/processed/model_lm.rds`, `data/processed/layer1.csv` (sensitivity run) -> printed results only
- What it does: ranks provinces by predicted tonnes lost in 2023-24 (predicted loss % x expected harvest, irrigated + rainfed summed, palay, Q1-Q2) and counts how many of the predicted top 10 are in the actual top 10.
- Decisions: D34 (top-10 hit rate on 2023-24), D64 (new: size-only reference, province level, pre-2023 sensitivity run). No new package.
- Rows: Layer 2 1,376 -> 1,267 with `irrigated_share` -> test 117 rows -> 68 provinces (49 with both farm types, 19 irrigated only). 0 missing in key columns. 5 of 73 parent provinces have no 2023-24 Q1-Q2 row (Basilan and Batanes dropped by D52, Sulu and Tawi-Tawi harvest Q3 only, Siquijor under the D61 a floor).
- Actual top 10 by tonnes lost (palay): Leyte -67,957 t (-23.1%), Occidental Mindoro -58,740 (-42.9%), Cagayan -56,941 (-9.1%), Oriental Mindoro -48,319 (-22.6%), Camarines Sur -39,952 (-11.6%), Nueva Ecija -39,062 (-3.6%), Pampanga -37,406 (-15.1%), Masbate -37,219 (-35.1%), Kalinga-Apayao -34,434 (-29.5%), Pangasinan -34,393 (-9.0%). They hold 52.4% of the gross loss. 55 provinces lost (gross -867,463 t), 13 gained (+96,669 t, led by Maguindanao +46,432 t), net -770,794 t.
- Results:

  | Ranking | Hits (of 10) | Spearman r (68 provinces) | Actual tonnes lost in its top 10 |
  |---|---|---|---|
  | Regression (`lm`) | 5 | 0.512 | 29.7% of gross |
  | Baseline: own past | 3 | 0.463 | 22.6% |
  | Size only (expected harvest) | 5 | 0.560 | 29.7% |
  | Chance | 1.5 | - | - |

  - Regression top 10: Nueva Ecija, Isabela, Cagayan, Iloilo, Camarines Sur, Maguindanao, Leyte, Pangasinan, Zamboanga del Sur, Tarlac. Hits: Nueva Ecija, Cagayan, Camarines Sur, Leyte, Pangasinan. Its worst misses are Isabela (actual rank 47) and Maguindanao (68, a gain).
  - The regression and the size-only guess pick the same 10 provinces (10 of 10, rank r 0.988 between them). Expected harvest spans 1,159x across provinces (947 t to 1,097,696 t), while the regression's predicted % loss spans only -9.2% to -20.8%. So the regression's 5 hits come from province size, not from its loss model.
  - Ranked by % loss instead of tonnes, the regression hits 1 of 10 (rank r -0.273). It cannot tell which provinces lose the biggest share.
  - The baseline is hurt by single-event noise. Its own past predicted gains for 9 provinces, including the actual #1 Leyte and #5 Camarines Sur.
- Sensitivity (D64): the 2023-24 expected harvest was fit on neutral years up to 2025, so it saw a year after the event. With the 7.1 pre-event rule (mean of the last 5 neutral years before 2023, all 225 series-quarters covered), the hits are regression 5, baseline 2, size only 6 of 10 (rank r 0.515 / 0.464 / 0.558). The verdict holds.
- Note for 7.2: any tonnes-at-risk list, even one built from the 6.5 typical loss, will be mostly a biggest-producers list. It would miss medium provinces with severe % drops, as in 2023-24: Occidental Mindoro -42.9%, Masbate -35.1%, Kalinga-Apayao -29.5%. This is why 7.2 does not rank by tonnes alone and uses the composite score, the robust 4-list overlap and the quadrant chart (D14, D37).
- Checks: `stopifnot` on:
  - the saved model's formula and its coefficients matching a refit on the training events;
  - `loss_t = actual - expected` on every row;
  - unique province x farm type keys and a one-to-one baseline join;
  - no missing predictions, and a negative national training loss;
  - one region per province;
  - no tie at the rank 10/11 cutoff for any ranking, and every actual top-10 province having a real loss;
  - the size-only top 10 equaling the top 10 by expected harvest;
  - full coverage of the pre-2023 expectation.
- Review (Antigravity Gemini 4 Neon): confirmed no leakage in the model, baseline or national %. It found:
  - Three checks were true by construction. They were replaced with the list above.
  - The 2025 neutral years inside the 2024 expectation. The sensitivity run was added.
  - The script did not print the proof that the regression's hits come from size. Added: same 10 provinces, rank r 0.988, and the % loss ranking.
  - The "52.4% of tonnes lost" line mixed gross and net. It now prints both.
  - The farm-type coverage was not shown. Added.

  I reran the script and got the reviewer's numbers, including the sensitivity run.
- In plain words: we asked the regression to name the 10 provinces that would lose the most tonnes of rice in 2023-24. It got 5 right, which sounds good against 1.5 by chance. But simply listing the 10 biggest rice growers also gets 5, and it is the exact same list. Big provinces lose the most tonnes because they grow the most rice. The model adds nothing beyond size, and it cannot tell which provinces lose the biggest share.
- Panel question: "5 out of 10 is far above chance. Why don't you count that as a success?" Answer: tonnes lost depend mostly on how much a province grows, so the fair test is against a list of the biggest producers. That list scores the same 5 of 10 with the same provinces. Beating chance is easy. Beating size is the real test, and the model does not.

### 6.4 Leave-one-event-out
- Script: `R/24_loeo.R`
- Input -> output: `data/processed/layer2.csv` (plus `model_lm.rds` and `model_tree.rds` for a cross-check) -> printed results only
- What it does: holds out each El Niño event in turn, refits the province mean, the 6.1 regression and the 6.2 tree on the other 10 events, and scores them on the held-out one. It then repeats this forward-only, predicting each event from earlier events only.
- Decisions: D10 and D34 (LOEO as the backup to the single 2023-24 test), D63 (tree pruning with event folds, nested inside each training set), D65 (new: farm-type-mean reference, forward-only run, MAE and medians, baseline naming). Bruce et al. Ch 4 and 6 (cross-validation, RMSE) shaped the loop. No new package.
- Rows: Layer 2 1,376 -> 1,267 with `irrigated_share` (11 events, 108-118 rows each). LOEO scores all 1,267. Forward-only holds out 926 rows (2002-03 on) and scores 923 (3 rows have no earlier province history). 0 missing in key columns.
- The 2023-24 fold trains on the same 10 events as 6.1 and 6.2, and it reproduces the saved models' predictions exactly (checked in the script).
- Regression and references, LOEO (11 events, loss % points):

  | Guess | RMSE mean | RMSE median | MAE mean | Pooled RMSE |
  |---|---|---|---|---|
  | Predict 0 | 32.02 | 25.48 | 22.16 | 33.82 |
  | Farm-type mean (2 numbers) | 30.12 | 24.95 | 20.43 | 32.09 |
  | Province mean of the other events | 30.25 | 26.37 | 20.39 | 31.86 |
  | Regression (`lm`) | 30.48 | 24.89 | 20.85 | 32.17 |

  Per-event RMSE for the regression: 1991-92 34.5, 1994-95 42.4, 1997-98 36.8, 2002-03 21.3, 2004-05 24.0, 2006-07 23.3, 2009-10 24.9, 2015-16 29.7, 2018-19 17.3, 2019-20 57.6, 2023-24 23.6. The regression beats the province mean in 5 of 11 events and the farm-type mean in 7 of 11, but its average is worst of the three. Its biggest miss is 2015-16: the record ONI (2.59) predicts -29.8% against an actual -10.5%.
- Forward-only (8 events, 2002-03 to 2023-24), mean RMSE: predict 0 27.88, farm-type mean 26.91, province mean 29.73, `lm` 28.21. MAE: 18.69 / 18.01 / 19.50 / 19.04. Here the raw province mean is worse than predicting 0 (it wins 3 of 8). With only 3 to 10 earlier events, a province's own average is too noisy.
- Tree (LOEO): mean recall 0.502 vs 0.610 for the province rule (high if at least half its other events were high). Mean balanced accuracy 0.563 vs 0.631. The tree beats the province rule in 0 of 11 events (forward-only: 2 of 8, 0.575 vs 0.613). Pooled: recall 0.503 vs 0.591, balanced accuracy 0.566 vs 0.621. Pruning keeps 5 splits in 7 folds and 1 split only in 2018-19 and 2023-24, so the tree's shape is unstable across folds.
- Traps the paper must avoid:
  - 2015-16 tree recall 1.000 is not skill. With 2015-16 held out, its ONI (2.59) is above every training event, the tree splits first on `oni_peak >= 2.18`, and it calls 100% of rows high. Balanced accuracy is 0.500, the same as "always high".
  - "The province mean beats predict 0 in 8 of 11" does not prove provinces have a persistent loss level. The 2-number farm-type mean also beats predict 0 in 8 of 11. Beating 0 only reflects that losses average below 0 and that rainfed loses more.
  - The evidence that does point to persistence: the province rule's balanced accuracy is above 0.5 in all 11 events (0.534 to 0.749). In the forward-only run it stays above the tree. Province history carries some signal, but raw % averages are too noisy to use alone. That is the case for partial pooling in 6.5. The review's quick mixed-model check scored LOEO RMSE 29.3, which 6.5 must confirm.
  - LOEO trains on events after the held-out one, so it treats events as exchangeable. It is not a real-time forecast. The forward-only run is that check, and it does not change any verdict.
  - Outliers: 2 Northern Samar rows in 2019-20 (+412% irrigated, +308% rainfed, a 1-quarter event) hold 19.5% of the province mean's squared error. That is why MAE and medians are shown. They do not change the verdict.
- Was 2023-24 unusual? For the regression, no: its 2023-24 RMSE (23.6) sits near its median (24.9). For the province mean, yes: 2023-24 (26.4) is one of only 3 events where it loses to predict 0.
- Checks: `stopifnot` on:
  - no missing key columns and unique province x farm type x event keys;
  - the label matching `loss_pct <= -10`, and factor levels low/high;
  - the D33 weight rule staying off in every fold (high share >= 15%);
  - each pruned tree's root holding all training rows, with its split count matching the CV-best row;
  - every held-out row scored, with no missing predictions;
  - both classes present in every event;
  - the 2023-24 fold matching the saved 6.1 and 6.2 models;
  - forward-only training sets containing only earlier events.
- Review (Antigravity Gemini 4 Neon): confirmed no leakage in any fold, including the inner tree pruning (identical across seeds, matched by a manual loop). It found:
  - Two checks were true by construction. They were replaced with the list above, including the saved-model match.
  - "Province mean beats 0 in 8 of 11" was weak evidence. The farm-type mean was added and beats the province mean on average.
  - The 2019-20 outliers distorted RMSE. MAE and medians were added.
  - Training on future events needed clearer wording. The baseline was renamed and the forward-only run was added.
  - The 2015-16 recall trap and the tree's instability needed to be stated.

  I reran the script and got the reviewer's numbers for all of these.
- In plain words: we repeated the 2023-24 test 11 times, hiding a different El Niño each time. Neither the regression nor the tree beat the simplest guess, "rainfed farms lose X%, irrigated farms lose Y%". So 2023-24 was not bad luck. Our inputs really cannot say which province gets hit in a given event. But a province's own history does sort high-risk from low-risk better than chance in every event. That signal is real but noisy, which is exactly what the 6.5 mixed model is built to handle.
- Panel question: "Why test on 11 events when you already had a 2023-24 test?" Answer: one event gives one noisy score. If 2023-24 had been unusual, we could have blamed it. Hiding each event in turn gives 11 scores. They agree with 2023-24: neither model beats a two-number guess by farm type.

### 6.5 Typical province loss (mixed model)
- Script: `R/25_mixed_model.R` (runs about 4 minutes)
- Input -> output: `data/processed/layer2.csv` -> `data/processed/province_typical_loss.csv` (one row per province x farm type), `data/processed/model_mixed.rds` (both models plus the covariance of typical losses, for 7.1)
- What it does: estimates each province's typical El Niño dry-season loss, with an 80% interval and a tier, using one mixed model per farm type. It then tests whether those estimates beat simpler guesses on events the model never saw.
- Decisions: D58 (main question, mixed model, validation plan), D19 (challenger must win on validation), D66 (new: one model per farm type, 11-event main fit, exact intervals, tier rule, next-event range), D67 (new, proposed: how 7.1 handles ONI scenarios now that ONI lost validation). No new package (`lme4` and `Matrix` were already installed).
- Rows: Layer 2 1,376 -> 1,267 without 1987-88 (754 irrigated, 513 rainfed), 11 events, 69 provinces, 17 regions. Output 118 province x farm type rows (69 irrigated, 49 rainfed), 0 missing. LOEO scores all 1,267 rows. Forward-only holds out 926 and scores 923.
- How it works: each farm type gets `loss_pct ~ 1 + (1 | region/province) + (1 | event_id)`. Each event gets its own shift, since some El Niños hit everyone harder. Each region and province gets its own typical level. A province's typical loss is its own average pulled toward its region's average, more strongly when its record is noisy (partial pooling). Shrinkage: the spread of province averages drops from 9.89 to 5.46 points for irrigated and from 18.08 to 11.84 for rainfed.
- Fitted spreads (SD, loss % points): irrigated province 4.34, region 5.62, event 6.23, residual 23.18. Rainfed 8.92, 11.42, 12.88, 35.14. National typical loss: irrigated -5.82% (SE 2.54), rainfed -18.78% (SE 5.26). Neither fit is singular.
- Validation, leave-one-event-out (11 events, loss % points):

  | Guess | RMSE mean | RMSE median | MAE mean | Irrigated RMSE | Rainfed RMSE | Events beating farm-type mean |
  |---|---|---|---|---|---|---|
  | Predict 0 | 32.0 | 25.5 | 22.2 | 25.5 | 43.3 | 3 |
  | Farm-type mean | 30.1 | 25.0 | 20.4 | 25.1 | 40.2 | - |
  | Region mean | 29.6 | 24.6 | 20.1 | 24.7 | 39.3 | 9 |
  | Province mean | 30.2 | 26.4 | 20.4 | 25.2 | 39.7 | 7 |
  | Mixed model | 29.2 | 23.7 | 19.6 | 24.6 | 38.9 | 10 |
  | Challenger (+ ONI) | 29.5 | 25.4 | 20.2 | 24.4 | 39.1 | 9 |

  Forward-only (8 events, each predicted from earlier events only), mean RMSE: predict 0 27.9, farm-type mean 26.9, region 27.5, province 29.7, mixed model 26.6, challenger 27.9. The mixed model beats the farm-type mean in 6 of 8. It is the best guess on every summary in both runs. Its only LOEO loss to the farm-type mean is 2023-24 (23.4 vs 21.1). The gain is small (about 1 point on about 29), so this is better typical estimates, not forecast skill.
- The ONI challenger is rejected (LOEO 29.5 vs 29.2, forward-only 27.9 vs 26.6). Its worst event is 2015-16 (29.0 vs 21.6), where the record ONI predicted far more loss than happened. The 6.5 typical loss therefore has no El Niño strength term. See D67 for what 7.1 should do.
- 80% next-event range (typical ± the 80th percentile of past misses): coverage in LOEO is 77.5% (irrigated 77.5%, rainfed 77.6%), forward-only 84.5%. By event: severe or unusual events fall outside more often (1997-98 50%, 1991-92 57%, 2019-20 68%), and mild ones fall inside more often (2018-19 92%). The range is right on average but too narrow for a 1997-98-type year. Half-ranges are 21.3 points (irrigated) and 38.6 (rainfed).
- Split-half reliability (rank r of province estimates between two halves of the events, within farm type):
  - Early 5 vs late 6 events: mixed model irrigated 0.219, rainfed 0.679. Raw means 0.106 and 0.590. Regions 0.385 and 0.613.
  - 200 random 5/6 splits: mixed model irrigated 0.421 (10-90%: 0.237 to 0.595), rainfed 0.460 (0.339 to 0.614). Raw means 0.319 and 0.429. Regions 0.444 and 0.503. No half came out flat.

  Pooling makes the province ranking more repeatable than raw averages, but only moderately. That is why provinces are shown in tiers, not as an exact rank (D58). One of the 401 split-half fits (a 5-event half) printed a convergence warning (degenerate Hessian). The final models are unaffected.
- Tiers (80% interval of the gap to the national typical loss of the same farm type):
  - Irrigated: 4 likely high, 8 likely low, 57 uncertain. Rainfed: 7 likely high, 9 likely low, 33 uncertain.
  - Likely high, irrigated: Bohol -13.0% (80%: -19.6 to -6.5), Iloilo -12.6, South Cotabato -12.3, Cotabato -11.9.
  - Likely high, rainfed: Cotabato -42.0% (-53.2 to -30.7), Bukidnon -41.4, Sultan Kudarat -40.8, South Cotabato -39.0, Zamboanga del Norte -34.7, Lanao del Norte -34.1, Bohol -32.8.
  - Likely low: the Eastern Visayas provinces (Samar, Leyte, Southern Leyte, Eastern Samar, Northern Samar), Caraga (Agusan del Sur, Surigao del Norte, Surigao del Sur), plus rainfed Aurora and Capiz.
- Regions (typical loss, 80% interval):
  - Rainfed worst: SOCCSKSARGEN -36.9% (-46.8 to -27.0), Northern Mindanao -33.3, Central Visayas -27.5, Zamboanga Peninsula -26.3, Cagayan Valley -23.3.
  - Irrigated worst: Central Visayas -10.9% (-16.7 to -5.1), SOCCSKSARGEN -10.4, Zamboanga Peninsula -9.8, Western Visayas -9.3.
  - Best in both farm types: Eastern Visayas (+7.8% irrigated, -1.5% rainfed) and Caraga.
  - Region estimates sit next to the raw tonne-weighted loss in the script output. They agree in order.
- 2023-24 retrospective case study (estimates from the 10 earlier events, matching the LOEO fold exactly):
  - Rank r between typical loss and the actual 2023-24 loss: irrigated 0.238, rainfed -0.079.
  - Irrigated tiers lined up with what happened: likely high lost -15.6% on average, uncertain -10.7%, likely low -6.3%.
  - Rainfed tiers did not: likely high -9.9%, likely low -8.6%, uncertain -7.7%.
  - 2023-24 was the event where irrigated farms lost more than rainfed ones (6.2 note), so one event cannot confirm or reject the rainfed tiers.
- Sensitivity:
  - Without all three D60 less-certain events (9 events): 112 of 118 rows keep their tier, and rank r is 0.935 (irrigated) and 0.932 (rainfed).
  - With 1987-88 added (12 events): rank r is 0.923 and 0.825, but 10 of 11 likely-high rows become uncertain. The LOEO edge over the farm-type mean also disappears (37.1 vs 37.1).
  - This is because 1987-88's flat-edge baseline shows fake gains of +150% to +600% in exactly the SOCCSKSARGEN and Bukidnon rainfed series. The tiers depend on keeping that artifact out, which D54 and D60 already justify. The paper must say so.
- For 7.1:
  - `province_typical_loss.csv` has `typical_pct` and its 80% interval (`typical_lo80`, `typical_hi80`), the next-event range (`next_lo80`, `next_hi80`), the raw mean beside it, `region_pct`, `national_pct` and `tier`.
  - National intervals must come from `model_mixed.rds` (each farm type's covariance of typical losses, w'Sw), not from summing province intervals, which would be about 2.6x too wide (review).
  - The headline is the typical loss with its interval. The next-event range is the "one bad year" spread.
- Checks: `stopifnot` on:
  - no missing key columns, `expected_t > 0`, unique keys, one region per province;
  - every LOEO row scored, forward-only training sets holding only earlier events, one ONI per held-out event, no missing guesses;
  - typical losses equal to `lme4`'s own predictions;
  - non-singular final models;
  - the 2023-24 case study matching the LOEO fold;
  - the output having one row per province x farm type with no missing values.
- Warnings: `lme4` was built under R 4.6.2 (harmless). One split-half fit printed a convergence warning (above).
- Review (Antigravity Gemini 4 Neon): confirmed no leakage in any fold or split. It reproduced the output byte for byte and found:
  - The shared model let rainfed swings move irrigated estimates and forced the same provinces into both tier lists. Fixed with one model per farm type (D66).
  - Intervals ignored covariances (about 30% too wide). The tier test also double-counted the national SE. Fixed with the exact covariance and the gap SE.
  - The normal next-event range over-covered (87.6%). Replaced with the empirical range (77.5%).
  - 7.1 cannot sum province intervals, and its ONI scenarios conflict with a rejected ONI term. Fixed with `model_mixed.rds` and D67.
  - The split-half comparison was not like for like, and its comment on flat halves was wrong. Fixed: per farm type, with the comment corrected.
  - Two checks were true by construction. They were replaced.

  I reran the script and got the reviewer's numbers: LOEO 29.24, 10 of 11, coverage 77.5%, and the same tiers.
- In plain words: for each province we estimated how much rice its irrigated and rainfed farms typically lose in an El Niño dry season, with a range. Noisy provinces are pulled toward their region's average, which makes the estimates more stable than raw averages and slightly more accurate on events the model never saw. Rainfed farms in SOCCSKSARGEN, Northern Mindanao, Zamboanga del Norte and Bohol typically lose 33-42%, against 19% nationally. Eastern Visayas and Caraga typically lose least. The estimates say who usually loses most. They do not say who will lose most next time.
- Panel question: "Why not just average each province's past losses?" Answer: with 11 events, a province's own average swings a lot. A province's ranking from one half of the events agrees only weakly with the other half (r 0.32 irrigated). The mixed model blends each province with its region, which makes the ranking more repeatable (r 0.42) and gives lower error on events it never saw (29.2 vs 30.2).

### 6.6 Satellite check (VHI)
- Script: `R/31_vhi_check.R` (about 1 minute with the raw files cached, longer on first download)
- Input -> output: NOAA STAR rice-masked weekly VHI for 82 provinces (`data/raw/vhi/p01-p82.txt`), `province_crosswalk.csv`, `layer1.csv`, `layer2.csv`, `province_typical_loss.csv` -> `data/processed/vhi_quarterly.csv` (parent x year x quarter: `vhi`, `vhi_anom`, `n_weeks`, `n_children`)
- What it does: checks the 6.5 loss map against an independent source. VHI (0-100, low = stressed crops) comes from satellites, not from PSA harvest reports. It is a check only and never a model input (D59).
- Decisions: D59 (VHI as a check), D57 (same Q1-Q2 quarters as each loss), D66 (same 11 events as 6.5), D69 (new: name aliases, child mean, exact quarters, event as the unit, lag sensitivity). Bruce et al. Ch 1 (Spearman rank correlation is robust to outliers such as the +412% rows) shaped the metric. No new package.
- Rows:
  - Weekly 166,296 -> 157,131 after dropping 9,165 no-data weeks (VHI = -1) -> 155,142 after dropping Metro Manila (NCR, out of scope). The crosswalk join kept row count (many-to-one).
  - Child quarters 12,090 -> 10,850 parent quarters, 70 parents, 0 missing `vhi_anom`.
  - Gaps: 1994 Q4 has no VHI anywhere (NOAA satellite gap). 2004 Q1-Q2 have 7 and 2 weeks. Neither touches an event's loss quarters. 2004 sits only in the 1991-2020 baseline (moves the map r by under 0.005, review).
  - Layer 2 (11 events) 1,267 rows = 2,443 Layer 1 quarters. VHI found for 2,436 -> 1,260 rows, 68 of 69 provinces. Siquijor has no rice pixels. Lowest event x farm type coverage 98.6%.
- Results:
  - Within each event (do provinces with lower VHI lose more in the same El Niño?):

    | Farm type | Mean rank r over 11 events | Events with r > 0 | Sign test p | Lag window mean r |
    |---|---|---|---|---|
    | Irrigated | 0.259 | 11 of 11 | 0.001 | 0.105 (10 events) |
    | Rainfed | 0.218 | 8 of 11 | 0.23 | 0.168 (10 events) |

  - Strongest events: 1997-98 (0.49 / 0.60) and 2015-16 (0.41 / 0.55). Weakest: 2006-07 and 2023-24 (0.10 / 0.07).
  - Typical map vs typical VHI (rank r): irrigated 0.677 over 68 provinces, rainfed 0.618 over 49. Against the raw mean loss: 0.607 / 0.593.
  - Most of that agreement is regional: region level 0.811 / 0.620 over 17 regions. Within a region it drops to 0.367 / 0.515.
  - Tiers line up with VHI in both farm types. Mean typical VHI anomaly, likely high / uncertain / likely low: irrigated -7.4 / -4.7 / -0.9, rainfed -5.3 / -3.9 / -1.6.
  - Likely-high provinces by VHI rank (1 = most stressed): Iloilo 1 of 68, Cotabato 8, Bohol 11, South Cotabato 24 (irrigated). Cotabato 4 of 49, Bohol 5, Sultan Kudarat 10, South Cotabato 13, Bukidnon 15, Zamboanga del Norte 18 (rainfed). Lanao del Norte (36 of 49) is the one hotspot VHI does not back.
- Limits:
  - VHI is one value per province for all rice pixels, so it cannot split irrigated from rainfed.
  - The sign test assumes events are independent, but the same provinces and regional patterns recur across events.
  - Both maps average the same 11 events, so the agreement is historical. It does not validate a forecast.
  - The one-quarter-earlier window (growing season) correlates less than the harvest quarters. 1994-95 is left out of the lag r because 1994 Q4 has no VHI.
- Checks: `stopifnot` on:
  - 82 named provinces with no duplicate province-week keys;
  - the crosswalk join keeping row count, with Metro Manila the only unmatched name;
  - unique parent-quarter keys, VHI inside 0-100, no missing anomaly;
  - the Layer 1 quarter count matching Layer 2's `n_quarters` for every row;
  - one-to-one joins into Layer 2;
  - at least 65 provinces, every event x farm type present, and at least 95% of each event x farm type's rows kept;
  - each typical VHI using exactly the province's 6.5 event count.
- Review (Codex GPT-6.2 Sol): reproduced `vhi_quarterly.csv` byte for byte and found:
  - Blocker: 84 rows took VHI over the whole event window while Layer 2 summed fewer quarters. Fixed: VHI now uses the exact Layer 1 quarters behind each loss, checked against `n_quarters`.
  - The checks would pass even if a whole event dropped. Fixed with many-to-one and one-to-one joins and per-event coverage checks.
  - The province map r is mostly regional. Added the region-level and within-region r. The pooled demeaned r was dropped because it weights big events more.
  - Partial windows were silent. Fixed: quarters requested vs used are printed, and partial lag windows are left out.
  - The parent mean pooled child weeks. Fixed: a two-stage mean (same output in this data).

  I reran the script and got the reviewer's numbers: mean event r 0.259 / 0.218, map r 0.677 / 0.618.
- In plain words: satellites measure how stressed the rice looks from space, with no input from farmer harvest reports. In every one of the 11 El Niños, irrigated rice lost more in provinces where the satellite saw more stress. Rainfed agreed in 8 of 11. The provinces our model calls typical hotspots also look most stressed from space, mainly at the regional level (Mindanao's SOCCSKSARGEN, Central and Western Visayas). This confirms the map from a second source. It does not forecast the next event.
- Panel question: "How do you know the PSA losses are real and not a reporting artifact?" Answer: an independent satellite index agrees. Within each El Niño, provinces with more crop stress lost more (r about 0.25, positive in 11 of 11 irrigated events). Province typical losses rank with typical stress at r 0.68 (irrigated) and 0.62 (rainfed). The agreement is strongest between regions and weaker within a region, so we present regions first and provinces in tiers.

---

## Phase 7. 2026-27 scenarios and priority

### 7.1 Scenario forecast
- Script: `R/26_scenarios.R` (runs in seconds)
- Input -> output: `layer1.csv`, `layer2.csv`, `province_typical_loss.csv`, `model_mixed.rds` -> `data/processed/scenarios.csv` (354 rows x 21 columns: 118 province x farm type series x 3 scenarios)
- What it does: turns each series' typical El Niño dry-season loss (6.5) into tonnes of palay at risk in 2027 Q1-Q2. It adds them up nationally with an 80% interval, prints the spread of one event by replaying past El Niños, and adds a labeled ONI what-if.
- NOAA check (CPC ENSO Diagnostic Discussion, 12 Nov 2026): El Niño Advisory, Niño-3.4 at +2.5 °C, strong-to-very strong El Niño likely through Jan-Mar 2027 (over 79%), about 60% chance of a record event (3-month RONI of +2.5 or more) in Oct-Dec and Nov-Jan. Next update 10 Dec 2026. CPC now states strength in RONI (relative ONI). The project's ONI is the traditional index, so the scenarios 2.4 / 2.6 / 3.0 (D35) are traditional-ONI what-ifs named after past strength only.
- Decisions:
  - D68: the headline is the typical loss with its 80% interval, the same for every scenario.
  - D72 (new): the normal harvest is the 2025 trend level.
  - D66: the national interval is w'Sw.
  - D16 and D47: unit conversions.
  - Bruce et al. Ch 2 (standard error of an estimate, normal-theory interval) shaped the interval. The variance of a weighted sum of correlated estimates is w'Sw.
  - No new package.
- How it works:
  1. Normal harvest = `expected_t` (the neutral-year trend from 3.1) summed over 2025 Q1 and Q2 per series (D72). 11 series keep only Q1 or Q2 (D52), and their losses were measured on that quarter too.
  2. Tonnes at risk = −typical loss % x normal harvest. Positive means a loss. The 80% interval comes from the 6.5 interval with its bounds swapped.
  3. National: w = normal harvest / 100 and Var = w'Sw, with S = each farm type's covariance of typical losses. The script checks that S matches the 6.5 intervals. The two farm-type fits are separate, so their covariance is not estimated. The total adds their variances (correlation 0) and prints the correlation-1 worst case beside it.
  4. One-event spread: each of the 11 fitted El Niños replayed at the 2025 trend harvest. 31 of 1,298 event x series cells had no past loss and got their typical loss.
  5. What-if = typical % + H3 slope x (scenario ONI − 1.413). The slopes are refit from the 6.1 per-farm-type models (D62) and asserted against MODEL.md 6.1. There is no interval, because the ONI term failed validation in 6.5.
  6. Milled = palay x 0.65 (D16). Annual rice equivalents = milled kg ÷ 109.874 (rice eaten) or ÷ 128.43 (rice available) (D47).
- Rows:

  | Step | Printed counts |
  |---|---|
  | Inputs | layer1 18,720, layer2 1,376, typical loss 118. Missing: 0 in key columns except 109 `irrigated_share` blanks (1987-88, D61 b) |
  | 2025 Q1-Q2 rows | 18,720 → 225 |
  | Sum per province x farm type | 225 → 118 (11 with one quarter) |
  | Join typical loss + normal harvest | 118 + 118 → 118. 0 series left unscored |
  | D36 rule, for comparison | 18,720 → 3,060 neutral Q1-Q2 → 1,125 in the last 5 neutral years per quarter |
  | Layer 2 for the H3 refit | 1,376 → 1,267 (11 events) |
  | Replay grid | 11 events x 118 series → 1,298 (31 filled with typical loss) |
  | Output | 3 scenarios x 118 → 354 rows, 0 missing |

- Checks: `stopifnot` on:
  - unique source keys in all three inputs (the review showed a duplicated input row would otherwise pass);
  - every series joined, with 1 or 2 dry-season quarters;
  - province order and both dimension names of S, and S matching the 6.5 intervals;
  - the refit slopes (−7.60, −12.85) and mean ONI (1.413) matching 6.1;
  - 354 unique output rows, no missing values, every estimate inside its interval.
- Warning: `lme4` was built under R 4.6.2. This is harmless on 4.6.1.
- Normal harvest, national Q1-Q2 palay: 2025 trend 9,424,525 t, 2025 actual 9,064,928 t, D36 rule 8,270,398 t. D36's Q2 years go back to 2004. The same losses on the 2025 actual harvest give 754,429 t instead of 777,167 t (review).
- Headline, typical El Niño, 2027 Q1-Q2 (same for ONI 2.4 / 2.6 / 3.0):

  | Farm type | Series | Normal harvest (palay t) | Loss % | Palay at risk (t), 80% interval | Milled (t), 80% interval |
  |---|---:|---:|---:|---|---|
  | Irrigated | 69 | 7,682,585 | 6.33 | 486,686 (266,890 to 706,483) | 316,346 (173,478 to 459,214) |
  | Rainfed | 49 | 1,741,940 | 16.7 | 290,480 (192,025 to 388,935) | 188,812 (124,816 to 252,808) |
  | Total | 118 | 9,424,525 | 8.25 | 777,167 (536,326 to 1,018,007) | 505,158 (348,612 to 661,704) |

  - Net figure: 805,215 t gross loss, offset by 28,048 t of typical gains in 10 series (all in Eastern Visayas and Caraga).
  - If the two farm-type errors were fully correlated, the total interval would widen to 458,915 to 1,095,418 t.
  - Adding up province intervals would be 2.75x too wide.
  - Annual rice equivalents: 4.60 million people for a year at 109.874 kg (3.17 to 6.02 million), or 3.93 million at 128.43 kg (2.71 to 5.15 million).
- One event, past El Niños replayed at the 2025 harvest (palay t): median 657,218. Middle 80% of the 11 events 304,828 to 1,259,100. Worst 1997-98 2,706,189 (28.7%). Mildest 2006-07 113,254. 2015-16, the strongest by ONI, gives 561,276 (5.96%). The headline interval is far narrower than this spread because it measures how well we know the average, not what one year can do.
- What-if, not validated (D68), national palay at risk: ONI 2.4 1,574,515 t (16.7%), ONI 2.6 1,736,041 t (18.4%), ONI 3.0 2,059,092 t (21.8%, extrapolation: above every past event, max 2.59). ONI 2.6 is 0.01 above the record and is treated as within range (D35).
- Largest series by headline tonnes: Nueva Ecija irrigated 68,115 t, Iloilo rainfed 54,080, Isabela irrigated 42,799, Maguindanao rainfed 35,784, Cagayan irrigated 33,998. Big producers lead on tonnes even with average loss %, which is why 7.2 also ranks by % loss and poverty (D37).
- Review (Codex GPT-6.2 Sol): reproduced the output to numerical precision and confirmed the signs, bound swap, province order, w'Sw units, slopes and people-fed arithmetic. It found:
  - The headline interval could be read as the range for 2027. Fixed: labeled, and the one-event spread printed beside it. The reviewer used leave-one-event-out errors (0.23 to 1.32 Mt). I used the simpler replay of past events, which gives a similar spread (0.30 to 1.26 Mt, middle 80%) and the same 1997-98 stress case (2.71 Mt).
  - The farm-type covariance is assumed to be zero. Fixed: stated, with the worst case printed.
  - D72 was not written. Fixed: D72 added.
  - The CPC probabilities are on the RONI scale. Fixed: recorded above, with scenario labels naming strength analogues only.
  - The scale of the gains offsetting the total was not shown. Fixed: gross and offset printed.
  - The checks were incomplete: missing D36 filter counts and input blanks, and no source-key uniqueness check. Fixed.
- Limitations:
  - The headline describes an average past El Niño (mean ONI 1.41). CPC expects a strong-to-very strong one.
  - Past strong events did not lose in proportion to strength: 1997-98 at today's harvest would cost 2.7 Mt, 2015-16 0.56 Mt.
  - Normal harvest is held at the 2025 trend. Planting changes in 2026-27 are not modeled.
- In plain words: in a typical El Niño, the 2027 dry-season harvest would lose about 780,000 t of palay (8%), give or take about 240,000 t. That is rice for about 4 million Filipinos for a year. One real El Niño can land far from typical: past events at today's harvest range from about 0.1 to 2.7 Mt. Stronger events tend to cost more, but that link did not predict well, so it is shown only as a what-if.
- Panel question: "Why is your forecast the same for ONI 2.4, 2.6 and 3.0?" Answer: the strength term did not improve predictions on past events it never saw (6.5). Peak ONI was a poor guide to loss size: 2015-16 had the record ONI and lost 6%, while 1997-98 lost 29%. So the headline is the validated typical loss. The strength scaling is shown below it, labeled as unvalidated.

### 7.2 Priority lists
- Script: `R/27_priority.R` (runs in about 12 seconds)
- Input -> output: `scenarios.csv`, `poverty_parent.csv`, `model_mixed.rds` -> `data/processed/priority_lists.csv` (1,104 rows x 16 columns: every province ranked in 4 lists, for 1 typical basis + 3 what-if scenarios)
- What it does: ranks the 69 provinces four ways and flags each top 10 and the robust list (D37). It then measures how sure each top 10 is by redrawing the typical losses 5,000 times.
- Decisions:
  - D37: the four lists and the robust rule.
  - D45: poverty is one equal part of the score.
  - D73 (new):
    - the unit is the province;
    - headline lists are built once on the typical loss, and the what-if gets its own lists per scenario;
    - draw shares replace an exact rank;
    - the guardrails below.
  - Bruce et al. Ch 2: z-score definition, and the warning that a z-score does not remove skew. No new package (`MASS` ships with R).
- How it works:
  1. Province = both farm types added. % loss = total tonnes at risk / total normal harvest.
  2. Lists (higher = more priority):
     - main = z(tonnes) + z(% loss) + z(poverty), with z taken across the 69 provinces;
     - tonnes at risk;
     - % loss;
     - tonnes x poverty share.

     Robust = in 3 or more of the 4 top 10s.
  3. Headline lists use the typical loss. It is identical for ONI 2.4 / 2.6 / 3.0 (D68), so they are stored once with `oni` = NA. What-if lists (`basis` = "what-if", one per ONI) are a sensitivity only.
  4. How sure: 5,000 draws of typical loss from each farm type's covariance (6.5), lists rebuilt per draw.
     - `top10_share` = share of draws in each top 10. `robust_share` = share of draws in 3 or more.
     - They measure uncertainty in the long-run typical ranking, not the odds of being hit in 2027.
     - Poverty is held fixed. The two farm types are drawn independently because their covariance was not estimated.
- Rows:

  | Step | Printed counts |
  |---|---|
  | Inputs | scenarios 354, poverty 73, 0 missing in key columns |
  | Typical basis | 354 → 118 (one scenario) → 69 provinces → 69 after the poverty join |
  | What-if, each ONI | 118 → 69 → 69 |
  | Poverty provinces with no rice series | Basilan, Batanes, Sulu, Tawi-tawi (no kept Q1-Q2 series, 2.2) |
  | Output | (1 + 3) x 4 lists x 69 → 1,104 rows |

- Checks: `stopifnot` on:
  - no missing values, `expected_t > 0`, unique keys, one region per province;
  - typical tonnes identical across scenarios;
  - covariance names and diagonal matching the 6.5 intervals;
  - draw means centered on the point estimates;
  - no tie at the rank 10/11 cutoff in any list;
  - shares between 0 and 1 for typical and missing for what-if;
  - exactly 10 per list per basis and scenario.
- Headline main top 10 (typical El Niño, same for every scenario):

  | Rank | Province | Tonnes at risk | % loss | Poverty % | Draws in top 10 |
  |---:|---|---:|---:|---:|---:|
  | 1 | Iloilo | 75,192 | 19.2 | 14.6 | 95% |
  | 2 | Zamboanga del Norte | 12,064 | 22.5 | 47.6 | 100% |
  | 3 | Maguindanao | 38,689 | 14.7 | 40.0 | 90% |
  | 4 | Cotabato | 38,259 | 17.2 | 23.9 | 89% |
  | 5 | Zamboanga del Sur | 36,077 | 13.1 | 26.0 | 73% |
  | 6 | Bohol | 25,918 | 19.6 | 19.0 | 70% |
  | 7 | Sultan Kudarat | 20,139 | 12.8 | 34.3 | 76% |
  | 8 | Nueva Ecija | 68,115 | 6.1 | 10.2 | 50% |
  | 9 | Masbate | 18,751 | 17.2 | 19.2 | 42% |
  | 10 | South Cotabato | 23,945 | 15.7 | 18.4 | 39% |

  Just outside, in the top 10 in at least 25% of draws: Cagayan 43%, Isabela 40%, Bukidnon 30%, Negros Occidental 26%. Ranks 1-7 are clear. Ranks 8-10 are a toss-up with ranks 11-14.
- Other top 10s:
  - Tonnes: Iloilo, Nueva Ecija, Cagayan, Isabela, Maguindanao, Cotabato, Zamboanga del Sur, Pangasinan, Bohol, South Cotabato.
  - % loss: Zamboanga del Norte, Bohol, Iloilo, Masbate, Cotabato, South Cotabato, Maguindanao, Zamboanga del Sur, Sultan Kudarat, Antique.
  - Tonnes x poverty: Maguindanao, Iloilo, Zamboanga del Sur, Cotabato, Nueva Ecija, Sultan Kudarat, Isabela, Zamboanga del Norte, Bukidnon, Bohol.
- Robust list (9), with the share of draws in which it stays robust:

  | Province | Lists | Robust share |
  |---|---:|---:|
  | Iloilo | 4 | 0.95 |
  | Cotabato | 4 | 0.89 |
  | Maguindanao | 4 | 0.80 |
  | Zamboanga del Sur | 4 | 0.73 |
  | Zamboanga del Norte | 3 | 0.68 |
  | Bohol | 4 | 0.60 |
  | Nueva Ecija | 3 | 0.50 |
  | Sultan Kudarat | 3 | 0.38 |
  | South Cotabato | 3 | 0.37 |

  Isabela (0.40) is outside the robust list, but by draw share it is as likely to belong as Sultan Kudarat and South Cotabato. The first 6 are the firm core.
- Skew check:
  - Tonnes is right-skewed (skewness 2.03, against −0.56 for % loss and 0.51 for poverty).
  - % loss enters the main score twice, because tonnes = harvest x % loss. The review measured its share of the score's variance at 38.6%, against 35.9% for tonnes and 25.5% for poverty.
  - A rank-sum version of the main score keeps 9 of 10. The only change is Nueva Ecija out, Negros Occidental in. Nueva Ecija (rank 44 of 69 on % loss, 51 on poverty) is in the main list and the robust list only because of its harvest size.
- What-if lists (ONI 2.6, not validated):
  - The main list keeps 9 of 10: Cagayan replaces South Cotabato and Nueva Ecija rises to 5th.
  - The % loss list keeps 10 of 10, and tonnes and tonnes x poverty keep 8 of 10.
  - The robust list shrinks to 6: Iloilo, Maguindanao, Cotabato, Zamboanga del Sur, Nueva Ecija, Sultan Kudarat. Zamboanga del Norte, Bohol and South Cotabato drop.
  - The uniform ONI slopes scale losses up evenly, so big producers gain the most tonnes and crowd out smaller high-loss provinces. The same happens at 2.4 and 3.0.
- Guardrails for the paper (D73):
  1. Basilan, Batanes, Sulu and Tawi-tawi are not ranked because they have no kept dry-season rice series, not because they are safe (Tawi-tawi poverty 41.8%, Basilan 38.8%).
  2. Poverty is general income poverty (2023). PSA cautions against ranking provinces by its point estimates alone (D45).
  3. The lists rank typical dry-season loss, not a forecast of who is hit in 2027 (D58). Replaying past events, Cotabato made that event's main top 10 in only 4 of 11 events (review).
  4. Gaps near rank 10 are small, so present "core 6-7 plus a margin", not an exact top 10.
- Review (Antigravity Gemini 4 Neon): reproduced the output byte for byte and confirmed:
  - aggregation (49 provinces with both farm types, 20 irrigated only), score directions and draw alignment and sign;
  - no ties.

  It found:
  - The robust table showed the main top 10 share instead of a robust share, and hid close contenders. Fixed: `robust_share` added and contenders printed.
  - Tonnes skew and the double-counted % loss, with Nueva Ecija in only through size. Fixed: rank-sum check printed and documented.
  - Independent farm-type draws overstate shares for provinces with both farm types by up to about 7 points (the farm types correlate about 0.7). Fixed: stated as an assumption. The core provinces stay on top.
  - Two checks were true by construction and several were missing. Fixed: replaced with the checks above.
  - The what-if robust list was printed only as a count. Fixed: printed by name.
  - D73 needed guardrails. Fixed: added.
  - The draw loop was slow and 1,000 draws were noisy. Fixed: vectorized, 5,000 draws.
- In plain words: we ranked provinces four ways: by tonnes lost, by % of harvest lost, by tonnes weighted by poverty, and by a mix of all three. Iloilo, Cotabato, Maguindanao, Zamboanga del Sur, Zamboanga del Norte and Bohol make the top 10 in almost every way of ranking and in most redraws, so they are the firm first priorities. Ranks 8-10 could easily swap with the next four, so they are a shortlist, not a final answer. Nueva Ecija is on the list only because it grows so much rice. Its farms lose a small share and it is not poor.
- Panel question: "Why should we trust your top 10 if the estimates are uncertain?" Answer: we don't present an exact top 10. We redrew the typical losses 5,000 times within their uncertainty and counted how often each province stays in. Six provinces stay in 60-100% of the time under every ranking, which is the firm core. Ranks 8-14 trade places, so we show them as a margin.

### 7.3 Quadrant chart and top-10 map
- Script: `R/28_quadrant_map.R` (runs in seconds)
- Input -> output: `priority_lists.csv`, `boundaries_1987.geojson` -> `output/figures/5.5a_priority_quadrant.png`, `output/figures/5.5b_priority_map.png`
- What it does: draws the headline main priority list (typical El Niño, 7.2) two ways.
  - 5.5a is a quadrant chart of tonnes at risk against % loss, colored by poverty.
  - 5.5b is a province map shaded by priority score, with the top 10 labeled.
- Decisions:
  - D37 and D14: the quadrant at median lines with aid labels.
  - D38: 5 color steps and top 10 labeled on the map.
  - D73: firm core plus margin, draw shares not 2027 odds.
  - D74 (new): the axis, gain band, colors, score bands and aid label wording below.
  - Wilke Ch 3 (log scale for skewed amounts), Ch 4 and Ch 19 (sequential palettes, no reuse of a project hue for another variable), Ch 15 (5 classes, no counts on a choropleth) and Ch 20 (direct labels) shaped the figures.
  - No new package.
- How it works:
  - 5.5a:
    - x = typical % loss (negative = gain). y = tonnes at risk on a log scale (skewness 2.03).
    - Dashed lines at the medians of 69 provinces: 5,165 t and 7.25%.
    - The 4 provinces with a typical gain (Leyte, Northern Samar, Southern Leyte, Surigao del Norte, 2.0k to 13.6k t gained) cannot go on a log axis. They sit as triangles in a grey band marked "not to scale".
    - Dots are colored by 2023 poverty in 5 purple steps. Purple is not used for any other variable (orange = El Niño, blue = irrigated, brown = rainfed).
    - The top 10 carry rank numbers, with a key in the margin.
    - Each quadrant has an aid type, marked on the chart as illustrative.
  - 5.5b:
    - Provinces are shaded by main score (z-sum, 0 = average province) in 5 bands: 2.5 or more "firm core", 1.5 to 2.5 "margin", 0 to 1.5, −1.5 to 0, below −1.5.
    - Orange sequential. The 4 unranked provinces are grey and marked "no dry-season rice series".
    - The top 10 are labeled with rank, name and draw share, on leader lines that do not cross.
- Rows and counts:

  | Step | Printed counts |
  |---|---|
  | Priority list | 1,104 rows, 0 missing in key columns |
  | Typical main list | 1,104 → 69, 0 missing `top10_share` |
  | Quadrants (all / top 10) | large and severe 25 / 9, large and milder 10 / 1, smaller and severe 10 / 0, smaller and milder 24 / 0 |
  | Poverty bands | under 10%: 17, 10-20%: 27, 20-30%: 12, 30-40%: 11, 40% or more: 2 |
  | Map join | 73 boundaries + 69 ranked → 73, 4 unranked (Sulu, Batanes, Basilan, Tawi-tawi) |
  | Score bands | 2.5 or more: 7, 1.5 to 2.5: 8, 0 to 1.5: 14, −1.5 to 0: 24, below −1.5: 16, unranked: 4 |

- Checks: `stopifnot` on:
  - 69 unique provinces ranked 1 to 69, with `top10` equal to rank 10 or better;
  - no missing values in the plotted columns or the boundary names;
  - every point inside the axis limits, and no loss falling into the gain band;
  - the boundary join covering all 69;
  - every ranked province getting a band;
  - the label layout naming exactly the top 10.
- Figure 5.5a caption: "Typical El Niño palay at risk in the 2027 dry season against % of harvest lost, one dot per province, colored by poverty. 9 of the main top 10 fall in the large and severe quadrant. Nueva Ecija (8) is large but milder."
- Figure 5.5b caption: "Main priority score by province. The darkest band is the firm core of 7 provinces: Iloilo, Zamboanga del Norte, Maguindanao, Cotabato, Zamboanga del Sur, Bohol, Sultan Kudarat. Percentages are how often each stays in the long-run top 10 across 5,000 redraws, not 2027 odds."
- Review (Antigravity Gemini 4 Neon): reproduced both PNGs byte for byte. It confirmed the list and basis, medians, quadrant and poverty counts, the map join and all 10 labels against 7.2, and that both palettes are colorblind-safe. It found:
  - Two leader lines crossed, and Masbate's line dragged across the islands. Fixed: labels placed by side, Maguindanao above Cotabato.
  - Rank steps made noisy middle ranks look like tiers, and gave the 4 contenders the core's color. Fixed: score bands. The darkest band is now exactly the 7-province firm core, and the margin band holds ranks 8-10 plus the 4 contenders plus Occidental Mindoro.
  - The aid labels read as policy commands, and the quadrants mix poverty levels. Fixed: softer wording, an "illustrative, not model output" note, and poverty left to the dot color.
  - Label "7" touched dot "5". The gain strip looked like part of the log axis, and the sign of the x axis was unclear. Fixed: label moved, separate grey band, axis line drawn from 10 up, x = 0 line, axis title "negative = gain".
  - The palest fills nearly vanished on white. Fixed: the darker 5 of each 6-class palette, and grey borders on the map.
  - One check was true by construction, and the limit guards were missing. Fixed.
  - Nits: draw order, median values, legend labels, text size and "not 2027 odds" wording. Fixed.
- Limitations:
  - The quadrant medians are relative: half the provinces are "large" by definition.
  - The aid types are a judgment based on loss being mostly area not harvested (4.2). They are not tested.
  - The map shades whole provinces, so large provinces look more important than their score alone.
- In plain words: the quadrant chart sorts provinces by two questions: how much rice is at risk, and how big a share of the harvest. The top-right corner, large and severe, holds 9 of the top 10, so they need help before planting. The map shows the same list on the country: the firm core is in Mindanao (SOCCSKSARGEN, Maguindanao, the Zamboangas) plus Iloilo and Bohol in the Visayas.
- Panel question: "Why is Nueva Ecija in your top 10 if its farms lose so little?" Answer: it is the biggest rice producer, so even a 6% loss is 68,000 t, the second largest in tonnes. The quadrant chart shows that it sits in the "large, milder" corner, where the response is to watch national supply and irrigation water, not emergency farm aid.

### 7.4 Storytelling figures
- Script: `R/29_story_figures.R` (runs in about 20 seconds). Design: `docs/superpowers/specs/2026-12-01-story-figures-design.md`.
- Input -> output: `layer1.csv`, `layer2.csv`, `priority_lists.csv`, `boundaries_1987.geojson`, `model_lm.rds` -> 14 PNGs in `output/figures/`: `story1_*` to `story7_*`, each as `_slide.png` (16:9, headline and subtitle) and `_paper.png` (chart only, caption goes underneath).
- What it does: draws the project as a seven-chart story for the slides and the paper. Each chart makes one point, stated in its title, with few words. Every number in a title or note is computed from the data and checked.
- Decisions:
  - D75 (new): the shared theme, fonts, header layout, file naming and label rules.
  - D58: no next-event forecast. D62: the H4 widening is not claimed. D73 and D74: chart 7.
  - Wilke Ch 4 and Ch 19 (one meaning per color, accent against muted context), Ch 12 (equal axes for predicted vs actual), Ch 15 (binned choropleth), Ch 20 (direct labels instead of legends) and Ch 22 (takeaway titles on slides, captions in the paper) shaped the figures.
  - New package: `ggtext` (with its dependency `gridtext`), for colored words in titles and the slide header. Labels are placed by hand, so `ggrepel` is not needed. Fonts: Fraunces Bold (headlines) and Inter (labels), OFL files in `fonts/`, so the script runs with no internet.
- Rows:

  | Step | Printed counts |
  |---|---|
  | Inputs | layer1 18,720, layer2 1,376, priority lists 1,104. 0 missing in key columns. 480 rain blanks (2025, CHIRPS ends Feb 2025), 109 `irrigated_share` blanks (1987-88) |
  | 11 events (D61 b) | 1,376 → 1,267 |
  | 1 Rice clock | 18,720 → 4,800 rows (2016-2025) → 4 quarters |
  | 2 Map | 1,104 → 69 typical main rows. 73 boundaries + 69 → 73, 4 not ranked |
  | 3 Rain vs loss | 18,720 → 2,916 El Niño Q1-Q2 rows → 1,768 unique province-quarters (rain counted once per province). 11 events |
  | 4 Dumbbell | 1,267 → 755 province x event → 12 provinces, each with all 11 events |
  | 5 Shield | 1,267 → 22 event x farm type |
  | 6 Predicted vs actual | 1,267 → 117 rows of 2023-24 |
  | 7 Quadrant | 69 provinces → 65 plotted (4 typical gains left out and noted on the chart). Firm core 7 |

- Checks: `stopifnot` on:
  - unique input keys, and fonts loading from `fonts/`;
  - shares summing to 100 and "nearly half" holding (40-50%);
  - the 73-row map with 69 values;
  - one rain value per province-quarter, r > 0.5 behind the "drier" title, and every point inside the axes;
  - all 11 events for each dumbbell province;
  - 22 shield rows;
  - |rank correlation| < 0.3 behind the "could not tell" title, and no point clipped (limits −60 to 105);
  - 69 provinces, 7 core and 4 left out, all inside the axes.
- Warning: `ggtext` was built under R 4.6.2. This is harmless on 4.6.1.
- Captions (paper versions):
  1. "Share of the national palay harvest by quarter, 2016-2025. 44.5% is harvested in January to June, the dry season El Niño hits (orange)."
  2. "Share of the dry-season harvest lost in a typical El Niño (6.5), by province. The deepest losses are in Mindanao, Panay and Bohol. Eastern Visayas typically loses little or gains."
  3. "Dry-season rain below normal against the national harvest lost, one dot per El Niño, 1991-2024. r = 0.72 (0.55 without 1997-98). 2015-16, the record-strength event, lost only 4%."
  4. "Average dry-season palay harvest in a normal year (grey) and an El Niño year (orange) over 11 El Niños, for the 12 provinces with the largest shortfalls. Iloilo lost 66,100 t (25%)."
  5. "National share of the dry-season harvest lost, by El Niño strength, for irrigated (blue) and rainfed (brown) farms. Rainfed lost more in 9 of 11 events. The widening of the gap is not significant (H4)."
  6. "Predicted (6.1 model, trained on earlier events) against actual harvest lost in 2023-24, one dot per province and farm type, on equal axes. Rank correlation −0.10: the model did not rank provinces."
  7. "Typical El Niño palay at risk against % of harvest lost, by province, colored by poverty, at median lines. The 7 named provinces are the firm core of the priority list (7.2)."
- Review (Antigravity Gemini 4 Neon): reproduced all 14 PNGs byte for byte offline and confirmed the fonts, licences and the 5-second read. Fixes:
  - Chart 6 cut off one point (Pangasinan rainfed, 100% lost). Fixed: wider equal axes and a no-clipping check.
  - Chart 3 counted rain twice for provinces with both farm types (r 0.73 → 0.72, 0.58 → 0.55 without 1997-98). Fixed: one rain value per province-quarter, and a softer title ("tended to").
  - Chart 7 labels covered other dots. Fixed: labels placed by hand on cream boxes.
  - The paper versions of charts 4-6 lost their color key. Fixed: direct labels on the chart.
  - Chart 5 lines suggest a widening gap. Fixed: the subtitle says it is not significant.
  - "9 of 11" here differs from 5.4's 10 of 11. Fixed: the title says "Nationally". Chart 5 uses national tonne-weighted totals, where 2019-20 also flips, while 5.4 uses matched province means.
  - Smaller fixes:
    - "palay" in the chart 4 title (D16), with the exact 66,100 t;
    - one decimal on the chart 1 wedges;
    - unranked provinces darker and labeled "Not ranked";
    - "negative = gain" on chart 6;
    - all 4 quadrant labels and an on-chart note for the left-out gains on chart 7;
    - checks that were true by construction replaced;
    - per-column missing counts printed.
- Limitations:
  - Charts 3 and 5 use 11 events. Their correlations and lines are descriptive, not tests.
  - Chart 4 shows average past losses, not a forecast.
  - Chart 7 leaves the 4 typical-gain provinces off the log axis and says so on the chart.
- In plain words: seven charts tell the story in order:
  1. Nearly half the rice is harvested in the dry months El Niño hits.
  2. Mindanao, Panay and Bohol lose the most.
  3. Drier seasons tend to cost more.
  4. In tonnes, Iloilo loses the most.
  5. Irrigation protects farms in most El Niños.
  6. No model could pick next year's hardest-hit province.
  7. Seven provinces stand out for help.
- Panel question: "Your rain chart has r = 0.72. Does drought cause the loss?" Answer: it is 11 events, so it shows that drier El Niños went with bigger losses, not proof of cause. Without 1997-98 the link is weaker (0.55), and 2015-16 had a deep deficit but a small loss. That is why the title says "tended to".
