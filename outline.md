# Tuyot: Complete Paper Outline and Documentation Handoff Guide

**Course:** Introduction to Data Science — Chapter 7 Final Term Project  
**Presentation Date:** Thursday, December 3, 2026  
**Project Title:** *Tuyot: Estimating Typical El Niño Dry-Season Rice Losses and 2026–27 Aid Priorities Across Philippine Provinces (1987–2025)*

> **How to use this file:** This outline is formatted in clean Markdown for direct import into Google Docs (**File → Open / Import** or paste from Markdown). It maps every required section of the Chapter 7 paper, states the **Story Beat**, lists **What to Write** with verified numbers, points to the exact **Source File & Section** inside our **5-file handoff set**, names every **Figure / Screenshot** in `output/figures/`, and flags **Guardrails** so nothing is misstated.

---

## 0. Handoff Quick-Start & Storytelling Map

### Your 5-File Handoff Set (Everything You Need)

| File | Role in the Handoff | Feeds Paper Section(s) |
|---|---|---|
| `outline.md` *(this file)* | Section-by-section paper blueprint with exact source and figure pointers | Entire Paper + Slide Deck |
| `findings.md` | Single source of truth for results, H1–H4 verdicts, all Top-10 lists, 26-figure index, and 11-question Panel Q&A study sheet | Abstract, Sections 5 & 6, Presentation Defense |
| `PIPELINE.md` | Clean Dataset Summary, 5-step OSEMN walkthrough, key data-cleaning fixes, and full Data Dictionaries (`layer1.csv`, `layer2.csv`) | Section 2, Appendix A & B |
| `MODEL.md` | Clean Model Card, 9 Judgment Calls, statistical tests, validation summary, VHI satellite check, and 2027 exposure/priority methodology | Section 4, Section 5 |
| `RESEARCH.md` | Unified external research: **Part 1** (verified climate science, agronomic mechanisms, Oct–Nov 2026 live updates, APA 7 citations) and **Part 2** (historical El Niño aid records 1997–2026 — *verify figures against inline links before citing*) | Sections 1, 3, 5, 6, References |

### The 7-Chapter Storytelling Arc (Paper & Slides)

Keep the paper and Thursday presentation moving through one clear narrative arc—**Stakes → Geography → Mechanism → Volume → Protection → Honest Validation → Action**:

| Ch. | Story Takeaway | Headline Number (Unit) | Paper Figure (`output/figures/`) | Slide Figure (`output/figures/`) | Paper Section |
|---:|---|---|---|---|---|
| 1 | Nearly half of annual rice is harvested in the dry months El Niño hits | **44.5%** of annual palay in Q1–Q2 (2016–2025) | `story1_rice_clock_paper.png` | `story1_rice_clock_slide.png` | Section 1.1 |
| 2 | El Niño cuts deepest in Mindanao, Panay, and Bohol | **22.5%** typical loss in Zamboanga del Norte (highest) | `story2_loss_map_paper.png` | `story2_loss_map_slide.png` | Section 5.5 |
| 3 | Drier dry seasons tended to bring bigger national harvest losses | **r = 0.72** across 11 El Niños (`0.55` without 1997–98) | `story3_rain_vs_loss_paper.png` | `story3_rain_vs_loss_slide.png` | Section 5.1 |
| 4 | An average El Niño took 66,100 t of palay from Iloilo alone | **66,100 t palay** (**42,965 t milled**, −25%) average in Iloilo | `story4_dumbbell_paper.png` | `story4_dumbbell_slide.png` | Section 5.1 |
| 5 | Irrigation shielded farms in most historical El Niños | **9 of 11** events nationally (**10 of 11** matched provinces) | `story5_irrigation_shield_paper.png` | `story5_irrigation_shield_slide.png` | Section 5.2 |
| 6 | Predictive models could not pick next year's hardest-hit province | **ρ = −0.10** on 2023–24; RMSE `23.6` vs. `21.9` (predict 0) | `story6_predicted_vs_actual_paper.png` | `story6_predicted_vs_actual_slide.png` | Section 5.3 |
| 7 | Seven provinces stand out for pre-positioned help in 2026–27 | **7 firm-core provinces** (score ≥ 2.5; 70%–100% redraws) | `story7_priority_quadrant_paper.png` | `story7_priority_quadrant_slide.png` | Section 5.5 / 6.2 |

### Global Writing Rules (Apply Across Every Section)

- **Terminology:** Write **"very strong El Niño"**, never "super El Niño" unless directly quoted and attributed to media or DA.
- **Units:** Label every rice weight explicitly as **palay** (unmilled, PSA default) or **milled rice** (`palay × 0.65`).
- **Causality:** For H3 and rainfall links, write **"associated with"** or **"tended to"**, never "causes".
- **Forecast Discipline:** Present **typical El Niño loss with 80% intervals** and **Firm Core + Margin tiers**—never claim to forecast which specific province will be hit hardest in 2027, and never call 5,000-draw shares "2027 odds".
- **ONI Scale:** State clearly that all historical and scenario values use **conventional ONI (ERSSTv6)**, while NOAA CPC's 2026 advisories use **RONI** (~0.4 °C lower).

---

## Front Matter

### Title Page
- **What to Include:** Full project title (*Tuyot*), group members and roles (Dev Team & Documentation Team), course (*Introduction to Data Science — Chapter 7 Final Term Project*), instructor name, and submission/presentation date (December 3, 2026).

