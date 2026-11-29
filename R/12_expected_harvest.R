# 3.1 Expected harvest (Layer 1). One fit per province x quarter x ecosystem, on neutral years only (D24).
# Three candidates: a linear trend, a linear trend with a 1994 step (D55), and a loess curve. Each is scored by
# leave-one-year-out (LOYO) RMSE on the neutral years, and each series keeps its own winner (D53). The winner is
# refit on all neutral years and predicts every year 1987-2025, El Nino and La Nina years included. That
# prediction is the "normal" harvest.
library(tidyverse)
options(width = 160)

psa <- read_csv("data/processed/psa_clean.csv", show_col_types = FALSE)
oni <- read_csv("data/processed/oni_quarterly.csv", show_col_types = FALSE)
d <- psa |> left_join(select(oni, year, quarter, enso_phase), by = c("year", "quarter"))
cat("Rows before and after ONI join:", nrow(psa), "->", nrow(d), "| missing enso_phase:", sum(is.na(d$enso_phase)),
    "| missing production_t:", sum(is.na(d$production_t)), "\n")

# Step (D55): the national harvest calendar jumps in 1994 (Q2-Q3 up, Q4 down), which a line or loess smooths over.
# If the training years are all on one side of 1994, the step cannot be fit and it falls back to the line.
# Loess: degree = 1 (local straight lines) is steadier than the default degree 2 with 11-24 points per series.
# Flat edges (D54): a year before the first or after the last training year gets the fitted value of that edge
# year. Predictions below 0 t are set to 0. Both rules apply in LOYO too, so the scored method is the used method.
fit <- function(method, train) {
  both_sides <- any(train$year < 1994) && any(train$year >= 1994)
  if (method == "step" && both_sides) lm(production_t ~ year + I(year >= 1994), data = train)
  else if (method == "loess") loess(production_t ~ year, data = train, span = 0.75, degree = 1)
  else lm(production_t ~ year, data = train)
}
predict_raw <- function(m, train, new) {
  as.numeric(predict(m, newdata = data.frame(year = pmin(pmax(new$year, min(train$year)), max(train$year)))))
}
methods <- c("linear", "step", "loess")   # simplest first: which.min() gives a tie to the simpler method

fit_series <- function(s) {
  nt <- s[s$enso_phase == "Neutral", ]
  # LOYO: hold out each neutral year, fit on the other neutral years, predict the held-out one.
  loyo <- sapply(methods, function(m) sapply(seq_len(nrow(nt)), function(i) max(0, predict_raw(fit(m, nt[-i, ]), nt[-i, ], nt[i, ]))))
  rmse <- sqrt(colMeans((nt$production_t - loyo)^2))
  win <- methods[which.min(rmse)]
  # Reference only, never kept: the flat neutral mean, scored the same way.
  rmse_mean <- sqrt(mean((nt$production_t - sapply(seq_len(nrow(nt)), function(i) mean(nt$production_t[-i])))^2))
  raw <- predict_raw(fit(win, nt), nt, s)
  rows <- tibble(province = s$province, year = s$year, quarter = s$quarter, ecosystem = s$ecosystem,
                 actual_t = s$production_t, neutral = s$enso_phase == "Neutral",
                 expected_t = round(pmax(0, raw), 2), clamped = raw < 0, method = win,
                 held_flat = s$year < min(nt$year) | s$year > max(nt$year),
                 loyo_expected_t = round(loyo[match(s$year, nt$year), win], 2))   # NA outside neutral years
  score <- tibble(province = s$province[1], quarter = s$quarter[1], ecosystem = s$ecosystem[1],
                  n_neutral = nrow(nt), mean_neutral_t = mean(nt$production_t),
                  rmse_linear = rmse[["linear"]], rmse_step = rmse[["step"]], rmse_loess = rmse[["loess"]],
                  rmse_mean = rmse_mean, rmse_kept = rmse[[win]], winner = win)
  list(rows = rows, score = score)
}

series <- split(d, list(d$province, d$quarter, d$ecosystem), drop = TRUE)
cat("Series to fit:", length(series), "\n")
n_warn <- 0
res <- withCallingHandlers(lapply(series, fit_series),
                           warning = function(w) { n_warn <<- n_warn + 1; invokeRestart("muffleWarning") })
cat("Warnings from loess or lm across all fits:", n_warn, "\n")
out <- bind_rows(lapply(res, `[[`, "rows")) |> arrange(province, ecosystem, quarter, year)
score <- bind_rows(lapply(res, `[[`, "score"))

cat("\nNeutral years per series (min / median / max):", min(score$n_neutral), "/", median(score$n_neutral), "/",
    max(score$n_neutral), "\n")
