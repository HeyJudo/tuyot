# Decisions

This file wins over every other doc. Add a row when a decision changes. Do not edit old rows. Mark them superseded.

| ID | Date | Decision | Reason |
|---|---|---|---|
| D01 | 2026-11-28 | Say "very strong El Niño", not "super". "Super" only when quoted and attributed. | PAGASA's term is "very strong". "Super" comes from media and DA. |
| D02 | 2026-11-28 | Scope is 1987-2024 (2025 if PSA has full year). | 2026 harvest data is incomplete. |
| D03 | 2026-11-28 | Irrigated share comes from PSA's ecosystem split, not a separate dataset. | PSA reports production and area by irrigated/rainfed per province and quarter. Province-level irrigation budget does not exist. |
| D04 | 2026-11-28 | Loss = anomaly vs the province's own expected harvest for that quarter, from its trend. Not raw harvest. | Raw harvest has strong seasonality and long-term growth. |
| D05 | 2026-11-28 | ONI is lagged to match harvest timing (start: mean of previous 2 quarters). | El Niño peaks Nov-Jan. Damage shows in next year's dry-season harvests (Q1-Q2). |
| D06 | 2026-11-28 | t-test is paired, province as the unit. El Niño quarters vs neutral quarters. La Niña excluded from the comparison group. | Provinces in the same quarter share one shock, so ~12,000 rows are not independent (pseudo-replication). La Niña floods distort "normal". |
| D07 | 2026-11-28 | CHIRPS rainfall explains the mechanism only. It is not a forecast input. | 2027 rainfall is unknown at prediction time. |
| D08 | 2026-11-28 | Poverty goes into the priority score, not the loss model. | Poverty describes vulnerability. It does not cause yield loss. |
| D09 | 2026-11-28 | Two-layer design. Layer 1: province x quarter x ecosystem. Layer 2: province x ecosystem x El Niño event. Models train on Layer 2. | Each Layer 2 row is one El Niño hitting one province, which matches the question. Makes leave-one-event-out validation natural. |
| D10 | 2026-11-28 | Validation: 2023-24 event is the headline holdout. Leave-one-event-out as backup. | One test event gives one noisy score. |
| D11 | 2026-11-28 | Decision tree label comes from observed loss (e.g. loss worse than 10% in an event). Depth max 3. Report recall and confusion matrix, not only accuracy. | Labels built from inputs are circular. High-risk cases are rare, so accuracy alone misleads. |
| D12 | 2026-11-28 | Merge provinces created or split after 1987 back into their 1987 parent for the whole series. Dissolve boundaries the same way. | Keeps every province's series continuous. Affected: Apayao, Guimaras, Biliran, Sarangani, Davao de Oro, Zamboanga Sibugay, Dinagat, Davao Occidental, Maguindanao del Norte/Sur. |
| D13 | 2026-11-28 | 2026-27 forecast is scenario-based (ONI 1.5 / 2.0 / 2.5) with ranges. | Only 2-3 very strong events exist in the data. |
| D14 | 2026-11-28 | Priority: tonnes at risk is the headline. Quadrant chart (tonnes at risk vs % loss, colored by poverty) is the main insight. | Tonnes alone just lists the biggest producers. Quadrants map to different aid types. |
| D15 | 2026-11-28 | H3 wording is "associated with", not "causes". H4 is reported as an early warning, not proof. | Confounders (typhoons, policy). Few very strong events. |
| D16 | 2026-11-28 | Convert palay to milled rice (~0.65) before comparing with DA or consumption figures. State which unit every number uses. | PSA reports palay. DA figures may be milled rice. |
| D17 | 2026-11-28 | R only. Local scripts plus GitHub. No AWS. Dashboard on shinyapps.io. | Data is megabytes and pulled once. Brief requires RStudio. Cloud adds setup and demo risk with no grading value. |
| D18 | 2026-11-28 | Storytelling arc is written as questions now. Answers and alternate endings are filled after results. | Results, especially H4, can go either way. |
| D19 | 2026-11-28 | Methods are not limited to the course. Any package or model is allowed (tidyverse, tidymodels, random forest, mixed models). A fancier method must beat the simpler baseline in validation and be explainable in plain words. R only still holds (D17). | User decision. Better methods are welcome, but ~11 events limit what complex models can learn, so complexity must earn its place. |
