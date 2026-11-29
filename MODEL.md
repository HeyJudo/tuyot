# Model

This file explains every statistics and model step, one entry per task in `ROADMAP.md`. It feeds Section 4.5 of the paper. Data steps are in `PIPELINE.md`.

## Words used in this file

- **Train / test split**: the model learns from some events (train) and is scored on an event it never saw (test). We split by whole event, never by random rows, because every province in one event shares the same weather (D34).
- **Baseline**: a simple guess a model must beat to show it learned anything.
- **RMSE / MAE**: average prediction error in loss % points. RMSE punishes big misses more. MAE is the plain average miss. Lower is better.
- **Pseudo-replication**: counting rows as independent evidence when they share one cause. All provinces in an event share one `oni_peak`, so 1,267 rows carry only 11 strength values.
- **Mixed model**: a regression with extra terms for groups (events, provinces). It lets each group have its own level, so the p-value counts events, not rows.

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
