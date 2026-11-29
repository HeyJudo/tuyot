# 6.3 Top-10 hit rate (D34). Predicted top 10 provinces by tonnes lost in 2023-24 vs the actual top 10.
# Predicted tonnes = predicted loss % x expected harvest, summed over irrigated and rainfed per province (palay, Q1-Q2).
# The regression is the 6.1 training fit (events before 2023). Two references: the own-past baseline (D34) and a
# size-only guess (one national % for every row), because tonnes lost is driven by how much a province grows.
# Sign: loss_t < 0 is a loss, so "most lost" = most negative.
suppressPackageStartupMessages(library(tidyverse))
options(width = 160)
test_event <- "2023-24"

l2 <- read_csv("data/processed/layer2.csv", show_col_types = FALSE)
fit <- readRDS("data/processed/model_lm.rds")
d <- l2 |> filter(!is.na(irrigated_share)) |> mutate(ecosystem = factor(ecosystem, c("irrigated", "rainfed")))
train <- filter(d, event_id != test_event)
test  <- filter(d, event_id == test_event)
cat("Layer 2 rows:", nrow(l2), "-> with irrigated_share:", nrow(d), "-> train", nrow(train), "| test", nrow(test), "(", test_event, ")\n")
keys <- c("province", "ecosystem", "expected_t", "actual_t", "loss_t", "irrigated_share")
cat("Missing per key column (test):", paste(keys, colSums(is.na(test[keys])), sep = "=", collapse = " "), "\n")
stopifnot(nrow(test) > 0, !anyDuplicated(test[c("province", "ecosystem")]),
          identical(deparse(formula(fit)), "loss_pct ~ oni_peak * ecosystem + irrigated_share"), nobs(fit) == nrow(train),
          isTRUE(all.equal(unname(coef(fit)), unname(coef(lm(formula(fit), data = train))))),   # saved model = training fit
          isTRUE(all.equal(test$loss_t, test$actual_t - test$expected_t)))

base <- train |> summarise(base_pct = mean(loss_pct), .by = c(province, ecosystem))
nat_pct <- 100 * sum(train$loss_t) / sum(train$expected_t)                          # one national % from training
test <- test |> left_join(base, by = c("province", "ecosystem"), relationship = "one-to-one") |>
  mutate(lm_pct = predict(fit, newdata = test), size_pct = nat_pct,
         across(c(lm_pct, base_pct, size_pct), \(p) p / 100 * expected_t, .names = "{sub('_pct', '_t', .col)}"))
cat("Test rows after joining the baseline:", nrow(test), "| missing predictions:", sum(is.na(test$lm_t) | is.na(test$base_t)), "\n")
cat(sprintf("Size-only guess uses the national training loss: %.2f%% for every row\n", nat_pct))
stopifnot(!anyNA(test[c("lm_t", "base_t", "size_t")]), nat_pct < 0)

n_eco <- count(test, province)
prov <- test |> summarise(n_region = n_distinct(region), region = first(region), expected_t = sum(expected_t), actual = sum(loss_t),
                          lm = sum(lm_t), baseline = sum(base_t), size_only = sum(size_t),
                          lm_pct = 100 * sum(lm_t) / sum(expected_t), .by = province)
cat("Provinces in", test_event, ":", nrow(prov), "from", nrow(test), "rows |", sum(n_eco$n == 2), "with both farm types,",
    sum(n_eco$n == 1), "with one\n")
stopifnot(all(prov$n_region == 1))

rank_by <- function(x) prov$province[order(x)]
top10 <- function(col) rank_by(prov[[col]])[1:10]                                  # most negative = most tonnes lost
models <- c("actual", "lm", "baseline", "size_only")
stopifnot(sapply(models, \(m) sort(prov[[m]])[10] < sort(prov[[m]])[11]))           # no tie at the top-10 cutoff
actual10 <- top10("actual")
stopifnot(all(prov$actual[prov$province %in% actual10] < 0))
cat("\nActual top 10 by tonnes lost (palay):\n")
print(prov |> filter(province %in% actual10) |> arrange(actual) |>
        transmute(rank = row_number(), province, region = str_trunc(region, 30), expected_t = round(expected_t),
                  lost_t = round(actual), loss_pct = round(100 * actual / expected_t, 1)), width = Inf)

