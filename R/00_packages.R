# 0.1 Install and load every package the pipeline uses.
pkgs <- c("tidyverse", "sf", "terra", "rpart", "rpart.plot", "lme4", "lmerTest",
          "httr", "jsonlite", "readxl", "ggtext")

missing <- pkgs[!vapply(pkgs, requireNamespace, logical(1), quietly = TRUE)]
cat("Missing before install:", if (length(missing)) missing else "none", "\n")
if (length(missing)) install.packages(missing, repos = "https://cloud.r-project.org")

for (p in pkgs) suppressPackageStartupMessages(library(p, character.only = TRUE))
stopifnot(all(pkgs %in% .packages()))

print(data.frame(package = pkgs,
                 version = vapply(pkgs, \(p) as.character(packageVersion(p)), ""),
                 row.names = NULL))
