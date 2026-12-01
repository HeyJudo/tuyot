# Tuyot: Key Findings, Storytelling Map, and Presentation Study Guide

Single source of truth for results, figure mapping, and Thursday presentation prep. Every rice weight below is explicitly labeled as **palay** (unmilled harvest, as reported by PSA) or **milled rice** (`palay × 0.65`). All historical and scenario ONI values use **conventional ONI (ERSSTv6)** unless noted otherwise.

---

## 1. Executive Summary (The 60-Second Story)

Nearly half of the Philippines' annual rice crop — **44.5% of national palay production** (2016–2025) — is harvested during the January–June dry season, the exact window El Niño dries out. Across 39 years of PSA provincial data (1987–2025) and 11 usable El Niño dry seasons (1991–92 to 2023–24), honest out-of-sample testing proved that neither linear regression nor decision trees can forecast which specific provinces will be hit hardest in the *next* single event — so the project pivoted to estimating each region's and province's **typical El Niño dry-season loss with uncertainty** via partial-pooling mixed models, independently confirmed by NOAA STAR crop-stress satellites. Applied to the 2025-trend dry-season harvest (**9,424,525 t palay**), a typical El Niño puts **777,167 t palay** at risk (8.25%; 80% CI: 536,326–1,018,007 t palay), equal to **505,158 t milled rice** (80% CI: 348,612–661,704 t milled) — enough rice to feed **4.60 million Filipinos for a year** at eaten consumption (or **3.93 million** at food-available supply). Combining tonnes at risk, typical percentage loss, and 2023 poverty across 5,000 uncertainty redraws isolates a **6–7 province firm core** for 2026–27 pre-positioning: **Iloilo, Zamboanga del Norte, Maguindanao, Cotabato, Zamboanga del Sur, Bohol, and Sultan Kudarat** (with the first six holding firm across all ranking lenses).

---

## 2. The 7-Chapter Storytelling Arc

Each chapter answers one question with a single chart type. Slide figures (`*_slide.png`, 16:9) carry takeaway headlines and color-coded words; paper figures (`*_paper.png`) are chart-only for captions underneath.

| Ch. | Takeaway Headline | Key Computed Number (with Unit) | Paper Figure | Slide Figure |
|---:|---|---|---|---|
| 1 | Nearly half the year's rice is harvested in the months El Niño dries out | **44.5%** of annual palay harvested Jan–Jun (2016–2025: 23.4% Q1 + 21.2% Q2) | `story1_rice_clock_paper.png` | `story1_rice_clock_slide.png` |
| 2 | El Niño cuts deepest in Mindanao, Panay, and Bohol | **22.5%** typical dry-season palay loss in Zamboanga del Norte (highest); Eastern Visayas & Caraga typically lose little or gain | `story2_loss_map_paper.png` | `story2_loss_map_slide.png` |
| 3 | Drier dry seasons tended to bring bigger harvest losses | **r = 0.72** across 11 El Niños (`r = 0.55` without 1997–98); record-ONI 2015–16 lost only 4.3% nationally | `story3_rain_vs_loss_paper.png` | `story3_rain_vs_loss_slide.png` |
| 4 | An average El Niño took 66,100 t of palay from Iloilo alone | **66,100 t palay** (**42,965 t milled**) average dry-season shortfall in Iloilo (**25%** of expected harvest across 11 El Niños) | `story4_dumbbell_paper.png` | `story4_dumbbell_slide.png` |
| 5 | Nationally, irrigated farms lost less than rainfed farms in 9 of 11 El Niños | **9 of 11** events nationally tonne-weighted (**10 of 11** on matched province means); typical loss −5.8% irrigated vs. −18.8% rainfed | `story5_irrigation_shield_paper.png` | `story5_irrigation_shield_slide.png` |
| 6 | Our model could not tell which provinces 2023–24 would hit hardest | **Spearman ρ = −0.10** across 117 province-ecosystem rows in 2023–24; RMSE 23.6 pp vs. 21.9 pp for predicting zero | `story6_predicted_vs_actual_paper.png` | `story6_predicted_vs_actual_slide.png` |
| 7 | Seven provinces stand out for El Niño rice help in 2026–27 | **7 firm-core provinces** (score ≥ 2.5; top-10 in 70%–100% of 5,000 redraws) out of 69 ranked provinces | `story7_priority_quadrant_paper.png` | `story7_priority_quadrant_slide.png` |

---

## 3. Hypothesis Verdicts (H1–H4)

