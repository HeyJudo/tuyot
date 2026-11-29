# 6.4 Leave-one-event-out (D10, D34). Each El Nino event is held out in turn. The province baseline, the 6.1 regression
# and the 6.2 tree are refit on the other events and scored on the held-out one. 2023-24 alone (6.1-6.3) is one noisy score.
# LOEO trains on events after the held-out one too, so it treats events as exchangeable. It is not a real-time forecast.
# A forward-only run (train only on earlier events) is printed after it.
# Same rules as 6.1 / 6.2: rows with irrigated_share only (1987-88 dropped), tree depth <= 3 pruned by event-fold CV
# inside the training events (D63). References: predict 0, the farm-type mean (2 numbers), always low / high.
suppressPackageStartupMessages({ library(tidyverse); library(rpart) })
options(width = 160)

l2 <- read_csv("data/processed/layer2.csv", show_col_types = FALSE)
d <- l2 |> filter(!is.na(irrigated_share)) |>
  mutate(ecosystem = factor(ecosystem, c("irrigated", "rainfed")), risk = factor(if_else(high_risk, "high", "low"), c("low", "high")))
cat("Layer 2 rows:", nrow(l2), "-> with irrigated_share (drops 1987-88, D61 b):", nrow(d), "\n")
keys <- c("province", "ecosystem", "event_id", "loss_pct", "oni_peak", "irrigated_share", "risk")
cat("Missing per key column:", paste(keys, colSums(is.na(d[keys])), sep = "=", collapse = " "), "\n")
stopifnot(!anyNA(d[keys]), !anyDuplicated(d[c("province", "ecosystem", "event_id")]), all(d$high_risk == (d$loss_pct <= -10)),
          identical(levels(d$risk), c("low", "high")))
events <- sort(unique(d$event_id))                     # "1991-92" < "1994-95" < ...: string order is time order
cat("Events:", length(events), "(", paste(events, collapse = ", "), ")\n")

recall <- function(truth, p) mean(p[truth == "high"] == "high")
bal_acc <- function(truth, p) (recall(truth, p) + mean(p[truth == "low"] == "low")) / 2

# Fit everything on `train`, predict the rows of `test`. Returns one row per test row.
predict_fold <- function(train, test) {
  stopifnot(mean(train$risk == "high") >= 0.15)        # D33 extra weight stays off (it only applies under 15%)
  base <- train |> summarise(base_pct = mean(loss_pct), past_high = mean(risk == "high"), .by = c(province, ecosystem))
  eco  <- train |> summarise(eco_pct = mean(loss_pct), .by = ecosystem)
  test <- test |> left_join(base, by = c("province", "ecosystem"), relationship = "many-to-one") |>
    left_join(eco, by = "ecosystem", relationship = "many-to-one") |> filter(!is.na(base_pct))   # same rows for every model
  fit <- lm(loss_pct ~ oni_peak * ecosystem + irrigated_share, data = train)
  grown <- rpart(risk ~ oni_peak + ecosystem + irrigated_share, data = train, method = "class",
                 control = rpart.control(maxdepth = 3, cp = 0, xval = as.integer(factor(train$event_id))))
  cpt <- grown$cptable; i <- which.min(cpt[, "xerror"])
  tree <- prune(grown, cp = if (i == 1) Inf else sqrt(cpt[i - 1, "CP"] * cpt[i, "CP"]))
  stopifnot(tree$frame$n[1] == nrow(train), sum(tree$frame$var != "<leaf>") == cpt[i, "nsplit"])
  test |> mutate(lm_pct = predict(fit, newdata = test), tree_cls = as.character(predict(tree, test, type = "class")),
                 base_cls = if_else(past_high >= 0.5, "high", "low"), tree_splits = cpt[i, "nsplit"],
                 tree_first = as.character(tree$frame$var[1]))
}
score <- function(p) p |> summarise(
  oni_peak = first(oni_peak), n_scored = n(), actual_mean = mean(loss_pct), lm_mean = mean(lm_pct),
  rmse_zero = sqrt(mean(loss_pct^2)), rmse_eco = sqrt(mean((loss_pct - eco_pct)^2)),
  rmse_base = sqrt(mean((loss_pct - base_pct)^2)), rmse_lm = sqrt(mean((loss_pct - lm_pct)^2)),
  mae_zero = mean(abs(loss_pct)), mae_eco = mean(abs(loss_pct - eco_pct)), mae_base = mean(abs(loss_pct - base_pct)), mae_lm = mean(abs(loss_pct - lm_pct)),
  high_share = mean(risk == "high"), tree_splits = first(tree_splits), tree_first = first(tree_first), tree_pred_high = mean(tree_cls == "high"),
  recall_tree = recall(risk, tree_cls), recall_base = recall(risk, base_cls),
  balacc_tree = bal_acc(risk, tree_cls), balacc_base = bal_acc(risk, base_cls), .by = event_id)

# Leave-one-event-out
pred <- map_dfr(events, \(e) predict_fold(filter(d, event_id != e), filter(d, event_id == e)))
cat("Rows held out:", nrow(d), "| scored (have a province mean from the other events):", nrow(pred), "\n")
stopifnot(nrow(pred) == nrow(d), !anyNA(pred$lm_pct), !anyNA(pred$tree_cls),
          all(table(pred$risk, pred$event_id) > 0))             # every event has both classes, so balanced accuracy exists
