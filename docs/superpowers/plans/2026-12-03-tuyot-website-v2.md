# Tuyot Website v2 Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Rebuild the layout of `web/` so each screen shows one idea, the explorer shows one task at a time, and each section moves differently, then deploy to Vercel.

**Architecture:** Keep data loading (`useTuyotData`) and chart drawing (`StoryStage` scenes, `PhilippinesMap`, `PriorityQuadrant`, `ProvinceTimeline`, `EcosystemCIBars`). Rewrite the sections around them. Pure explorer logic moves to `src/lib/explorer.ts` so it can be checked with Node's built-in assert.

**Tech Stack:** Vite 6, React 19, TypeScript, Tailwind v4, D3, GSAP ScrollTrigger, Lenis, Motion, Phosphor. Node 24 (runs `.ts` directly).

**Spec:** `docs/superpowers/specs/2026-12-03-tuyot-website-v2-design.md`

## Global Constraints

- No new dependencies. No changes to `R/` or `web/public/data/`.
- Browser computes nothing statistical. Number formatting only. Never compute milled from palay.
- Palay vs milled rice labeled wherever a tonnage appears.
- What-if (ONI 2.4 / 2.6 / 3.0) never replaces the typical number. Disclaimer (`scenarios.disclaimer`) visible whenever a what-if is active. 3.0 labeled "Extrapolation".
- Firm core is 7 provinces plus a close margin (main ranks 8–14). Never "top 10", never "2027 forecast".
- Unranked provinces (Basilan, Batanes, Sulu, Tawi-tawi) searchable, card shows `unranked_reason` and 2023 poverty.
- H1–H4 and all 7 guardrails stay on the page.
- Exactly one scroll tracker for Act 1. No parallax.
- Every animation respects `prefers-reduced-motion` (crossfade or final state).
- `npm run build` in `web/` passes with 0 errors after every task.
- Commits: no co-author lines (repo CLAUDE.md overrides).
- Checks run with `node checks/<name>.check.ts` from `web/`. `checks/` sits outside `src/` so `tsc` ignores it. Files under `src/lib/` that checks import must use only `import type` from other modules.

## Review Focus

1. Search with no match ("xyz") shows a "No province matches" line, not an empty box. Check in Task 1.
2. Picking an unranked province (Sulu) shows a full card with reason and poverty, and the map still highlights it. Check in Task 1 (`mapFill` for unranked in `province` state) and Task 5 manual step.
3. What-if active while a province card is open: typical stays on top, what-if line plus disclaimer below. For unranked or typical-gain provinces the what-if line is absent. Check in Task 1.
4. Bridge name click while the explorer is in "help" state lands in "province" state for that province. Task 5 manual step.
5. 375 px width: no horizontal scroll, story stacks, explorer card sits under the map. Task 7 manual step.

---

### Task 1: Explorer logic module

**Files:**
- Create: `web/src/lib/explorer.ts`
- Create: `web/checks/explorer.check.ts`
- Modify: `web/src/charts/PhilippinesMap.tsx:61-113` (move `TIER_COLOR`, `LOSS_RAMP`, `GAIN_FILL`, `UNRANKED_FILL`, `rankBin`, `whatIfBin`, `fillFor` into `lib/explorer.ts` and re-import them; keep the existing exports working by re-exporting)

**Interfaces:**
- Produces:
  - `type ExplorerState = "find" | "province" | "help"`
  - `const MUTED_FILL = "#ecece9"` (same as `UNRANKED_FILL` for now; separate name because meaning differs)
  - `fillFor(p, lens, scenario, scenarios): string` (moved, unchanged)
  - `mapFill(p: ProvinceRecord, state: ExplorerState, selectedSlug: string | null, lens: RankingLens, scenario: OniScenarioKey, scenarios: ScenariosData): string`
    - `"find"`: `MUTED_FILL` for all.
    - `"province"`: `fillFor(...)` for the selected province, `MUTED_FILL` for the rest. Unranked selected → `UNRANKED_FILL` (the map outlines it, Task 5).
    - `"help"`: `fillFor(...)` for all.
  - `searchProvinces(provinces: ProvinceRecord[], query: string, limit = 6): ProvinceRecord[]` — trims, case-insensitive, ignores spaces and hyphens. Name-prefix matches first, then substring matches on province or region, each group alphabetical. Empty query → `[]`.
  - `firmCoreAndMargin(provinces): { core: ProvinceRecord[]; margin: ProvinceRecord[] }` — core = `firm_core` sorted by `firm_core_order` (7). margin = `ranks.main` in 8..14 sorted by rank (7).
  - `whatIfLine(p, scenario, scenarios): { label: string; milled_t: number; palay_t: number; loss_pct: number; extrapolation: boolean } | null` — null when scenario is `"typical"`, province unranked, or no slice. label = `"If ONI 2.4"` / `"If ONI 2.6"` / `"If ONI 3.0"`. `extrapolation` true only for `"3"`.