### Abstract (150–200 Words — Write Last)
- **Story Beat:** Give a reader the entire problem, method, honest pivot, headline 2027 risk, and priority takeaway in one tight paragraph.
- **What to Write (IMRaD proportions):**
  - *Problem (~25%):* 44.5% of Philippine palay is harvested in the Jan–Jun dry season that El Niño dries out; a very strong El Niño is underway for 2026–27 and aid is limited.
  - *Data & Methods (~25%):* 39 years of PSA provincial palay data (1987–2025, 73 parent provinces, 480 series keeping 99.86% of output) joined with conventional ONI, CHIRPS rainfall, 2023 poverty, and an independent NOAA STAR VHI satellite check; tested with z-scores, paired t-tests, permutation testing, linear regression, pruned decision tree, and per-farm-type hierarchical mixed models.
  - *Results (~35%):* El Niño lowers harvests (−6.31 pp, `p = 7.77e-6`), hits rainfed farms ~12 pp harder than irrigated farms (`p = 2.4e-7`), and operates mainly through unharvested area (8 of 11 losing events). Honest out-of-sample tests show regression and trees cannot forecast single-event province winners, so partial-pooling mixed models estimate typical losses (confirmed by VHI, regional `r = 0.81`). Typical 2027 Q1–Q2 risk: **777,167 t palay** (80% CI: 536k–1.02M t) = **505,158 t milled rice** (feeds **3.93M–4.60M** people/year).
  - *Implications (~15%):* Uncertainty-aware ranking isolates a **6–7 province firm core** (Iloilo, Zamboanga del Norte, Maguindanao, Cotabato, Zamboanga del Sur, Bohol, Sultan Kudarat) for pre-positioned planting and relief support, paired with live 2026–27 monitoring.
- **Where to Get It:** `findings.md → Section 1 (Executive Summary)`.
- **Guardrails:** Frame the study around **"typical El Niño loss with uncertainty"**—never claim to "predict which provinces will be hit hardest in 2027."

### Table of Contents
- Auto-generated in Google Docs (**Insert → Table of Contents**) from Heading 1–3 styles.

---

## Section 1. Problem Area *(Chapter 7 Brief #1)*

### 1.1 Background and Seasonal Stakes *(Story Chapter 1)*
- **Story Beat:** Show *why* a Pacific warming event in late 2026 threatens Philippine food security in March–June 2027.
- **What to Write:**
  - Nearly half of Philippine rice—**44.5% of annual palay** (23.4% Q1 + 21.2% Q2, 2016–2025)—is harvested in the dry-season window El Niño hits.
  - Explain the physical timing: El Niño rainfall reverses from wetter in Jul–Sep to drier in Oct–Dec (Lyon et al., 2006), so peak Pacific warmth in Nov–Jan lands as dry-season crop damage in Q1–Q2 (Mar–Jun).
  - Current 2026–27 stakes: PAGASA confirmed a **very strong El Niño** on Nov 4, 2026 (persisting into 1H 2027; peak impact Mar–Jun 2027); NOAA CPC's Nov 12, 2026 Advisory gives >79% probability through Jan–Mar 2027; DA reported ₱8.57B all-crop farm damage by Oct 21, 2026 and Q3 2026 palay down ~18% (with costs/flooding sharing blame and the main El Niño hit expected in 1H 2027); DA proposed a ₱61.99B action plan and Bohol declared a state of calamity on Nov 17, 2026.
  - Briefly contrast with 2023–24 reported agricultural damages (verify exact DA/NDRRMC figure against inline primary links in `RESEARCH.md → Part 2 (2.2–2.3)`).
- **Where to Get It:** `findings.md → Section 2 (Ch. 1) & Section 4 (NOAA note)`, `MODEL.md → Section 7 (Live NOAA Climate Check)`, `RESEARCH.md → Part 1 (1.1 How El Niño cuts Philippine rain & 1.3 Live 2026–27 Conditions)` and `RESEARCH.md → Part 2 (2.4 2026–27 Aid & Budget Announcements)`.
- **Figures / Screenshots:** `output/figures/story1_rice_clock_paper.png` *(slide: `story1_rice_clock_slide.png`)*.
- **Guardrails:** Say "very strong El Niño" (not "super"). Do not blame Q3 2026's 18% dip solely on El Niño (DA attributes part to costs and Habagat flooding).

