# Tuyot Interactive Website Design Spec

Date: 2026-12-03
Status: Draft for user review
Scope: Phase 9 (`R/30_export_web.R`, `web/`, Vercel deployment)

## 1. Purpose and Audience

Tuyot answers one question: **which Philippine provinces and regions typically lose the most rice when El Niño hits, and where should help go first in 2026–27?**

The website is shared with the class and grading panel at the end of the final presentation via a live Vercel URL (plus a local production build as an offline backup). It serves two audiences at once:

- **Classmates right after the report:** Give them a fast, memorable, interactive tool where they can scroll through the core findings cleanly and then click their own province (or any of the 7 Firm Core provinces) to inspect 39 years of harvest history and vulnerability.
- **Panelists and late readers:** Present headline numbers, four hypothesis verdicts, validation honesty, and all seven mandatory guardrails upfront so nobody mistakes typical El Niño vulnerability for a deterministic 2027 province forecast.

## 2. Non-Negotiable Constraints

- **Display-only web layer (D39, D17):** `R/30_export_web.R` exports static JSON and GeoJSON to `web/public/data/`. The website performs zero statistical or aggregation calculations. Python is not used in the deliverable.
- **Single source of numbers:** Every metric displayed on the site must match `findings.md` and pass `stopifnot()` assertions in `R/30_export_web.R`.
- **Unit clarity (D16):** Every rice weight explicitly states **palay** (PSA unmilled harvest) or **milled rice** (`palay * 0.65`). Every ONI value explicitly states **conventional ONI (ERSSTv6)** and never mixes NOAA's 2026 RONI scale.
- **Honest scope (D58):** Present a **6 to 7 province firm core plus a margin**, never a hard top 10. Clearly separate validated **typical El Niño risk** from unvalidated **ONI 2.4 / 2.6 / 3.0 what-if sensitivity scenarios**.
- **Same-day Vercel ship:** Pure SVG + D3 visualizations (no WebGL/Three.js runtime risk) so desktop projectors and classmates' phones render crisply and fast.

## 3. Visual System and Typography

Aligned directly with Tuyot's locked deck palette (`deck/charts/tuyot_style.py` and `2026-12-03-deck-v2-redesign-design.md`) and refined into a clean, minimalist white editorial canvas inspired by Jude's visual references.

### Color Tokens

| Role | Hex | Usage |
|---|---|---|
| Canvas ground | `#FCFBF9` | Primary minimalist warm-white page background with subtle 2% paper grain |
| Surface panel | `#F4F1EA` | Subtle inspector cards, controls strip, and tooltip surfaces |
| Hairline border | `#E7E1D8` | Dividers, chart axes, table rules, and mono callout lines |
| Primary ink | `#1F3329` | Deep earth green for headlines, active scroll text, and primary data labels |
| Secondary ink | `#5C6B62` | Body copy, axis labels, and captions |
| Unrevealed text | `#C8C2B7` | Base muted state for scroll-scrubbed reveal text |
| Loss / Active accent | `#C2452D` | Rust for harvest loss, scroll progress bar, text reveal cursor, and El Niño highlights |
| Irrigated | `#2474A6` | Irrigated farm series and badges |
| Rainfed | `#955D34` | Rainfed farm series and badges |
| Typical gain | `#3B7A6C` | Sage for the 4 typical-gain provinces (Eastern Visayas / Caraga) |
| Priority core | `#54278F` | Purple for the 7 Firm Core provinces, elevated map pins, and focus rings |
| ONI heat / Caveat | `#B07418` | Amber for ONI intensity highlights and guardrail/sensitivity notices |
| Map choropleth (5 data bands + unranked) | `#FBD8B7`, `#F39B60`, `#D0532D`, `#8D281B` (4 loss steps) + `#C0DCD5` (gain) + `#D9D2C7` (unranked) | Province fills matching `tuyot_style.py` |

No decorative colors outside this table.

### Typography

Bundle existing local font files from `fonts/` into `web/public/fonts/` so typography loads immediately with zero external flash:

- **Display & UI Sans:** `Geist` (`Regular`, `Medium`, `SemiBold`, `Bold`). Tight headline tracking (`-0.03em`). Apply `font-variant-numeric: tabular-nums` to all stats, rankings, and tooltips.
- **Editorial Accent:** `Instrument Serif` (`Italic`) in rust `#C2452D` for one emphasis word per major section headline.
- **Technical Micro-Labels:** `Geist Mono` (`Regular`, `Medium`) uppercase with `0.08em` tracking for figure labels (`FIG. 01`), chapter counters (`01 / 06`), and hairline map/hero pointers (`[ 73 PROVINCES ]`).

