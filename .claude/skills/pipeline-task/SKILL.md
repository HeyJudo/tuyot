---
name: pipeline-task
description: Run one task from ROADMAP.md for the Tuyot El Niño rice project, from lookup to documented, verified R script with a teach-back. Use for any pipeline, analysis, statistics or model task in this project, or when the user types /pipeline-task.
---

# Pipeline task

One task per run. Follow the steps in order.

## 1. Orient

- Read `ROADMAP.md` and `docs/decisions.md`. Decisions win over every other doc.
- Pick the task the user named, or the first unchecked task.
- Restate the task in one line: input files, output file, what "done" means.

## 2. Look up

Check docs before writing code that uses a package function you are not sure of. Order:

1. Context7 MCP. Coverage of R packages is poor, so give up after one miss.
2. The package's own docs site (pkgdown, e.g. rspatial.org/terra, r-spatial.github.io/sf).
3. R built-in help: `Rscript -e "help(fn, package = 'pkg')"`.
4. Book skills. Load the one that matches the task:

   | Task | Skill |
   |---|---|
   | Import, clean, reshape, join, dates, missing values, EDA | `wickham-r4ds` |
   | z-scores, t-tests, p-values, regression, trees, cross-validation, metrics | `bruce-practical-statistics` |
   | Chart type, color, captions, maps, story order | `wilke-dataviz` and `dataviz` |

   Cite the book chapter in the doc entry when it shaped a decision.
5. Course slides in `course/`. Borrow their terms where they fit. Methods are not limited to the course (D19).

## 3. Build

- One numbered script in `R/` per task. Read from `data/raw/` or `data/processed/`. Write to `data/processed/` or `output/figures/`.
- Never edit `data/raw/` by hand.
- Run with `"C:/Program Files/R/R-4.6.1/bin/Rscript.exe" R/<script>.R`.
- Pick the best-fit package. Apply the ponytail ladder to code, not to method quality. Name any new package and why in the doc entry.
- For models, fit the simple baseline first. Keep a fancier model only if it beats the baseline in validation (D19).

## 4. Verify

The script must print:

- Row count before and after each filter, join or reshape.
- Missing values per key column.
- At least one `stopifnot()` check that fails if the logic breaks (e.g. no duplicate province-quarter keys, shares between 0 and 1).

Do not tick the task until the script ran clean. Paste the printed counts into the doc entry.

## 5. Document

Append one entry to `PIPELINE.md` (data steps) or `MODEL.md` (stats and model steps). Create the file if missing. Template:

```markdown
### <Phase.Task> <title>
- Script: `R/<file>.R`
- Input -> output: <files>
- What it does: <1-2 lines>
- Decisions: <decision and reason, link D-ID from docs/decisions.md>
- Rows: <before> -> <after>
- In plain words: <max 5 lines a classmate understands>
- Panel question: "<likely question>" Answer: <short answer>
```

If the task created a new decision, add a row to `docs/decisions.md`.

Tick the task in `ROADMAP.md`.

## 6. Teach

End the reply with the "In plain words" and "Panel question" lines from the entry. The user must be able to explain the step without notes.