- [ ] **Step 1: Write the failing check** in `web/checks/explorer.check.ts`. Load real data with `JSON.parse(readFileSync("public/data/provinces.json"))` and `scenarios.json`. Assertions:
  - `searchProvinces(ps, "xyz")` length 0. `searchProvinces(ps, "")` length 0.
  - `searchProvinces(ps, "iloi")[0].slug === "iloilo"`.
  - `searchProvinces(ps, "tawi tawi")[0].province === "Tawi-tawi"` and `searchProvinces(ps, "SULU")[0].ranked === false`.
  - `firmCoreAndMargin(ps).core.map(p => p.province)` deep-equals `["Iloilo","Zamboanga del Norte","Maguindanao","Cotabato","Zamboanga del Sur","Bohol","Sultan Kudarat"]`. `margin.length === 7` and `margin[0].ranks.main === 8`.
  - `mapFill(any, "find", ...) === MUTED_FILL` for every province.
  - In `"province"` with `selectedSlug = "iloilo"`: Iloilo fill `=== fillFor(iloilo, "main", "typical", sc)`, Bohol fill `=== MUTED_FILL`.
  - In `"help"`: every province fill equals `fillFor(p, "main", "typical", sc)`.
  - `whatIfLine(iloilo, "typical", sc) === null`. `whatIfLine(sulu, "2.6", sc) === null`. `whatIfLine(iloilo, "3", sc)` has `extrapolation === true` and `label === "If ONI 3.0"` and `milled_t === sc.by_oni["3"]["iloilo"].milled_t`.
  - Print `explorer checks: N passed`.

  (Confirm real province names/slugs from `provinces.json` before writing; adjust slugs, not intent.)

- [ ] **Step 2: Run it, expect failure** — `node checks/explorer.check.ts` → fails: cannot find `../src/lib/explorer.ts`.
- [ ] **Step 3: Implement `web/src/lib/explorer.ts`** per Interfaces. Move the fill code out of `PhilippinesMap.tsx` and import it back.
- [ ] **Step 4: Run** `node checks/explorer.check.ts` → `explorer checks: N passed`. Run `npm run build` → 0 errors.
- [ ] **Step 5: Commit** `feat(web): explorer logic module with checks`

---

### Task 2: Visual system and hero

**Files:**
- Modify: `web/src/index.css` (add type utilities)
- Create: `web/src/motion/Odometer.tsx`
- Rewrite: `web/src/sections/Hero.tsx`
- Delete when unused: `web/src/motion/AnimatedStat.tsx` (only if no other import remains after Task 6)

**Interfaces:**
- Produces in `index.css`: `.type-display` (Instrument Serif, `clamp(2.5rem, 6vw, 5rem)`, line-height 1.02, tracking -0.02em), `.type-headline` (Instrument Serif, `clamp(2rem, 3.2vw, 2.75rem)`, line-height 1.08, tracking -0.015em), `.type-number` (Geist Mono 500, tabular-nums, tracking -0.03em), `.type-body` (Geist 17px/1.6, tracking 0), `.type-label` (Geist Mono 12px, tracking 0.02em, uppercase off). Tasks 3–6 use these, not ad-hoc sizes.
- Produces: `<Odometer value={number} format={(n) => string} className? />` — splits the formatted string into characters. Digits render as a vertical 0–9 column that springs (`bounce: 0`, ~0.9 s, staggered 40 ms right to left) to its digit on mount. Non-digits render static. Reduced motion → final string, no roll.
- Consumes: `summary.national.typical_milled_t`, `typical_palay_t`, `typical_milled_lo80`, `typical_milled_hi80`, `oni_seasons`.

