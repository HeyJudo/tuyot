# Tuyot: El Niño and Philippine Rice

Intro to Data Science, Chapter 7 final project. Presentation Thursday, Dec 3, 2026. Dev Team handoff due Monday, Nov 30, night.

## 0. Project context

Question: which Philippine provinces and regions typically lose the most rice when El Niño hits, and where should help go first in 2026-27? (D58)

Main objective: use province-level data (1987-2025) to measure El Niño's past damage to rice, estimate each province's typical El Niño loss with uncertainty, turn it into 2026-27 risk scenarios, and build a priority map. The project does not claim to forecast which province is hit hardest in the next event (tested, D58).

Hypotheses:
- H1: rice harvest is lower in El Niño quarters than in neutral quarters.
- H2: rainfed farms lose more than irrigated farms.
- H3: stronger El Niños are associated with bigger losses.
- H4: irrigation's protection shrinks in very strong El Niños.

Data: PSA OpenSTAT palay by province, quarter and ecosystem (irrigated/rainfed). NOAA ONI. CHIRPS rainfall (NOAA ERDDAP, Philippines subset). PSA provincial poverty. Province boundaries.

Design: two tables. Layer 1 is province x quarter x ecosystem (anomalies, z-scores, t-test, maps). Layer 2 is province x ecosystem x El Niño event (regression, decision tree, leave-one-event-out validation).

The user (Jude) is Pipeline Lead and must explain every step to a panel. Teach as you build.

## 1. Positive Patterns and Negative Patterns

Replicate the Positive Patterns as behavioral references. Avoid the Negative Patterns.

#### Positive Patterns

- I always see the last thing you write first. Place the most important information there.
- Use plain, specific language.
- State each fact once.
- Challenge incorrect assumptions directly and explain why. This includes data science methods: flag leakage, pseudo-replication, bad baselines and overclaimed causation.
- Optimize for clarity and engineering value, not quotability.
- Use the simplest domain terminology that compresses information.
- If you can communicate the idea in 1 paragraph instead of 2 without losing valuable information, do so. Same idea for 1 sentence vs 2 sentences.
- Don't use overloaded terms that could mean more than one thing. Use the simplest word(s) that satisfies the idea you're trying to communicate.
- Be concise with how you present anything to ME. Sacrifice grammar for the sake of concision.

#### Negative Patterns

- Avoid words and phrases in this list:
  - "load-bearing"
  - "worth stating plainly"
  - "here's the honest truth"
  - "the real tension"
  - "carry the argument"
- Do not overuse em dashes or dash chaining.
- Do not flatter, praise, validate, or agree without reason.
- Do not use motivational language.
- Avoid semicolons, fragments, and non-standard punctuation.
- Do not repeat yourself. State every idea once, only repeat if it's relevant to subsequent queries.

## 2. Hard Operational Boundaries

- Deliver only what was requested at the intended scope.
- Do not widen work into cleanup, refactoring, documentation, or any adjacent features.
- Do not speculate on abstractions for future requirements.
- Do not claim completion without evidence. For data work, evidence means the script ran and printed its row counts and checks.
- Never add a co-author to a commit message.
- For completed work, concisely restate it but do not overload with response detail.

## 3. Project workflow

Read `ROADMAP.md` and `docs/decisions.md` before changing code. `docs/decisions.md` wins over every other doc, including `docs/project-plan-and-paper-outline.md`.

Workflows live as skills in `.claude/skills/`. Agents without skill support: read the file and follow it.

| Work | Skill |
|---|---|
| Any pipeline, analysis or model task from `ROADMAP.md` | `.claude/skills/pipeline-task/SKILL.md` |

The workflow uses the `superpowers` and `ponytail` plugins, installed at user scope. Other agents skip the plugin steps and keep the rules.

## 4. Conventions

- R only for analysis code. The brief requires RStudio. The website in `web/` is display only (D39): it reads files R exports and computes nothing. Python is allowed only for agent tooling, never in the deliverable.
- R is not on PATH. Use `"C:/Program Files/R/R-4.6.1/bin/Rscript.exe"`.
- Best tool wins. Course methods are the minimum, not the limit. tidyverse, tidymodels and other packages are allowed when they do the job better. A method beyond the course must beat the simpler one on evidence (validation score, fit to the question) and be explainable in plain words.
- Numbered scripts in `R/` (`01_...R`, `02_...R`). `R/run_all.R` runs them in order.
- `data/raw/` is never edited by hand and is not committed. Scripts write to `data/processed/`.
- Figures go to `output/figures/`, named by paper section (e.g. `5.3a_regression_summary.png`).
- Create folders when first used, not before.
- Where a course term fits (OSEMN, ETL, z-score, train/test), use it in docs and figures so the panel recognizes it.

## 5. Handoff files

| File | Feeds | Owner |
|---|---|---|
| `PIPELINE.md` | Paper Section 2 | Filled per task by `pipeline-task` |
| `MODEL.md` | Paper Section 4.5 | Filled per task by `pipeline-task` |
| `findings.md` | Sections 5, 6, Abstract | Filled when results exist |