res <- score(pred)

# The 2023-24 fold trains on the same 10 events as 6.1 / 6.2, so it must reproduce their saved models exactly.
t24 <- filter(pred, event_id == "2023-24")
stopifnot(isTRUE(all.equal(unname(t24$lm_pct), unname(predict(readRDS("data/processed/model_lm.rds"), newdata = t24)))),
          identical(t24$tree_cls, as.character(predict(readRDS("data/processed/model_tree.rds"), t24, type = "class"))))
cat("Check: the 2023-24 fold reproduces the saved 6.1 regression and 6.2 tree predictions exactly.\n")

r2 <- function(x) round(x, 2)
cat("\nRegression per held-out event (loss_pct points, lower is better). eco = farm-type mean, base = province mean of other events:\n")
print(res |> transmute(event_id, oni_peak, n = n_scored, actual_mean = r2(actual_mean), lm_mean = r2(lm_mean),
                       rmse_zero = r2(rmse_zero), rmse_eco = r2(rmse_eco), rmse_base = r2(rmse_base), rmse_lm = r2(rmse_lm),
                       mae_eco = r2(mae_eco), mae_base = r2(mae_base), mae_lm = r2(mae_lm)), width = Inf)
summ <- function(r, label) {
  cat(sprintf("%s, %d events. RMSE mean (median): predict 0 %.2f (%.2f) | farm-type mean %.2f (%.2f) | province mean %.2f (%.2f) | lm %.2f (%.2f)\n",
              label, nrow(r), mean(r$rmse_zero), median(r$rmse_zero), mean(r$rmse_eco), median(r$rmse_eco),
              mean(r$rmse_base), median(r$rmse_base), mean(r$rmse_lm), median(r$rmse_lm)))
  cat(sprintf("  MAE mean: predict 0 %.2f | farm-type mean %.2f | province mean %.2f | lm %.2f\n",
              mean(r$mae_zero), mean(r$mae_eco), mean(r$mae_base), mean(r$mae_lm)))
  cat("  Events won on RMSE: lm < province mean", sum(r$rmse_lm < r$rmse_base), "| lm < farm-type mean", sum(r$rmse_lm < r$rmse_eco),
      "| province mean < farm-type mean", sum(r$rmse_base < r$rmse_eco), "| farm-type mean < predict 0", sum(r$rmse_eco < r$rmse_zero),
      "| province mean < predict 0", sum(r$rmse_base < r$rmse_zero), "\n")
  cat(sprintf("  Tree: mean recall %.3f vs province rule %.3f | mean balanced accuracy %.3f vs %.3f (0.5 = no skill) | tree wins %d of %d\n",
              mean(r$recall_tree), mean(r$recall_base), mean(r$balacc_tree), mean(r$balacc_base), sum(r$balacc_tree > r$balacc_base), nrow(r)))
}
cat("\n"); summ(res, "Leave-one-event-out")
cat(sprintf("  Pooled over all %d rows: RMSE predict 0 %.2f | farm-type mean %.2f | province mean %.2f | lm %.2f\n", nrow(pred),
            sqrt(mean(pred$loss_pct^2)), sqrt(mean((pred$loss_pct - pred$eco_pct)^2)), sqrt(mean((pred$loss_pct - pred$base_pct)^2)),
            sqrt(mean((pred$loss_pct - pred$lm_pct)^2))))
cat(sprintf("  Pooled tree recall %.3f vs province rule %.3f | balanced accuracy %.3f vs %.3f\n",
            recall(pred$risk, pred$tree_cls), recall(pred$risk, pred$base_cls), bal_acc(pred$risk, pred$tree_cls), bal_acc(pred$risk, pred$base_cls)))
big <- pred |> mutate(sq = (loss_pct - base_pct)^2) |> slice_max(sq, n = 2)
cat(sprintf("  Outliers: the 2 largest province-mean errors (%s) hold %.1f%% of its squared error.\n",
            paste(big$province, big$ecosystem, big$event_id, sprintf("%+.0f%%", big$loss_pct), collapse = "; "),
            100 * sum(big$sq) / sum((pred$loss_pct - pred$base_pct)^2)))

cat("\nTree per held-out event (recall = share of actual high-risk rows caught; pred_high = share of rows the tree calls high):\n")
print(res |> transmute(event_id, oni_peak, n = n_scored, high_share = round(high_share, 3), tree_splits, tree_first,
                       pred_high = round(tree_pred_high, 3), recall_tree = round(recall_tree, 3), recall_base = round(recall_base, 3),
                       balacc_tree = round(balacc_tree, 3), balacc_base = round(balacc_base, 3)), width = Inf)

# Forward-only (expanding window): predict each event from earlier events only. Starts at 2002-03, the first event with
# 3 earlier events (1991-92, 1994-95, 1997-98), so inner CV has 3 folds. Rows without a province history are not scored.
fwd_events <- events[events >= "2002-03"]
pf <- map_dfr(fwd_events, \(e) { tr <- filter(d, event_id < e); stopifnot(!any(tr$event_id >= e)); predict_fold(tr, filter(d, event_id == e)) })
cat("\nForward-only: held-out rows", sum(d$event_id %in% fwd_events), "-> scored (province has earlier history):", nrow(pf), "\n")
stopifnot(!anyNA(pf$lm_pct), all(table(pf$risk, pf$event_id) > 0))
summ(score(pf), "Forward-only")
