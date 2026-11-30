# 7.4 Story figures: design

Date: 2026-12-01. Task: ROADMAP 7.4. Script: `R/29_story_figures.R`.

## Intent

Seven charts that tell the Tuyot story on Thursday's slides (Dec 3), one idea each, readable in a few seconds. The audience should get the point from the chart alone, without the speaker. The same charts also go in the paper (intro and discussion). The analysis figures 5.1a-5.5b stay in the results sections.

The look borrows editorial habits from Polygraph / The Pudding and Shirley Wu:
- the title states the takeaway;
- colored words replace legends;
- notes sit on the chart;
- a warm paper background;
- one accent color against muted context.

The theme is *Tuyot* ("parched"): sun-baked, dry earth.

## Goals

- One clear point per chart, stated in the title.
- Few words: a headline, one short subtitle, at most 3 notes per chart.
- One visual family: same fonts, palette, background and spacing across all 7.
- A different chart type per idea (ROADMAP 7.4).
- Two exports per chart from the same code:
  - slide: 16:9, with title and subtitle;
  - paper: no title, for a caption underneath.

## Non-goals

- No interactivity or animation. That belongs to the `web/` dashboard (D39).
- No restyling of the 5.1a-5.5b analysis figures.
- No new analysis. Every number comes from existing `data/processed/` files or saved models, using simple sums and means.

## Anti-goals (a failure even if it renders)

- Wordy charts, or legends the eye must hunt for.
- Anything that reads as a 2027 forecast of which province is hit hardest (D58), or that hides uncertainty the analysis found.
- Reusing a project color for a different meaning. El Niño = orange/red, irrigated = blue, rainfed = brown.
- Decoration that slows reading (3D, textures behind data, rainbow scales).

## Constraints

- R only (CLAUDE.md, D39). ggplot2, rendered with `ragg`.
- New packages: `ggtext` (colored words in titles) and `ggrepel` (labels that never overlap). Both are added to `R/00_packages.R`.
- Fonts are open-licensed (OFL) TTF files in `fonts/`, registered with `systemfonts::register_font()`. No internet at run time and no `showtext`.
- Deadline: slides Thursday Dec 3. 7.4 may slip (ROADMAP), so the 7 charts are built in story order and each one is usable alone.

## Approaches

- **A. ggplot2 + one shared "Tuyot" theme, `ggtext`, `ggrepel`, custom fonts. Picked.** It reaches the editorial look through typography, colored text and clean labels.
- **B. Base R graphics like the current figures.** No new packages, but no rich text, manual label placement and weak typography. Rejected: it cannot reach the reference look.
- **C. Build in the web stack and screenshot.** Rejected: figures must come from R (D39).

## Visual system

- **Background:** cream `#FBF6EE`. Ink `#2B2622`. Muted context `#BDB3A7`. Gridlines `#E9E1D6`, horizontal only, where needed.
- **Meaning colors:**
  - El Niño / loss: `#D85B21`, dark `#8D281B` (the existing project hues).
  - Irrigated: `#2474A6`.
  - Rainfed: `#955D34`.
  - Normal / neutral harvest: `#BDB3A7` (muted, so El Niño stands out).
- **Sequential loss scale (map):** ColorBrewer Oranges, darker 5 steps (D74).
- **Fonts:** headline Fraunces (warm serif, bold). Body and labels Inter.
- **Sizes:** slide 13.33 x 7.5 in at 150 dpi, headline about 26 pt, labels at least 13 pt. Paper 6.5 x 4.2 in at 300 dpi, same layout, no title or subtitle, text scaled down.
- **Source line:** small and muted at the bottom right on slides, e.g. "Data: PSA, NOAA, CHIRPS | Tuyot".

## The seven charts (story order)

Titles are drafts. The builder may tighten wording but not change the claim.

1. **Rice clock: when the rice comes in.**
   - Chart: polar bar or donut by quarter, national harvest share (last 10 years, `layer1.csv`).
   - The Q1-Q2 wedges are in El Niño orange and the rest muted.
   - Title: "Nearly half the year's rice is harvested in the months El Niño dries out." Compute the share, don't hardcode it.
2. **Where it hurts: typical loss map.**
   - Chart: choropleth of typical El Niño % loss per province (both farm types; `priority_lists.csv` `loss_pct`, typical basis).
   - 5 orange steps. Unranked provinces grey.
   - At most 3 notes: the worst province, a callout for the Mindanao core, and Eastern Visayas as "barely touched".
3. **Drought drives it: rain deficit vs loss.**
   - Chart: scatter of the 11 El Niños.
     - x = dry-season (Q1-Q2) rain anomaly %, the mean of province `rain_anom_pct` (`layer1.csv`).
     - y = national dry-season loss %, from `layer2.csv` sums.
   - Points are labeled with years, 1997-98 is highlighted, and a light fitted line is drawn.
   - The correlation is shown in the subtitle.
   - The title must not overclaim: the 2015-16 record ONI had a deep rain deficit but a small loss.
4. **The bite in tonnes: dumbbell per province.**
   - Chart: the 12 provinces with the largest average El Niño dry-season shortfall in tonnes (`layer2.csv`, mean over the 11 events, both farm types).
   - One row per province: a muted dot for the normal harvest, an orange dot for the El Niño harvest, and a line between.
5. **Irrigation is a shield: loss by El Niño strength.**
   - Chart: event points by peak ONI (x) and loss % (y), with one fitted line per farm type, blue and brown.
   - Colored words in the title replace the legend.
   - One note gives the count of events where rainfed lost more, computed from the data.
6. **We can't pick next year's victim: predicted vs actual 2023-24.**
   - Chart: scatter of each province x farm type's predicted vs actual 2023-24 loss, with a y = x line.
   - Predictions come from the saved 6.1 model `model_lm.rds`, as in 5.3a.
   - The title says plainly that the model could not rank provinces (D58). The rank correlation is in the subtitle.
7. **Where help goes first: priority quadrant.**
   - Chart: 5.5a redrawn in the theme (D74).
     - x = % loss, y = tonnes at risk on a log scale;
     - median lines;
     - poverty as dot color;
     - the firm core of 7 labeled by name with `ggrepel`;
     - 4 short quadrant labels.
   - Title names the firm core count.

## Outputs

- Files: `output/figures/story<N>_<name>_slide.png` and `..._paper.png`, 14 PNGs.
  - Builder call: story figures span paper sections, so they get a `story` prefix instead of a section number.
- `MODEL.md` entry 7.4 with one-line captions (paper versions) and the printed counts.
- A `docs/decisions.md` row for the theme and file naming.

## Verification

- The script prints row counts and missing values for every input it reads, and uses `stopifnot` on every computed number shown in a title or note.
- The builder renders and inspects every PNG at both sizes. Checks:
  - no overlaps or clipped text;
  - the point is readable in about 5 seconds;
  - at most about 25 words per chart, excluding axis ticks.
- Gemini 4 Neon reviews the script and the PNGs (memory). The full pipeline (`run_all.R`) runs clean before the commit.

## Left to the builder

- Exact wording, as long as each title keeps its claim and stays short.
- Chart 1: polar bars or a donut.
- Note placement, and which 3 notes chart 2 gets.
- Fraunces weight and the exact font files (static TTFs from the Google Fonts repository).