| Hypothesis | Verdict | Main Metric & p-value | Key Robustness / Sensitivity Check | Plain-English Meaning |
|---|---|---|---|---|
| **H1:** El Niño quarters have lower palay harvest anomalies than neutral quarters | **Supported** (with year-block permutation caveat) | Paired t-test (71 provinces, df = 70): **−6.31 pp** (95% CI: [−8.92, −3.71], t = −4.83, `p = 7.77e-6`) | Wet-shock exclusion unchanged (**−6.32 pp**, `p = 7.55e-6`). Year-block permutation (10,000 shuffles): one-sided **`p = 0.028`**, two-sided **`p = 0.069`**; drops to **`p = 0.0004`** (−10.30 pp) without 1987–89 flat-edge years and **`p = 0.0003`** (−6.75 pp) tonne-weighted. Held-out neutral check: −8.01 pp (`p = 1.23e-7`). | El Niño quarters average about 6 percentage points below neutral quarters, and unusually severe drops (`z ≤ −2`) occur 3.32× as often (5.79% vs. 1.74% fair neutral baseline). Shuffling whole years gives more honest, slightly weaker evidence on all 39 years, and overwhelming evidence once 1987–89 baseline artifacts are removed or provinces are weighted by harvest size. |
| **H2:** Rainfed palay farms lose a larger share than irrigated farms during El Niño dry seasons | **Supported** | Paired t-test (49 provinces with both ecosystems, 11 events matched, df = 48): **−12.15 pp** rainfed worse (95% CI: [−16.21, −8.09], t = −6.01, `p = 2.4e-7`; irrigated −4.48% vs. rainfed −16.63%) | Held in **42 of 49 provinces** and **10 of 11 events** (event-level paired t-test: −12.84 pp, df = 10, `p = 0.0011`). **2023–24** was the sole exception (+1.5 pp). Including 1987–88 shrinks the gap to −4.89 pp (`p = 0.024`) due to flat-edge rainfed artifacts (+400% to +600%). | Rainfed farms typically lose roughly 12 percentage points more of their dry-season palay harvest than irrigated farms in the very same province. Irrigation acts as a consistent buffer in almost every historical El Niño. |
| **H3:** Stronger El Niños (higher peak ONI) are associated with larger dry-season palay losses | **Supported with caveat** | Mixed model counting 11 events (`lmerTest`, df = 9.0): **−9.64 pp per +1.0 ONI** (SE = 3.58, `p = 0.025`), vs. naive `lm` **`p = 2e-11`** (pseudo-replication) | Per ecosystem: irrigated **−7.60 pp** (`p = 0.013`), rainfed **−12.9 pp** (`p = 0.056`). Without 1997–98, the combined slope halves to **−4.77 pp** (`p = 0.096`). Wet-shock exclusion unchanged (−9.61 pp, `p = 0.026`). Adding ONI did not improve out-of-sample LOEO accuracy. | Each +1.0 °C of peak ONI is associated with roughly 10 extra percentage points of dry-season palay loss across events — but one extreme event (1997–98) carries much of that slope, and strength alone does not predict next-event losses well. Use "associated with", never "causes". |
| **H4:** Irrigation's protection shrinks during stronger El Niños (`oni_peak × ecosystem` narrows) | **Not supported** | Mixed-model interaction (`lmerTest`, df = 9.0): **−5.05 pp** extra rainfed slope per +1.0 ONI (SE = 4.07, `p = 0.246`; naive `lm` `p = 0.099`) | Wet-shock exclusion unchanged (−5.08 pp, `p = 0.243`). Point estimate runs opposite to H4: estimated irrigation buffer widens from ~10 pp at ONI 1.0 to ~15 pp at 2.0 and ~18 pp at 2.6. | There is no statistical evidence that irrigation's protective gap shrinks in stronger El Niños. If anything, rainfed losses appear to steepen faster than irrigated losses, though the widening itself is not statistically significant. |

---

## 4. Headline 2027 Q1–Q2 Numbers (Palay vs. Milled Rice)

### Normal Dry-Season Baseline and Headline Typical El Niño Risk

Normal dry-season harvest is the 2025 neutral-year trend summed across Q1 and Q2 (**9,424,525 t palay**; 2025 actual Q1–Q2 was 9,064,928 t palay, and the older last-5-neutral-years rule gave 8,270,398 t palay because neutral Q2 years reach back to 2004). Because ONI scaling did not improve out-of-sample validation, the **headline 2027 Q1–Q2 risk is the validated typical El Niño loss** and stays identical across all ONI scenarios.

| Farm Type | Series | Normal Harvest (Palay t) | Typical Loss % | Palay at Risk (t) [80% CI] | Milled Rice at Risk (t) [80% CI] |
|---|---:|---:|---:|---|---|
| Irrigated | 69 | 7,682,585 | 6.33% | **486,686** [266,890 to 706,483] | **316,346** [173,478 to 459,214] |
| Rainfed | 49 | 1,741,940 | 16.68% | **290,480** [192,025 to 388,935] | **188,812** [124,816 to 252,808] |
| **National Net Total** | **118** | **9,424,525** | **8.25%** | **777,167** [536,326 to 1,018,007] | **505,158** [348,612 to 661,704] |

- **Gross vs. net breakdown:** Net **777,167 t palay** equals **805,215 t palay** gross loss (507,727 t palay irrigated + 297,488 t palay rainfed) minus **28,048 t palay** of typical gains across 10 series in Eastern Visayas and Caraga (21,040 t palay irrigated + 7,008 t palay rainfed).
- **National interval covariance check:** Intervals use exact mixed-model covariances (`w'Sw`) per farm type; summing province intervals directly would be 2.75× too wide. Assuming correlation 1 (worst case) between irrigated and rainfed model errors widens the total 80% CI to **458,915–1,095,418 t palay** (**298,295–712,022 t milled**).

### Annual People-Fed Equivalents (Headline Typical Loss)

| Per-Capita Benchmark (Milled Rice / Year) | Source | People Fed (Point Estimate) | 80% Confidence Interval |
|---|---|---:|---:|
| **109.874 kg milled rice eaten** | PSA 2015–16 Survey of Food Demand | **4.60 million** people/year | **3.17M – 6.02M** |
| **128.43 kg milled rice available** | PSA 2019 Food Available per Capita | **3.93 million** people/year | **2.71M – 5.15M** |

### One-Event Replay Spread (What a Single El Niño Year Can Do)

The headline 80% CI (536k–1.02M t palay) reflects uncertainty in the *long-run typical average*. Replaying all 11 historical El Niños at the 2025-trend harvest shows the much wider spread of a **single event**:

- **Median replayed event:** **657,218 t palay** (**427,192 t milled**).
- **Middle 80% of replayed events:** **304,828–1,259,100 t palay** (**198,138–818,415 t milled**).
- **Full historical replay range:** **113,254 t palay** (**73,615 t milled**) in mild 2006–07 up to **2,706,189 t palay** (**1,759,023 t milled**, **28.7%** loss) in extreme 1997–98.
- **Record-ONI 2015–16 replay (peak ONI 2.59):** **561,276 t palay** (**364,829 t milled**, **5.96%** loss) — illustrating why peak ONI alone does not dictate total harvest damage.

### Unvalidated ONI What-If Scenarios (Sensitivity Only — Did Not Improve Validation)

Scaled from typical losses using the H3 per-ecosystem slopes (−7.60 pp irrigated, −12.85 pp rainfed per +1.0 ONI above the 11-event mean ONI of 1.413). No confidence intervals are attached because ONI scaling lost out-of-sample validation.

