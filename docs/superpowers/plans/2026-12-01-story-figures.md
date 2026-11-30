# 7.4 Story Figures Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Seven themed, low-word story charts (slide and paper PNGs) from `R/29_story_figures.R`.

**Architecture:** One script, one shared theme function and save helper, one block per chart in story order. Inputs come only from `data/processed/`. Fonts are local TTFs registered with `systemfonts` and rendered by `ragg`.

**Tech Stack:** R 4.6.1, tidyverse/ggplot2, ggtext, ggrepel, sf, ragg, systemfonts.

**Spec:** `docs/superpowers/specs/2026-12-01-story-figures-design.md`

## Global Constraints

- Colors:
  - background `#FBF6EE`, ink `#2B2622`, muted `#BDB3A7`, grid `#E9E1D6`;
  - El Niño `#D85B21`, dark `#8D281B`;
  - irrigated `#2474A6`;
  - rainfed `#955D34`.
- Fonts: headline Fraunces (bold), body Inter. TTFs live in `fonts/`.
- Slide 13.33 x 7.5 in at 150 dpi, with title and subtitle. Paper 6.5 x 4.2 in at 300 dpi, no title or subtitle.
- Files: `output/figures/story<N>_<name>_slide.png` and `..._paper.png`.
- At most about 25 words per chart, excluding ticks, and at most 3 notes. Every number in a title or note is computed and checked with `stopifnot`.
- Never present anything as a 2027 forecast of which province is hit hardest (D58).

## Review Focus

- Text clipped or overlapping at the paper size, where the same layout gets smaller. Render and inspect both sizes for every chart.
- A font fails to register, and R silently falls back to the default font. Check that `systemfonts::match_fonts("Fraunces")` resolves to the file in `fonts/`.
- A title number drifting from the data. Every title and note number is built with `sprintf` from computed values.
- A map with unranked provinces dropped instead of grey. Check that all 73 boundary rows are drawn.
- Wrong signs. Loss shows as negative % in layer data and as positive "% lost" in the priority file, so check every axis label states its direction.

---

### Task 1: Setup, theme, chart 1 (rice clock), chart 2 (loss map)

**Files:** create `R/29_story_figures.R` and `fonts/*.ttf`. Modify `R/00_packages.R` (add `ggtext`, `ggrepel`).

**Interfaces:**
- Produces:
  - `theme_tuyot(base = 16)`;
  - `story_save(plot, n, name, paper_plot = NULL)`, which writes the slide and paper PNGs (the paper version drops title and subtitle);
  - the palette constants `col_nino`, `col_nino_dk`, `col_irr`, `col_rain`, `col_muted`, `col_ink`, `col_bg`.

- [ ] Install `ggtext` and `ggrepel`. Download static TTFs (Fraunces Bold and SemiBold, Inter Regular and SemiBold) from the google/fonts GitHub repo into `fonts/`.
- [ ] Register the fonts. `stopifnot` that `match_fonts` paths point into `fonts/`.
- [ ] Chart 1: national quarter shares (2016-2025) and Q1+Q2 share in the title. `stopifnot` that the shares sum to 100.
- [ ] Chart 2: map of typical `loss_pct` (typical basis, main list) on 73 boundaries, unranked grey. `stopifnot` that 73 rows are drawn with 69 values.
- [ ] Run. Inspect 4 PNGs. Show the user the look.

### Task 2: Charts 3 (rain vs loss) and 4 (dumbbell)

- [ ] Chart 3: 11 event points. x is the mean Q1-Q2 `rain_anom_pct` per event, y is the national Layer 2 loss %. Correlation in the subtitle. `stopifnot` 11 events with no missing rain.
- [ ] Chart 4: top 12 provinces by mean El Niño shortfall in tonnes. Each row shows the mean expected and mean actual. `stopifnot` 12 rows with actual < expected.
- [ ] Run and inspect.

### Task 3: Charts 5 (irrigation shield) and 6 (predicted vs actual)

- [ ] Chart 5: event x farm type loss % against ONI, with an `lm` line per farm type. The note gives the count of events where rainfed lost more.
- [ ] Chart 6: predict `model_lm.rds` on 2023-24 Layer 2 rows that have `irrigated_share`. Show the y = x line, with the Spearman r in the subtitle. `stopifnot` 117 rows.
- [ ] Run and inspect.

### Task 4: Chart 7 (quadrant) and finish

- [ ] Chart 7: 5.5a in the theme, with the firm core (score ≥ 2.5) named with `ggrepel` and the count of 7 computed.
- [ ] Run the whole script and inspect all 14 PNGs.
- [ ] Gemini 4 Neon review, then fix.
- [ ] Write the `MODEL.md` 7.4 entry and the D75 row, and tick ROADMAP.
- [ ] Run `run_all.R` and restore the model `.rds` files. Commit.
