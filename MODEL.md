# Statistical Analysis and Models

This file documents the analysis tasks in `ROADMAP.md` for the Docs Team. Each entry summarizes the inputs, outputs, methods, verification, and results. See [PIPELINE.md](PIPELINE.md) for how the source datasets were prepared.

## Phase 5

### 5.1 Exploratory data analysis
- Script: `R/16_eda.R`
- Input -> output: `data/processed/layer1.csv` and `data/processed/events.csv` -> three PNGs listed below.
- What it does: It sums up actual palay production by calendar quarter for the national time series and shade the El Niño harvest quarters in the event calendar. Then, for the other charts, it sums up the  actual and expected tonnes within each plotted group, then calculate `100 × (actual / expected − 1)`.
- Decisions: Use the historical scope in [D20](docs/decisions.md) and the filtered Layer 1 series in D52. These series represent 99.86% of production over 1987–2025, as documented in `PIPELINE.md`. The before and after stages each use the immediately adjacent quarter. The during stage uses all quarters in the event. The first event has no before observation because 1986 Q4 falls outside the record. The farm-type chart pools all El Niño quarters, while Task 5.4 compares dry-season event losses within provinces.
- Rows:

  | Step | Printed counts |
  |---|---|
  | Inputs | 18,720 harvest rows and 12 event rows |
  | National quarterly aggregation | 18,720 → 156 |
  | Event-window expansion | 12 → 65 |
  | Join to quarterly totals | 65 event-quarter rows + 156 harvest quarters → 64 matches |
  | Matched quarters by stage | 11 before, 41 during, 12 after |
  | Event-stage aggregation | 64 → 35 |
  | El Niño filter | 18,720 → 4,822 |
  | Farm-type aggregation | 4,822 → 2 |

- Checks: The script ran in R 4.6.1 and produced all three PNGs. The seven checked harvest columns and three checked event columns each had zero missing values. The checks passed for unique harvest keys, complete quarterly coverage, and agreement between event dates and El Niño quarter labels.

- Figures and captions:
  - `output/figures/5.1a_national_output.png` — Quarterly palay production across the retained Layer 1 series, 1987–2025, with El Niño harvest quarters shaded in orange.
  - `output/figures/5.1b_before_during_after.png` — Percentage deviation from expected palay production before, during, and after each historical El Niño event.
  - `output/figures/5.1c_irrigated_vs_rainfed.png` — Percentage deviation from expected palay production across all El Niño harvest quarters, separately for irrigated and rainfed farms.
- In plain words: Harvest fell below expected in 11 of the 12 event windows. The median deviation was −0.2% before, −5.1% during, and −3.0% after. Across all El Niño harvest quarters pooled together, irrigated harvest was 4.8% below expected and rainfed harvest was 9.0% below expected. The paired hypothesis tests follow in Tasks 5.3 and 5.4.
- Panel question: "Why compare actual harvest against expected harvest?" Answer: A low output can be normal for a particular season. The expected harvest accounts for the season and historical trend, so the percentage shows how far production was above or below that benchmark.

### 5.2 Z-score flags and raw average loss map
- Script: `R/17_zscore_map.R`
- Input -> output: `layer1.csv`, `expected.csv`, `layer2.csv`, and `boundaries_1987.geojson` from `data/processed/` -> flag counts in the Console and two PNGs listed below.
- What it does: Count unusually low harvest observations by ENSO phase and map each province’s raw average percentage loss across historical El Niño dry-season quarters.
- Decisions: Flag observations at `z ≤ −2` (D31). For neutral quarters, divide the gap from `loyo_expected_t` by the standard deviation of held-out neutral errors for the same province, calendar quarter, and farm type (D53). For the map, calculate `100 × sum(loss_t) / sum(expected_t)` within each province, pooling farm types and dry-season event rows (D57). Label the ten largest percentage shortfalls and use five color bands (D38). The band cutoffs are −25%, −20%, −10%, and 0%. Gray shows provinces without a Layer 2 estimate.
- Rows:

  | Step | Printed counts |
  |---|---|
  | Neutral filter | 18,720 → 9,180 |
  | Join to expected harvest | 9,180 neutral rows + 18,720 expected harvest rows → 9,180 matches |
  | Neutral standard deviation aggregation | 9,180 → 480 |
  | Join to neutral standard deviations | 9,180 neutral rows + 480 series → 9,180 matches |
  | Finite z-score filter | 18,720 → 18,720 |
  | Province loss aggregation | 1,376 → 69 |
  | Boundary join | 73 boundaries + 69 estimates → 73 map rows, including 4 without estimates |