### 1.2 Problem Statement and Gap in Existing Tools
- **Story Beat:** Establish why national headlines and drought maps aren't enough—limited aid must be pre-positioned *before* dry-season planting.
- **What to Write:**
  - El Niño hits Philippine provinces unevenly across climate types and irrigation systems.
  - Existing tools (PAGASA drought outlooks, DA priority lists) track meteorological drought or broad crop exposure, but no public formula combines 39 years of provincial rice loss, uncertainty, and poverty into a ranked priority list.
  - Historical aid records show assistance reached hotspots in past events, but flat caps (e.g., ₱50M presidential grants covering <46% of Iloilo's affected farmers in 2024) and slow post-onset payouts (delays up to Oct 2024–Feb 2025; the 2016 Kidapawan gap) make pre-positioning critical.
- **Where to Get It:** `RESEARCH.md → Part 2 (2.1 Bottom Line, 2.2 Case Highlights & 2.3 Systemic Takeaways)`, `findings.md → Section 7 (Aid Context)`.
- **Guardrails:** Verify every peso/recipient count from `RESEARCH.md → Part 2` against its inline link before final submission.

### 1.3 Research Question, Objectives, and Scope
- **Story Beat:** State the exact, scientifically honest question this study answers.
- **What to Write:**
  - **Main Research Question:** *"Which provinces and regions typically lose the most rice when El Niño hits, and where should help go first in 2026–27?"*
  - **Scope:** Philippine rice (**palay**, split into irrigated and rainfed), **1987–2025** (39 calendar years, 156 quarters; 2026 excluded as incomplete), harmonized to **73 parent provinces** on 1987 boundaries (NCR excluded for having no palay data), covering **12 historical El Niño events** (11 used in event-level models).
- **Where to Get It:** `PIPELINE.md → Section 2 (Scope & Coverage)`, `MODEL.md → Section 2 (Model Card)`.

### 1.4 Stakeholders (Who Benefits)
- **Story Beat:** Connect the analysis to the real institutions making 2026–27 decisions.
- **What to Write:** Brief bullets on how each uses the outputs: **DA** (seed/input pre-positioning & national supply watch), **NIA** (reservoir release & dry-season irrigation scheduling), **PCIC** (crop insurance enrollment & fast claims), **NDRRMC / DSWD** (anticipatory social protection), **LGUs & Farmers** (planting calendar & crop-switching decisions).
- **Where to Get It:** `RESEARCH.md → Part 2 (2.3 Systemic Takeaways)` & `RESEARCH.md → Part 1 (1.2.1 Area harvested)`.

---

## Section 2. Dataset and Data Pipeline *(Chapter 7 Brief #2)*

### 2.1 Data Sources Overview
- **Story Beat:** Show that every number comes from authoritative, public, open-access datasets—never hand-edited.
- **What to Write:** Clean summary table covering all 6 Phase 1 sources + the independent Phase 6 satellite check:
  1. PSA OpenSTAT palay production (`0012E4EVCP0`) & area harvested (`0022E4EAHC0`), 1987–2025, quarterly, irrigated vs. rainfed.
  2. NOAA CPC conventional ONI (`oni.ascii.txt`, ERSSTv6), 1950–2026 (1987–2025 used).
  3. CHIRPS v2.0 monthly rainfall (`0.05°` ~5 km grid via NOAA ERDDAP), Jan 1987–Feb 2025 — used strictly for drought mechanism & wet-shock checks, never as a model predictor.
  4. Province boundaries (`faeldon/philippines-json-maps`, NAMRIA/PSA PSGC 3Q 2026, 18 regions, 88 shapes).
  5. PSA 2023 Full-Year Poverty Statistics (Tables 2 & 6) — used strictly in the priority vulnerability layer, never as a model predictor.
  6. PSA Per-Capita Rice Consumption (`0011E5EPCC1`, 109.874 kg eaten; paired with 128.43 kg available for sensitivity).
  7. NOAA STAR rice-masked weekly VHI (1987–2025, 82 provinces) — independent satellite validation check only.
- **Where to Get It:** `PIPELINE.md → Section 2 (Data Sources) & Section 3 (5-Step Walkthrough)`, `MODEL.md → Section 6 (Satellite Confirmation)`.
- **Guardrails:** State explicitly that CHIRPS rainfall, 2023 poverty, and VHI satellite data are **never** model predictors.

### 2.2 ETL and Two-Layer Pipeline Architecture (OSEMN)
- **Story Beat:** Explain how raw downloads become reproducible analytical tables via one automated R pipeline.
- **What to Write:**
  - OSEMN / ETL flow: **Extract** (`R/01`–`R/06` → frozen `data/raw/`), **Transform/Scrub** (`R/07`–`R/11` → `data/processed/`), **Layer 1** (`R/12`–`R/13`: province × quarter × ecosystem anomalies), **Layer 2** (`R/14`–`R/15`: province × ecosystem × El Niño dry-season event), **Explore/Test/Model/Prioritize** (`R/16`–`R/31`).
  - Reproducibility proof: R 4.6.1, 11 CRAN packages in `R/00_packages.R`, automated `stopifnot()` checks in every script, single-command rebuild via `R/run_all.R`.
- **Where to Get It:** `PIPELINE.md → Section 2 (Reproducibility) & Section 3 (Pipeline Walkthrough)`.

### 2.3 Cleaning, Crosswalk, and Integration Decisions
- **Story Beat:** Highlight the hard real-world data engineering that prevented silent corruption of Philippine provincial records.
- **What to Write:**
  - **1987 Parent-Province Crosswalk:** 10 post-1987 split provinces merged back into 73 unbroken 1987 parents (e.g., Davao de Oro → Davao del Norte; Apayao → Kalinga-Apayao; Maguindanao del Norte/Sur → Maguindanao); NCR excluded.
  - **PSA Quirks Fixed:** Joined pre-2024 and 2024+ Negros Island Region recodings via `geo_code`; dropped 4 all-`..` city rows; restored BARMM's Eight Cluster Areas residual (45k–63k t/year in 2023–25) to Cotabato so provinces match PSA's national total within 0.02 t; kept `..` as NA (zero imputation).
  - **500 t Small-Series Filter:** Applied per province × quarter × ecosystem; keeps 480 of 584 series (**99.86%** of national palay) while removing tiny off-season bases that explode percentages.
  - **Lagged ONI:** 2-quarter lag (`oni_lag` = mean of 6 preceding monthly ONI values; `±0.5 °C` NOAA threshold).
  - **Area-Weighted CHIRPS Rainfall:** Dissolved 73 parent polygons + `terra::extract(exact = TRUE)`, compared vs. 1991–2020 normals (`rain_z >= 2` flags `wet_shock`).
  - **Population-Weighted Poverty:** Combined merged provinces as `total poor ÷ total population` (never averaged percentages; e.g., Guimaras + Iloilo = 14.6%, not 10.9%).
- **Where to Get It:** `PIPELINE.md → Section 3 (Pipeline Walkthrough) & Section 4 (Key Data Engineering Fixes)` and `MODEL.md → Section 3 (Key Judgment Calls & Rationale)`.

### 2.4 Expected Harvest Baseline and Event Construction
- **Story Beat:** Show how we separate El Niño's damage from 39 years of long-term rice growth (8.5M → 19.6M t).
- **What to Write:**
  - **Neutral-Year Trend:** Fit only on neutral years so El Niño never drags "normal" down. Competed 3 shapes per series (linear, linear + 1994 harvest-calendar step, loess `degree = 1, span = 0.75`) via leave-one-year-out (LOYO) RMSE; loess won 310/480, step 86, linear 84 (cutting median LOYO error from 49.1% flat mean to 30.7%). Flat edges applied to 1987–89; bias check confirms neutral anomalies average within ~1% of zero.
  - **12 El Niño Events:** Back-to-back El Niño quarters yield 12 events matching NOAA's official episode list with identical 3-month `oni_peak` values (strongest: 2015–16 at `2.59`, 1997–98 at `2.37`; 2023–24 at `1.99`). Pre-1998 events marked `less_certain`.
  - **Layer 2 Dry-Season Events:** Sums actual and expected harvest over Q1–Q2 dry-season quarters; computes `irrigated_share` strictly from the 3 calendar years *before* each event (zero leakage).
- **Where to Get It:** `PIPELINE.md → Section 3 (Pipeline Walkthrough) & Section 4 (Key Data Engineering Fixes)`, `MODEL.md → Section 3 (Key Judgment Calls & Rationale)`.

### 2.5 Final Dataset Summary and Data Dictionary
- **Story Beat:** Present the exact schemas and row counts of the two core tables.
- **What to Write:**
  - **Layer 1 (`layer1.csv`):** `18,720 rows × 19 columns` (480 series × 39 years across 71 provinces).
  - **Layer 2 (`layer2.csv`):** `1,376 rows × 13 columns` (69 provinces × 2 ecosystems × 12 events; `1,267 rows` across 11 events with `irrigated_share`).
  - Include a compact summary of key columns here and place the complete 19-column + 13-column tables in **Appendix B** (or inline if page budget allows).
- **Where to Get It:** `PIPELINE.md → Section 5 (Complete Data Dictionaries)`.

### 2.6 Data Limitations
- **Story Beat:** State data boundaries honestly before any statistical claim is made.
- **What to Write:**
  - Only **11 usable post-1987 El Niño events** (small event sample size).
  - **1987–88 flat-edge baseline artifact** (no neutral Q1/Q2 before 1990) and Q2 having only 11 neutral years overall.
  - **4 unranked provinces** (`Basilan`, `Batanes`, `Sulu`, `Tawi-tawi`) excluded from dry-season rankings due to tiny/Q3-only rice output—**not** because they are safe.
  - No typhoon track dataset (mitigated via `wet_shock` check); CHIRPS ends Feb 2025 (irrelevant to modeling since rainfall is excluded from predictors); PSA 2025 figures are preliminary; 2023 poverty carries survey sampling error (PSA cautions against ranking by point estimates alone).
- **Where to Get It:** `PIPELINE.md → Section 2 (Scope & Coverage) & Section 4 (Key Data Engineering Fixes)`, `findings.md → Section 7 (Guardrails)`.

---

## Section 3. Literature Review *(Chapter 7 Brief #3)*

> Write one concise paragraph per paper (what it studied and found) plus 1–2 sentences on *why our project chose it*. Verify the **bold** metadata fields noted in `RESEARCH.md → Part 1 (1.4 APA 7 References)` before final submission.

### 3.1 Roberts, Dawe, Falcon, & Naylor (2009) — Luzon Dry-Season Area Channel
- **What to Write:** *Journal of Applied Meteorology and Climatology, 48*(8), 1718–1724. Found Jul–Sep Niño-3.4 warmth explained ~29% of Jan–Jun dry-season rice deviations in Luzon (1970–2005), driven primarily by **area harvested** rather than yield (−3.7% irrigated vs. −13.7% rainfed per +1 °C). **Why chosen:** Direct empirical precedent for H1, H2, and our area-vs.-yield split—which we extend nationally across 1987–2025.
- **Where to Get It:** `RESEARCH.md → Part 1 (1.4 #1 & 1.2.1)`.

### 3.2 Delos Reyes & David (2009) and David et al. (2007) — Magnitude & Provincial Drought Vulnerability
- **What to Write:** Delos Reyes & David (2009, *The Philippine Agricultural Scientist, 92*(2), 170–185) found strong, moderate, and weak El Niños cut dry-season rice by ~22%, ~6%, and ~0.2%, grouping provinces by Coronas climate types and David et al.'s (2007, *90*(4), 315–330) drought vulnerability ranking. **Why chosen:** Sets the benchmark for H3 (strength scaling) and provides the closest prior provincial vulnerability ranking, which we update with 1987–2025 data and uncertainty tiers.
- **Where to Get It:** `RESEARCH.md → Part 1 (1.4 #2, #3)`.
- **Guardrails:** Double-check David et al. (2007) full author list against the journal copy before submission.

### 3.3 Stuecker, Tigchelaar, & Kantar (2018) — Ecosystem Sensitivity & Regional Variation
- **What to Write:** *PLOS ONE, 13*(8), e0201426. Showed ENSO-driven soil moisture explains ~10% of national rice production variance (1987–2016), with strong regional/seasonal heterogeneity, higher sensitivity in rainfed systems than irrigated systems, and production anomalies exceeding yield anomalies due to area changes. **Why chosen:** Directly motivates H2, our regional-first framing, and measuring production losses (capturing both area and yield drops) rather than yield alone.
- **Where to Get It:** `RESEARCH.md → Part 1 (1.4 #4)`.

### 3.4 Funk et al. (2015) & Lyon et al. (2006) — CHIRPS Rainfall & Seasonal Reversal
- **What to Write:** Funk et al. (2015, *Scientific Data, 2*, 150066) validates CHIRPS (`0.05°` blended satellite-station rainfall from 1981). Lyon et al. (2006, *Geophysical Research Letters, 33*(24)) proves El Niño's Philippine rainfall signal flips from wetter in Jul–Sep to drier in Oct–Dec. **Why chosen:** Justifies our CHIRPS rainfall source and provides the physical basis for our 2-quarter ONI lag and Q1–Q2 dry-season loss window.
- **Where to Get It:** `RESEARCH.md → Part 1 (1.4 #5, #7 & 1.1)`.

### 3.5 World Bank (2019) — Policy Bridge *(Optional / Strong Supporting Source)*
- **What to Write:** *Striking a Balance: Managing El Niño and La Niña in Philippines' Agriculture* — documents 9% area vs. 5% yield drops, second-year impact clustering, and slow-onset response gaps. **Why chosen:** Bridges statistical results to real DA/NIA/PCIC policy actions in Sections 1 and 6.
- **Where to Get It:** `RESEARCH.md → Part 1 (1.4 #6 & 1.2.1)`.

### 3.6 Research Gap
- **Story Beat:** Crystallize the unique contribution of *Tuyot*.
- **What to Write:** Prior studies focus on Luzon, national/regional aggregates, or older periods without linking harvest anomalies, rainfall, satellite crop stress (VHI), and provincial poverty—nor stress-testing whether machine learning can actually forecast single-event province victims. *Tuyot* fills that gap with a reproducible 1987–2025 province-level dataset, honest event-level validation, and uncertainty-aware 2026–27 priority tiers.
- **Where to Get It:** `MODEL.md → Section 2 (Model Card & Methodology Overview)`, `findings.md → Section 1`.

---

## Section 4. Purpose of the Experiment and Methodology *(Chapter 7 Brief #4)*

> **Key Methodology Note:** Poverty and rainfall are **not** model predictors (poverty is used only in priority scoring; rainfall only in mechanism and wet-shock checks). Scenarios at ONI `2.4 / 2.6 / 3.0` are labeled unvalidated what-ifs, while per-farm-type hierarchical mixed models (`lmer`) produce the headline typical losses.

### 4.1 Objectives and Methods-to-Chapters Mapping
- **Story Beat:** Show how every statistical and machine-learning tool maps cleanly to a course chapter and a concrete project question.
- **What to Write:** Present a compact mapping table:
  - *Obtain, Scrub, Explore (Ch. 6):* ETL crosswalk, neutral-year LOYO expected harvest, EDA time series & before/during/after plots.
  - *Statistical Inference (Ch. 4):* Out-of-sample z-score flags (`z <= -2`), province-paired t-tests (H1, H2), 10,000-shuffle year-block permutation test (H1), wet-shock robustness check.
  - *Supervised ML & Validation (Ch. 5):* Linear regression (`lm`), event-pruned decision tree (`rpart`), event-level 2023–24 holdout, 11-fold LOEO, forward-only check, and size-only top-10 hit rate.
  - *Course Extension Earned via Validation:* Per-farm-type hierarchical mixed models (`lmer` + `lmerTest`)—added only because event-level validation showed `lm` and `rpart` overfit—for honest event-level H3/H4 p-values and partial-pooling typical losses, validated against NOAA STAR VHI satellites.
- **Where to Get It:** `MODEL.md → Section 2 (Model Card & Methodology Overview)`.

### 4.2 Testable Hypotheses (H1–H4)
- **What to Write:** List all four hypotheses crisply:
  - **H1:** Provincial palay harvest anomalies are lower in El Niño quarters than in neutral quarters.
  - **H2:** Rainfed farms lose a larger percentage of dry-season harvest than irrigated farms within the same province.
  - **H3:** Stronger El Niños (higher peak conventional ONI) are associated with larger dry-season harvest losses.
  - **H4:** Irrigation's protective gap shrinks during stronger El Niños (`oni_peak × ecosystem` narrows).
- **Where to Get It:** `findings.md → Section 3 (Hypothesis Verdicts)`.

### 4.3 Statistical Testing Design (Chapter 4)
- **Story Beat:** Explain *why* naive tests fail on climate data (pseudo-replication & in-sample shrinkage) and how we kept inference honest.
- **What to Write:**
  - **Z-score flags:** Flag unusual drops at `z <= -2` using LOYO neutral-anomaly SDs; compare El Niño against the **fair held-out neutral baseline (1.74%)**, not the in-sample neutral rate (0.74%).
  - **Paired t-tests (H1, H2):** Province as the paired unit (removing shared regional baseline); La Niña excluded from the neutral baseline so El Niño is compared strictly against neutral quarters; `α = 0.05`; H2 matches exact events within each province across 11 events (49 pairs) plus an 11-event paired check.
  - **Year-Block Permutation (H1):** Shuffles whole-year ENSO calendars 10,000 times across all provinces simultaneously so shared climate timing is respected.
  - **Typhoon Wet-Shock Check:** Flags `rain_z >= 2` quarters and reruns H1, H3, and H4 without them.
- **Where to Get It:** `MODEL.md → Section 4 (Statistical Tests Summary)`.

### 4.4 Modeling, Validation, and Priority Scoring Design (Chapter 5 + Mixed Models)
- **Story Beat:** Show disciplined model engineering: no data leakage, strict event-level splits, honest baselines, and explicit judgment calls.
- **What to Write:**
  - **Inputs & Target:** `loss_pct` over Q1–Q2 dry-season quarters. `lm` and `rpart` use `oni_peak * ecosystem + irrigated_share` (3-year pre-event mean, zero leakage). Rainfall, poverty, and VHI are explicitly excluded from predictors.
  - **High-Risk Tree:** `high_risk` = observed `loss_pct <= -10%` (depth ≤ 3, nested event-fold CV pruning). State that high-risk is common (46.5% train, 27.1% neutral), so the `<15%` class-weighting trigger stayed off.
  - **Hierarchical Mixed Model:** Separate irrigated and rainfed fits `loss_pct ~ 1 + (1 | region/province) + (1 | event_id)` over 11 events; partial pooling stabilizes noisy province averages; exact joint covariance `w'Sw` generates 80% intervals; `+ ONI` challenger kept only if LOEO improves (it did not).
  - **Validation & Honest Baselines:** Split strictly by whole event (2023–24 holdout: 10 train events / 1,150 rows vs. 1 test event / 117 rows; plus 11-fold LOEO and 8-event forward-only). Benchmark against predict-0, 2-number farm-type mean, region mean, province own-past mean, and size-only top-10. Independent check via NOAA STAR rice-masked VHI.
  - **2027 Exposure & Priority Ranking:** Normal harvest = 2025 neutral trend. Validated typical loss is the single headline; ONI 2.4/2.6/3.0 appear as labeled unvalidated what-ifs. Composite main score = `z(tonnes) + z(% loss) + z(poverty)` paired with 3 alternate lists, robust overlap (`≥ 3/4`), rank-sum check, and 5,000 covariance redraws.
  - **Key Judgment Calls Table:** Summarize the 9 explicit judgment calls directly from `MODEL.md → Section 3 (Key Judgment Calls & Rationale)`.
- **Where to Get It:** `MODEL.md → Section 2 (Model Card & Methodology Overview) & Section 3 (Key Judgment Calls & Rationale)`.

---

## Section 5. Results: R Figures and Explanations *(Chapter 7 Brief #5)*

> Every figure gets a clear caption, a 2–3 sentence description of what the visual shows, and an interpretation tying it back to the story arc.

### 5.1 Exploratory Analysis and the Drought Mechanism *(Story Chapters 3 & 4)*
- **Story Beat:** Establish visually that El Niño repeatedly dips national output, tracks rainfall deficits, hits rainfed harder, and operates mainly by shrinking planted/harvested area.
- **What to Write:**
  - **National trend & event dips (`5.1a`, `5.1b`):** Output doubled from 8.5M t (1987) to 19.6M t (2025). **11 of 12** El Niño events fell below expected during the event (median `+0.59%` before, `−5.07%` during, `−2.96%` after).
  - **Area vs. Yield channel:** Across all events, area harvested fell **−4.87%** vs. yield **−2.08%** (−6.85% total); area was the bigger driver in **8 of 11** losing events (echoing Roberts et al., 2009 and NIA's documented irrigation-area curtailments in Western Visayas and Magat).
  - **Rainfall mechanism (`story3`):** Dry-season rain deficit correlates with national loss at **r = 0.72** (`0.55` without 1997–98); explain why 2015–16 had a deep rain deficit yet lost only 4.3%–7.3% nationally (Typhoon Lando/Nona reservoir refill, patchy Dec 2015 rain, drought-tolerant seeds, early FAO aid—and `2015 Q2` timing).
  - **Pooled farm-type contrast & largest provincial shortfalls (`5.1c`, `story4`):** Pooled El Niño quarters average −4.76% irrigated vs. −9.01% rainfed; across 11 El Niños, Iloilo averaged the largest absolute shortfall (**66,100 t palay / 42,965 t milled**, −25%).
- **Where to Get It:** `MODEL.md → Section 4 (Statistical Tests Summary)`, `PIPELINE.md → Section 4 (Key Data Engineering Fixes)`, `findings.md → Section 2 (Ch. 3–4) & Section 4 (Area vs. Yield)`, `RESEARCH.md → Part 1 (1.2.1–1.2.2)`.
- **Figures / Screenshots:** `5.1a_national_output.png`, `5.1b_before_during_after.png`, `5.1c_irrigated_vs_rainfed.png`, `story3_rain_vs_loss_paper.png`, `story4_dumbbell_paper.png`.
- **Guardrails:** Note that `story3` (`n = 11`) is descriptive ("tended to"), not causal proof, and no single study quantifies how much each factor explains the 2015–16 vs. 1997–98 gap.

### 5.2 Statistical Tests: Z-Score Flags, H1, H2, and Permutation Check *(Story Chapter 5)*
- **Story Beat:** Prove with rigorous, non-inflated inference that El Niño losses and the irrigation shield are real.
- **What to Write:**
  - **Z-score flags & raw loss map (`5.2a`, `5.2b`):** Unusual harvest drops (`z <= −2`) occur **3.32× as often** in El Niño (**5.79%**) vs. fair held-out neutral baseline (**1.74%**; La Niña 2.48%). Raw 11-event map led by Zamboanga del Norte (−28.1%), Bohol (−27.8%), and Iloilo (−24.7%).
  - **H1 Paired t-test (`5.2c`):** El Niño quarters average **−6.31 pp** below neutral across 71 provinces (`t = −4.83`, `df = 70`, `p = 7.77e-6`, 95% CI [−8.92, −3.71]). Virtually unchanged without wet shocks (**−6.32 pp**, `p = 7.55e-6`), and stronger without 1987–89 (**−10.30 pp**, `p = 3.06e-14`) or tonne-weighted (**−6.75 pp**, `p = 4.32e-14`).
  - **H1 Permutation Check (`5.2e`):** Shuffling whole years 10,000 times yields one-sided **`p = 0.028`** (two-sided `0.069`) on all 39 years, tightening to **`p = 0.0004`** without 1987–89 and **`p = 0.0003`** tonne-weighted. **Verdict: H1 Supported.**
  - **H2 Paired t-test (`5.2d`, `story5`):** Rainfed farms lost **−12.15 pp** more than irrigated farms within the same province (`t = −6.01`, `df = 48`, `p = 2.4e-7`, 95% CI [−16.21, −8.09]; irrigated −4.48% vs. rainfed −16.63%), holding in **42 of 49 provinces** and **10 of 11 events** (`p = 0.0011` event-level; nationally tonne-weighted in **9 of 11**). **Verdict: H2 Supported.**
  - **2023–24 exception insight:** 2023–24 was the sole province-matched event where irrigated lost slightly more (+1.5 pp gap), aligning with documented early-2024 low reservoir levels at Pantabangan, Angat, and Magat dams (`RESEARCH.md → Part 1, 1.2.3`).
- **Where to Get It:** `MODEL.md → Section 4 (Statistical Tests Summary)`, `findings.md → Section 3 (H1–H2)`, `RESEARCH.md → Part 1 (1.2.3)`.
- **Figures / Screenshots:** `5.2a_flag_counts.png`, `5.2b_raw_average_loss_map.png`, `5.2c_h1_paired_differences.png`, `5.2d_h2_rainfed_vs_irrigated.png`, `5.2e_h1_permutation.png`, `story5_irrigation_shield_paper.png`.
- **Guardrails:** Compare `5.79%` against `1.74%` (never `0.74%`). Disclose the 12-event H2 sensitivity (−4.89 pp, `p = 0.024`) transparently.

### 5.3 Regression, H3/H4 Inference, and Honest Forecast Stress-Test *(Story Chapter 6)*
- **Story Beat:** Deliver the project's defining scientific turning point—honest validation catches pseudo-replication and exposes that next-event province forecasting fails.
- **What to Write:**
  - **H3 & H4 Mixed-Model Inference:**
    - **H3 (Supported with caveat):** Counting 11 events honestly (`lmerTest`, `df = 9`), each `+1.0` peak ONI is associated with **−9.64 pp** extra dry-season loss (`p = 0.025`; irrigated −7.60 pp `p = 0.013`, rainfed −12.9 pp `p = 0.056`). Highlight the pseudo-replication lesson: naive `lm` prints `p = 2e-11` by treating 1,267 rows as independent. Caveat: without 1997–98, slope halves to −4.77 pp (`p = 0.096`). Wet-shock exclusion leaves H3 unchanged (−9.61 pp, `p = 0.026`).
    - **H4 (Not supported):** Interaction slope runs the *opposite* way (**−5.05 pp** extra rainfed slope per ONI, `p = 0.246`)—irrigation's gap does not statistically shrink as ONI rises.
  - **2023–24 Holdout (`5.3a`, `story6`):** Regression RMSE **23.56 pp** (MAE 17.38) beats province own-past mean (26.37) but **loses to predicting zero loss (21.92)**; Spearman `ρ = −0.10`.
  - **Top-10 Hit Rate Trap:** Regression hits **5 of 10** actual 2023–24 tonnes-lost provinces (vs. 1.5 by chance)—but a dumb **size-only** list gets the **exact same 5 of 10** (10/10 overlap, `r = 0.988`). By % loss, regression hits only **1 of 10** (`r = −0.273`).
  - **11-Fold LOEO & Forward-Only:** Confirms 2023–24 wasn't bad luck: `lm` LOEO RMSE (**30.48**) trails the 2-number farm-type mean (**30.12**); forward-only `28.21` vs. `26.91`.
- **Where to Get It:** `MODEL.md → Section 5 (Predictive Models & Honest Validation)`, `findings.md → Section 3 (H3–H4) & Section 5`.
- **Figures / Screenshots:** `5.3a_predicted_vs_actual_2023-24.png`, `story6_predicted_vs_actual_paper.png`.
- **Guardrails:** Never frame 5/10 as model skill; always pair it with the size-only benchmark.

### 5.4 Decision Tree Results
- **Story Beat:** Confirm via a completely different model family (classification) that simple farm-type exposure is the only rule that generalizes across events.
- **What to Write:**
  - High risk (`loss <= −10%`) is common (**46.5%** of training rows, **46.2%** of 2023–24, and **27.1%** even in neutral years).
  - Event-fold cross-validation prunes the depth-3 tree down to **1 split**: *"Rainfed farms = high risk (59.5% train rate); Irrigated farms = low risk (37.8%)."* Deeper ONI and irrigated-share splits worsened unseen-event error and appear greyed out.
  - On 2023–24: recall `0.370`, balanced accuracy **`0.455`** (below coin flip and own-past baseline `0.534`) because 2023–24 flipped irrigated > rainfed (50.0% vs. 40.8%). In 11-fold LOEO, the tree beat the province-history rule in **0 of 11 events** (and note the 2015–16 recall `1.000` trap = balanced accuracy `0.500`).
- **Where to Get It:** `MODEL.md → Section 5 (Predictive Models & Honest Validation)`, `findings.md → Section 5`.
- **Figures / Screenshots:** `5.4a_decision_tree.png`.

### 5.5 Typical Loss Map, Satellite Confirmation, and 2026–27 Priority Ranking *(Story Chapters 2 & 7)*
- **Story Beat:** Pivot from what failed (single-event forecasting) to what works (stable regional & provincial typical-loss tiers, independently confirmed from space, turned into a 2026–27 action shortlist).
- **What to Write:**
  - **Per-Farm-Type Mixed Model (`story2`):** Best across every validation metric (LOEO RMSE **29.24**, beating farm-type mean in **10 of 11** events; forward-only **26.6** in 6/8; empirical 80% next-event range covers **77.5%**). Rejects `+ ONI` challenger (`29.5` LOEO, `27.9` forward-only). Partial pooling boosts split-half stability (irrigated `0.319 → 0.421`, rainfed `0.429 → 0.460`). National typical loss: **−5.82% irrigated**, **−18.78% rainfed**.
  - **Regional Geography (`RESEARCH.md → Part 1, 1.1`):** Hardest-hit regions are **SOCCSKSARGEN** (−36.9% rainfed / −10.4% irrigated), **Northern Mindanao** (−33.3% rainfed), **Central Visayas** (−27.5% / −10.9%), **Zamboanga Peninsula** (−26.3% / −9.8%), and **Western Visayas** (−9.3% irrigated)—matching UNDRR's historical impact review and western Mindanao's Type III dry-season elongation. Lowest-loss regions: **Eastern Visayas** (+7.8% / −1.5%) and **Caraga** (Type II Dec–Feb Amihan rain peak).
  - **Independent NOAA STAR VHI Satellite Check:** Typical province losses align strongly with independent satellite crop stress (**r = 0.68** irrigated, **0.62** rainfed; strongest regionally at **r = 0.81 / 0.62**), positive within **11/11 irrigated** and **8/11 rainfed** events, with clean monotonic tier separation (only Lanao del Norte diverges).
  - **2027 Q1–Q2 Exposure:** On the 2025-trend baseline (**9,424,525 t palay**), headline typical loss is **777,167 t palay** (8.25%; 80% CI: 536,326–1,018,007 t palay; gross 805,215 t minus 28,048 t gains) = **505,158 t milled rice** (80% CI: 348,612–661,704 t milled), feeding **4.60M people/year** (eaten, 109.874 kg) or **3.93M** (available, 128.43 kg). Pair with the **one-event replay spread** (`0.11M–2.71M t palay`; middle 80%: `0.30M–1.26M t`; 2015–16 = `0.56M t`) and the **labeled unvalidated ONI what-ifs** (ONI 2.4: `1.57M t palay / 1.02M t milled`; ONI 2.6: `1.74M t / 1.13M t`; ONI 3.0 extrapolation: `2.06M t / 1.34M t`).
  - **Priority Lists, Firm Core vs. Margin & Quadrant (`5.5a`, `5.5b`, `story7`):**
    - **Firm Core (6 multi-list / 7 main score ≥ 2.5):** **Iloilo, Zamboanga del Norte, Maguindanao, Cotabato, Zamboanga del Sur, Bohol**, plus **Sultan Kudarat** (top-10 in 70%–100% of 5,000 redraws). Note that 6 of these are already on PAGASA's Nov 2026 dry-spell/drought list and Bohol declared calamity Nov 17.
    - **Margin (Ranks 8–14):** Nueva Ecija (50%), Masbate (42%), South Cotabato (39%) trade places with Cagayan (43%), Isabela (40%), Bukidnon (30%), Negros Occidental (26%).
    - **Nueva Ecija nuance:** #2 in tonnes at risk (`68,115 t palay / 44,275 t milled`) purely from its 1.12M t dry-season harvest despite mild loss (6.1%) and low poverty (10.2%); sits in the "large, milder" quadrant (supply/irrigation watch, not emergency farm relief) and is the sole province dropped by the rank-sum check (9/10 kept).
- **Where to Get It:** `MODEL.md → Section 6 (Typical Loss & Satellite Confirmation) & Section 7 (2027 Exposure & Priority Scoring)`, `findings.md → Section 4, Section 5, Section 6`, `RESEARCH.md → Part 1 (1.1, 1.2.3, 1.3)`.
- **Figures / Screenshots:** `story2_loss_map_paper.png`, `5.5a_priority_quadrant.png`, `5.5b_priority_map.png`, `story7_priority_quadrant_paper.png`.
- **Guardrails:** State explicitly that redraw shares are long-run typical ranking stability ("not 2027 odds"), quadrant aid labels are illustrative (not model outputs), and 4 provinces (`Basilan`, `Batanes`, `Sulu`, `Tawi-tawi`) are unranked, not safe.

---

## Section 6. Conclusion *(Chapter 7 Brief #6)*

### 6.1 Summary of Key Findings and Hypothesis Verdicts
- **Story Beat:** Close the loop cleanly on every hypothesis and celebrate the discipline of letting validation guide the answer.
- **What to Write:** Crisp 4-row verdict table (**H1 Supported**, **H2 Supported**, **H3 Supported with 1997–98 caveat**, **H4 Not supported**) + 1 short paragraph explaining why pivoting from failed single-event forecasting to VHI-confirmed typical loss tiers + uncertainty redraws produces a far more trustworthy decision tool.
- **Where to Get It:** `findings.md → Section 1 & Section 3`.

### 6.2 Why It Matters: Actionable Recommendations for 2026–27
- **Story Beat:** Translate quadrants and mechanisms into concrete, timed agency actions before March–June 2027.
- **What to Write:**
  - **Pre-position before planting (not after harvest fails):** Because unharvested area drives losses in 8 of 11 events—and past post-onset grants were capped and delayed—DA, PCIC, and LGUs should pre-position drought-tolerant seeds, water-saving support, crop-switching inputs, and insurance enrollment *before* dry-season planting in the **6–7 province firm core** (Iloilo, Cotabato, Maguindanao, Zamboanga del Sur, Zamboanga del Norte, Bohol, Sultan Kudarat).
  - **Match aid to quadrant type:** *Large & severe* (9 of top 10) → pre-planting support and targeted relief; *Large & milder* (Nueva Ecija, Cagayan, Isabela) → NIA reservoir/irrigation monitoring (noting PAGASA's 2% normal Feb 2027 Magat inflow outlook) and national rice buffer watch.
  - **Pair historical tiers with live 2026–27 forecasts (Critical Caveat):** Proactively address the tension surfaced by CARE/PAGASA's Nov 2026 analysis—2026–27 drought forecasts hit the **eastern seaboard (Samar, Leyte, Bicol, Caraga)** first and longest, even though those Type II provinces have low *historical* typical losses. Therefore, use our priority core as a **pre-positioning baseline**, never as a reason to ignore live PAGASA/NIA warnings in low-typical-loss regions.
- **Where to Get It:** `findings.md → Section 7`, `RESEARCH.md → Part 2 (2.1 Bottom Line & 2.4 2026–27 Aid & Budget Announcements)`, `RESEARCH.md → Part 1 (Key Points for the Panel, 1.1 Tension for 2026–27, 1.5)`.

### 6.3 Limitations and Mandatory Guardrails
- **Story Beat:** Preempt every tough professor question with transparent, quantified caveats.
- **What to Write:** Cover all key guardrails concisely:
  1. **Typical ≠ 2027 forecast** (single-event spread `0.11M–2.71M t palay`; Cotabato made a single event's top 10 in 4/11 past events; 2026–27 eastern seaboard warning).
  2. **Small event sample (`n = 11`) & 1997–98 leverage** on H3; 1987–88 flat-edge sensitivity (disclosing that adding 1987–88 turns 10/11 likely-high tiers uncertain).
  3. **Unranked ≠ safe** (`Basilan`, `Batanes`, `Sulu`, `Tawi-tawi` lack dry-season rice series despite high poverty).
  4. **Confounders outside the data:** Typhoons (defended via drought fingerprint + `wet_shock` check leaving H1/H3/H4 unchanged) and farmgate price drops (e.g., Q1 2026 planting drop).
  5. **Measurement caveats:** PSA poverty carries survey sampling error (mitigated by 4-list robust overlap where two lists exclude poverty); conventional ONI runs ~0.4 °C higher than NOAA's 2026 RONI; watershed mechanisms for SOCCSKSARGEN/Bohol are unverified (do not overclaim physical causes).
- **Where to Get It:** `findings.md → Section 7 (Guardrails)`, `RESEARCH.md → Part 1 (1.1, 1.2.1)`.

### 6.4 Future Work
- **Story Beat:** Show awareness of next-level data science extensions.
- **What to Write:** Concise bullet list of concrete extensions: IBTrACS typhoon tracks, SPEI drought index & ERA5-Land soil moisture, PAGASA/C3S seasonal forecast integration, PhilRice PRiSM satellite rice-area maps, linked DA/PCIC/NIA beneficiary-to-loss ledgers (by irrigated vs. rainfed), and a display-only web dashboard reading static JSON/GeoJSON exported from R (keeping all analysis strictly inside R).
- **Where to Get It:** `MODEL.md → Section 2 (Intended vs. Out-of-Scope Uses)`, `RESEARCH.md → Part 2 (2.5 Evidence Gaps)`.

---

## Back Matter

### References (APA 7)
- **Where to Get It:** `RESEARCH.md → Part 1 (1.4 APA 7 References)` (8 academic & policy references with DOIs/URLs) + `PIPELINE.md → Section 2 (Data Sources)` (official PSA OpenSTAT, NOAA CPC, CHIRPS, faeldon/NAMRIA PSGC, and NOAA STAR VHI sources) + inline primary links throughout `RESEARCH.md → Part 2 (2.1–2.4)`.
- **Pre-Submission Check:** Verify the 3 bold items flagged in `RESEARCH.md → Part 1 (1.4)` (David et al. 2007 full author list, World Bank cover year, Paek et al. 2017 volume/pages if cited) and verify any `RESEARCH.md → Part 2` figures cited in Sections 1 or 6.

### Appendix A. Code Repository and Reproducibility Guide
- **What to Include:** Repository link, R 4.6.1 + 11 packages list, numbered script directory (`R/00_packages.R` through `R/31_vhi_check.R`), and 1-command reproduction instructions (`R/run_all.R`).
- **Where to Get It:** `PIPELINE.md → Section 2 (Reproducibility)`, `README.md`.

### Appendix B. Full Data Dictionaries
- **What to Include:** Complete 19-column `layer1.csv` dictionary and 13-column `layer2.csv` dictionary copied directly from `PIPELINE.md → Section 5 (Complete Data Dictionaries)`.

### Appendix C. Complete Figure Index and Slide Deck Map
- **What to Include:** Full 26-figure index (12 Section 5 technical charts + 14 Storytelling paper/slide charts) and the 11-question study checklist.
- **Where to Get It:** `findings.md → Section 8 (Complete Figure Index) & Section 9 (Presentation Study Sheet)`, `RESEARCH.md → Part 1 (1.5 Findings Mapped to Backing Sources)`.
