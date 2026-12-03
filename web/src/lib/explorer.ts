// Explorer display logic. Picks colours and lists from R-exported fields only, computes no statistics.
// Only `import type` from other modules so Node can run checks/explorer.check.ts directly.
import type { OniScenarioKey, ProvinceRecord, RankingLens, ScenariosData } from "../data/types";

export type ExplorerState = "find" | "province" | "help";

export const TIER_COLOR: Record<ProvinceRecord["tier"], string> = {
  "Likely High": "#c2452d",
  Uncertain: "#525b56",
  "Typical Gain": "#3b7a6c",
  Unranked: "#b07418",
};

export const LOSS_RAMP = ["#8d281b", "#d0532d", "#f39b60", "#fbd8b7"] as const;
export const GAIN_FILL = "#c0dcd5";
export const UNRANKED_FILL = "#ecece9";
export const MUTED_FILL = "#ecece9";

function rankBin(rank: number): number {
  if (rank <= 7) return 0;
  if (rank <= 14) return 1;
  if (rank <= 30) return 2;
  return 3;
}

/** What-if bins on exported unvalidated ONI % loss. */
function whatIfBin(lossPct: number): number {
  if (lossPct >= 25) return 0;
  if (lossPct >= 18) return 1;
  if (lossPct >= 12) return 2;
  return 3;
}

export function fillFor(
  p: ProvinceRecord,
  lens: RankingLens,
  scenario: OniScenarioKey,
  scenarios: ScenariosData,
): string {
  if (scenario !== "typical") {
    if (!p.ranked) return UNRANKED_FILL;
    const s = scenarios.by_oni[scenario]?.[p.slug];
    if (!s) return UNRANKED_FILL;
    if (s.loss_pct <= 0) return GAIN_FILL;
    return LOSS_RAMP[whatIfBin(s.loss_pct)];
  }
  if (lens === "actual_2324") {
    const r = p.ranks.actual_2324;
    if (!p.actual_2324 || r == null) return UNRANKED_FILL;
    if (p.actual_2324.palay_loss_t <= 0) return GAIN_FILL;
    return LOSS_RAMP[rankBin(r)];
  }
  if (!p.ranked) return UNRANKED_FILL;
  if (p.typical_gain) return GAIN_FILL;
  const r = p.ranks[lens];
  return r == null ? UNRANKED_FILL : LOSS_RAMP[rankBin(r)];
}

export function mapFill(
  p: ProvinceRecord,
  state: ExplorerState,
  selectedSlug: string | null,
  lens: RankingLens,
  scenario: OniScenarioKey,
  scenarios: ScenariosData,
): string {
  if (state === "help") return fillFor(p, lens, scenario, scenarios);
  if (state === "province" && p.slug === selectedSlug) return fillFor(p, lens, scenario, scenarios);
  return MUTED_FILL;
}

const norm = (s: string) => s.toLowerCase().replace(/[\s-]+/g, "");

export function searchProvinces(provinces: ProvinceRecord[], query: string, limit = 6): ProvinceRecord[] {
  const q = norm(query.trim());
  if (!q) return [];
  const byName = (a: ProvinceRecord, b: ProvinceRecord) => a.province.localeCompare(b.province);
  const prefix = provinces.filter((p) => norm(p.province).startsWith(q)).sort(byName);
  const rest = provinces
    .filter((p) => !prefix.includes(p) && (norm(p.province).includes(q) || norm(p.region).includes(q)))
    .sort(byName);
  return [...prefix, ...rest].slice(0, limit);
}

export function firmCoreAndMargin(provinces: ProvinceRecord[]): {
  core: ProvinceRecord[];
  margin: ProvinceRecord[];
} {
  const core = provinces
    .filter((p) => p.firm_core)
    .sort((a, b) => (a.firm_core_order ?? 0) - (b.firm_core_order ?? 0));
  const margin = provinces
    .filter((p) => p.ranks.main != null && p.ranks.main >= 8 && p.ranks.main <= 14)
    .sort((a, b) => (a.ranks.main as number) - (b.ranks.main as number));
  return { core, margin };
}

export interface WhatIfLine {
  label: string;
  milled_t: number;
  palay_t: number;
  loss_pct: number;
  extrapolation: boolean;
}

export function whatIfLine(
  p: ProvinceRecord,
  scenario: OniScenarioKey,
  scenarios: ScenariosData,
): WhatIfLine | null {
  if (scenario === "typical" || !p.ranked || p.typical_gain) return null;
  const s = scenarios.by_oni[scenario]?.[p.slug];
  if (!s) return null;
  return {
    label: `If ONI ${scenario === "3" ? "3.0" : scenario}`,
    milled_t: s.milled_t,
    palay_t: s.palay_t,
    loss_pct: s.loss_pct,
    extrapolation: scenario === "3",
  };
}
