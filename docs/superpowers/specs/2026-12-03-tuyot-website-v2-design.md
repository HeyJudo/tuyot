# Tuyot Website v2: Breathing Room Redesign

Date: 2026-12-03. Deploy to Vercel today. Supersedes the layout parts of `2026-12-03-tuyot-website-design.md`. Data, exports and guardrails from that spec still hold.

## 1. Intent

Jude previewed v1 and found it sloppy: too much text, too many components, nothing breathes, scroll trackers overlap, every section moves the same way (parallax), the hero is weak, and the map explorer loses people in tabs and controls.

v2 keeps the same data and the same story, and shows less at a time. One idea per screen. One task at a time in the explorer. Each section gets its own motion.

Audience: classmates and the panel at the Dec 3 presentation, on laptops and phones.

## 2. Goals, non-goals, anti-goals

Goals
- Pure white page, strong type hierarchy, generous whitespace.
- Act 1: text left, one chart right. Each step shows one headline, one big number, one sentence.
- One progress indicator for Act 1.
- Different motion per section (table in §6).
- Explorer opens on one task: find your province. A second, secondary path: where help goes first.
- Icons replace words where an icon is clear (Phosphor, already installed).

Non-goals
- No changes to R scripts or `web/public/data/`. No new data.
- No changes to chart math or chart data mapping. Chart styling (spacing, labels, size) may change.
- No dark mode.

Anti-goals (fails even if it works)
- More than one scroll tracker visible at once.
- Parallax as the default motion.
- More than one primary number on screen per story step.
- Explorer showing all controls at once on arrival.
- Any wording that turns the 7-province firm core into a hard top 10 or a 2027 forecast.

## 3. Constraints (unchanged, from handoff §3)

- Display only. Browser reads `web/public/data/*.json`, computes nothing statistical. Formatting numbers is fine.
- Palay vs milled rice always labeled. Milled = palay × 0.65 comes from R, never computed here.
- Conventional ONI only.
- Firm core = 7 provinces plus a close margin.
- ONI 2.4 / 2.6 / 3.0 what-ifs stay separate from the validated typical risk, with a permanent disclaimer shown whenever a what-if is active. 3.0 flagged as extrapolation.
- Unranked provinces (Basilan, Batanes, Sulu, Tawi-tawi) stay searchable, with unranked reason and 2023 poverty rate.
- H1–H4 and all 7 guardrails present on the page.
- Stack stays: Vite 6, React 19, TS, Tailwind v4, D3, GSAP ScrollTrigger, Lenis, Motion, Phosphor. No new dependencies. `npm run build` must pass with 0 errors.

## 4. Approaches considered

| | Approach | Trade-off |
|---|---|---|
| A | Polish v1 in place | Fastest. Explorer clutter is structural, so trimming controls one by one won't fix it. |
| **B (chosen)** | New layout shell, reuse chart code | Rewrite Hero, ScrollyStory, bridge, Explorer, Footer layout. Reuse `StoryStage` scene components, `PhilippinesMap`, `PriorityQuadrant`, `ProvinceTimeline`, `useTuyotData`, `AnimatedStat`/`ScrollRevealText` where they fit. The mess is in the chrome around the charts. Charts already match the R exports. |
| C | Full rewrite including charts | Cleanest, but risks breaking verified chart numbers on deploy day. |

Jude picked B.

## 5. Page structure

```
[Hero]            one sentence + odometer number + ONI ribbon + scroll cue
[Act 1 Story]     6 steps, sticky split: text left / chart right, one rail
[Bridge]          "Help goes first to" + firm-core roll (keep StickyPrefixRoll idea)
[Act 2 Explorer]  search first; "Where help goes first" second; advanced tucked away
[Act 3 Footer]    H1–H4 verdicts, 7 guardrails, sources
```

### 5.1 Hero (rewrite `sections/Hero.tsx`)

