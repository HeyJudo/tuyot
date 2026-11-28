# Super El Niño and Philippine Rice: Project Plan and Paper Outline

Introduction to Data Science, Chapter 7 Final Term Project

Presentation: Thursday, December 3, 2026

## Part 1. Team Roles

The group is split into two sub-teams. The Dev Team builds the dataset, the analysis and the dashboard. The Documentation Team writes the paper and prepares the presentation.

### Dev Team

| Member | Role | Responsibilities |
|---|---|---|
| Jude | Pipeline Lead | Collect data (PSA OpenSTAT, NOAA ONI, CHIRPS, poverty statistics, province boundaries), match province names, build the province-by-quarter dataset, build the regression and decision tree models |
| (Name) | Analysis and Visuals | Exploratory charts, z-scores, t-test, maps, R Shiny dashboard, take all R screenshots needed by the paper |

### Documentation Team

| Member | Role | Responsibilities |
|---|---|---|
| (Name) | Writer A | Section 1 (Problem Area), Section 3 (Literature Review), Section 4 (Purpose of the Experiment), References |
| (Name) | Writer B | Section 2 (Dataset and Data Pipeline), Section 5 (Results), Section 6 (Conclusion), formatting, slide deck |

The Documentation Team does not need to wait for the Dev Team. Sections 1, 3 and most of 4 can be written now using the Final Project Ideas document. Sections 2, 5 and 6 need input from the Dev Team.

## Part 2. Timeline

| Day | Dev Team | Documentation Team |
|---|---|---|
| Sat, Nov 28 | Kickoff. Get PSA harvest and ONI data loading in R. Start the CHIRPS rainfall download early because it is slow. | Draft Sections 1, 3 and 4. Set up the slide template. |
| Sun, Nov 29 | Finish the joined dataset. Run exploratory analysis, z-scores and the t-test. | Finish Sections 1, 3 and 4. Start Section 2 from the data sources table. |
| Mon, Nov 30 | Build the regression, decision tree and dashboard. Hand off all files (see Part 4) by Monday night. | Start Section 5 as screenshots arrive. |
| Tue, Dec 1 | Fix bugs, deploy the dashboard, review Sections 2, 4.5 and 5 for technical accuracy. | Finish Sections 2, 5 and 6. Write the abstract. Finish the slides. |
| Wed, Dec 2 | Rehearse the live demo. Record a backup video of the dashboard in case the demo fails. | Proofread, export the final PDF, full group rehearsal. |
| Thu, Dec 3 | Present. | Present. |

A 15-minute check-in each night keeps both teams in sync.

### Scope for the two-day build

Core (must have): PSA rice harvest, NOAA ONI, CHIRPS rainfall, PSA poverty statistics, province boundaries. This is enough to answer the main question and use every chapter of the course.

Extras (only if the core is done): rice imports, irrigation budget, LGU disaster funds, DA El Niño bulletins, GitHub Actions weekly updates, Kaggle upload. Anything not finished goes under Future Work in Section 6.4.

## Part 3. Paper Outline

The paper follows the six parts required by the Chapter 7 brief, plus standard front and back matter.

Labels used below:

- [Docs] means the Documentation Team can write it on their own.
- [Dev input] means the section needs files or numbers from the Dev Team.

### Front Matter

- Title page: title, members, course, date
- Abstract (150 to 200 words, written last): the problem, the data, the methods, the top findings, and why it matters. Not required by the brief, but standard in data science papers. [Dev input]
- Table of contents

### Section 1. Problem Area [Docs] (Writer A)

- 1.1 Background: PAGASA's Super El Niño forecast (peak in November to December 2026, worst effects from March to June 2027), rice as the national staple, the ₱9.5 billion agricultural loss in the 2023-24 El Niño, and DA's worst case of up to 700,000 tons of lost rice
- 1.2 Problem statement: El Niño does not hit every province the same way, and aid (water pumps, seeds, cash) is limited
- 1.3 Research question: "Which provinces lose the most rice when El Niño hits, and where should the government send help first in 2026-27?"
- 1.4 Who benefits: DA, NDRRMC, LGUs, farmers and the public
- 1.5 Scope: Philippine provinces, rice only, 1987 to 2026

### Section 2. Dataset and Data Pipeline [Dev input] (Writer B, from PIPELINE.md)

- 2.1 Data sources: a table listing each dataset, its source, link, format and years covered
- 2.2 Pipeline overview: one diagram showing collect, clean, join, explore, model, dashboard
- 2.3 Data collection: how each source was pulled (pxweb API, chirps package, file downloads) and the R packages used
- 2.4 Cleaning and integration: how province names were matched, how split or renamed provinces were handled (Maguindanao, Davao de Oro), how missing values were treated, and how monthly rainfall and ONI values were turned into quarterly values
- 2.5 Final dataset: row and column counts, row counts before and after each join, and a data dictionary (column name, type, meaning, source)
- 2.6 Data limitations: only 6 to 8 El Niño events since 1987, irrigation budget only available at the national level, gaps in coverage