- [ ] **Step 1: Hero layout** per spec §5.1. Exact copy:
  - Nav: wordmark `Tuyot`, links `Story` (#story), `Explorer` (#explorer), `Method` (#method).
  - Line 1 (`.type-display`): `A typical El Niño puts`
  - Line 2 (`.type-number`, `clamp(3.5rem, 10vw, 8rem)`): `<Odometer>` showing `505,158 t`
  - Line 3 (`.type-display`): `of milled rice at risk.`
  - Sub (`.type-label`, muted): `777,167 t palay · 80% range 349k–662k t milled` — all values from `summary.national`, formatted, not typed in.
  - ONI ribbon: keep `oniStripeColor` and hover readout from v1, height 28–40 px, full width, draws in with a left-to-right `clipPath` reveal (~1.2 s) after the odometer starts.
  - Scroll cue: Phosphor `ArrowDown`, gentle 2-cycle nudge then still. Hidden under reduced motion.
  - Removed: scope ledger, 4-stat strip, nav subtitle.
- [ ] **Step 2: Verify** — `npm run build` 0 errors. `npm run dev`, load `/`: hero fits one viewport at 1440×900 and 375×812, odometer settles on `505,158 t`, ribbon hover shows season + ONI.
- [ ] **Step 3: Commit** `feat(web): v2 hero with odometer and type system`

---

### Task 3: Act 1 story

**Files:**
- Rewrite: `web/src/sections/ScrollyStory.tsx`
- Modify: `web/src/charts/StoryStage.tsx:2507-2548` (transition only: crossfade opacity + scale 0.98→1, no y-offset)

**Interfaces:**
- Consumes: `StoryStage({ beat, story, summary })` unchanged.
- Section root gets `id="story"`.

- [ ] **Step 1: Replace `BEATS`** with `{ num, icon, tag, heading, value, sentence }`. Exact copy:

| num | icon | tag | heading | value | sentence |
|---|---|---|---|---|---|
| 01 | `SunDim` | Dry-season trap | Nearly half of Philippine rice grows in the dry window | 44.5% | of yearly palay is harvested Jan–Jun, the months El Niño dries fields. That is 9.42M t in a normal dry season. |
| 02 | `Thermometer` | Twelve El Niños | El Niño quarters harvest less | −6.31 pp | El Niño quarters fall this far below neutral ones across 39 years. Severe drops happen 3.32× as often (p = 0.028). |
| 03 | `Drop` | Irrigation shield | Irrigation is the shield | −12.15 pp | Rainfed palay loses this much more than irrigated in the same province, in 42 of 49 provinces. Lost area, not yield, drove 8 of 11 losing events. |
| 04 | `Scales` | Honest modeling | Single-year forecasts fail, so we pool | ρ = −0.10 | Regression and trees could not predict which provinces 2023–24 hit hardest. So we estimate each province's typical loss, pulled toward its region. It beat raw averages in 10 of 11 events. |
| 05 | `Planet` | Satellite check | Satellites see the same pattern | r = 0.81 | Rice-field vegetation stress (VHI) never enters the model, yet it tracks PSA losses by region. Province level: r = 0.68 irrigated, 0.62 rainfed. |
| 06 | `Grains` | Typical risk | What a typical El Niño puts at risk | 505,158 t milled | 777,167 t palay. 80% range 349k–662k t milled, enough rice for 4.60M Filipinos for a year. The worst single event, 1997–98, cost 1.76M t. |

  Step 06 numbers come from `summary.national` fields, not literals. Steps 01–05 literals match v1 `BEATS` exactly.

- [ ] **Step 2: Desktop layout (lg+).** 12-col grid, text cols 1–5, chart cols 6–12 sticky `top-0 h-[100dvh]` centered. Each step `min-h-[100dvh]`, content centered.
  - Step rail: in the text column's left edge, sticky, vertically centered. Numbers 01–06 stacked with 28 px gaps, active in ink with a filled 6 px dot, others `--ink-muted`. A 1 px track behind them fills (scaleY) with section scroll progress. Click a number → `lenis.scrollTo` (or `scrollIntoView`) that step.
  - Step text: `[icon 20px] tag` in `.type-label`, then `.type-headline`, 32 px gap, `value` in `.type-number` at `clamp(3rem, 5vw, 4.5rem)` coloured by v1 tone of its first metric, then `.type-body` sentence max 40ch.
  - Headline words reveal muted → ink once when the step becomes active (reuse `ScrollRevealText` driven by that step's progress 0→0.35).
  - Delete: fixed top progress bar, chapter dots + "01/06" header above chart, 3-metric row, 3 callouts under chart.
- [ ] **Step 3: Mobile (<lg).** Each step: text block then `StoryStage` for that beat, 96 px between steps. No rail.
- [ ] **Step 4: Verify** — build 0 errors. In dev at 1440×900: only one tracker visible anywhere during Act 1. Scroll through all 6, chart crossfades with no vertical slide, step 04 toggle still works. Grep: `grep -n "fixed" src/sections/ScrollyStory.tsx` → no match.
- [ ] **Step 5: Commit** `feat(web): v2 story steps with single rail`

---

### Task 4: Bridge and stack reveal

**Files:**
- Modify: `web/src/motion/StickyPrefixRoll.tsx`
- Modify: `web/src/App.tsx` (wrap bridge + explorer for the stack reveal)

**Interfaces:**
- Consumes: `firmCoreAndMargin` from Task 1 is not needed here. Keep `firmCore: FirmCoreEntry[]`, `onSelectProvince(slug)`.

- [ ] **Step 1: Restyle roll.** Prefix `Help goes first to` in `.type-display`, names in `.type-display` ink, inactive names muted. After the 7th name, a muted line `and a close margin of seven more.` Names stay clickable (existing handler).
- [ ] **Step 2: Stack reveal.** Explorer section gets `relative z-10 bg-white` with a soft top shadow (`0 -24px 48px rgba(17,24,20,0.06)`) and rounded top corners 24 px. Bridge wrapper sticky `top-0` so the explorer slides up over it. Reduced motion: no sticky, plain stacking.
- [ ] **Step 3: Verify** — build 0 errors. Dev: explorer visibly covers the bridge while scrolling. Click `Bohol` in the roll → page scrolls to explorer (selection wiring lands in Task 5).
- [ ] **Step 4: Commit** `feat(web): bridge restyle and stack reveal into explorer`

---

### Task 5: Explorer, one task at a time

**Files:**
- Rewrite: `web/src/sections/Explorer.tsx` (keep `ProvinceInspector` data logic and `EcosystemCIBars`; split them into `web/src/sections/explorer/ProvinceCard.tsx` and `web/src/sections/explorer/AdvancedPanel.tsx`)
- Modify: `web/src/charts/PhilippinesMap.tsx` (new props, zoom, outline)

**Interfaces:**
- Consumes from Task 1: `ExplorerState`, `mapFill`, `searchProvinces`, `firmCoreAndMargin`, `whatIfLine`.
- `ExplorerProps` unchanged. When `selectedSlug` becomes non-null from outside (bridge), state becomes `"province"`.
- `PhilippinesMap` props become: existing props minus nothing, plus `state: ExplorerState`, `outlineSlugs: string[]` (purple 1.5 px outline), `zoomToSlug: string | null`. Fill uses `mapFill`. Zoom: animate the SVG viewBox (Motion `animate` on a MotionValue, spring `bounce: 0, duration: 0.6`) to the selected feature's bounds padded 3×, clamped so it never zooms closer than 1/4 of the full extent. `zoomToSlug = null` → animate back to full extent. Interruptible: new target starts from current viewBox.
- Section root gets `id="explorer"`.

- [ ] **Step 1: State machine** in `Explorer`: `state: ExplorerState` (default `"find"`), plus existing `lens`, `scenario`, `viewMode`, `hoveredSlug`. Transitions: pick result / click map / external slug → `"province"`. `✕` → `"find"` and `onSelectSlug(null)`. "See where help goes first" → `"help"`. In `"help"`, clicking a province → `"province"`. A `Back to priorities` link in the card when the previous state was `"help"`.
- [ ] **Step 2: Find state layout.** Centered column: `.type-headline` `Find your province`, search input (Phosphor `MagnifyingGlass`, 56 px tall, 1 px hairline, focus ring ink), results dropdown from `searchProvinces` (name + region, Enter picks first, arrow keys move). No match → `No province matches "<query>".` Below: text button `◎ See where help goes first` (Phosphor `Target`). Map below, `state="find"`, full extent, quiet.
- [ ] **Step 3: Province state.** lg: map left (cols 1–6), card right (cols 7–12). Card enters with a spring from the side the map sits on (x: -24 → 0, opacity 0 → 1) and exits the same way (`AnimatePresence`). Card content top to bottom:
  - Province name `.type-headline`, region `.type-label`, close `X` button.
  - Ranked: `milled_risk_t` in `.type-number` + `t milled at risk`, line `<palay_risk_t> t palay · <loss_pct>% typical loss`, 80% range line from ecosystem detail as v1 shows it.
  - `whatIfLine` present → separate block: `<label>: <milled_t> t milled · <loss_pct>%` with `Extrapolation` tag when flagged and `scenarios.disclaimer` in small text right under it.
  - Unranked: `Unranked` + `unranked_reason` + `2023 poverty <poverty_pct>%` (or `not reported`).
  - Typical gain: `Typically gains in El Niño` instead of the at-risk number.
  - `EcosystemCIBars`, then `ProvinceTimeline`.
  - Footer line: `Firm core #<firm_core_order>` or `Close margin` (main rank 8–14) or `Main rank <n> of 69`, plus `2023 poverty <x>%`.
  - Map: `state="province"`, `zoomToSlug` = selected, `outlineSlugs` = [selected].
- [ ] **Step 4: Help state.** Map `state="help"`, `outlineSlugs` = firm core slugs, legend (4 ramp swatches + gain + unranked, labels from v1). Right column list: `Help goes first` heading, core 1–7, hairline divider labelled `Close margin`, margin 8–14. Click → province state.
- [ ] **Step 5: Advanced panel.** One `More ways to look` disclosure (Phosphor `SlidersHorizontal`), closed by default, shown in province and help states. Inside, in order: lens tabs (5, v1 labels and hints), Map / Quadrant switch, ONI what-if segmented control (v1 `ONI_OPTIONS`, disclaimer pinned under it while non-typical), national totals strip for the active scenario (`scenarios.national` row or `summary.national` for typical: palay, milled, people fed, each labeled), full ranked list for the active lens (v1 list logic, collapsed to first 14 with `Show all 69`).
- [ ] **Step 6: Verify** — `node checks/explorer.check.ts` passes, build 0 errors. Dev manual:
  - Type `xyz` → no-match line. Type `sulu` → pick → card shows Unranked, reason, poverty, map highlights Sulu.
  - Pick Iloilo, set ONI 2.6 → typical number unchanged on top, what-if block + disclaimer below. Set 3.0 → `Extrapolation` tag.
  - Open help state, then click `Bohol` in the bridge roll above → explorer in province state for Bohol.
  - Pick a province while the map is mid-zoom → zoom redirects without a jump.
- [ ] **Step 7: Commit** `feat(web): v2 explorer with find, province and help states`

---

### Task 6: Footer

**Files:**
- Modify: `web/src/sections/GuardrailsFooter.tsx`

- [ ] **Step 1:** Section `id="method"`. H1–H4 as 4 rows: `VerdictBadge` icon, `statement` (`.type-body` ink), `stat` (`.type-label`). Row click expands `detail` + `meaning` with height spring. 7 guardrails accordion, all collapsed (`openIds` default `[]`), titles visible, `Open all` toggle kept. Sources unchanged, 13px muted. Remove any `AnimatedStat` import; delete `motion/AnimatedStat.tsx` if no imports remain (`grep -rn AnimatedStat src`).
- [ ] **Step 2: Verify** — build 0 errors. Dev: 4 hypotheses and 7 guardrail titles visible without expanding anything.
- [ ] **Step 3: Commit** `feat(web): v2 footer`

---

### Task 7: Polish pass, verify, deploy

**Files:**
- Modify: whichever section files fail the checks below.

- [ ] **Step 1: Reduced motion.** Dev tools → emulate `prefers-reduced-motion: reduce`. Odometer shows final value, ribbon static, story crossfades only, no stack reveal, map jumps without zoom spring, no scroll cue nudge.
- [ ] **Step 2: Widths.** 375, 768, 1280, 1440. No horizontal scroll (`document.documentElement.scrollWidth === innerWidth` in console). Story stacks below lg. Explorer card below map below lg.
- [ ] **Step 3: Guardrail sweep.** `grep -rniE "top 10|top ten|forecast for 2027|2027 forecast" web/src` → no user-facing hits. Every tonnage on screen has `palay` or `milled` next to it.
- [ ] **Step 4: Build.** `npm run build` → 0 errors. `node checks/explorer.check.ts` → passes.
- [ ] **Step 5: Commit** `chore(web): v2 polish pass`
- [ ] **Step 6: Deploy.** Jude runs `vercel login` if `vercel whoami` fails. Then from `web/`: `vercel --prod`. Expected: production URL printed. Open it and repeat Review Focus 1–3 on the live site.