```
Tuyot                                   Story  Explorer  Method
                                                     (thin top nav)

A typical El Niño puts
505,158 t
of milled rice at risk.
777,167 t palay · 80% range 349k–662k t milled

▮▮▮▮▮▮▮▮▮▮▮▮▮▮▮▮▮▮▮▮▮▮▮▮▮▮▮▮▮▮▮▮▮▮▮▮▮  ONI 1987–2026 ribbon
                     ↓ scroll
```

- One sentence, the number as the visual anchor. Remove the scope ledger and the 4-stat strip. "4.60M people's annual rice" moves to story step 06.
- Number rolls up like an odometer on load (digit columns sliding, not a plain count-up).
- ONI ribbon: thin full-width band, draws in left to right on load. Hover still shows season and ONI value.
- Nav: wordmark plus 3 anchor links. No subtitle text.

### 5.2 Act 1 story (rewrite `sections/ScrollyStory.tsx`)

Each of the 6 steps shows, on the left:

```
 01 ●  [icon] Dry-season trap
 02 │
 03 │   Nearly half of Philippine rice
 04 │   grows in the dry window
 05 │
 06 │   44.5%
         of yearly palay is harvested Jan–Jun,
         the months El Niño dries fields.
```

- Left: one numbered step rail (01–06). Active number in ink with a filled dot, others muted. Rail fill tracks scroll. Clicking a number scrolls to that step.
- Text column: icon + short tag, headline, one big number (with its unit), one sentence. Nothing else.
- Remove: fixed top rust progress bar, chapter dots above the chart, 3-metric row under the text, 3 callouts under the chart.
- Right: the existing `StoryStage` scene for that step, sticky, vertically centered. Scenes crossfade between steps.
- Step 04 keeps its forecast / partial-pooling toggle inside the chart (it is evidence, not clutter).
- Mobile (<lg): stacked, chart under each step's text, no rail.

Big number per step (from the current `BEATS` copy):

| Step | Icon (Phosphor) | Big number | Sentence carries |
|---|---|---|---|
| 01 Dry-season trap | `SunDim` | 44.5% | Jan–Jun share, El Niño months |
| 02 Twelve El Niños | `Thermometer` | −6.31 pp | El Niño vs neutral quarters, p = 0.028 |
| 03 Irrigation shield | `Drop` | −12.15 pp | rainfed vs irrigated, 42 of 49 provinces |
| 04 Honest modeling | `Scales` | ρ = −0.10 | single-year forecast failed, so we pool |
| 05 Satellite check | `Planet` | r = 0.81 | VHI never in the model, still tracks |
| 06 Typical risk | `Grains` | 505,158 t milled | 80% range, 4.60M people's annual rice |

Stats dropped from the left column (3.32×, 29.24 pp RMSE, 10/11 events, 8/11 area-driven, r = 0.68/0.62, 1.76M t) remain visible inside the charts or the H1–H4 table. None are deleted from the page entirely unless they were only in the removed callouts. Builder: if a stat was only in a removed callout, put it in that step's sentence or chart caption.

### 5.3 Bridge (keep `motion/StickyPrefixRoll.tsx`, restyle)

"Help goes first to" pinned, the 7 firm-core names roll past one at a time. Clicking a name jumps to the explorer with that province selected (existing behavior). Add a small "and a close margin" line after the 7th name.

### 5.4 Act 2 explorer (rewrite `sections/Explorer.tsx`)

Three states. Only one task is visible at a time.

State 1, arrival (default):
```
         Find your province
   [ 🔍  Type a province…            ]
         or  ◎ See where help goes first

   (map below, all provinces in light gray, quiet)
```

State 2, a province picked (search, map click, or bridge jump):
```
  map (left, zooms toward province)   │  Iloilo                      ✕
                                      │  Western Visayas
                                      │  12,345 t milled at risk
                                      │  (18,992 t palay) · 8.1% loss
                                      │  80% range …
                                      │  [irrigated vs rainfed bars]
                                      │  [1987–2025 timeline]
                                      │  Firm core #1  ·  poverty 2023 x%
```
- Card shows the province's typical risk first. Rank and lens detail below.
- Unranked provinces: card shows "Unranked" with reason and 2023 poverty rate, never blank.
- ✕ returns to State 1. Card exits the same way it entered.

