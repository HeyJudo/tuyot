# 7.2 Priority lists: which provinces should get help first in 2026-27 (D37, D45, D73).
# Run from the project root. Unit = province (both farm types added). Four ranked lists, top 10 each, plus a robust list.
# Headline lists use the validated typical loss, the same for every scenario (D68), so they are built once (oni = NA).
# The ONI what-if gets its own lists per scenario as a sensitivity.
suppressPackageStartupMessages(library(tidyverse))

scen <- read_csv("data/processed/scenarios.csv", show_col_types = FALSE)
poverty <- read_csv("data/processed/poverty_parent.csv", show_col_types = FALSE)
mixed <- readRDS("data/processed/model_mixed.rds")
cat("Rows | scenarios:", nrow(scen), "| poverty:", nrow(poverty), "\n")
scen_cols <- c("oni", "province", "region", "ecosystem", "expected_t", "typical_pct", "typical_lo80", "typical_hi80",
               "tonnes_at_risk", "whatif_tonnes")
cat("Missing | scenarios key columns:\n"); print(colSums(is.na(scen[scen_cols])))
cat("Missing | poverty:\n"); print(colSums(is.na(poverty[c("province", "poverty_pct")])))
stopifnot(!anyNA(scen[scen_cols]), all(scen$expected_t > 0), !anyDuplicated(scen[c("oni", "province", "ecosystem")]),
          !anyDuplicated(poverty$province), !anyNA(poverty$poverty_pct),
          all(summarise(scen, n = n_distinct(region), .by = province)$n == 1))   # one region per province

# Four lists (D37). Higher value = higher priority. z = (x - mean) / sd across the 69 provinces (Bruce Ch 2).
z <- \(x) (x - mean(x)) / sd(x)
list_scores <- function(d) tibble(
  main = z(d$tonnes_at_risk) + z(d$loss_pct) + z(d$poverty_pct),
  tonnes = d$tonnes_at_risk,
  loss_pct = d$loss_pct,
  tonnes_x_poverty = d$tonnes_at_risk * d$poverty_pct / 100)
lists <- c("main", "tonnes", "loss_pct", "tonnes_x_poverty")

# Province table: add both farm types, then % loss = tonnes / normal harvest (positive = loss). Join poverty.
province_table <- function(rows, tonnes, label) {
  agg <- rows |> summarise(expected_t = sum(expected_t), tonnes_at_risk = sum({{ tonnes }}), .by = c(province, region)) |>
    mutate(loss_pct = 100 * tonnes_at_risk / expected_t)
  out <- inner_join(agg, select(poverty, province, poverty_pct), by = "province")
  cat(label, "| province x farm type -> province:", nrow(rows), "->", nrow(agg),
      "| + poverty join:", nrow(agg), "+", nrow(poverty), "->", nrow(out), "\n")
  stopifnot(nrow(out) == nrow(agg))
  out
}

# 1. Headline (typical) lists. ONI 2.6 rows are used because the typical columns are identical in every scenario.
typ_rows <- filter(scen, oni == 2.6)
cat("Typical basis: scenario rows", nrow(scen), "-> one scenario", nrow(typ_rows), "\n")
stopifnot(all(map_lgl(c(2.4, 3.0), \(o) isTRUE(all.equal(filter(scen, oni == o)$tonnes_at_risk, typ_rows$tonnes_at_risk)))))
typ <- province_table(typ_rows, tonnes_at_risk, "Typical")
cat("Poverty provinces with no rice series to rank:", paste(setdiff(poverty$province, typ$province), collapse = ", "), "\n")