| Conventional ONI Scenario | Historical Analogue | Loss % | Palay at Risk (t) | Milled Rice at Risk (t) | People Fed (Eaten / Available) |
|---|---|---:|---:|---:|---:|
| **ONI 2.4** (what-if) | Strength like 1997–98 | 16.7% | 1,574,515 | 1,023,435 | 9.31M / 7.97M |
| **ONI 2.6** (what-if) | Strength like 2015–16 (record) | 18.4% | 1,736,041 | 1,128,427 | 10.27M / 8.79M |
| **ONI 3.0** (extrapolation) | Beyond any past event (max 2.59) | 21.8% | 2,059,092 | 1,338,410 | 12.18M / 10.42M |

- **NOAA CPC index note (Nov 12, 2026 Discussion):** CPC maintains an El Niño Advisory (Niño-3.4 at +2.5 °C, >79% probability of strong-to-very strong El Niño through Jan–Mar 2027, ~60% chance of a record 3-month RONI ≥ +2.5 in OND/NDJ). In Feb 2026 CPC switched official monitoring to **Relative ONI (RONI)**, which subtracts tropical-mean warming and runs ~0.4 °C lower than conventional ONI (e.g., ASO 2026 RONI 2.0 vs. conventional ONI 2.46). Our historical data and scenario labels stay on **conventional ONI (ERSSTv6)** throughout.

### Area vs. Yield Channel Recap

Across all 12 historical El Niño events combined, dry-season palay losses split into **−4.87% area harvested** versus **−2.08% yield per hectare** (−6.85% total). **Area harvested was the larger loss driver in 8 of 11 losing events** (including 1997–98: −20.38% area vs. −11.51% yield; 2023–24: −4.57% area vs. −3.90% yield). Farmers predominantly lose output by leaving dry fields unplanted or failing to harvest — supporting pre-planting seed, water, and credit interventions rather than solely post-harvest relief.

---

## 5. Model Validation & Satellite Confirmation

| Model / Check | Test Setup | Headline Validation Result | Verdict |
|---|---|---|---|
| **Regression (`lm`)** | 2023–24 holdout (117 rows, 68 provinces) | RMSE **23.56 pp** (MAE 17.38) beats own-past mean (26.37 / 18.41), but **loses to predicting 0** (21.92 / 16.09); Spearman ρ = −0.10 | Cannot forecast next-event province losses |
| **2023–24 Top-10 Hit Rate** | Province palay tonnes lost (68 provinces) | `lm` hits **5/10** (r = 0.512, 29.7% of gross loss) vs. own-past baseline 3/10 and chance 1.5/10 — **identical 5/10 and exact same 10 provinces as a size-only guess** (rank r = 0.988 between them). By % loss, `lm` hits **1/10** (r = −0.273). Pre-2023 baseline check: `lm` 5, baseline 2, size-only 6 of 10. | Tonnes hits come purely from province size, not model skill |
| **Pruned Decision Tree (`rpart`)** | High risk = loss ≤ −10%; event-fold CV; 2023–24 holdout | Event-fold CV prunes depth-3 tree to **1 split** ("rainfed = high risk, irrigated = low", xerror 0.882 vs. 1.000). On 2023–24: recall 0.370, balanced accuracy **0.455** (worse than coin flip and own-past baseline 0.534) because 2023–24 flipped irrigated > rainfed (50.0% vs. 40.8%). High risk is not rare (46.5% train, 46.2% test; 27.1% even in neutral years). | Cannot classify next-event province hits |
| **11-Fold LOEO & Forward-Only** | All 11 events (1,267 rows) + 8 forward-only events (923 rows) | `lm` LOEO RMSE **30.48 pp** (MAE 20.85) trails 2-number farm-type mean (**30.12** / 20.43) and province mean (**30.25** / 20.39). Forward-only: `lm` 28.21 vs. farm-type mean 26.91. Tree LOEO balanced accuracy 0.563 vs. province rule 0.631 (beats province rule in 0/11 events). | Confirms 2023–24 was not bad luck; single-event prediction fails across eras |
| **Mixed Model (`lmer` per farm type)** | 11-fold LOEO, forward-only, and split-half reliability | **Best on every metric:** LOEO RMSE **29.24 pp** (MAE 19.64; beats farm-type mean in **10 of 11 events**), forward-only **26.6 pp** (beats farm-type mean in 6/8). Rejects `+ ONI` challenger (LOEO 29.5 vs. 29.2; forward-only 27.9 vs. 26.6). Empirical 80% next-event range covers **77.5%** in LOEO (84.5% forward-only). | Earns its place for **typical-loss estimates** (~1 pp edge), not single-event forecasting |
| **Split-Half Reliability** | 200 random 5/6 event splits (+ early-5 vs. late-6) | Mixed model raises province rank stability over raw means: irrigated **r = 0.421** (vs. 0.319 raw), rainfed **r = 0.460** (vs. 0.429 raw). Early vs. late: irrigated 0.219, rainfed 0.679. | Moderate repeatability justifies **regional headlines + province tiers**, not exact ranks |
| **NOAA STAR VHI Satellite Check** | Rice-masked weekly VHI, 68/69 provinces (never a model input) | Typical loss vs. typical VHI: **r = 0.68** irrigated (0.677), **r = 0.62** rainfed (0.618). Strongest at **regional level** (**r = 0.81** irrigated / **0.62** rainfed; drops to 0.37 / 0.52 within regions). Positive within **11/11 irrigated** (mean r = 0.259, p = 0.001) and **8/11 rainfed** (mean r = 0.218, p = 0.23) events. | Independent satellite proof that PSA dry-season losses reflect real crop drought stress |

- **VHI tier confirmation:** Mean typical VHI anomalies step cleanly across tiers — irrigated: −7.4 (likely high) / −4.7 (uncertain) / −0.9 (likely low); rainfed: −5.3 / −3.9 / −1.6. Every likely-high hotspot aligns with satellite stress except **Lanao del Norte** (VHI rank 36 of 49).

---

## 6. Regional Hotspots & All Priority Top-10 Lists