## 4. Motion and Scroll Architecture

Built on **Lenis** synced directly to **GSAP ScrollTrigger's ticker** (`gsap.ticker.lagSmoothing(0)`) for jitter-free 60fps scrolling on Windows wheels and trackpads, wrapped in `gsap.context()` for clean React lifecycle cleanup and `gsap.matchMedia()` for responsive mobile breakpoints. All motion respects `prefers-reduced-motion: reduce`.

| Pattern | Inspiration | Tuyot Implementation |
|---|---|---|
| **Scroll Progress & Numbered Rail** | Framer `Scroll Services` | Thin 2px rust top progress line plus a vertical `01` to `06` step rail inside Act 1 that fills smoothly with scroll progress |
| **Scroll-Scrubbed Ink Reveal** | Image 1 + Framer `Reveal Text` | Full narrative sentence renders in `#C8C2B7` (zero layout shift) while dark ink `#1F3329` and a thin rust cursor bar sweep word-by-word on scroll, reversing smoothly upward |
| **Animated Metric Counters** | Framer `Animated Stats Pro` | Scroll-triggered `easeOutExpo` tabular counters with hairline dividers and subtle slide-and-unblur reveal for hero KPIs and Act 2 province switches |
| **Sticky Prefix Province Roll** | 21st.dev `you-can-scroll` | Pinned left stem `"Help goes first to"` while the 7 Firm Core provinces scroll through center focus in `#54278F` before unlocking the interactive map |
| **Live SVG Morphing & Stroke Draw** | Awwwards editorial data stories | ONI stripes wipe left to right on scroll; in Beat 04, 73 province dots slide off the 2023-24 diagonal (`rho = -0.10`) and then pull inward toward regional means (partial pooling) |
| **Subtle Parallax Callouts** | Image 4 (`Plastic Human`) | Hero display type and `[ MONO ]` hairline callout pointers move at subtle depth speeds on scroll and desktop pointer movement (disabled on touch) |

## 5. Page Flow and Content Architecture

### Opening: Minimalist Editorial Hero
- Clean warm-white viewport with massive `Tuyot` typography, a thin horizontal ONI climate-stripe accent bar (`1987-2026`), and the core question with Instrument Serif Italic emphasis: *"Where should rice aid go first when El Niño hits?"*
- Three hairline mono pointers (`[ 73 PARENT PROVINCES ]`, `[ 39 YEARS · 1987-2025 ]`, `[ 11 ANALYZED EL NIÑOS ]`) with gentle scroll/pointer parallax.
- Four-column `Animated Stats Pro` strip at the base of the hero:
  1. `777,167 t` — Typical dry-season palay at risk (`8.25%`; 80% CI: `536k–1.02M t`)
  2. `505,158 t` — Milled rice equivalent (`80% CI: 349k–662k t`)
  3. `4.60M` — People's annual rice eaten (`3.93M` food-available supply)
  4. `6–7` — Firm core priority provinces for 2026–27 pre-positioning

### Act 1: Sticky Split-Screen Scrollytelling (6 Beats)
Desktop (`>= 1024px`) uses a 38% / 62% split layout matching Image 1 and Jude's sketch: left column holds the numbered rail and `ScrollRevealText` paragraphs, right column stays pinned with one crisp SVG stage plus 3 small summary metrics underneath.

