# Runs every pipeline script in order. Run from the project root.
scripts <- sort(list.files("R", pattern = "^\\d{2}_.*\\.R$", full.names = TRUE))
for (s in scripts) {
  cat("\n==== ", s, " ====\n")
  source(s, local = new.env())
}
