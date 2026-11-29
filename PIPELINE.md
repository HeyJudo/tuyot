# Pipeline

Data steps, one entry per `ROADMAP.md` task. Feeds paper Section 2.

### 0.1 Install packages
- Script: `R/00_packages.R`
- Input -> output: none -> packages installed in the user R library
- What it does: installs any of the 9 pipeline packages that are missing (from cloud.r-project.org), loads all 9 and prints each version.
- Decisions: sf and terra handle boundaries and CHIRPS rainfall (D26, D27). rpart.plot draws the tree (D33). lme4 fits the mixed-model challenger (D33). No new decision.
- Rows: not applicable. First run installed sf, terra, rpart.plot, lme4 (plus their dependencies). Second run: "Missing before install: none".
- Versions: tidyverse 2.0.0, sf 1.1.3, terra 1.9.60, rpart 4.1.27, rpart.plot 3.1.5, lme4 2.1.0, httr 1.4.9, jsonlite 2.0.0, readxl 1.5.0. R 4.6.1.
- Warnings: "package 'sf' was built under R version 4.6.2" (also terra, rpart.plot, lme4). CRAN builds Windows binaries on the newest patch release. A patch difference (4.6.1 vs 4.6.2) is harmless.
- Check: `stopifnot(all(pkgs %in% .packages()))` fails if any package did not load.
- In plain words: before any analysis, one script makes sure every R tool we use is installed and loads. Anyone can rerun the project on a fresh computer by running it first. It prints the versions so the results can be reproduced with the same tools.
- Panel question: "How would someone else reproduce your results?" Answer: install R 4.6, run `R/run_all.R`. Script 00 installs the exact packages and prints their versions, then every later script runs in order.