| Beat | Mono Tag | Core Narrative Takeaway | Sticky SVG Stage Visual | 3 Mini Callouts |
|---|---|---|---|---|
| **01** | `FIG. 01 · DRY-SEASON TRAP` | Nearly half of Philippine rice is harvested in Jan–Jun, the exact window El Niño dries fields. | Horizontal 4-quarter harvest strip (Q1–Q4) highlighting Q1 (`23.4%`) + Q2 (`21.2%`) in warm amber/rust against Q3–Q4 in stone. | `44.5%` Jan–Jun share, `9.42M t` normal dry palay, `Q1–Q2` peak window |
| **02** | `FIG. 02 · TWELVE EL NIÑOS` | Across 39 years of PSA data, El Niño quarters average 6.31 pp below neutral quarters (H1 supported). | Full-width conventional ONI stripe timeline (`1987-2026`) wiping left to right with 11 analyzed events pinned and 2026 glowing amber. | `-6.31 pp` H1 gap, `p = 0.028` year-block perm, `3.32x` severe-drop rate |
| **03** | `FIG. 03 · IRRIGATION SHIELD` | Rainfed farms lose 12.15 pp more than irrigated farms in the same province (H2 supported); H4 is not supported; unharvested area drives 8 of 11 losing events. | Paired per-event irrigated (blue) vs. rainfed (brown) bars with `2023-24` exception flagged in amber, plus compact area vs. yield split (`-4.87%` vs. `-2.08%`). | `-12.15 pp` rainfed gap, `42 / 49` provinces, `8 / 11` area-driven |
| **04** | `FIG. 04 · HONEST MODELING` | Linear regression and pruned trees failed to forecast 2023-24 province hits (`rho = -0.10`), so Tuyot uses hierarchical partial pooling to estimate typical vulnerability with 80% uncertainty intervals. | Interactive morph: dots start on the `y = x` diagonal, scatter to actual 2023-24 outcomes (`RMSE 23.6` vs. `21.9` zero baseline), then pull inward toward regional means. | `rho = -0.10` 2023-24 test, `29.24 pp` mixed LOEO RMSE, `10 / 11` events beaten |
| **05** | `FIG. 05 · SATELLITE CHECK` | Independent NOAA STAR rice-masked VHI crop-stress satellites confirm the PSA harvest loss pattern without ever entering the model. | Clean regional scatter of VHI anomaly vs. typical palay loss with fitted trend line and tier color markers. | `r = 0.81` regional irrig., `r = 0.68` prov. irrig., `r = 0.62` prov. rainfed |
| **06** | `FIG. 06 · 2027 TYPICAL RISK` | Applying validated typical losses to the 2025-trend dry-season crop puts 505,158 t of milled rice at risk, enough to feed 4.60 million Filipinos for a year. | Clean uncertainty range visual comparing irrigated (`316k t` milled) and rainfed (`189k t` milled) with the 11-event single-year replay spread (`74k` to `1.76M t` milled). | `505,158 t` milled risk, `349k–662k` 80% CI, `1.76M t` 1997-98 replay |

### Bridge: Sticky Prefix Province Roll (`you-can-scroll`)
- Full-width minimalist transition band with pinned left label `"Help goes first to"` and a vertical scrolling list of the 7 Firm Core provinces: `Iloilo.`, `Zamboanga del Norte.`, `Maguindanao.`, `Cotabato.`, `Zamboanga del Sur.`, `Bohol.`, `Sultan Kudarat.`
- Each name brightens into priority purple (`#54278F`) with its composite redraw share (`95%`, `100%`, `90%`, `89%`, `73%`, `70%`, `76%`) as it passes viewport center, then releases smoothly into Act 2.

### Act 2: Interactive Philippine Risk Explorer (Unlocked Full Width)
Designed for tactile, instant exploration so classmates can click any province and watch stats and charts respond cleanly.

- **Top Controls Bar:**
  - Instant province search input (all 73 parent provinces) plus one-click **Firm Core quick-jump chips** (7 core provinces + `Reset National`).
  - View mode switcher: **Philippine Map** (default, Image 2 minimalist white-and-stone styling) or **Priority Quadrant** (log tonnes at risk vs. typical % loss with median rules at `5,165 t` palay and `7.25%` loss, dots colored by 2023 poverty, 4 typical-gain provinces separated in a clean lower strip).
  - Ranking lens tabs: `Composite Main` (default), `Tonnes at Risk`, `% Loss`, `Tonnes x Poverty`, and `2023-24 Actual Replay`.
  - Sensitivity toggle (collapsed pill clearly labeled `Sensitivity: Unvalidated ONI What-Ifs`): allows inspecting `Typical (Validated)` alongside `ONI 2.4`, `ONI 2.6`, and `ONI 3.0 (Extrapolation)` with a permanent amber disclaimer badge noting that ONI scaling did not improve out-of-sample validation and carries no confidence intervals.
- **Left Canvas (Map or Quadrant, ~58% width):**
  - **Map View:** Crisp D3 Mercator/geoPath SVG of all 73 parent provinces on a pale warm-white canvas with soft drop shadow beneath the archipelago (Image 2 minimalism). Provinces fill by active lens using Tuyot's 5-step rust ramp, sage for typical gain, and stone for the 4 unranked provinces. Elevated vertical pins with crisp stem lines and soft halo dots rise from the 7 Firm Core provinces (or active top 10). Hover shows a lightweight floating tooltip; click locks selection in the Inspector Panel.
  - **Quadrant View:** Synced interactive scatter where hovering highlights the matching list row and clicking selects that province in the Inspector Panel.