# 2. How sure is each top 10? Draw typical losses 5,000 times from each farm type's covariance (6.5, D66), rebuild the
#    lists per draw, and count how often each province makes each top 10 and the robust list (D58: no exact rank).
#    This is uncertainty in the long-run TYPICAL ranking, not the odds of being hit in 2027.
#    Assumptions: poverty fixed, the two farm types drawn independently (their covariance was not estimated).
set.seed(73)
n_draws <- 5000L
tonnes_draws <- map(c("irrigated", "rainfed"), function(e) {
  m <- mixed[[e]]
  r <- typ_rows[typ_rows$ecosystem == e, ][match(m$provinces, typ_rows$province[typ_rows$ecosystem == e]), ]
  stopifnot(identical(r$province, m$provinces), identical(rownames(m$typical_cov), m$provinces),
            identical(colnames(m$typical_cov), m$provinces),
            max(abs(sqrt(diag(m$typical_cov)) - (r$typical_hi80 - r$typical_pct) / qnorm(0.9))) < 1e-6)
  pct <- MASS::mvrnorm(n_draws, mu = r$typical_pct, Sigma = m$typical_cov)    # draws x series, % (negative = loss)
  out <- sweep(-pct / 100, 2, r$expected_t, "*")                              # tonnes at risk per draw
  colnames(out) <- r$province
  out
})
to_province <- sapply(typ$province, \(p) as.numeric(unlist(map(tonnes_draws, colnames)) == p))   # series x province
tonnes_prov <- do.call(cbind, tonnes_draws) %*% to_province                                       # draws x province
loss_prov <- 100 * sweep(tonnes_prov, 2, typ$expected_t, "/")
stopifnot(max(abs(colMeans(tonnes_prov) - typ$tonnes_at_risk)) < 0.02 * max(typ$tonnes_at_risk))   # draws centered
zrow <- \(m) (m - rowMeans(m)) / apply(m, 1, sd)
draw_scores <- list(
  main = sweep(zrow(tonnes_prov) + zrow(loss_prov), 2, z(typ$poverty_pct), "+"),
  tonnes = tonnes_prov, loss_pct = loss_prov,
  tonnes_x_poverty = sweep(tonnes_prov, 2, typ$poverty_pct / 100, "*"))
draw_top10 <- map(draw_scores, \(s) t(apply(-s, 1, rank, ties.method = "first")) <= 10)
top10_share <- sapply(draw_top10, colMeans)                                      # province x list
robust_share <- colMeans(Reduce(`+`, draw_top10) >= 3)
dimnames(top10_share) <- list(typ$province, lists); names(robust_share) <- typ$province

# 3. Long table: every province ranked in every list. Typical basis once, what-if basis per scenario.
rank_lists <- function(d, basis, oni, share = NULL, rshare = NULL) {
  s <- list_scores(d)
  cut <- map_lgl(s, \(x) { v <- sort(x, decreasing = TRUE); v[10] > v[11] })
  stopifnot(all(cut))                                                            # no tie at the rank 10/11 cutoff
  map(lists, \(l) tibble(basis = basis, oni = oni, list = l, rank = rank(-s[[l]], ties.method = "first"),
                         select(d, province, region, expected_t, tonnes_at_risk, loss_pct, poverty_pct), score = s[[l]],
                         top10_share = if (is.null(share)) NA_real_ else share[d$province, l],
                         robust_share = if (is.null(rshare)) NA_real_ else rshare[d$province]))  |>
    bind_rows()
}
whatif <- map(c(2.4, 2.6, 3.0), \(o)
  rank_lists(province_table(filter(scen, oni == o), whatif_tonnes, paste("What-if ONI", o)), "what-if", o))
out <- bind_rows(rank_lists(typ, "typical", NA_real_, top10_share, robust_share), whatif) |>
  mutate(top10 = rank <= 10) |>
  mutate(n_top10_lists = sum(top10), .by = c(basis, oni, province)) |>
  mutate(robust = n_top10_lists >= 3) |>
  arrange(basis, oni, list, rank)