### Section 3. Literature Review [Docs] (Writer A)

For each paper, write one paragraph on what it studied and found, and one or two sentences on why the group chose it.

- 3.1 delos Reyes and David (2009), The Philippine Agricultural Scientist. Found that strong El Niños cut dry-season rice production by about 22% using 1970 to 2005 data. Why chosen: we check whether this still holds with newer data.
- 3.2 Stuecker, Tigchelaar and Kantar (2018), PLOS ONE. Found that rainfed rice is more sensitive to climate variability than irrigated rice from 1987 to 2016. Why chosen: we test this at the province level.
- 3.3 Funk et al. (2015), Scientific Data. The paper behind the CHIRPS satellite rainfall dataset. Why chosen: it justifies our rainfall source.
- 3.4 Research gap: no published dataset joins harvest, rainfall, poverty and El Niño strength by province and quarter. This project fills that gap.

### Section 4. Purpose of the Experiment [Docs and Dev input] (Writer A, with model details from the Dev Team)

- 4.1 Objectives: what the project is trying to find out
- 4.2 Hypotheses, written so each can be tested. Examples:
    - H1: Rice yield is lower in El Niño quarters than in normal quarters.
    - H2: Rainfed farms lose more harvest than irrigated farms.
    - H3: Stronger El Niños cause bigger harvest losses.
- 4.3 Research questions mapped to methods: a table linking each research question to its method and course chapter
- 4.4 Statistical testing design (Chapter 4): z-scores to flag unusual harvest drops, the t-test comparing El Niño quarters with normal quarters, and a significance level of 0.05
- 4.5 Machine learning design (Chapter 5) [Dev input, from MODEL.md]
    - Linear regression: the target (percent drop in harvest), the inputs (El Niño strength, rainfall anomaly, percent irrigated, season, poverty rate), and why this model fits the problem
    - Decision tree: how a "high risk" province is defined, and why a decision tree was chosen (it produces rules people can read)
    - Validation: train the models on data before 2024, then test whether they would have predicted the 2024 El Niño losses
    - Evaluation metrics: R squared, RMSE and MAE for the regression; accuracy and confusion matrix for the decision tree

### Section 5. Results: R Screenshots and Explanations [Dev input] (Writer B, from screenshots and findings.md)

Every screenshot gets a figure caption, a description of what it shows, and an explanation of what it means.

- 5.1 Exploratory analysis (Chapter 6): harvest before, during and after each El Niño; the province map; irrigated versus rainfed comparison
- 5.2 Statistical tests (Chapter 4): z-score results and t-test output, with the p-value explained in plain words
- 5.3 Regression results (Chapters 3 and 5): coefficients and what each input does, evaluation metrics, predicted versus actual losses for 2024
- 5.4 Decision tree results (Chapter 5): the tree diagram, its rules in plain language, and its accuracy
- 5.5 2026-27 forecast: predicted rice loss by province and the top 10 priority provinces
- 5.6 Dashboard: a screenshot of the R Shiny app, its link, and what users can do with it

### Section 6. Conclusion [Docs and Dev input] (Writer B, with final review from the Dev Team)

- 6.1 Key findings: answer each hypothesis from Section 4.2 and say whether it was supported
- 6.2 Why it matters: the priority list and what DA, NDRRMC and LGUs should do with it
- 6.3 Limitations: small number of El Niño events, correlation does not prove causation, uncertainty in the model
- 6.4 Future work: the extras that were not built (rice imports, irrigation budget, disaster funds, automatic weekly updates)

### Back Matter

- References in APA format, consistent throughout
- Appendix A: link to the R code or GitHub repository
- Appendix B: full data dictionary, if it is too long for Section 2.5
- Appendix C: extra charts that did not fit in Section 5

## Part 4. Dev Team Handoff (due Monday, Nov 30, night)

All files go in the shared group folder.

| File | Contents | Feeds |
|---|---|---|
| PIPELINE.md | Pipeline stages and which script runs each one, every cleaning decision and the reason for it, row counts before and after each step, data dictionary | Section 2 |
| MODEL.md | Model inputs, target, how "high risk" is defined, train and test split, evaluation metrics | Section 4.5 |
| screenshots folder | All R screenshots, named by the Section 5 subsection they belong to (for example, 5.3a_regression_summary.png) | Section 5 |
| findings.md | Key numbers, top 10 priority provinces, result of each hypothesis | Sections 5 and 6, Abstract |
