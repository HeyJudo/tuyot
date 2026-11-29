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