### Regional Typical Dry-Season Loss Highlights (11 El Niños, Mixed Model)

- **Hardest-hit regions (rainfed typical loss):** SOCCSKSARGEN (**−36.9%**), Northern Mindanao (**−33.3%**), Central Visayas (**−27.5%**), Zamboanga Peninsula (**−26.3%**), Cagayan Valley (**−23.3%**).
- **Hardest-hit regions (irrigated typical loss):** Central Visayas (**−10.9%**), SOCCSKSARGEN (**−10.4%**), Zamboanga Peninsula (**−9.8%**), Western Visayas (**−9.3%**).
- **Lowest-loss / typical-gain regions:** Eastern Visayas (**+7.8%** irrigated, **−1.5%** rainfed) and Caraga (**−0.1%** irrigated, **−7.8%** rainfed).
- **Likely-high province tiers (80% CI entirely below national typical loss):**
  - *Irrigated (4 of 69):* Bohol (−13.0%), Iloilo (−12.6%), South Cotabato (−12.3%), Cotabato (−11.9%).
  - *Rainfed (7 of 49):* Cotabato (−42.0%), Bukidnon (−41.4%), Sultan Kudarat (−40.8%), South Cotabato (−39.0%), Zamboanga del Norte (−34.7%), Lanao del Norte (−34.1%), Bohol (−32.8%).

### Headline Main Top 10 (Composite Equal-Weight Score: `z(tonnes) + z(% loss) + z(poverty)`)

Identical across all ONI scenarios (typical El Niño basis). Redraw shares reflect how often each province lands in the long-run top 10 across 5,000 uncertainty redraws — **not 2027 probabilities**.

| Rank | Province | Palay at Risk (t) | Milled at Risk (t) | Typical % Loss | 2023 Poverty % | Redraw Top-10 Share |
|---:|---|---:|---:|---:|---:|---:|
| 1 | Iloilo | 75,192 | 48,875 | 19.2% | 14.6% | 95% |
| 2 | Zamboanga del Norte | 12,064 | 7,841 | 22.5% | 47.6% | 100% |
| 3 | Maguindanao | 38,689 | 25,148 | 14.7% | 40.0% | 90% |
| 4 | Cotabato | 38,259 | 24,868 | 17.2% | 23.9% | 89% |
| 5 | Zamboanga del Sur | 36,077 | 23,450 | 13.1% | 26.0% | 73% |
| 6 | Bohol | 25,918 | 16,847 | 19.6% | 19.0% | 70% |
| 7 | Sultan Kudarat | 20,139 | 13,091 | 12.8% | 34.3% | 76% |
| 8 | Nueva Ecija | 68,115 | 44,275 | 6.1% | 10.2% | 50% |
| 9 | Masbate | 18,751 | 12,188 | 17.2% | 19.2% | 42% |
| 10 | South Cotabato | 23,945 | 15,564 | 15.7% | 18.4% | 39% |

- **Close contenders (Ranks 11–14, top-10 in ≥ 25% of redraws):**
  - **#11 Cagayan** (43% top-10 share): 58,423 t palay / 37,975 t milled, 9.2% loss, 8.2% poverty.
  - **#12 Isabela** (40% top-10 share): 53,910 t palay / 35,041 t milled, 7.1% loss, 11.7% poverty.
  - **#13 Bukidnon** (30% top-10 share): 20,758 t palay / 13,493 t milled, 9.3% loss, 27.0% poverty.
  - **#14 Negros Occidental** (26% top-10 share): 13,420 t palay / 8,723 t milled, 11.1% loss, 28.2% poverty.

### All Three Alternate Top-10 Lists (Typical El Niño Basis)

**Alternate A — By Tonnes at Risk (Palay & Milled)**

| Rank | Province | Palay at Risk (t) | Milled at Risk (t) | Typical % Loss | 2023 Poverty % |
|---:|---|---:|---:|---:|---:|
| 1 | Iloilo | 75,192 | 48,875 | 19.2% | 14.6% |
| 2 | Nueva Ecija | 68,115 | 44,275 | 6.1% | 10.2% |
| 3 | Cagayan | 58,423 | 37,975 | 9.2% | 8.2% |
| 4 | Isabela | 53,910 | 35,041 | 7.1% | 11.7% |
| 5 | Maguindanao | 38,689 | 25,148 | 14.7% | 40.0% |
| 6 | Cotabato | 38,259 | 24,868 | 17.2% | 23.9% |
| 7 | Zamboanga del Sur | 36,077 | 23,450 | 13.1% | 26.0% |
| 8 | Pangasinan | 30,434 | 19,782 | 7.8% | 16.1% |
| 9 | Bohol | 25,918 | 16,847 | 19.6% | 19.0% |
| 10 | South Cotabato | 23,945 | 15,564 | 15.7% | 18.4% |

**Alternate B — By Typical Percentage Loss**

| Rank | Province | Typical % Loss | Palay at Risk (t) | Milled at Risk (t) | 2023 Poverty % |
|---:|---|---:|---:|---:|---:|
| 1 | Zamboanga del Norte | 22.5% | 12,064 | 7,841 | 47.6% |
| 2 | Bohol | 19.6% | 25,918 | 16,847 | 19.0% |
| 3 | Iloilo | 19.2% | 75,192 | 48,875 | 14.6% |
| 4 | Masbate | 17.2% | 18,751 | 12,188 | 19.2% |
| 5 | Cotabato | 17.2% | 38,259 | 24,868 | 23.9% |
| 6 | South Cotabato | 15.7% | 23,945 | 15,564 | 18.4% |
| 7 | Maguindanao | 14.7% | 38,689 | 25,148 | 40.0% |
| 8 | Zamboanga del Sur | 13.1% | 36,077 | 23,450 | 26.0% |
| 9 | Sultan Kudarat | 12.8% | 20,139 | 13,091 | 34.3% |
| 10 | Antique | 12.1% | 9,508 | 6,180 | 18.9% |

**Alternate C — By Tonnes at Risk × Poverty Share**

