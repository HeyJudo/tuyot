# Tuyot — Modeling, Statistical Testing & Validation Guide

**Feeds:** Paper Section 4 (Methodology) and Section 5 (Results: Statistical Tests, Models, Validation & 2027 Exposure).  
**Format:** Clean, Google Docs-ready guide covering only what is needed to write the paper and defend the methodology. *(Full script-by-script developer logs and review notes are archived separately in `docs/dev-logs/model-build-log.md`.)*

---

## 1. Plain-English Glossary

- **Event-level train / test split:** Holding out entire El Niño events rather than random rows, because every province in the same El Niño shares the same Pacific weather shock.
- **Honest baseline:** A simple benchmark (predict 0, 2-number farm-type mean, province own-past mean, or size-only top-10) that any model must beat to prove real predictive skill.
- **RMSE / MAE:** Average prediction error in loss percentage points (lower is better). RMSE penalizes large misses more heavily than MAE.
- **Pseudo-replication:** Counting rows as independent evidence when they share one climate shock. All 1,267 dry-season rows come from only **11 El Niño events**, so naive regression p-values are artificially tiny.
- **Hierarchical mixed model (`lmer`):** A regression with random effects for regions, provinces, and events. It counts **events** honestly for p-values and uses **partial pooling** to pull noisy small-sample province averages toward their regional mean.

---

## 2. Model Card & Methodology Overview

### Primary Research Question

*"Which provinces and regions typically lose the most rice when El Niño hits, and where should help go first in 2026–27?"*  
The pipeline estimates each province's and region's **typical** El Niño dry-season palay loss with uncertainty (80% intervals and tiers), then pairs typical exposure with 2023 poverty to prioritize pre-positioned aid. It explicitly does **not** claim to forecast which single province will be hit hardest in 2027.

### Model Specifications & Explicit Exclusions

- **Regression (`lm`) & Decision Tree (`rpart`) inputs:** `oni_peak × ecosystem + irrigated_share`, where `irrigated_share` is each province's mean irrigated share of harvested area over the 3 calendar years strictly before the event (zero leakage).
- **Typical-Loss Hierarchical Mixed Model (`lmer`, kept):** Fit separately by farm type (`754` irrigated rows; `513` rainfed rows) as `loss_pct ~ 1 + (1 | region/province) + (1 | event_id)` over the 11 events from 1991–92 to 2023–24.
- **Target:** Dry-season `loss_pct = 100 × sum(actual − expected) / sum(expected)` over each event's Q1–Q2 quarters.
- **High-Risk Classification Target (`rpart`):** Observed `loss_pct ≤ −10%`. High risk is common (**46.5%** of training rows, **46.2%** of 2023–24 test rows, and **27.1%** even in neutral years), so the `<15%` rare-class weighting rule stayed off in every fold.
- **Explicit Input Exclusions:**
  - **CHIRPS rainfall:** Explains the drought mechanism and runs the typhoon `wet_shock` robustness check only (future rainfall is unknown ahead of time).
  - **2023 provincial poverty:** Enters the priority-ranking vulnerability score only (measures household need, not agronomic yield loss).
  - **NOAA STAR VHI satellite data:** Independent validation check of the loss map only (observed during the event, never as a predictor).

### Validation Design & Performance Summary

Every predictive test splits strictly by whole El Niño event: **2023–24 holdout** (train 10 events / `1,150` rows → test `117` rows), **11-fold leave-one-event-out (LOEO)** (`1,267` rows), and **8-event forward-only** (2002–03 to 2023–24, predicting strictly from prior events).

