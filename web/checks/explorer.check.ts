// Run from web/: node checks/explorer.check.ts
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import {
  MUTED_FILL,
  fillFor,
  firmCoreAndMargin,
  mapFill,
  searchProvinces,
  whatIfLine,
} from "../src/lib/explorer.ts";

const ps = JSON.parse(readFileSync("public/data/provinces.json", "utf8"));
const sc = JSON.parse(readFileSync("public/data/scenarios.json", "utf8"));
const bySlug = (s: string) => ps.find((p: { slug: string }) => p.slug === s);
const iloilo = bySlug("iloilo");
const bohol = bySlug("bohol");
const sulu = bySlug("sulu");

let n = 0;
const check = (name: string, fn: () => void) => {
  try {
    fn();
    n++;
  } catch (e) {
    console.error(`FAIL ${name}`);
    throw e;
  }
};

check("search no match", () => assert.equal(searchProvinces(ps, "xyz").length, 0));
check("search empty", () => assert.equal(searchProvinces(ps, "  ").length, 0));
check("search prefix", () => assert.equal(searchProvinces(ps, "iloi")[0].slug, "iloilo"));
check("search ignores space/hyphen", () =>
  assert.equal(searchProvinces(ps, "tawi tawi")[0].province, "Tawi-tawi"));
check("search finds unranked", () => assert.equal(searchProvinces(ps, "SULU")[0].ranked, false));
check("search limit", () => assert.ok(searchProvinces(ps, "a").length <= 6));

check("firm core order", () =>
  assert.deepEqual(
    firmCoreAndMargin(ps).core.map((p) => p.province),
    ["Iloilo", "Zamboanga del Norte", "Maguindanao", "Cotabato", "Zamboanga del Sur", "Bohol", "Sultan Kudarat"],
  ));
check("margin ranks 8-14", () => {
  const m = firmCoreAndMargin(ps).margin;
  assert.equal(m.length, 7);
  assert.deepEqual(m.map((p) => p.ranks.main), [8, 9, 10, 11, 12, 13, 14]);
});

check("find state all muted", () => {
  for (const p of ps) assert.equal(mapFill(p, "find", null, "main", "typical", sc), MUTED_FILL);
});
check("province state colours only selected", () => {
  assert.equal(mapFill(iloilo, "province", "iloilo", "main", "typical", sc), fillFor(iloilo, "main", "typical", sc));
  assert.notEqual(fillFor(iloilo, "main", "typical", sc), MUTED_FILL);
  assert.equal(mapFill(bohol, "province", "iloilo", "main", "typical", sc), MUTED_FILL);
});
check("help state full colouring", () => {
  for (const p of ps) assert.equal(mapFill(p, "help", null, "main", "typical", sc), fillFor(p, "main", "typical", sc));
});

check("what-if null for typical", () => assert.equal(whatIfLine(iloilo, "typical", sc), null));
check("what-if null for unranked", () => assert.equal(whatIfLine(sulu, "2.6", sc), null));
check("what-if null for typical-gain province", () => {
  const gainers = ps.filter((p: { typical_gain: boolean; ranked: boolean }) => p.typical_gain && p.ranked);
  assert.ok(gainers.length > 0);
  for (const p of gainers) assert.equal(whatIfLine(p, "2.4", sc), null);
});
check("what-if 3.0 flagged extrapolation", () => {
  const w = whatIfLine(iloilo, "3", sc);
  assert.ok(w);
  assert.equal(w.label, "If ONI 3.0");
  assert.equal(w.extrapolation, true);
  assert.equal(w.milled_t, sc.by_oni["3"]["iloilo"].milled_t);
});
check("what-if 2.4 not extrapolation", () => {
  const w = whatIfLine(iloilo, "2.4", sc);
  assert.ok(w);
  assert.equal(w.label, "If ONI 2.4");
  assert.equal(w.extrapolation, false);
});

console.log(`explorer checks: ${n} passed`);