| Rank | Province | Palay at Risk (t) | Milled at Risk (t) | 2023 Poverty % | Typical % Loss |
|---:|---|---:|---:|---:|---:|
| 1 | Maguindanao | 38,689 | 25,148 | 40.0% | 14.7% |
| 2 | Iloilo | 75,192 | 48,875 | 14.6% | 19.2% |
| 3 | Zamboanga del Sur | 36,077 | 23,450 | 26.0% | 13.1% |
| 4 | Cotabato | 38,259 | 24,868 | 23.9% | 17.2% |
| 5 | Nueva Ecija | 68,115 | 44,275 | 10.2% | 6.1% |
| 6 | Sultan Kudarat | 20,139 | 13,091 | 34.3% | 12.8% |
| 7 | Isabela | 53,910 | 35,041 | 11.7% | 7.1% |
| 8 | Zamboanga del Norte | 12,064 | 7,841 | 47.6% | 22.5% |
| 9 | Bukidnon | 20,758 | 13,493 | 27.0% | 9.3% |
| 10 | Bohol | 25,918 | 16,847 | 19.0% | 19.6% |

### 2023–24 Actual Top 10 by Dry-Season Tonnes Lost (Retrospective Benchmark)

These 10 provinces accounted for **52.4%** of the **867,463 t palay** gross loss in 2023–24 (55 provinces lost; 13 gained +96,669 t palay, led by Maguindanao +46,432 t palay; national net loss −770,794 t palay / −501,016 t milled). Notice how single-event winners (Leyte, Mindoro, Kalinga-Apayao) differ sharply from long-run typical hotspots.

| Rank | Province | Actual Palay Lost (t) | Actual Milled Lost (t) | Actual % Loss |
|---:|---|---:|---:|---:|
| 1 | Leyte | −67,957 | −44,172 | −23.1% |
| 2 | Occidental Mindoro | −58,740 | −38,181 | −42.9% |
| 3 | Cagayan | −56,941 | −37,012 | −9.1% |
| 4 | Oriental Mindoro | −48,319 | −31,407 | −22.6% |
| 5 | Camarines Sur | −39,952 | −25,969 | −11.6% |
| 6 | Nueva Ecija | −39,062 | −25,390 | −3.6% |
| 7 | Pampanga | −37,406 | −24,314 | −15.1% |
| 8 | Masbate | −37,219 | −24,192 | −35.1% |
| 9 | Kalinga-Apayao | −34,434 | −22,382 | −29.5% |
| 10 | Pangasinan | −34,393 | −22,356 | −9.0% |

### Robust List (9 Provinces in ≥ 3 of 4 Lists): Firm Core vs. Margin

| Province | Region | Lists (of 4) | Robust Share (5k Draws) | Main Top-10 Share | Priority Tier |
|---|---|---:|---:|---:|---|
| Iloilo | Western Visayas | 4 | 95% | 95% | **Firm Core** |
| Cotabato | SOCCSKSARGEN | 4 | 89% | 89% | **Firm Core** |
| Maguindanao | BARMM | 4 | 80% | 90% | **Firm Core** |
| Zamboanga del Sur | Zamboanga Peninsula | 4 | 73% | 73% | **Firm Core** |
| Zamboanga del Norte | Zamboanga Peninsula | 3 | 68% | 100% | **Firm Core** |
| Bohol | Central Visayas | 4 | 60% | 70% | **Firm Core** |
| Sultan Kudarat | SOCCSKSARGEN | 3 | 38% | 76% | **Main Core (score ≥ 2.5) / Robust Margin** |
| Nueva Ecija | Central Luzon | 3 | 50% | 50% | **Margin (size-driven)** |
| South Cotabato | SOCCSKSARGEN | 3 | 37% | 39% | **Margin** |