- **Right Panel (Live Province Inspector + Synced Top-10 Strip, ~42% width):**
  - Default state (no province clicked): Shows the **National Typical Summary** plus the clickable **Ranked List** for the active lens (highlighting the 6–7 Firm Core and ranks 8–14 margin).
  - Selected province state (on click from map, quadrant, list, or search):
    1. **Header:** Province name, region, tier pill (`Likely High`, `Uncertain`, `Typical Gain`, or `Unranked`), and `Back to Top-10` button.
    2. **Animated KPI Strip (`AnimatedStat`):** Typical milled rice at risk (`t`), palay at risk (`t`), typical % loss, and 2023 poverty `%`.
    3. **Ecosystem Breakdown (Irrigated vs. Rainfed):** Horizontal 80% confidence interval bars comparing irrigated (`#2474A6`) and rainfed (`#955D34`) typical % loss against national means.
    4. **Rankings Matrix:** Compact 4-chip row showing this province's rank across `Composite`, `Tonnes`, `% Loss`, and `Tonnes x Poverty` plus its 5,000-draw top-10 share (explicitly labeled as long-run uncertainty, not 2027 odds).
    5. **39-Year Quarterly Harvest Chart (1987–2025):** Loaded on demand from `web/public/data/provinces/<slug>.json`. Draws actual vs. expected dry-season/quarterly palay harvest with El Niño quarters shaded in soft rust, ecosystem switcher (`Irrigated` / `Rainfed` / `Combined`), and interactive hover scrub tooltip showing exact year, quarter, actual tonnes, expected tonnes, and `%` anomaly.
    6. **Unranked Province Card (Guardrail 1):** Clicking Basilan, Batanes, Sulu, or Tawi-Tawi displays a clean amber-bordered notice explaining they fell below the 500 t quarterly dry-season floor (or Q3-only), alongside their 2023 poverty rate, reinforcing that unranked does not mean zero risk.

### Act 3: Hypotheses, Guardrails, and Sources
- **Hypothesis Verdict Table:** Crisp 4-row summary (`H1` Supported, `H2` Supported, `H3` Supported with caveat, `H4` Not supported) with exact test statistic, p-value, and one-sentence plain-English meaning.
- **Seven Mandatory Guardrails:** Clean numbered accordion (openable individually or "Expand all") carrying all 7 guardrails verbatim in substance from `findings.md` (unranked != safe, typical != 2027 odds, Eastern Seaboard 2026–27 PAGASA tension, PSA poverty caution, typhoon wet-shock check, 1987–88 flat-edge sensitivity, conventional ONI vs. NOAA RONI).
- **Minimal Colophon / Sources Footer:** Compact APA data source list (PSA OpenSTAT, NOAA CPC ERSSTv6, UCSB CHIRPS, NAMRIA/PSGC boundaries, NOAA STAR VHI) and Tuyot project credits.

## 6. Data Export Contract (`R/30_export_web.R`)

R generates all files under `web/public/data/` from `data/processed/` and runs automated `stopifnot()` checks before exiting:

| Output File | Source Inputs | Purpose & Size Target |
|---|---|---|
| `summary.json` | `scenarios.csv`, `priority_lists.csv`, `findings.md` verified constants | Hero KPIs, national irrigated/rainfed totals + exact covariance 80% CIs, H1–H4 table, 7 guardrails (~8 KB) |
| `story.json` | `deck/*.csv`, `events.csv`, `province_typical_loss.csv` | All 6 Act 1 SVG scenes (harvest clock, ONI stripes, shield, area/yield, 2023-24 pred vs. actual, partial pooling raw vs. shrunk, VHI region scatter) (~35 KB) |
| `provinces.json` | `province_typical_loss.csv`, `priority_lists.csv`, `scenarios.csv`, `layer2.csv`, `poverty_parent.csv`, `boundaries_1987.geojson` | All 73 parent provinces with region, slug, centroid `[lon, lat]`, tier, irrigated/rainfed typical % + 80% CI, 2027 palay/milled/people-fed, 2023 poverty, ranks across all 4 lists + 2023-24 actual replay, redraw share (~45 KB) |
| `scenarios.json` | `scenarios.csv` | Unvalidated `2.4 / 2.6 / 3.0` conventional ONI what-if sensitivity tables (national + per-province) with `extrapolation` flags (~35 KB) |
| `boundaries_1987.geojson` | `data/processed/boundaries_1987.geojson` | Direct copy of dissolved 73-parent province polygons (~380 KB raw, ~100 KB gzipped) |
| `provinces/<slug>.json` (73 files) | `layer1.csv` | Compact 1987–2025 quarterly actual, expected, anomaly %, enso_phase, and event_id per ecosystem for lazy loading on click (~6 KB each) |

