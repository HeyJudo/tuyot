# Tuyot

**El Niño and Philippine rice: which provinces lose the most, and where should help go first in 2026-27?**

*Tuyot* is Filipino for "parched" or "dried up."

PAGASA says a very strong El Niño is active in late 2026 and will last into early 2027. Its worst effect on rice comes in the 2027 dry-season harvests. El Niño does not hit every province the same way, and aid (water pumps, seeds, cash) is limited. This project builds a province-level dataset covering 1987-2024 to measure El Niño's past damage to rice, predict which provinces are most at risk now, and turn that into a priority map.

> Final project for Introduction to Data Science (Chapter 7). Presentation: December 3, 2026.
> Status: **planning complete, pipeline in progress.**

## Research question and hypotheses

| | Hypothesis | Method |
|---|---|---|
| H1 | Rice harvest is lower in El Niño quarters than in neutral quarters. | z-scores, paired t-test |
| H2 | Rainfed farms lose more than irrigated farms. | Regression with an interaction term |
| H3 | Stronger El Niños are associated with bigger losses. | Regression |
| H4 | Irrigation's protection shrinks in very strong El Niños. | Regression by El Niño strength, irrigated vs rainfed |

## Data sources

| Data | Source | Level | Years |
|---|---|---|---|
| Rice (palay) production and area harvested, irrigated vs rainfed | [PSA OpenSTAT](https://openstat.psa.gov.ph/) | Province x quarter | 1987-2024 |
| Oceanic Niño Index (ONI) | [NOAA Climate Prediction Center](https://www.cpc.ncep.noaa.gov/products/analysis_monitoring/ensostuff/ONI_v5.php) | Monthly, global | 1950-present |
| CHIRPS rainfall | [UCSB Climate Hazards Center](https://www.chc.ucsb.edu/data/chirps) via [NOAA ERDDAP](https://coastwatch.pfeg.noaa.gov/erddap/griddap/chirps20GlobalMonthlyP05.html) | 0.05° grid, monthly | 1981-present |
| Poverty incidence | [PSA Official Poverty Statistics](https://psa.gov.ph/statistics/poverty) | Province | 2018, 2021, 2023 |
| Province boundaries | Administrative level 2 shapefiles | Province | Current |

## Pipeline

The pipeline follows the OSEMN process (Obtain, Scrub, Explore, Model, iNterpret) and an ETL design.

```mermaid
flowchart LR
    A[Extract<br>PSA, ONI, CHIRPS,<br>poverty, boundaries] --> B[Transform<br>clean, match provinces,<br>merge split provinces]
    B --> C[Layer 1<br>province x quarter x ecosystem<br>harvest anomalies]
    C --> D[Layer 2<br>province x ecosystem x<br>El Niño event]
    C --> E[Explore and test<br>maps, z-scores, t-test]
    D --> F[Model<br>regression, decision tree,<br>leave-one-event-out validation]
    F --> G[Interpret<br>2026-27 scenarios,<br>priority quadrant, dashboard]
```

**Two-layer design**

- **Layer 1** has one row per province, quarter and farm type (irrigated or rainfed). Each harvest is compared with the province's own expected harvest for that quarter, which gives an *anomaly*. This layer drives the maps and statistical tests.
- **Layer 2** has one row per province, farm type and El Niño event. Each row is "one time El Niño hit this province." The models train on this layer and are tested by hiding one El Niño event at a time, then predicting it.

Key methodological choices, each with its reason, are recorded in [`docs/decisions.md`](docs/decisions.md). Examples: El Niño strength is lagged to match harvest timing, and the t-test is paired by province to avoid treating thousands of correlated rows as independent.

## Outputs

- A priority quadrant: tonnes of rice at risk vs. percent of harvest lost, colored by poverty rate
- A 2026-27 scenario forecast by province (strong / very strong / extreme El Niño)
- An interactive R Shiny dashboard
- A paper and a presentation built as a data story

## Repository layout

```
.
├── README.md
├── ROADMAP.md            phases and task status
├── CLAUDE.md             context and rules for AI coding agents
├── docs/
│   ├── decisions.md      every methodological decision and its reason
│   └── project-plan-and-paper-outline.md
└── .claude/skills/       agent workflow for pipeline tasks
```

Planned as the pipeline is built: `R/` (numbered scripts plus `run_all.R`), `data/processed/`, `output/figures/`, `app/` (Shiny), `PIPELINE.md`, `MODEL.md`, `findings.md`.

## Tools

R 4.6, tidyverse, sf and terra for spatial data, Shiny for the dashboard.

## Team

- **Dev Team:** Pipeline Lead (data collection, integration, models), Analysis and Visuals (exploration, tests, maps, dashboard)
- **Documentation Team:** Writer A (problem, literature review, purpose), Writer B (dataset, results, conclusion, slides)

## References

- delos Reyes, M. L. F., & David, W. P. (2009). The effect of El Niño on rice production in the Philippines. *The Philippine Agricultural Scientist, 92*, 170-185.
- Stuecker, M. F., Tigchelaar, M., & Kantar, M. B. (2018). Climate variability impacts on rice production in the Philippines. *PLOS ONE, 13*(8), e0201426.
- Funk, C., et al. (2015). The climate hazards infrared precipitation with stations, a new environmental record for monitoring extremes. *Scientific Data, 2*, 150066.