- **Firm Core (6–7 provinces) vs. Margin:** The first **6 provinces** (Iloilo, Cotabato, Maguindanao, Zamboanga del Sur, Zamboanga del Norte, Bohol) hold firm in **60%–95%** of redraws on the multi-list robust rule. Adding **Sultan Kudarat** (rank #7, main score ≥ 2.5, 76% main top-10 share) gives the **7-province Main Firm Core** mapped in `5.5b` and Story Chart 7. Ranks 8–10 (Nueva Ecija, Masbate, South Cotabato) frequently trade places with ranks 11–14 (Cagayan, Isabela, Bukidnon, Negros Occidental); notably, **Isabela** (40% robust share) is outside the point-estimate robust list yet as likely to belong under redraws as Sultan Kudarat or South Cotabato.
- **Nueva Ecija size-vs.-severity insight:** Nueva Ecija ranks #8 main and #2 in tonnes at risk (**68,115 t palay / 44,275 t milled**) purely because of its giant dry-season harvest (1,123,125 t palay). It ranks 44th of 69 in % loss (6.1%) and 51st in poverty (10.2%), placing it in the "large, milder" quadrant — a national supply and irrigation-water watchpoint rather than an emergency farm-relief priority.
- **Rank-sum sensitivity:** Because tonnes at risk is right-skewed (skewness 2.03) and % loss enters the z-sum score twice (accounting for 38.6% of score variance vs. 35.9% tonnes and 25.5% poverty), a rank-sum check was tested. It keeps **9 of 10** main provinces; the only swap is **Negros Occidental replacing Nueva Ecija**.
- **ONI 2.6 what-if sensitivity (unvalidated):** Keeps **9 of 10** on the main list (Cagayan replaces South Cotabato; Nueva Ecija rises to #5), 10/10 on % loss, and 8/10 on tonnes and tonnes × poverty. The robust list shrinks to 6 (**Iloilo, Maguindanao, Cotabato, Zamboanga del Sur, Nueva Ecija, Sultan Kudarat**) as uniform ONI scaling boosts tonnes fastest in giant producers, crowding out smaller high-loss provinces (Zamboanga del Norte, Bohol, South Cotabato).

---

## 7. Real-World Aid Context & Mandatory Guardrails

### Synthesis of Real-World El Niño Aid Evidence (1997–2026)

*Reminder for the Documentation Team: Figures in `RESEARCH.md → Part 2` (historical El Niño aid records, 1997–2026) were not independently spot-checked; verify any peso total, recipient count, or date against its inline primary source link before citing in Sections 1 or 6 of the paper.*

- **Aid reached hotspots, but coverage was partial and often late:** Public records confirm payouts reached core hotspots across 2015–16, 2019, and 2023–24 (e.g., March 2019 PCIC checks in Bukidnon, 2024 RFFA payouts in Cotabato and Sultan Kudarat, and drought relief in Iloilo, Bohol, and Lanao del Norte). Yet Iloilo's ₱50M presidential grant cap in 2024 could cover under 46% of its >11,000 reported affected farmers and fisherfolk; the deadly April 2016 Kidapawan dispersal occurred more than two months after North Cotabato's calamity declaration; and several 2024 cash payouts were documented as late as October 2024–February 2025.
- **Current targeting is reactive and rule-bound, not formulaic:** Allocation relies on post-onset damage validation, registry eligibility (RSBSA ≤ 2 ha for RFFA), and flat provincial caps (up to ₱50M under PAFFF), with no published national formula combining historical rice loss, poverty, and drought outlook.
- **Pre-positioning works where reactive hardware stalls:** Forecast-based early action (e.g., the 2019 FAO pilot in Pigcawayan, and DA Region XII's 2026 seed buffer pre-positioning prioritizing Sultan Kudarat and Cotabato) avoids peak-drought bottlenecks, whereas drought-reactive solar pumps without water sources or post-onset cloud seeding face physical limits.
- **Low-typical-loss regions still suffer single-event shocks:** Eastern Visayas and Caraga logged real drought losses and major transfers in specific events (e.g., 2019 PCIC payouts in Leyte and Agusan del Sur; ₱50M presidential grant to Agusan del Sur in 2024; early aid in Eastern Samar in Nov 2026), reinforcing that low typical risk never equals immunity.
- **Active 2026–27 context & evidence gap:** Following PAGASA's Nov 4, 2026 confirmation of a very strong El Niño, DA proposed a ₱61.99B action plan (₱6.2B UPLIFT released), Senate deliberations earmarked ₱3.74B for drought-resilient seeds, and Bohol declared a state of calamity on Nov 17 (₱345M rice damage reported). Across all episodes, no unified public ledger links validated palay losses by farm type (irrigated vs. rainfed) to final farmer-level disbursements.
- **Climatological & agronomic enrichment (`RESEARCH.md → Part 1`):** Independent climate and agency records corroborate our findings—Lyon et al. (2006) explains the Oct–Dec rainfall reversal behind our Q1–Q2 lag; NIA's documented area cuts (e.g., Western Visayas 2026–27, Magat 2024) mirror our area-driven loss channel; early-2024 Pantabangan/Angat/Magat lows align with 2023–24's irrigated flip; and 6 of our 7 firm-core provinces already appear on PAGASA's Nov 2026 dry-spell/drought list (with Bohol declaring calamity Nov 17).

### Seven Non-Negotiable Guardrails (Must Appear in Paper & Slides)

1. **Unranked provinces are not safe:** Basilan, Batanes, Sulu, and Tawi-Tawi are excluded because they have no kept dry-season palay series (below the 500 t palay quarterly floor or Q3-only), not because they face zero risk (Tawi-Tawi poverty is 41.8%, Basilan 38.8%).
2. **Typical hotspots are not 2027 odds:** Priority lists and 5,000-draw shares describe uncertainty in *long-run typical* vulnerability, not the probability of being hit in 2027. Replaying past events, even firm-core Cotabato made a single event's main top 10 in only 4 of 11 events. Always present a **6–7 province firm core plus a margin**, never a hard top 10.
3. **Low typical loss does not mean safe in 2026–27 (Eastern Seaboard tension):** CARE Philippines' Oct–Nov 2026 analysis of PAGASA forecasts puts the Type II eastern seaboard (Samar, Leyte, Bicol, Caraga) in drought *first and longest* (4.1 forecast drought months), even though those provinces historically lose little or gain on average. Raise this proactively: our map is a historical pre-positioning baseline that must always be paired with live PAGASA/NIA monitoring.
4. **PSA poverty caution:** Poverty is 2023 general income poverty, and PSA cautions against ranking provinces by survey point estimates alone. Poverty is only one of three equal parts in the main score, and two of the four robust-list inputs (tonnes and % loss) exclude poverty completely.
5. **Typhoons and the wet-shock check:** Typhoons are not in the dataset. The defense combines the drought fingerprint (dry-season timing, rainfall deficit, rainfed worse than irrigated, ONI slope) with the `wet_shock` (`rain_z ≥ 2`) check: removing wet-shock quarters leaves H1 (−6.31 → −6.32 pp), H3 (−9.64 → −9.61 pp), and H4 (−5.05 → −5.08 pp) virtually unchanged, and only 5 of 2,916 El Niño dry-season rows are wet shocks.
6. **1987–88 flat-edge baseline sensitivity:** Because no Q1 or Q2 quarter was neutral before 1990, 1987–89 expected harvests rest on a flat edge, producing artificial +150% to +600% rainfed "gains" in Mindanao. Phase 6 and event-level Phase 5 outputs exclude 1987–88 (11 events), while H1 keeps all 39 years as the cautious main row and prints without-1987–89 alongside. Adding 1987–88 back turns 10 of 11 likely-high province tiers uncertain — this sensitivity must be disclosed openly.
7. **Conventional ONI vs. NOAA RONI:** All project series and 2.4 / 2.6 / 3.0 what-if labels use **conventional ONI (ERSSTv6)**. NOAA CPC switched official monitoring to **RONI** in Feb 2026 (running ~0.4 °C lower: ASO 2026 RONI 2.0 vs. ONI 2.46). Never compare RONI outlooks directly against conventional ONI scenario cutoffs.

---

## 8. Complete Figure Index (Task 8.3 — All 26 Verified PNGs)

All 26 PNG files in `output/figures/` were verified present and non-empty on 2026-12-01 (12 Section 5 technical figures + 14 Storytelling figures).

### Section 5 Technical Analysis Figures (12 PNGs)

| # | Filename | Paper Section | Concise Caption & Key Takeaway |
|---:|---|---|---|
| 1 | `5.1a_national_output.png` | 5.1 EDA | Quarterly national palay output (1987–2025) with El Niño harvest quarters shaded orange; shows long-term doubling and dry-season dips. |
| 2 | `5.1b_before_during_after.png` | 5.1 EDA | National palay % deviation before (+0.6% median), during (−5.1%), and after (−3.0%) each El Niño; 11 of 12 events fell below expected during the event. |
| 3 | `5.1c_irrigated_vs_rainfed.png` | 5.1 EDA | Pooled El Niño harvest % deviation by ecosystem: irrigated −4.76% vs. rainfed −9.01%. |
| 4 | `5.2a_flag_counts.png` | 5.2 Z-Scores & Tests | Share of province-quarter-ecosystem records flagged at `z ≤ −2` by ENSO phase: El Niño 5.79% vs. fair held-out neutral baseline 1.74% (3.32× higher; La Niña 2.48%). |
| 5 | `5.2b_raw_average_loss_map.png` | 5.2 Z-Scores & Tests | Raw average dry-season palay % loss across 11 El Niños by province (5 even bands), labeling the 10 deepest shortfalls (led by Zamboanga del Norte −28.1%, Bohol −27.8%, Iloilo −24.7%). |
| 6 | `5.2c_h1_paired_differences.png` | 5.2 Z-Scores & Tests | H1 paired differences (El Niño minus neutral) with 95% CIs across the main test (−6.31 pp) and 7 sensitivity checks (wet-shock, tonne-weighted, without 1987–89, dry season, held-out neutral). |
| 7 | `5.2d_h2_rainfed_vs_irrigated.png` | 5.2 Z-Scores & Tests | H2 scatter comparing mean irrigated vs. rainfed dry-season loss across 49 paired provinces (11 events): rainfed lost more in 42 of 49 provinces (−12.15 pp mean gap). |
| 8 | `5.2e_h1_permutation.png` | 5.2 Z-Scores & Tests | H1 year-block permutation distribution (10,000 shuffles) with observed −6.31 pp marked (`p = 0.028` one-sided, `0.069` two-sided; `0.0004` without 1987–89). |
| 9 | `5.3a_predicted_vs_actual_2023-24.png` | 5.3 Regression | Predicted vs. actual 2023–24 dry-season % loss by province-ecosystem; regression (RMSE 23.6) beats own-past mean (26.4) but loses to predicting zero (21.9). |
| 10 | `5.4a_decision_tree.png` | 5.4 Decision Tree | Depth-3 classification tree (`loss ≤ −10%`) with event-fold CV pruned branches greyed out; only the first split ("rainfed = high, irrigated = low") survives pruning. |
| 11 | `5.5a_priority_quadrant.png` | 5.5 Priority & Forecast | Typical 2027 dry-season palay at risk (log scale) vs. % loss at median lines (5,165 t palay; 7.25%), colored by poverty, with 4 typical-gain provinces in a separate strip and illustrative aid types; 9 of top 10 sit in "large and severe" while Nueva Ecija (#8) sits in "large, milder". |
| 12 | `5.5b_priority_map.png` | 5.5 Priority & Forecast | Province priority map shaded by main z-sum score (5 bands, 4 unranked grey); darkest band isolates the 7-province firm core with 5,000-draw top-10 shares ("not 2027 odds"). |

### Storytelling Figures (14 PNGs — Paper & Slide Pairs)

| # | Filename | Paper / Slide Use | Concise Caption & Key Takeaway |
|---:|---|---|---|
| 13 | `story1_rice_clock_paper.png` | Sec. 1 / Paper | Donut chart of quarterly palay shares (2016–2025): 44.5% harvested Jan–Jun during the El Niño dry season. |
| 14 | `story1_rice_clock_slide.png` | Slide Deck — Ch. 1 | 16:9 slide version of Ch. 1 Rice Clock with headline and color-coded subtitle. |
| 15 | `story2_loss_map_paper.png` | Sec. 5.5 / Paper | Choropleth of typical El Niño dry-season % loss highlighting Mindanao, Panay, and Bohol vs. Eastern Visayas gains. |
| 16 | `story2_loss_map_slide.png` | Slide Deck — Ch. 2 | 16:9 slide version of Ch. 2 Typical Loss Map with headline callout. |
| 17 | `story3_rain_vs_loss_paper.png` | Sec. 5.1 / Paper | Dry-season rainfall deficit vs. national palay % loss across 11 El Niños (`r = 0.72`; `0.55` without 1997–98), calling out 2015–16's small loss. |
| 18 | `story3_rain_vs_loss_slide.png` | Slide Deck — Ch. 3 | 16:9 slide version of Ch. 3 Rain Deficit vs. Loss with headline callout. |
| 19 | `story4_dumbbell_paper.png` | Sec. 5.1 / Paper | Dumbbell chart of normal vs. El Niño dry-season palay harvest across the 12 largest provincial shortfalls (Iloilo −66,100 t palay / −25%). |
| 20 | `story4_dumbbell_slide.png` | Slide Deck — Ch. 4 | 16:9 slide version of Ch. 4 Tonnes Shortfall Dumbbell with headline callout. |
| 21 | `story5_irrigation_shield_paper.png` | Sec. 5.2–5.3 / Paper | National dry-season % loss vs. peak ONI by ecosystem; rainfed loses more in 9 of 11 events nationally (H4 widening noted as non-significant). |
| 22 | `story5_irrigation_shield_slide.png` | Slide Deck — Ch. 5 | 16:9 slide version of Ch. 5 Irrigation Shield with colored farm-type headline. |
| 23 | `story6_predicted_vs_actual_paper.png` | Sec. 5.3 / Paper | Equal-axis predicted vs. actual 2023–24 % loss scatter (`ρ = −0.10`), visually proving the model could not rank single-event victims. |
| 24 | `story6_predicted_vs_actual_slide.png` | Slide Deck — Ch. 6 | 16:9 slide version of Ch. 6 Honest Pivot scatter with headline callout. |
| 25 | `story7_priority_quadrant_paper.png` | Sec. 5.5–6 / Paper | Streamlined priority quadrant naming the 7 firm-core provinces (4 typical-gain provinces noted at bottom). |
| 26 | `story7_priority_quadrant_slide.png` | Slide Deck — Ch. 7 | 16:9 slide version of Ch. 7 Priority Quadrant naming the 7 stand-out provinces for 2026–27. |

---

## 9. Presentation Study Sheet: Top 11 Panel Questions & Crisp Answers

1. **Reproducibility:** *"How would someone else reproduce your entire analysis?"*
   Install R 4.6 and run `R/run_all.R` from the project root. Script `00` installs and logs all package versions, raw sources stay frozen and unmodified in `data/raw/`, and every script runs automated `stopifnot()` checks to regenerate every CSV and all 26 PNGs byte for byte.

2. **Pseudo-replication:** *"Your linear regression gave `p = 2e-11` for El Niño strength — why report `p = 0.025` instead?"*
   Every province in the same El Niño shares a single peak ONI value, so 1,267 rows carry only 11 independent strength observations. A standard `lm` treats every row as fresh evidence and massively inflates confidence, whereas our mixed model (`lmerTest`) counts events honestly (`df = 9`, `p = 0.025`).

3. **1-split decision tree:** *"Your pruned decision tree only has one split — isn't that too simple?"*
   We grew the tree to depth 3 and let leave-one-event-out cross-validation decide which branches generalized to unseen El Niños. Every split beyond "rainfed = high risk, irrigated = low risk" raised out-of-sample error, and an honest 1-split tree beats a deeper tree that overfits past events.

4. **5/10 hit rate vs. size-only:** *"5 out of 10 in 2023–24 beats 1.5 by chance — why don't you count that as forecast skill?"*
   Because harvest size varies 1,159× across provinces while predicted loss % varies only ~2×, any tonnes ranking is dominated by big producers. Simply picking the 10 largest rice-growing provinces gets the exact same 5 of 10 hits (10/10 overlap, rank `r = 0.988`), proving the model adds nothing beyond size.

5. **Identical headline across ONI scenarios:** *"Why is your 2027 headline loss identical for ONI 2.4, 2.6, and 3.0?"*
   Adding peak ONI to the mixed model actually made out-of-sample validation worse (LOEO RMSE 29.5 vs. 29.2; forward-only 27.9 vs. 26.6), because record-ONI 2015–16 lost only 6% while 1997–98 lost 29%. Under our project rule that complexity must earn its place in validation, the headline stays the validated typical loss (777,167 t palay / 505,158 t milled), while ONI-scaled numbers appear strictly as labeled unvalidated what-ifs.

6. **Excluding 1987–88:** *"Why did you drop the 1987–88 El Niño from Phase 6 and H2?"*
   No dry-season quarter was neutral before 1990, so 1987–88's expected harvest is a flat line copied backward from 1990, producing impossible +400% to +600% rainfed "gains" in Mindanao (and 1987–88 also has no prior 3-year irrigated-share baseline). We exclude it from event-level models and H2, keep it in H1 as the conservative main row, and print sensitivities with it included so nothing is hidden.

7. **1.74% neutral z-score baseline:** *"Why compare El Niño's 5.79% flag rate against 1.74% instead of the 0.74% stored neutral rate?"*
   Each series' expected-harvest trend was fitted directly to neutral years, so neutral observations sit artificially close to the trend line and look calmer than they are. Re-estimating each neutral year out-of-sample (leave-one-year-out) puts neutral quarters on the same footing as El Niño quarters, yielding the fair 1.74% baseline (3.32× lower than El Niño's 5.79%).

8. **Nueva Ecija in the top 10:** *"Why is Nueva Ecija in your top 10 if its farms only lose 6.1% and its poverty is low (10.2%)?"*
   Nueva Ecija grows over 1.12 million t of dry-season palay, so even a mild 6.1% loss equals 68,115 t palay (44,275 t milled) — the second-largest volume loss in the country. Our quadrant chart explicitly separates it into the "large, milder" corner where national supply monitoring and irrigation management fit better than emergency farmer relief, and our rank-sum check shows it is the sole province that drops out when volume skew is removed.

9. **VHI satellite check:** *"How do you know PSA's reported losses are real drought impacts and not reporting artifacts?"*
   We checked our typical-loss map against NOAA STAR's independent, rice-masked Vegetation Health Index (VHI), which measures crop stress directly from space with zero PSA input. Typical province losses correlate strongly with satellite stress (`r = 0.68` irrigated, `0.62` rainfed; regional `r = 0.81` / `0.62`), and within individual El Niños provinces with lower VHI lost more in 11 of 11 irrigated events.

10. **Typhoons and wet shocks:** *"Typhoons aren't in your data — how do you know wet storms didn't drive your El Niño results?"*
    El Niño's damage shows a clear drought fingerprint (concentrated in the Jan–Jun dry season, tracking rain deficits, hitting rainfed farms 12 pp harder than irrigated farms). As a direct test, we flagged unusually wet quarters (`rain_z ≥ 2`) and reran our tests without them: only 5 of 2,916 El Niño dry-season rows were wet shocks, and H1 (−6.31 → −6.32 pp), H3 (−9.64 → −9.61 pp), and H4 (−5.05 → −5.08 pp) barely budged.

11. **Eastern Seaboard 2026–27 tension:** *"PAGASA-based 2026–27 drought outlooks put Eastern Visayas and Caraga in drought first and longest, yet your map says they lose least — isn't that a contradiction?"*
    Both can be true at the same time: our map estimates each province's *historical typical* loss across 11 past El Niños (where Type II eastern provinces had Dec–Feb Amihan rain buffers), not a forecast for 2027. Low typical loss never means a province is safe in a specific season—which is why our priority core is a pre-positioning baseline that must always be paired with live PAGASA and NIA monitoring.