| Model / Baseline | 2023–24 Holdout | 11-Fold LOEO | 8-Event Forward-Only | Verdict |
|---|---|---|---|---|
| **Predict 0 (reference)** | RMSE `21.92` (MAE `16.09`) | RMSE `32.02` / MAE `22.16` | RMSE `27.88` | Reference; beats `lm` and own-past mean on 2023–24 |
| **Farm-type mean (2 numbers)** | RMSE `21.1` | RMSE `30.12` / MAE `20.43` | RMSE `26.91` | Honest bar; beats `lm` and raw province mean overall |
| **Province own-past mean** | RMSE `26.37` (MAE `18.41`) | RMSE `30.25` / MAE `20.39` | RMSE `29.73` | Too noisy in raw %; worse than predict 0 forward-only |
| **Linear regression (`lm`)** | RMSE `23.56` (MAE `17.38`) | RMSE `30.48` / MAE `20.85` | RMSE `28.21` | Fails vs. farm-type mean; kept for H3/H4 inference only |
| **Pruned `rpart` tree (1 split)** | Bal. acc. `0.455` / Rec. `0.370` | Bal. acc. `0.563` / Rec. `0.502` | Bal. acc. `0.575` | Rejected; trails province-history rule in 11/11 LOEO folds |
| **Per-farm-type `lmer` (kept)** | RMSE `23.4` | **RMSE `29.24` / MAE `19.6`** | **RMSE `26.6`** | **Kept**; beats farm-type mean in 10/11 LOEO & 6/8 forward |
| **`lmer + ONI` challenger** | — | RMSE `29.5` / MAE `20.2` | RMSE `27.9` | **Rejected**; ONI worsens error (worst in 2015–16); what-if only |

### Intended vs. Out-of-Scope Uses

- **Intended use:** Estimating typical provincial and regional El Niño dry-season palay losses with 80% uncertainty intervals, sizing national 2027 Q1–Q2 typical exposure, and isolating a firm core + margin of provinces for pre-positioned aid.
- **Out-of-scope uses:** Claiming to forecast which specific province will lose the most in 2027; reading 5,000-draw stability shares as "2027 probabilities"; treating unvalidated ONI 2.4 / 2.6 / 3.0 what-ifs as forecasts; ranking provinces by 2023 poverty point estimates alone; or treating unranked provinces (`Basilan`, `Batanes`, `Sulu`, `Tawi-tawi`) as safe.

---

## 3. Key Judgment Calls & Rationale

| Judgment Call | Rule Chosen | Rationale & Safeguard |
|---|---|---|
| **500 t harvest floor** | Drop series with 39-yr median `< 500 t`; blank Layer 1 `%` where `expected < 500 t`; drop Layer 2 rows `< 500 t × n_quarters`. | Prevents tiny off-season bases from exploding percentage swings (`+219,900%` in Layer 1, `+3,898%` in Layer 2) while keeping **99.86%** of national palay output. |
| **`−10%` high-risk cutoff** | Observed `loss_pct ≤ −10%`; apply class weights only if high-risk rate `< 15%`. | Observed outcomes prevent circular labels. Actual high-risk share is `46.5%` train (`27.1%` neutral), so class weighting never triggered. |
| **3-year pre-event `irrigated_share`** | Province irrigated ÷ total harvested area averaged over the 3 calendar years strictly before each event. | Event-year share leaks the answer because dry rainfed fields go unplanted. Strictly pre-event years enforced automatically; leaves `1987–88` blank. |
| **1994 calendar step & 1987–89 flat edges** | Compete linear, linear + 1994 step, and loess by LOYO RMSE on neutral years; hold baselines flat outside the neutral span. | Captures PSA's 1994 Q2–Q3 harvest-calendar shift (step wins `86/480` series) and stops backward slopes from sending 74 early series to `0 t`. |
| **11-event main scope (drop `1987–88`)** | Event-level maps, H2, and all models use the 11 events from 1991–92 to 2023–24 (pre-1998 flagged `less_certain`). | `1987–88` sits on a flat-edge baseline and has no pre-event `irrigated_share`, producing fake `+150%` to `+600%` rainfed "gains" that erase 10/11 likely-high tiers. 12-event and 9-event sensitivities are disclosed alongside. |
| **Q1–Q2 dry-season window** | Sum `loss_pct` over Q1–Q2 dry-season quarters while keeping `oni_peak` as the peak 3-month ONI feeding the run. | Summing wet + dry quarters diluted multi-quarter runs (e.g., 2015–16). Q1–Q2 aligns training data with the physical drought lag and the 2027 Q1–Q2 target window. |
| **Per-farm-type `lmer` & exact `w'Sw` intervals** | Fit separate irrigated and rainfed mixed models; compute province & national 80% intervals from the exact joint covariance matrix `S`. | Rainfed residual SD is ~1.5× irrigated (`35.1` vs. `23.2`), so one shared model distorted irrigated tiers (AIC worse by `94`). Exact `w'Sw` avoids ~30% too-wide province intervals and `2.75×` too-wide national intervals. |
| **Validated typical loss vs. ONI what-ifs** | Report validated typical loss as the single 2027 headline; display ONI 2.4 / 2.6 / 3.0 below as labeled unvalidated what-ifs. | Adding ONI worsened LOEO (`29.5` vs. `29.24`) and forward-only RMSE (`27.9` vs. `26.6`) because record ONI 2015–16 (`2.59`) lost far less than 1997–98 (`2.37`). |
| **Equal priority weights + 4 lists + 5,000 redraws** | Main score = `z(tonnes) + z(% loss) + z(poverty)` paired with 3 alternate lists, robust overlap (`≥ 3/4`), rank-sum check, and 5,000 covariance redraws. | Equal weights are transparent; tonnes is right-skewed (`2.03`) and `% loss` enters twice (`38.6%` of score variance). Rank-sum keeps `9/10` (dropping only Nueva Ecija), and 5,000 redraws isolate a stable **6–7 province firm core**. |

