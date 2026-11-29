# Handoff: Phase 5 (statistical tests)

For: T (Analysis and Visuals). From: Jude (Pipeline Lead). Date: 2026-11-29.

`ROADMAP.md` (Phase 5 section) is the task list and wins over this file. `docs/decisions.md` wins over both. This file tells you where things stand and how to start.

## TL;DR

- Phases 0-4 are done, committed and pushed. The clean tables you need are already in `data/processed/`.
- Your job is tasks 5.1 to 5.5: EDA figures, z-score flags and a loss map, and the H1 and H2 t-tests. 5.1-5.4 must ship by Monday night (Nov 30). 5.5 may slip to Tuesday.
- Expect 5 scripts (`R/16` to `R/20`) and about 7 to 9 figures.
- Jude works on Phase 6 at the same time. You do not need to wait for him, and he does not need your results.
- The project question (D58): which provinces and regions typically lose the most rice when El Niño hits. We do not claim to predict which province gets hit hardest next time.

## Where things stand

- **El Niño quarter:** a harvest quarter is El Niño when the Pacific was at least 0.5 °C warmer than normal over the 6 months before it (D25).
- **Expected harvest:** each province, quarter and farm type (irrigated or rainfed) has its own expected harvest from its trend in neutral years (D24, D53).
- **Anomaly:** the gap between actual and expected harvest, in tonnes, in % and as a z-score.
- **Events:** there are 12 El Niño events, 1987-88 to 2023-24. The first 3 are less certain (D60).
- **Event loss:** counted over the dry-season harvest only, Q1 and Q2 (D57).
- **First results:**
  - El Niño quarters average -7.0% against expected.
  - 5.8% of El Niño quarters are unusually bad drops (z <= -2), against 1.7% in neutral years.
  - Rainfed rows cross a -10% event loss more often than irrigated rows (54% vs 39%).
  - Your tests decide whether these hold up.

## Prerequisites

1. **R 4.6.1 and RStudio.** The course brief requires RStudio. Jude's Rscript path is `"C:/Program Files/R/R-4.6.1/bin/Rscript.exe"`. Use yours.
2. **Packages:** run `R/00_packages.R` once. It installs and loads everything. You need `tidyverse` and `sf` (for the map). Warnings like "built under R 4.6.2" are harmless.
3. **The code:** clone `https://github.com/HeyJudo/tuyot.git`, or pull `main` if you already have it. You need commits `8ee14e9` (events) and `6d98457` (Layer 2).
4. **No raw data needed.** `data/raw/` is not in git (D44), so do not run scripts 01-15 or `R/run_all.R`. They would try to re-download about 140 MB. Run only your own scripts. Jude runs `run_all.R` after your work is merged.

## Data you will use

All four files are in `data/processed/`.

| File | Grain | Columns you need |
|---|---|---|
| `layer1.csv` | province x year x quarter x ecosystem, 18,720 rows | `production_t`, `expected_t`, `anomaly_t`, `anomaly_pct`, `z_score`, `enso_phase`, `event_id`, `wet_shock`, `ecosystem`, `region` |
| `layer2.csv` | province x ecosystem x event, 1,376 rows | `loss_pct`, `loss_t`, `expected_t`, `event_id`, `ecosystem`, `less_certain` |
| `events.csv` | one row per event, 12 rows | `event_id`, `start`, `end`, `oni_peak` |
| `boundaries_1987.geojson` | province shapes (1987 parents) | join on `province` |

`PIPELINE.md` entries 3.2, 4.1 and 4.2 explain every column. Known blanks:

- `anomaly_pct` is blank where expected < 500 t (D56). Use `na.rm = TRUE`.
- `wet_shock` is blank in 2025, because there is no rainfall data for that year.
- `irrigated_share` is blank for 1987-88. You do not need it.

## Steps

Do the tasks in order. Each one is one script, which prints its counts and checks.

1. **5.1 EDA** (`R/16_eda.R`, at least 3 figures). National harvest 1987-2025 with the events shaded from `events.csv`. Harvest before, during and after events. Irrigated vs rainfed.
2. **5.2 z-flags and map** (`R/17_zscore_map.R`).
   - Print the share of quarters at z <= -2 by phase.
   - Compare El Niño with the fair neutral baseline of 1.74%, not the 0.74% you get from neutral `z_score` (see the 3.2 entry in `PIPELINE.md` for why).
   - Map each province's average El Niño loss from `layer2.csv`. Combine farm types by tonnes, `sum(loss_t) / sum(expected_t)`. Use 5 color steps and label the top 10 (D38).
   - Title it "raw average". Jude's 6.5 model makes a separate "typical loss" map, so the two must not look like they disagree.
3. **5.3 H1 t-test** (`R/18_t_test_h1.R`).
   - Paired, province as the unit (D06): about 70 pairs, not 18,720 rows. Each pair is the province's mean `anomaly_pct` in El Niño quarters vs neutral quarters. Exclude La Niña.
   - Print t, df, p, the mean difference and the 95% CI.
   - Rerun without `wet_shock` quarters and print both results side by side (D46).
   - Also print the robustness rows listed in "Notes for the Docs Team" in `ROADMAP.md`: tonne-weighted, per-province median, without 1987-89, and with `loyo_expected_t` on the neutral side.
4. **5.4 H2 t-test** (`R/19_t_test_h2.R`). Within each province, rainfed vs irrigated event loss from `layer2.csv`. Use only provinces that have both farm types (D30). Print t, df, p, the mean difference, the 95% CI and the number of provinces.
5. **5.5 permutation test** (`R/20_permutation_h1.R`, may slip). Shuffle which years count as El Niño 10,000 times. Show a histogram with the real value marked.

## Rules that apply to every task

The full checklist is "Definition of done" in `ROADMAP.md`. In short:

- **R only.** Read from `data/processed/`. Write figures to `output/figures/`, named by paper section (`5.1a_national_output.png`, `5.2a_flag_counts.png`).
- **Each script prints:**
  - row counts before and after every filter and join;
  - blanks per key column;
  - at least one `stopifnot()` that would fail if the logic broke.
- **Colors:** El Niño orange or red, irrigated blue, rainfed brown. Every figure gets a one-line caption in its doc entry. Never use console output as the main visual.
- **Docs:**
  - Add one entry per task to `MODEL.md`, using the template in `.claude/skills/pipeline-task/SKILL.md`. `MODEL.md` does not exist yet. If you create it, put your entries under `## Phase 5`, because Jude adds `## Phase 6` to the same file.
  - 5.3 also needs one plain sentence explaining the p-value.
  - A new judgment call goes in as a new row in `docs/decisions.md`.
- **Wording:**
  - Say "associated with", not "causes" (D15).
  - Say "very strong El Niño", not "super" (D01).
- **Git:** work on a branch (`phase5`) and open a pull request into `main`. Pull `main` before you edit `ROADMAP.md`, `MODEL.md` or `decisions.md`, because Jude edits them too. Tick each task in `ROADMAP.md` when it is done.

## Ask Jude

Ask Jude if a number looks wrong, if a decision seems to block you, or if a column is missing. Do not edit Phase 1-4 scripts or their outputs.