### Automated Verification in `R/30_export_web.R`
1. Every `province` key in `provinces.json` matches `boundaries_1987.geojson` (`73` exact matches, zero orphans).
2. Every `slug` in `provinces.json` has a corresponding `web/public/data/provinces/<slug>.json` file.
3. National typical net total in `summary.json` equals `777167` t palay (`+- 1 t`) and `505158` t milled rice (`+- 1 t`), and sum of `provinces.json` ranked tonnes equals the national net total.
4. Firm core count (`7` provinces: Iloilo, Zamboanga del Norte, Maguindanao, Cotabato, Zamboanga del Sur, Bohol, Sultan Kudarat) and unranked count (`4` provinces: Basilan, Batanes, Sulu, Tawi-Tawi) are asserted explicitly.

## 7. Frontend Module Boundaries (`web/`)

Stack: **Vite + React 19 + TypeScript + Tailwind CSS v4 + D3 (`d3-geo`, `d3-scale`, `d3-shape`) + GSAP (`gsap`, `ScrollTrigger`) + Lenis**.

```text
web/
  public/
    fonts/                 # Copied SIL OFL Geist, Geist Mono, Instrument Serif TTFs
    data/                  # Generated exclusively by R/30_export_web.R
  src/
    styles/tokens.css      # Locked color variables, font-face declarations, paper grain
    data/
      types.ts             # Strict TypeScript interfaces matching R export schema
      useTuyotData.ts      # Initial parallel fetch + cached lazy province history loader
    motion/
      SmoothScroll.tsx     # Single Lenis instance synced to gsap.ticker
      ScrollRevealText.tsx # Word-level muted-to-ink reveal with moving rust cursor
      AnimatedStat.tsx     # easeOutExpo tabular-nums counter
      StickyPrefixRoll.tsx # GSAP-driven "Help goes first to" 7-province bridge
    charts/
      StoryStage.tsx       # Switches/morphs the 6 Act 1 SVG scenes cleanly
      PhilippinesMap.tsx   # Minimalist D3 SVG choropleth + elevated pins + tooltip
      PriorityQuadrant.tsx # Synced log-tonnes vs. % loss scatter + typical-gain strip
      ProvinceTimeline.tsx # Interactive 1987-2025 quarterly harvest chart with scrub tooltip
    sections/
      Hero.tsx             # Opening display hero + parallax pointers + 4-stat strip
      ScrollyStory.tsx     # Act 1 sticky split-screen + progress bar + mobile stack fallback
      Explorer.tsx         # Act 2 synced map/quadrant, list tabs, sensitivity drawer, inspector
      GuardrailsFooter.tsx # Act 3 H1-H4 table, 7 guardrails accordion, APA sources
    App.tsx
```

## 8. Responsive Fallback, Error Handling, and Deployment

- **Mobile & Tablet (`< 1024px`):** `gsap.matchMedia()` disables sticky pinning in Act 1 and stacks each chapter's text cleanly above its SVG chart so QR-code visitors on phones scroll naturally without clipping. Act 2 stacks the search bar, map/quadrant, and province inspector vertically.
- **Loading & Fetch Resilience:** Skeleton placeholders hold exact chart aspect ratios while JSON loads (`ScrollTrigger.refresh()` runs after fonts and data settle so pinned trigger heights stay exact). If an individual province history fetch fails, the Inspector displays an inline retry button while keeping all summary metrics visible.
- **Deployment & Offline Backup:**
  - Configure Vercel project root to `web/` (`npm run build` -> `dist/`), with `vercel.json` caching `public/data/` and `public/fonts/` cleanly.
  - Verify `npm run build` and `tsc --noEmit` succeed cleanly and spot-check live numbers against `findings.md`.
  - Keep `npm run preview` verified locally on the presenting laptop as a zero-internet fallback.