---

## 4. Statistical Tests Summary (Paper Sections 5.1–5.2)

| Test / Script | Sample & Design | Headline Result | Robustness & Sensitivity | Verdict |
|---|---|---|---|---|
| **EDA (`R/16`)** | 12 events (`18,720` Layer 1 rows; `2020 Q1` dropped to avoid double-counting) | **11 of 12** events below expected during event; median `+0.59%` before, `−5.07%` during, `−2.96%` after. Pooled El Niño: irrigated `−4.76%`, rainfed `−9.01%`. | National dry-season loss correlates with CHIRPS rainfall deficit at **`r = 0.72`** (`0.55` without 1997–98; `n = 11`). | Consistent drought pattern |
| **Z-score flags (`R/17`)** | Out-of-sample LOYO neutral SDs; flag at `z ≤ −2` | Unusual drops hit **5.79%** of El Niño quarters vs. **1.74%** fair held-out neutral baseline (**3.32×** higher; La Niña `2.48%`). | Raw 11-event map led by Zamboanga del Norte (`−28.1%`), Bohol (`−27.8%`), Iloilo (`−24.7%`). *(Never compare against the `0.74%` in-sample neutral rate.)* | Strong anomaly signal |
| **H1 Paired t-test (`R/18`)** | 71 provinces paired (El Niño vs. Neutral; La Niña excluded) | **−6.31 pp** (`t = −4.83`, `df = 70`, **`p = 7.77e-6`**, 95% CI `[−8.92, −3.71]`). | Without wet shocks: **−6.32 pp** (`p = 7.55e-6`). Without 1987–89: **−10.30 pp** (`p = 3.06e-14`). Tonne-weighted: **−6.75 pp** (`p = 4.32e-14`). | **H1 Supported** |
| **H1 Permutation (`R/20`)** | 10,000 whole-year ENSO calendar shuffles across all provinces | One-sided **`p = 0.028`** (two-sided `0.069`) on all 39 years. | Tightens to **`p = 0.0004`** without 1987–89 and **`p = 0.0003`** tonne-weighted. | **Confirms H1** |
| **H2 Paired t-test (`R/19`)** | 49 provinces matched on the exact same events across 11 events | Rainfed **−12.15 pp** worse than irrigated (`t = −6.01`, `df = 48`, **`p = 2.4e-7`**, 95% CI `[−16.21, −8.09]`; irrigated `−4.48%` vs. rainfed `−16.63%`). | Holds in **42 of 49 provinces** and **10 of 11 events** (`p = 0.0011` event-level; **9 of 11** nationally tonne-weighted). 12-event sensitivity: `−4.89 pp` (`p = 0.024`). Sole exception: 2023–24 (`+1.5 pp` irrigated worse, matching low Luzon reservoirs). | **H2 Supported** |

---

## 5. Predictive Models & Honest Validation (Paper Sections 5.3–5.4)

### H3 & H4 Mixed-Model Inference (`R/21`)

- **H3 (Supported with caveat):** Counting 11 events honestly (`lmerTest`, `df = 9`), each `+1.0` rise in peak conventional ONI is associated with **−9.64 pp** additional dry-season loss (**`p = 0.025`**; irrigated `−7.60 pp`, `p = 0.013`; rainfed `−12.9 pp`, `p = 0.056`).
  - **Pseudo-replication warning:** A naive linear regression (`lm`) prints `p = 1.8e-11` by falsely treating 1,267 rows as independent.
  - **1997–98 leverage caveat:** Dropping 1997–98 halves the slope to `−4.77 pp` (`p = 0.096`). Removing typhoon `wet_shock` quarters leaves H3 unchanged (`−9.61 pp`, `p = 0.026`).