hits <- sapply(models[-1], \(m) sum(top10(m) %in% actual10))
rho <- sapply(models[-1], \(m) cor(prov[[m]], prov$actual, method = "spearman"))
for (m in names(hits)) {
  cat(sprintf("\nPredicted top 10, %s: %d of 10 in the actual top 10 | Spearman rank r over all %d provinces: %.3f\n",
              m, hits[[m]], nrow(prov), rho[[m]]))
  p10 <- top10(m)
  print(tibble(rank = 1:10, province = p10, predicted_lost_t = round(prov[[m]][match(p10, prov$province)]),
               actual_rank = match(p10, rank_by(prov$actual)), in_actual_top10 = p10 %in% actual10))
}
stopifnot(identical(top10("size_only"), prov$province[order(-prov$expected_t)][1:10]))   # size-only = rank by expected harvest
cat(sprintf("\nChance: 10 random provinces would hit %.1f of 10 on average (10 x 10 / %d).\n", 100 / nrow(prov), nrow(prov)))
cat("The size-only top 10 is the top 10 by expected harvest. It uses no loss information at all.\n")

# Is the regression adding anything beyond size?
cat(sprintf("lm vs size-only: same provinces in the top 10: %d of 10 | Spearman r between their province predictions: %.3f\n",
            sum(top10("lm") %in% top10("size_only")), cor(prov$lm, prov$size_only, method = "spearman")))
cat(sprintf("Province expected harvest spans %.0fx (%.0f to %.0f t). lm predicted %% loss spans only %.1f%% to %.1f%%.\n",
            max(prov$expected_t) / min(prov$expected_t), min(prov$expected_t), max(prov$expected_t), max(prov$lm_pct), min(prov$lm_pct)))
act_pct <- 100 * prov$actual / prov$expected_t
cat(sprintf("Ranked by %% loss instead of tonnes: lm hits %d of the actual top 10 by %% loss | Spearman r %.3f\n",
            sum(prov$province[order(prov$lm_pct)][1:10] %in% prov$province[order(act_pct)][1:10]), cor(prov$lm_pct, act_pct, method = "spearman")))

gross <- sum(prov$actual[prov$actual < 0]); gain <- sum(prov$actual[prov$actual > 0])
cat(sprintf("\nTonnes: %d provinces lost (gross %.0f t), %d gained (+%.0f t), net %.0f t. Actual top 10 hold %.1f%% of the gross loss.\n",
            sum(prov$actual < 0), gross, sum(prov$actual > 0), gain, gross + gain, 100 * sum(prov$actual[prov$province %in% actual10]) / gross))
for (m in names(hits)) cat(sprintf("  Actual tonnes lost in the %s top 10: %.0f t (%.1f%% of gross)\n", m,
                                   sum(prov$actual[prov$province %in% top10(m)]), 100 * sum(prov$actual[prov$province %in% top10(m)]) / gross))

# Sensitivity: the 2023-24 expected harvest (3.1) was fit on neutral years up to 2025, so it saw 2025. Redo the predicted
# tonnes with a pre-event expectation, the 7.1 rule: mean harvest of the last 5 neutral years before 2023, per
# province x quarter x ecosystem. Actual tonnes lost stay as they are.
l1 <- read_csv("data/processed/layer1.csv", show_col_types = FALSE)
ev_q <- filter(l1, event_id == test_event, quarter <= 2) |> distinct(province, ecosystem, quarter)
pre <- l1 |> filter(enso_phase == "Neutral", year < 2023, !is.na(production_t)) |>
  semi_join(ev_q, by = c("province", "ecosystem", "quarter")) |>
  slice_max(year, n = 5, by = c(province, ecosystem, quarter)) |>
  summarise(pre_exp = mean(production_t), n_years = n(), .by = c(province, ecosystem, quarter))
cat("\nSensitivity: series-quarters in", test_event, "Q1-Q2:", nrow(ev_q), "| with a pre-2023 neutral mean:", nrow(pre),
    "| years per mean (min):", min(pre$n_years), "\n")
pre_row <- pre |> summarise(pre_exp = sum(pre_exp), .by = c(province, ecosystem))
sens <- test |> left_join(pre_row, by = c("province", "ecosystem"), relationship = "one-to-one")
stopifnot(nrow(sens) == nrow(test), !anyNA(sens$pre_exp))
sens <- sens |> summarise(actual = sum(loss_t), lm = sum(lm_pct / 100 * pre_exp), baseline = sum(base_pct / 100 * pre_exp),
                          size_only = sum(size_pct / 100 * pre_exp), .by = province)
s10 <- sens$province[order(sens$actual)][1:10]
for (m in names(hits)) cat(sprintf("  pre-2023 expectation, %s: %d of 10 | Spearman r %.3f\n", m,
                                   sum(sens$province[order(sens[[m]])][1:10] %in% s10), cor(sens[[m]], sens$actual, method = "spearman")))
