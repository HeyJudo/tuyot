# 6.2 Decision tree. Classify each province x ecosystem x event row as high risk (loss <= -10%, D33) from the same
# inputs as 6.1 (oni_peak, ecosystem, irrigated_share, D32). Train on events before 2023, test on 2023-24 (D34).
# rpart, depth <= 3 (D33). Pruning uses cross-validation with whole events as folds, because random row folds would
# put provinces from the same event on both sides (leakage). Extra weight on high-risk rows only if under 15% (D33).
suppressPackageStartupMessages({ library(tidyverse); library(rpart); library(rpart.plot) })
options(width = 160)
test_event <- "2023-24"

l2 <- read_csv("data/processed/layer2.csv", show_col_types = FALSE)
d <- l2 |> filter(!is.na(irrigated_share)) |>
  mutate(ecosystem = factor(ecosystem, c("irrigated", "rainfed")), risk = factor(if_else(high_risk, "high", "low"), c("low", "high")))
cat("Layer 2 rows:", nrow(l2), "-> with irrigated_share (drops 1987-88, D61 b):", nrow(d), "\n")
cat("Missing per key column:", paste(c("province", "ecosystem", "event_id", "risk", "oni_peak", "irrigated_share"),
    colSums(is.na(d[c("province", "ecosystem", "event_id", "risk", "oni_peak", "irrigated_share")])), sep = "=", collapse = " "), "\n")
stopifnot(all(d$high_risk == (d$loss_pct <= -10)))   # label comes from observed loss, not from the inputs (D11)

train <- filter(d, event_id != test_event)
test  <- filter(d, event_id == test_event)
cat("Train rows:", nrow(train), "over", n_distinct(train$event_id), "events | Test rows:", nrow(test), "(", test_event, ")\n")
stopifnot(nrow(test) > 0, !test_event %in% train$event_id, identical(levels(d$risk), c("low", "high")))

share <- mean(train$risk == "high")
cat(sprintf("High-risk share: train %.1f%% | test %.1f%% | D33 weight rule (only if under 15%%): %s\n",
            100 * share, 100 * mean(test$risk == "high"), if (share < 0.15) "ON" else "off"))
w <- if (share < 0.15) ifelse(train$risk == "high", (1 - share) / share, 1) else rep(1, nrow(train))

# Grow a depth-3 tree with no complexity penalty, then prune at the cp with the lowest event-fold CV error.
folds <- as.integer(factor(train$event_id))
grown <- rpart(risk ~ oni_peak + ecosystem + irrigated_share, data = train, weights = w, method = "class",
               control = rpart.control(maxdepth = 3, cp = 0, xval = folds))
cpt <- grown$cptable
cat("\nComplexity table (xerror = leave-one-event-out error, relative to always guessing the majority class):\n"); print(round(cpt, 4))
# Prune between the best row's CP and the next larger one (geometric mean, as rpart does in CV), not on the boundary.
best_i <- which.min(cpt[, "xerror"])
best_cp <- if (best_i == 1) Inf else sqrt(cpt[best_i - 1, "CP"] * cpt[best_i, "CP"])
tree <- prune(grown, cp = best_cp)
n_splits <- sum(tree$frame$var != "<leaf>")
cat("Pruned at cp", signif(best_cp, 3), "->", n_splits, "splits,", sum(tree$frame$var == "<leaf>"), "leaves\n")
stopifnot(length(folds) == nrow(train), n_distinct(folds) == n_distinct(train$event_id), tree$frame$n[1] == nrow(train),
          n_splits == cpt[best_i, "nsplit"])
saveRDS(tree, "data/processed/model_tree.rds")

# The grown tree, kept for the figure and the rules even if CV prunes it back.
cat("\nGrown depth-3 tree (before pruning):\n"); print(grown)

