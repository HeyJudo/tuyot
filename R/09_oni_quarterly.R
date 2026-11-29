# 2.3 Quarterly ONI (OSEMN: Scrub). oni_lag = mean of the 6 monthly ONI values of the 2 previous
# quarters (D05, D25). A 3-month season counts as the value of its middle month (DJF = Jan ... NDJ = Dec).
library(tidyverse)
options(width = 160)

seasons <- c("DJF", "JFM", "FMA", "MAM", "AMJ", "MJJ", "JJA", "JAS", "ASO", "SON", "OND", "NDJ")
oni <- read.table("data/raw/oni.ascii.txt", header = TRUE,
                  colClasses = c("character", "integer", "numeric", "numeric")) |>
  as_tibble() |>
  transmute(year = YR, month = match(SEAS, seasons), oni = ANOM)
cat("Monthly ONI rows:", nrow(oni), "| missing month:", sum(is.na(oni$month)), "| missing value:", sum(is.na(oni$oni)), "\n")

# Each month feeds the quarter 2 quarters later: month in quarter q of year y -> target quarter q + 1 and q + 2.
monthly <- oni |> mutate(qi = year * 4L + (month - 1L) %/% 3L)   # running quarter index
lagged <- bind_rows(monthly |> mutate(qi = qi + 1L), monthly |> mutate(qi = qi + 2L)) |>
  summarise(oni_lag = mean(oni), n_months = n(), .by = qi) |>
  mutate(year = qi %/% 4L, quarter = qi %% 4L + 1L)
cat("Quarters with a lag value (all years):", nrow(lagged), "\n")

out <- lagged |>
  filter(year >= 1987, year <= 2025) |>
  transmute(year, quarter, oni_lag = round(oni_lag, 4), n_months,
            enso_phase = case_when(oni_lag >= 0.5 ~ "El Nino", oni_lag <= -0.5 ~ "La Nina", .default = "Neutral")) |>
  arrange(year, quarter)
cat("Rows before and after 1987-2025 filter:", nrow(lagged), "->", nrow(out), "\n")
cat("Missing: oni_lag", sum(is.na(out$oni_lag)), "| enso_phase", sum(is.na(out$enso_phase)), "\n")

cat("\nQuarters per phase:\n")
print(table(out$enso_phase))
cat("\nEl Nino quarters per quarter of the year:\n")
print(table(out$quarter[out$enso_phase == "El Nino"]))

spot <- out$oni_lag[out$year == 2024 & out$quarter == 1]
cat(sprintf("\nSpot check 2024 Q1 oni_lag = %.4f (expect about 1.56 = mean of JJA..NDJ 2023)\n", spot))
cat("Highest oni_lag quarters:\n")
print(as.data.frame(slice_max(out, oni_lag, n = 5)), row.names = FALSE)

stopifnot(
  nrow(out) == 39 * 4, anyDuplicated(out[c("year", "quarter")]) == 0,
  all(out$n_months == 6), !anyNA(out$oni_lag),
  abs(spot - 1.56) < 0.01)
cat("CHECKS PASSED: one row per year-quarter 1987-2025, 6 months behind every value, spot check within 0.01\n")

dir.create("data/processed", showWarnings = FALSE)
write_csv(out |> select(-n_months), "data/processed/oni_quarterly.csv")
cat("Wrote data/processed/oni_quarterly.csv:", nrow(out), "rows\n")
