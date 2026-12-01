# Tuyot

**Which Philippine provinces and regions typically lose the most rice when El Niño hits, and where should help go first in 2026–27?**

---

## About

*Tuyot* is Filipino for "parched." Nearly half (**44.5%**) of Philippine palay is harvested in January–June—the exact dry-season window El Niño hits. With a very strong El Niño active in late 2026 and its worst dry-season effects expected in March–June 2027, aid is limited and must be pre-positioned carefully.

Tuyot combines **39 years** of province-level PSA palay harvests (**1987–2025**, harmonized to 73 parent provinces on 1987 borders) with NOAA conventional ONI, CHIRPS rainfall, PSA 2023 poverty, and an independent NOAA STAR rice-masked VHI satellite check. Honest event-level validation showed that regression and decision trees cannot forecast which single province will get hit hardest next event, so Tuyot uses per-farm-type hierarchical mixed models to estimate each region's and province's **typical El Niño dry-season loss with 80% uncertainty intervals**, then ranks a **6–7 province firm core** for 2026–27 preparedness.

## Hypotheses and Verdicts

| | Hypothesis | Verdict |
|---|---|---|
| **H1** | Palay harvest anomalies are lower in El Niño quarters than in neutral quarters. | **Supported** (−6.31 pp, paired `p = 7.77e-6`; year-block permutation `p = 0.028` one-sided, `0.0004` without 1987–89) |
| **H2** | Rainfed farms lose a larger share than irrigated farms in El Niño dry seasons. | **Supported** (−12.15 pp worse, paired `p = 2.4e-7`; 42/49 provinces, 10/11 events) |
| **H3** | Stronger El Niños are associated with bigger dry-season losses. | **Supported with caveat** (−9.64 pp per +1 ONI, mixed `p = 0.025`; halves to −4.77 pp, `p = 0.096` without 1997–98) |
| **H4** | Irrigation's protection shrinks in stronger El Niños. | **Not supported** (opposite sign −5.05 pp, mixed `p = 0.246`) |

## Key Headline Results (2027 Q1–Q2 Typical El Niño)

- **National typical loss:** **777,167 t palay** (8.25%; 80% CI: 536k–1.02M t palay) = **505,158 t milled rice** (80% CI: 349k–662k t milled), equivalent to annual rice for **4.60M people** (eaten, 109.874 kg) or **3.93M people** (available, 128.43 kg).
- **Primary loss channel:** Reduced area harvested drives national loss in **8 of 11** losing events (−4.87% area vs. −2.08% yield).
- **Independent satellite check:** Typical loss maps align with NOAA STAR rice-masked VHI (`r = 0.68` irrigated, `0.62` rainfed; regional `r = 0.81` / `0.62`).
- **Firm Core (6–7 provinces):** **Iloilo, Zamboanga del Norte, Maguindanao, Cotabato, Zamboanga del Sur, Bohol, and Sultan Kudarat** (with ranks 8–14 forming a close margin).

## Data Sources

| Dataset | Source | Coverage | Role |
|---|---|---|---|
| Palay production & area (irrigated vs. rainfed) | PSA OpenSTAT (`0012E4EVCP0`, `0022E4EAHC0`) | Province × quarter, 1987–2025 | Core harvest outcome |
| Conventional Oceanic Niño Index (ONI) | NOAA CPC `oni.ascii.txt` (ERSSTv6) | Monthly 3-month seasons, 1950–2026 | Lagged ENSO phases & event peaks |
| CHIRPS v2.0 rainfall | UCSB CHC via NOAA ERDDAP | 0.05° grid, Jan 1987–Feb 2025 | Drought mechanism & wet-shock check only |
| Province boundaries | faeldon/philippines-json-maps (NAMRIA/PSA PSGC 3Q 2026) | 18 regions, dissolved to 73 parents | Area-weighted rainfall & maps |
| Provincial poverty (2023) | PSA OpenSTAT (Tables 2 & 6) | 2023 full-year, population-weighted | Priority score only |
| Per-capita rice consumption | PSA OpenSTAT (`0011E5EPCC1`) | 109.874 kg eaten (+ 128.43 kg available) | People-fed equivalents |
| Rice-masked VHI | NOAA STAR | Weekly, 1987–2025, 70 parents | Independent satellite check only |

## Reproduction

Install R 4.6+ and run `R/run_all.R` from the project root. Script `R/00_packages.R` installs and verifies all 11 CRAN packages, then scripts `R/01`–`R/31` run sequentially with automated `stopifnot()` checks to regenerate `data/processed/` and all 26 PNGs in `output/figures/`.

## Documentation & Handoff Files

- `outline.md` — Google Docs-ready paper outline with exact source and figure pointers
- `findings.md` — Single source of truth for results, priority lists, figure index, and Panel Q&A study sheet
- `PIPELINE.md` — Clean Dataset Summary, 5-step OSEMN walkthrough, key data-cleaning fixes, and full Data Dictionaries (`layer1.csv`, `layer2.csv`)
- `MODEL.md` — Clean Model Card, 9 Judgment Calls, statistical tests, validation summary, VHI check, and 2027 exposure/priority methodology
- `RESEARCH.md` — Unified external research: climate/agronomic mechanisms, 2026–27 live updates, APA 7 citations (Part 1), and curated historical El Niño aid highlights & 2026–27 announcements (Part 2)
- `ROADMAP.md` — Project phases, definition of done, and task status
- `docs/decisions.md` & `docs/dev-logs/` — Behind-the-scenes dev decision log (`D01`–`D75`), full build logs (`pipeline-build-log.md`, `model-build-log.md`), and full 8-province 1997–2026 aid archive (`aid-archive-1997-2026.md`)
