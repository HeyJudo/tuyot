<div align="center">

# Tuyot

**Which Philippine provinces lose the most rice when El Niño hits, and where should help go first?**

![R](https://img.shields.io/badge/R-4.6-276DC3?logo=r&logoColor=white)
![Shiny](https://img.shields.io/badge/Shiny-dashboard-blue?logo=rstudioide&logoColor=white)
![Status](https://img.shields.io/badge/status-in%20progress-orange)

</div>

---

## About

*Tuyot* is Filipino for "parched." A very strong El Niño is active in late 2026, and its worst effect on rice will land in the 2027 dry-season harvests. El Niño does not hit every province the same way, and aid is limited.

Tuyot combines 37 years of province-level rice harvests (1987-2024) with El Niño strength, rainfall and poverty data. It measures where past El Niños hurt rice the most, predicts which provinces are most at risk in 2026-27, and ranks where help should go first.

## Questions

| | Hypothesis |
|---|---|
| **H1** | Rice harvest drops in El Niño quarters compared with neutral quarters. |
| **H2** | Rainfed farms lose more than irrigated farms. |
| **H3** | Stronger El Niños bring bigger losses. |
| **H4** | Irrigation's protection weakens in very strong El Niños. |

## Data

| Dataset | Source | Coverage |
|---|---|---|
| Rice production and area, irrigated vs rainfed | [PSA OpenSTAT](https://openstat.psa.gov.ph/) | Province x quarter, 1987-2024 |
| Oceanic Niño Index (ONI) | [NOAA CPC](https://www.cpc.ncep.noaa.gov/products/analysis_monitoring/ensostuff/ONI_v5.php) | Monthly, 1950-present |
| CHIRPS rainfall | [UCSB CHC](https://www.chc.ucsb.edu/data/chirps) via [NOAA ERDDAP](https://coastwatch.pfeg.noaa.gov/erddap/griddap/chirps20GlobalMonthlyP05.html) | 0.05° grid, monthly, 1981-present |
| Poverty incidence | [PSA](https://psa.gov.ph/statistics/poverty) | Province, 2018-2023 |
| Province boundaries | Administrative level 2 shapefiles | Province |

## Pipeline

```mermaid
flowchart LR
    A[Extract<br>rice, ONI, rainfall,<br>poverty, boundaries] --> B[Transform<br>clean and match<br>provinces]
    B --> C[Layer 1<br>province x quarter<br>harvest anomalies]
    C --> D[Layer 2<br>province x<br>El Niño event]
    C --> E[Explore and test<br>maps, z-scores,<br>t-test]
    D --> F[Model<br>regression,<br>decision tree]
    F --> G[Interpret<br>2026-27 scenarios,<br>priority map]
```

- **Layer 1** compares every province's quarterly harvest with its own expected harvest. The gap is the *anomaly*.
- **Layer 2** has one row for each time an El Niño hit a province. Models train here and are tested by predicting each past El Niño they never saw.

Every methodological choice and its reason is logged in [`docs/decisions.md`](docs/decisions.md).

## Outputs

- **Priority quadrant:** tonnes of rice at risk vs. percent of harvest lost, colored by poverty rate
- **2026-27 forecast:** province losses under strong, very strong and extreme El Niño scenarios
- **Dashboard:** an interactive R Shiny app to explore provinces and scenarios

## Repository

```
.
├── README.md
├── ROADMAP.md          phases and task status
├── CLAUDE.md           context for AI coding agents
├── docs/
│   └── decisions.md    methodology decisions and reasons
└── .claude/skills/     agent workflow for pipeline tasks
```