- Checks: The script ran in R 4.6.1 with `sf` and generated both figures. The checked columns had zero missing values except for the 9,540 intentional blanks in `loyo_expected_t` for El Niño and La Niña rows. Checks confirmed that every neutral row matched its held-out estimate, each neutral series had a positive standard deviation, and all 69 loss estimates matched a province boundary.

- Flag rates: El Niño 279/4,822 (5.79%), held-out neutral 160/9,180 (1.74%), and La Niña 117/4,718 (2.48%). The stored neutral scores flagged 68/9,180 (0.74%). The held-out rate is used for the comparison.
- Limitation: Q2 has only 11 neutral years for estimating the standard deviation, so Q2 z-scores are less stable.
- Figures and captions:
  - `output/figures/5.2a_flag_counts.png` — Share of province-quarter-farm-type harvest records flagged at z ≤ −2 by ENSO phase, using held-out estimates for neutral quarters.
  - `output/figures/5.2b_raw_average_loss_map.png` — Raw percentage deviation from expected palay harvest by province across historical El Niño dry-season event rows, with the ten largest shortfalls labeled.
- In plain words: Unusually low harvests were flagged 3.32 times as often during El Niño as during neutral quarters. Bohol (−28.82%), Zamboanga del Norte (−26.10%), and Masbate (−21.87%) had the largest historical percentage shortfalls on the raw average map.
- Panel question: "Why use 1.74% as the neutral baseline?" Answer: The original trend was fitted using neutral harvests, so those harvests tend to sit closer to it. Estimating each neutral harvest without seeing its own result makes the flag rates more comparable across phases.

### 5.3 H1 paired t-test
- Script: `R/18_t_test_h1.R`
- Input -> output: `data/processed/layer1.csv` and `data/processed/expected.csv` -> six paired t-test results in the Console and `output/figures/5.2c_h1_paired_differences.png`.
- What it does: Average quarterly percentage anomalies within each province and ENSO phase, pooling irrigated and rainfed records. Subtract the neutral average from the El Niño average and run a two-sided paired t-test across provinces.
- Decisions: Use one pair per province and exclude La Niña (D06, D30). Use the 500-tonne expected-harvest floor (D56). Exclude only known wet shocks in the D46 rerun and keep rows with missing wet-shock status. The tonne-weighted check uses the main test’s eligible rows and computes the ratio of summed anomalies to summed expected tonnes within each province and phase. The held-out neutral check applies the same 500-tonne floor to `loyo_expected_t` before calculating neutral anomalies.
- Rows:

  | Step | Printed counts |
  |---|---|
  | Keep El Niño and neutral observations | 18,720 → 14,002 |
  | Keep observations with a percentage anomaly | 14,002 → 13,499 |
  | Exclude known wet shocks | 13,499 → 13,333 |
  | Exclude 1987–89 | 13,499 → 12,693 |
  | Select neutral observations for the held-out check | 14,002 → 9,180 |
  | Join neutral observations to held-out estimates | 9,180 neutral rows + 18,720 expected-harvest rows → 9,180 matches |
  | Apply the 500-tonne floor to held-out neutral estimates | 9,180 → 8,884 |
  | Select eligible El Niño observations for the held-out check | 13,499 → 4,612 |
  | Combine rows for the held-out check | 4,612 El Niño + 8,884 neutral → 13,496 |
  | Aggregate by province and phase | Main, tonne-weighted, and median: 13,499 → 142 each. Without wet shocks: 13,333 → 142. Without 1987–89: 12,693 → 142. Held-out neutral: 13,496 → 142. |
  | Reshape and keep complete pairs in each test | 142 province-phase summaries → 71 provinces → 71 complete pairs |