# Baseline (D34 analogue): a province-ecosystem is high risk if it crossed -10% in at least half its past events.
base <- train |> summarise(past_high = mean(risk == "high"), n_past = n(), .by = c(province, ecosystem))
test <- left_join(test, base, by = c("province", "ecosystem"))
cat("\nTest rows after joining the baseline:", nrow(test), "| without past history:", sum(is.na(test$past_high)),
    "| exactly half high in the past (tie, counted high):", sum(test$past_high == 0.5), "\n")
stopifnot(!anyNA(test$past_high))

pred <- list(`Always low (majority class)` = rep("low", nrow(test)), `Always high (reference)` = rep("high", nrow(test)),
             `Baseline: own past (>= half high)` = if_else(test$past_high >= 0.5, "high", "low"),
             `Tree (pruned)` = as.character(predict(tree, test, type = "class")),
             `Tree (grown, depth 3)` = as.character(predict(grown, test, type = "class")))
stopifnot(all(lengths(pred) == nrow(test)), !anyNA(unlist(pred)))
metrics <- function(p, truth = as.character(test$risk)) {
  tp <- sum(p == "high" & truth == "high"); fn <- sum(p == "low" & truth == "high")
  fp <- sum(p == "high" & truth == "low");  tn <- sum(p == "low" & truth == "low")
  c(TP = tp, FN = fn, FP = fp, TN = tn, recall = tp / (tp + fn), precision = if (tp + fp > 0) tp / (tp + fp) else NA,
    specificity = tn / (tn + fp), accuracy = (tp + tn) / length(p), balanced_acc = (tp / (tp + fn) + tn / (tn + fp)) / 2)
}
m <- t(sapply(pred, metrics))
cat("\nScores on", test_event, "(", sum(test$risk == "high"), "of", nrow(test), "rows actually high risk):\n")
print(round(m, 3))
for (nm in c("Tree (pruned)", "Baseline: own past (>= half high)")) {
  cat("\nConfusion matrix,", nm, "(rows = predicted, columns = actual):\n")
  print(table(predicted = factor(pred[[nm]], c("low", "high")), actual = test$risk))
}
cat("\nRecall by ecosystem (tree pruned / baseline):\n")
for (e in levels(test$ecosystem)) {
  t <- test$ecosystem == e & test$risk == "high"
  cat(sprintf("  %-9s high-risk rows %2d | tree recall %.3f | baseline recall %.3f\n", e, sum(t),
              mean(pred[["Tree (pruned)"]][t] == "high"), mean(pred[["Baseline: own past (>= half high)"]][t] == "high")))
}
cat("Reference: in neutral years the same -10% line flags 27.1% of rows (4.2 note), so a high-risk label is common even without El Nino.\n")

# Figure 5.4a: the grown depth-3 tree, so the rules can be read. Leaves show share high risk and % of training rows.
dir.create("output/figures", showWarnings = FALSE, recursive = TRUE)
# Nodes the pruned tree does not keep are drawn grey.
kept <- rownames(grown$frame) %in% rownames(tree$frame)
box_col <- ifelse(kept, ifelse(grown$frame$yval == 2, "#d94801", "#fdd0a2"), "grey90")
png("output/figures/5.4a_decision_tree.png", width = 2000, height = 1250, res = 200)
rpart.plot(grown, type = 2, extra = 106, under = TRUE, digits = 3, branch.lty = 1, shadow.col = 0, box.col = box_col,
           split.col = ifelse(kept & grown$frame$var != "<leaf>" & rownames(grown$frame) %in% rownames(tree$frame)[tree$frame$var != "<leaf>"], "black", "grey55"),
           main = "Decision tree for high-risk loss (<= -10%), trained on 10 El Nino events, grown to depth 3\nLeave-one-event-out CV keeps only the first split (farm type). Grey parts were pruned away.\nUnder each node: share of rows high risk, % of training rows.",
           cex.main = 0.9)
invisible(dev.off())
cat("Saved output/figures/5.4a_decision_tree.png\n")