State 3, "Where help goes first":
```
  map with 7 firm-core provinces filled purple, rest gray
  list: 1 Iloilo … 7 Sultan Kudarat, then "close margin" divider
  click any → State 2
```

Advanced, behind one "More ways to look" disclosure (closed by default), available in States 2 and 3:
- Ranking lens (5 lenses).
- Map / priority quadrant switch.
- ONI what-if (Typical, 2.4, 2.6, 3.0). Disclaimer shown permanently while any what-if is active. 3.0 labeled extrapolation.

Map colouring per state (Jude approved):
- State 1: all provinces light gray.
- State 2: gray, only the picked province filled with its risk colour (main-lens ramp) and outlined.
- State 3: full priority colouring by the active lens (main by default), firm-core 7 outlined in purple. Legend shown only in State 3.

Also inside the advanced panel (builder's call, Claude): the national totals strip (palay, milled, people fed, switching with the what-if, from `scenarios.national`) and the full list of 69 ranked provinces for the active lens.

What-if in the province card (Claude's call, guardrail-safe): the typical number stays on top. The what-if appears as a separate labelled line under it ("If ONI 2.6: …"), with the disclaimer right beside it.

Close margin = main ranks 8–14, same as v1 (Claude's call).

Reuse `PhilippinesMap`, `PriorityQuadrant`, `ProvinceTimeline`, `EcosystemCIBars`, and the inspector's data logic. Rewrite layout and controls only.

### 5.5 Act 3 footer (restyle `sections/GuardrailsFooter.tsx`)

- H1–H4: 4 rows, each with verdict icon, statement, one stat. Detail on expand.
- 7 guardrails: accordion, all collapsed by default, titles visible.
- Sources: small type at the bottom.

## 6. Motion per section

| Section | Motion | Tool |
|---|---|---|
| Hero | Odometer digit roll on load. ONI ribbon draws left to right. | Motion |
| Act 1 | Sticky split. Chart scenes crossfade (opacity + 2% scale). Headline words reveal gray to ink once per step. Rail fill scrubs with scroll. No parallax. | GSAP ScrollTrigger |
| Bridge | Pinned prefix, names roll vertically. | existing |
| Act 1 → Act 2 | Explorer section slides up over the bridge (stack reveal). | GSAP / CSS sticky |
| Explorer | Springs. Map zooms toward the picked province. Card enters from the province's side and exits the same way. Interruptible. Critically damped (bounce 0, ~0.4 s) by default. | Motion |
| Footer | Accordion height springs. Nothing else moves. | Motion |

Press feedback on all buttons (scale 0.97 on press). `prefers-reduced-motion`: replace slides, zooms and rolls with short crossfades; odometer shows final value.

## 7. Visual system

- Ground `#ffffff`. Keep the locked semantic colors in `index.css`.
- Type: Instrument Serif for the hero sentence and step headlines. Geist for body and UI. Geist Mono, tabular numbers, for every big number. Negative tracking on large sizes, near 0 on body.
- Spacing on an 8 px scale. Act 1 steps at least 100vh tall. Section gaps large.
- Hairlines only where they separate groups. No boxes around charts.
- Max text width ~44ch.

## 8. Deploy

- `npm run build` 0 errors, then `vercel --prod` from `web/`.
- `vercel whoami` currently fails. Jude runs `vercel login` before deploy.

## 9. Left to the builder

- Exact sizes, timings and easings inside the rules above.
- How the stack reveal and the map zoom are built, as long as they are interruptible and respect reduced motion.
- Map zoom method (SVG viewBox animation or transform).
- Icon choices can change if a Phosphor icon reads better.
- Splitting large components into smaller files only where the rewrite needs it.