cat("Lists: (1 typical + 3 what-if) x 4 lists x", nrow(typ), "provinces ->", nrow(out), "rows\n")
shares <- filter(out, basis == "typical")
stopifnot(nrow(out) == 4 * 4 * nrow(typ), !anyNA(select(out, -oni, -top10_share, -robust_share)),
          !anyDuplicated(out[c("basis", "oni", "list", "province")]),
          all(between(c(shares$top10_share, shares$robust_share), 0, 1)),
          all(is.na(filter(out, basis == "what-if")$top10_share)),
          all(count(filter(out, top10), basis, oni, list)$n == 10))
write_csv(out, "data/processed/priority_lists.csv")
cat("Saved: data/processed/priority_lists.csv |", nrow(out), "rows x", ncol(out), "columns\n")

# 4. Print the lists.
fmt <- \(x) format(round(x), big.mark = ",")
show <- function(d) d |> transmute(rank, province, region = str_remove_all(region, "^REGION [A-Z-]+ \\(|\\)$") |> str_trunc(22),
  tonnes = fmt(tonnes_at_risk), loss_pct = round(loss_pct, 1), poverty_pct, score = signif(score, 3),
  top10_share = round(top10_share, 2)) |> print(width = Inf)
cat("\n==== Headline lists (typical El Nino, same for ONI 2.4 / 2.6 / 3.0) ====\n")
cat("top10_share = share of 5,000 draws of the typical loss in which the province makes that top 10.\n")
for (l in lists) {
  cat("\nList:", l, "\n"); show(filter(shares, list == l, top10))
  border <- filter(shares, list == l, !top10, top10_share >= 0.25)
  if (nrow(border)) { cat("  Just outside (rank 11+, in the top 10 in at least 25% of draws):\n"); show(border) }
}

cat("\nRobust list (in 3 or more of the 4 top 10s), with the share of draws in which it stays robust:\n")
shares |> filter(list == "main", robust | robust_share >= 0.25) |> arrange(-robust_share) |>
  transmute(province, robust, n_top10_lists, main_rank = rank, robust_share = round(robust_share, 2)) |> print()

# Skew check: tonnes is right-skewed and % loss enters main twice (tonnes = harvest x % loss). Rank-sum version of main.
rank_main <- rank(-(rank(typ$tonnes_at_risk) + rank(typ$loss_pct) + rank(typ$poverty_pct)), ties.method = "first") <= 10
z_main <- filter(shares, list == "main", top10)$province
cat("\nSkew check: main top 10 by rank-sum instead of z-sum | same:", sum(typ$province[rank_main] %in% z_main), "of 10",
    "| only in z-sum:", paste(setdiff(z_main, typ$province[rank_main]), collapse = ", "),
    "| only in rank-sum:", paste(setdiff(typ$province[rank_main], z_main), collapse = ", "), "\n")
cat(sprintf("Skewness | tonnes %.2f | loss_pct %.2f | poverty %.2f\n",
            mean(z(typ$tonnes_at_risk)^3), mean(z(typ$loss_pct)^3), mean(z(typ$poverty_pct)^3)))

cat("\n==== What-if lists for ONI 2.6 (not validated, D68) ====\n")
for (l in lists) { cat("\nList:", l, "\n"); show(filter(out, basis == "what-if", oni == 2.6, list == l, top10)) }

cat("\nOverlap with the headline top 10 (what-if, provinces in common of 10):\n")
typ_sets <- filter(out, basis == "typical", top10) |> select(list, province)
filter(out, basis == "what-if", top10) |> semi_join(typ_sets, by = c("list", "province")) |>
  count(oni, list) |> pivot_wider(names_from = list, values_from = n) |> print()
typ_robust <- filter(shares, list == "main", robust)$province
for (o in c(2.4, 2.6, 3.0)) {
  w <- filter(out, basis == "what-if", oni == o, list == "main", robust)$province
  cat(sprintf("What-if ONI %.1f robust list (%d): %s | dropped: %s\n", o, length(w), paste(w, collapse = ", "),
              paste(setdiff(typ_robust, w), collapse = ", ")))
}