cat("\nLOYO RMSE comparison (RMSE as % of the series' mean neutral harvest, so big and small series compare):\n")
rel <- function(x) 100 * x / score$mean_neutral_t
cmp <- tibble(method = c(methods, "flat mean (reference)", "kept winner"),
              series_won = c(sapply(methods, function(m) sum(score$winner == m)), NA, nrow(score)),
              median_rel_rmse_pct = sapply(list(score$rmse_linear, score$rmse_step, score$rmse_loess, score$rmse_mean, score$rmse_kept), \(x) median(rel(x))),
              mean_rel_rmse_pct = sapply(list(score$rmse_linear, score$rmse_step, score$rmse_loess, score$rmse_mean, score$rmse_kept), \(x) mean(rel(x))))
print(as.data.frame(cmp), row.names = FALSE, digits = 4)
cat("Winner overall:", methods[which.max(cmp$series_won[1:3])], "(most series won). Each series still keeps its own winner.\n")
cat("Series where the flat mean beats the kept winner:", sum(score$rmse_mean < score$rmse_kept), "of", nrow(score), "\n")
cat("\nSeries won by each method, by quarter and ecosystem:\n")
print(score |> count(ecosystem, quarter, winner) |> pivot_wider(names_from = winner, values_from = n, values_fill = 0) |>
        as.data.frame(), row.names = FALSE)
cat("\nThe 5 biggest series:\n")
print(score |> slice_max(mean_neutral_t, n = 5) |>
        transmute(province, quarter, ecosystem, n_neutral, mean_neutral_t = round(mean_neutral_t),
                  rmse_linear = round(rmse_linear), rmse_step = round(rmse_step), rmse_loess = round(rmse_loess), winner) |>
        as.data.frame(), row.names = FALSE)

# The 1994 calendar check: in neutral years the harvest should sit near the expected value both before and after.
cat("\nNeutral-year gap, sum(actual - expected) / sum(expected) in %, before vs after the 1994 shift:\n")
print(out |> filter(neutral, year >= 1990, year <= 2000) |>
        mutate(period = if_else(year < 1994, "1990-93", "1994-2000")) |>
        summarise(gap_pct = round(100 * sum(actual_t - expected_t) / sum(expected_t), 1), .by = c(quarter, period)) |>
        pivot_wider(names_from = period, values_from = gap_pct) |> arrange(quarter) |> as.data.frame(), row.names = FALSE)

cat("\nRows:", nrow(out), "=", length(series), "series x 39 years\n")
cat("Expected values held flat (year outside the series' neutral years):", sum(out$held_flat),
    "in", nrow(distinct(out[out$held_flat, c("province", "quarter", "ecosystem")])), "series. By year:\n")
print(table(out$year[out$held_flat]))
cat("Expected values set to 0 (fit went below 0):", sum(out$clamped), "in",
    nrow(distinct(out[out$clamped, c("province", "quarter", "ecosystem")])), "series\n")
cat(sprintf("Actual harvest in rows with expected 0: %.0f t, %.3f%% of all 1987-2025 harvest. These rows get no %% anomaly in 3.2.\n",
            sum(out$actual_t[out$clamped]), 100 * sum(out$actual_t[out$clamped]) / sum(out$actual_t)))
cat("Missing: expected_t", sum(is.na(out$expected_t)), "| method", sum(is.na(out$method)),
    "| loyo_expected_t", sum(is.na(out$loyo_expected_t)), "(blank by design outside neutral years)\n")

nr <- filter(out, neutral)
share_loyo_differs <- mean(abs(nr$loyo_expected_t - nr$expected_t) > 0.01)
cat(sprintf("Neutral rows where the LOYO prediction differs from the full fit: %.1f%% (near 100%% proves the held-out year was left out)\n",
            100 * share_loyo_differs))
stopifnot(
  nrow(out) == length(series) * 39, length(series) == 480,
  anyDuplicated(out[c("province", "year", "quarter", "ecosystem")]) == 0,
  !anyNA(out$expected_t), all(out$expected_t >= 0), all(out$method %in% methods),
  !anyNA(nr$loyo_expected_t), all(is.na(out$loyo_expected_t[!out$neutral])),
  share_loyo_differs > 0.9)
cat("CHECKS PASSED: 480 series x 39 years, no repeated keys, expected >= 0 with no blanks, LOYO value for every",
    "neutral year and nowhere else, held-out year left out of its own fit\n")

write_csv(select(out, -clamped, -actual_t, -neutral), "data/processed/expected.csv")
cat("Wrote data/processed/expected.csv:", nrow(out), "rows\n")