- **H4 (Not supported):** The `oni_peak × ecosystem` interaction runs in the **opposite direction** (**−5.05 pp** steeper rainfed drop per ONI, `p = 0.246`; `−5.08 pp` without wet shocks). Irrigation's gap does not statistically shrink as ONI rises (2023–24's reservoir-depletion flip is an early warning from one event, not statistical proof).

### Why Single-Event Forecasting Fails (`R/21`–`R/24`)

- **2023–24 Holdout (`R/21`):** Regression RMSE (`23.56 pp`) beats province own-past mean (`26.37`) but **loses to predicting zero loss (`21.92`)**, with Spearman **`ρ = −0.10`** between predicted and actual provincial losses.
- **Top-10 Hit-Rate Trap (`R/23`):** On 2023–24 tonnes lost, regression hits **5 of 10** actual top-10 provinces (vs. `1.5` by chance) — **but a dumb size-only ranking (expected harvest alone) hits the exact same 5 of 10** (`10/10` list overlap, Spearman `r = 0.988`). Ranked by `% loss` instead of tonnes, regression hits only **1 of 10** (`r = −0.273`).
- **Decision Tree Collapse (`R/22`):** Nested event-fold cross-validation prunes the depth-3 classification tree down to **1 single split** (*"Rainfed = high risk [59.5%]; Irrigated = low risk [37.8%]"*). On 2023–24, balanced accuracy falls to **`0.455`** (below a coin flip) because 2023–24 flipped irrigated > rainfed (`50.0%` vs. `40.8%`). In 11-fold LOEO, the tree beat a simple province-history rule in **0 of 11 events**.
- **11-Fold LOEO & Forward-Only (`R/24`):** Confirms 2023–24 was not a fluke — `lm` (`30.48` LOEO / `28.21` forward) trails the 2-number farm-type mean (`30.12` / `26.91`).

---

## 6. Typical Loss Mixed Model & Satellite Confirmation (Paper Section 5.5)

### Per-Farm-Type Partial Pooling (`R/25`)

- **Best validated model:** Separating irrigated and rainfed fits (`loss_pct ~ 1 + (1 | region/province) + (1 | event_id)`) beats the farm-type mean in **10 of 11** LOEO events (`29.24` vs. `30.12`) and **6 of 8** forward-only events (`26.6` vs. `26.91`), with **77.5%** empirical coverage for its 80% next-event prediction range (`84.5%` forward-only).
- **National typical loss:** **−5.82% irrigated** (80% CI `−9.5%` to `−2.2%`) and **−18.78% rainfed** (80% CI `−26.6%` to `−10.9%`). Partial pooling improves split-half rank stability (irrigated `0.319 → 0.421`; rainfed `0.429 → 0.460`).
- **Hardest-hit regions (typical dry-season loss):** **SOCCSKSARGEN** (`−36.9%` rainfed / `−10.4%` irrigated), **Northern Mindanao** (`−33.3%` rainfed), **Central Visayas** (`−27.5%` / `−10.9%`), **Zamboanga Peninsula** (`−26.3%` / `−9.8%`), and **Western Visayas** (`−9.3%` irrigated). **Lowest-loss regions:** **Eastern Visayas** (`+7.8%` / `−1.5%`) and **Caraga**.
- **Sensitivity disclosure:** Adding `1987–88` back turns 10 of 11 likely-high province tiers uncertain due to its flat-edge fake gains.

### Independent NOAA STAR VHI Satellite Check (`R/31`)

Because PSA harvest totals and NOAA satellite vegetation health (VHI) come from completely independent measurement systems, VHI tests whether our loss map reflects real physical drought stress on the ground (`68` of `69` provinces covered; Siquijor has no VHI polygon).

| Farm Type | Province Rank `r` (Mixed Model) | Raw Mean `r` | Regional Rank `r` (`17` regions) | Within-Region `r` | Positive Within-Event `r` | Mean VHI by Tier (High / Uncertain / Low) |
|---|---:|---:|---:|---:|---:|---|
| **Irrigated** | **`0.677`** | `0.607` | **`0.811`** | `0.367` | **11 / 11** (`p = 0.001`) | `−7.39` / `−4.67` / `−0.88` |
| **Rainfed** | **`0.618`** | `0.593` | **`0.620`** | `0.515` | **8 / 11** (`p = 0.227`) | `−5.28` / `−3.89` / `−1.63` |