- Checks: R 4.6.1 ran the script and produced the figure. Layer 1 had 634 missing percentage anomalies and 480 missing wet-shock flags. The expected-harvest table had 9,540 intentional blanks in `loyo_expected_t`. The other checked columns had zero blanks. Checks passed for unique join keys, the 500-tonne floor, retention of unknown wet-shock flags, complete matches for neutral held-out estimates, and unique province pairs.
- Results: Differences and confidence intervals are in percentage points. Each test used 71 province pairs and 70 degrees of freedom.

  | Comparison | t | p | Mean paired difference | 95% CI |
  |---|---:|---:|---:|---:|
  | Main | −4.83 | 7.77 × 10⁻⁶ | −6.31 | [−8.92, −3.71] |
  | Without wet shocks | −4.84 | 7.55 × 10⁻⁶ | −6.32 | [−8.92, −3.71] |
  | Tonne-weighted | −9.43 | 4.32 × 10⁻¹⁴ | −6.75 | [−8.18, −5.32] |
  | Province medians | −9.32 | 6.74 × 10⁻¹⁴ | −8.95 | [−10.87, −7.04] |
  | Without 1987–89 | −9.51 | 3.06 × 10⁻¹⁴ | −10.30 | [−12.46, −8.14] |
  | Neutral held out | −5.89 | 1.23 × 10⁻⁷ | −8.01 | [−10.72, −5.30] |

- Figure caption: Mean paired differences in harvest anomaly between El Niño and neutral quarters, with 95% confidence intervals for the main test and five sensitivity checks.
- In plain words: El Niño quarters were associated with harvest anomalies averaging 6.31 percentage points lower than neutral quarters across provinces. The very small p-value (0.0000078) means a result this far from zero would be very unusual if the true average harvest gap were the same in El Niño and neutral quarters and the test’s assumptions held. Provinces share climate events, so Task 5.5 checks H1 by shuffling whole years (D30).
- Panel question: "Did unusually wet quarters drive the result?" Answer: The estimate was −6.31 percentage points in the main analysis and −6.32 after excluding known wet shocks. The result changed very little under that check.

### 5.4 H2 paired t-test
- Script: `R/19_t_test_h2.R`
- Input -> output: `data/processed/layer2.csv` -> paired t-test results in the Console and `output/figures/5.2d_h2_rainfed_vs_irrigated.png`.
- What it does: Average dry-season event percentage anomalies for each province and farm type, subtract irrigated from rainfed within each province, and run a two-sided paired t-test.
- Decisions: Include provinces with both farm types (D30). Use the Q1–Q2 event losses already calculated in Layer 2 (D57). Give each available event row equal weight within its province and farm type. The two farm-type averages can use different sets of events if Layer 2 has missing province–farm type–event combinations.
- Rows:

  | Step | Printed counts |
  |---|---|
  | Aggregate by province and farm type | 1,376 event rows → 118 summaries |
  | Reshape to one row per province | 118 summaries → 69 provinces |
  | Keep provinces with both farm types | 69 → 49 complete pairs |

- Checks: The script ran in R 4.6.1. Province, farm type, event ID, and percentage anomaly had zero missing values. Checks passed for unique event keys, finite anomalies, and unique province pairs.
- Results: Across 49 paired provinces, mean anomalies were −9.36% for rainfed and −4.51% for irrigated. The mean paired difference was −4.84 percentage points, with a 95% confidence interval of [−9.05, −0.64]. The test gave t(48) = −2.32 and p = 0.0247. Rainfed anomalies were lower in 28 of the 49 provinces.
- Figure caption: Mean dry-season El Niño harvest anomalies for irrigated and rainfed farms in each paired province, with a dashed diagonal marking equal deviations.
- In plain words: During historical El Niño dry seasons, rainfed harvests fell further below expected than irrigated harvests by about 4.8 percentage points on average across provinces with both farm types.
- Panel question: "What does a dot below the dashed line mean?" Answer: In that province, the average rainfed harvest anomaly was lower than the average irrigated anomaly.