- **Takeaway:** Partial-pooling typical losses match satellite stress better than raw averages, separate risk tiers cleanly and monotonically, and are strongest at the regional level (`r = 0.811` irrigated). Only **Lanao del Norte** (rainfed likely-high, VHI rank 36/49) diverges materially.

---

## 7. 2027 Q1–Q2 Exposure & Priority Scoring (Paper Sections 5.5 & 6.2)

### Live NOAA Climate Check & ONI Scale Note (`R/26`)

- NOAA CPC's **Nov 12, 2026 ENSO Advisory** reports El Niño conditions active with **>79% probability through Jan–Mar 2027** and an **ASO 2026 RONI of `2.0`**. On our **conventional ONI (ERSSTv6)** scale, ASO 2026 is **`2.46`** (~`0.4 °C` higher than RONI). Never compare RONI forecasts directly against conventional ONI cutoffs.

### 2027 Q1–Q2 National Exposure Summary (`R/26`)

Baseline normal dry-season harvest (2025 neutral trend): **`9,424,525 t` palay** (`7,682,585 t` irrigated + `1,741,940 t` rainfed).

| Estimate Type | Palay Lost (t) | Milled Rice Lost (t) | People Fed / Yr (Eaten, `109.874 kg`) | People Fed / Yr (Available, `128.43 kg`) | Status |
|---|---:|---:|---:|---:|---|
| **Headline Typical Loss (`8.25%`)** | **777,167** *(80% CI: 536k–1.02M)* | **505,158** *(80% CI: 349k–662k)* | **4.60M** *(3.17M–6.02M)* | **3.93M** *(2.71M–5.15M)* | **Validated headline** |
| **One-Event Replay Spread (11 events)** | `0.11M–2.71M` *(mid 80%: `0.30M–1.26M`)* | `0.07M–1.76M` *(mid 80%: `0.20M–0.82M`)* | — | — | **Historical single-event range** |
| *What-if: ONI 2.4 (like 1997–98)* | *1,572,115* | *1,021,875* | *9.30M* | *7.96M* | *Unvalidated sensitivity* |
| *What-if: ONI 2.6 (like 2015–16)* | *1,735,627* | *1,128,158* | *10.27M* | *8.78M* | *Unvalidated sensitivity* |
| *What-if: ONI 3.0 (extrapolation)* | *2,062,651* | *1,340,723* | *12.20M* | *10.44M* | *Unvalidated extrapolation* |

- *Net vs. gross note:* Net typical loss (`777,167 t` palay) equals **`805,215 t`** gross losses across 65 losing provinces minus **`28,048 t`** typical gains in 4 Eastern Visayas/Caraga provinces.

### Priority Scoring, Firm Core vs. Margin & 5,000-Draw Stability (`R/27`–`R/28`)

- **Composite Main Score:** `z(tonnes at risk) + z(% loss) + z(2023 poverty)` (equal weights across all 69 ranked provinces), cross-checked against 3 alternate lists (`tonnes`, `% loss`, `tonnes × poverty`), a non-parametric rank-sum check (`9/10` identical, dropping only **Nueva Ecija**), and **5,000 joint-covariance redraws**.
- **Firm Core (6 multi-list / 7 main score ≥ 2.5):** **Iloilo** (`100%` of redraws), **Zamboanga del Norte** (`99%`), **Maguindanao** (`97%`), **Cotabato** (`92%`), **Zamboanga del Sur** (`86%`), **Bohol** (`77%`), and **Sultan Kudarat** (`70%`). Full Top-10 tables for all 4 lists live in `findings.md → Section 6`.
- **Margin (Ranks 8–14):** **Nueva Ecija** (`50%`), **Masbate** (`42%`), and **South Cotabato** (`39%`) trade places with **Cagayan** (`43%`), **Isabela** (`40%`), **Bukidnon** (`30%`), and **Negros Occidental** (`26%`).
- **Crucial Interpretation Guardrail:** 5,000-draw shares measure stability of **long-run typical** vulnerability — **not 2027 hit probabilities**. Replaying individual historical events, even firm-core Cotabato made a single event's top 10 in only **4 of 11** past events. Always pair this historical pre-positioning shortlist with live 2026–27 PAGASA/NIA monitoring.
