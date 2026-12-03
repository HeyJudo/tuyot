import type { FeatureCollection, MultiPolygon, Polygon } from "geojson";

export interface EcosystemNational {
  ecosystem: "irrigated" | "rainfed";
  series: number;
  expected_t: number;
  palay_risk_t: number;
  milled_risk_t: number;
  loss_pct: number;
}

export interface NationalSummary {
  normal_palay_t: number;
  typical_palay_t: number;
  typical_palay_lo80: number;
  typical_palay_hi80: number;
  typical_loss_pct: number;
  typical_milled_t: number;
  typical_milled_lo80: number;
  typical_milled_hi80: number;
  people_eaten: number;
  people_eaten_lo80: number;
  people_eaten_hi80: number;
  people_available: number;
  people_available_lo80: number;
  people_available_hi80: number;
  replay_median_milled_t: number;
  replay_min_milled_t: number;
  replay_max_milled_t: number;
  replay_2015_16_milled_t: number;
  by_ecosystem: EcosystemNational[];
}

export interface FirmCoreEntry {
  rank: number;
  province: string;
  slug: string;
  milled_risk_t: number;
  palay_risk_t: number;
  loss_pct: number;
  redraw_top10_share: number;
}

export interface HypothesisEntry {
  id: string;
  statement: string;
  verdict: "Supported" | "Supported with caveat" | "Not supported";
  stat: string;
  detail: string;
  meaning: string;
}

export interface GuardrailEntry {
  id: number;
  title: string;
  body: string;
}

export interface SummaryData {
  national: NationalSummary;
  quadrant_medians: {
    palay_t: number;
    loss_pct: number;
  };
  firm_core: FirmCoreEntry[];
  hypotheses: HypothesisEntry[];
  guardrails: GuardrailEntry[];
}

export interface HarvestClockItem {
  dry_season: boolean;
  quarter: string;
  months: string;
  tonnes: number;
  share: number;
}

export interface OniSeasonItem {
  year: number;
  season: string;
  oni: number;
}

export interface EventMeta {
  event_id: string;
  start: string;
  end: string;
  oni_peak: number;
  peak_season: string;
  analyzed: boolean;
}

export interface EventShieldItem {
  event_id: string;
  oni: number;
  irrigated: number;
  rainfed: number;
}

export interface EventAreaYieldItem {
  event_id: string;
  loss_pct: number;
  area_pct: number;
  yield_pct: number;
  area_driven: boolean;
}

export interface PredActual2324Item {
  province: string;
  ecosystem: "irrigated" | "rainfed";
  pred_lost: number;
  actual_lost: number;
}

export interface PartialPoolingItem {
  province: string;
  slug: string;
  region: string;
  ecosystem: "irrigated" | "rainfed";
  raw_mean: number;
  typical_pct: number;
  region_pct: number;
  lo80: number;
  hi80: number;
  tier: string;
}

export interface VhiRegionItem {
  ecosystem: "irrigated" | "rainfed";
  region: string;
  region_raw: string;
  vhi: number;
  region_pct: number;
}

export interface StoryData {
  harvest_clock: HarvestClockItem[];
  oni_seasons: OniSeasonItem[];
  events: EventMeta[];
  event_shield: EventShieldItem[];
  event_area_yield: EventAreaYieldItem[];
  pred_actual_2324: PredActual2324Item[];
  partial_pooling: PartialPoolingItem[];
  vhi_region: VhiRegionItem[];
}

export interface ProvinceEcosystemDetail {
  n_events: number;
  expected_t: number;
  raw_mean_pct: number;
  typical_pct: number;
  lo80_pct: number;
  hi80_pct: number;
  region_pct: number;
  palay_risk_t: number;
  milled_risk_t: number;
  tier: string;
}

export type RankingLens = "main" | "tonnes" | "loss_pct" | "tonnes_x_poverty" | "actual_2324";
export type OniScenarioKey = "typical" | "2.4" | "2.6" | "3";

export interface ProvinceRecord {
  province: string;
  slug: string;
  region: string;
  centroid: [number, number];
  poverty_pct: number | null;
  ranked: boolean;
  unranked_reason: string | null;
  typical_gain: boolean;
  firm_core: boolean;
  firm_core_order: number | null;
  tier: "Likely High" | "Uncertain" | "Typical Gain" | "Unranked";
  expected_t: number | null;
  palay_risk_t: number | null;
  milled_risk_t: number | null;
  loss_pct: number | null;
  people_eaten: number | null;
  people_available: number | null;
  composite_score: number | null;
  redraw_top10_share: number | null;
  n_top10_lists: number;
  robust: boolean;
  ranks: {
    main: number | null;
    tonnes: number | null;
    loss_pct: number | null;
    tonnes_x_poverty: number | null;
    actual_2324: number | null;
  };
  actual_2324: {
    palay_loss_t: number;
    milled_loss_t: number;
    loss_pct: number;
  } | null;
  ecosystems: {
    irrigated: ProvinceEcosystemDetail | null;
    rainfed: ProvinceEcosystemDetail | null;
  };
}

export interface ProvinceHistoryRow {
  y: number;
  q: number;
  eco: "i" | "r";
  prod: number;
  exp: number;
  anom: number;
  phase: "el_nino" | "la_nina" | "neutral";
  ev: string;
}

export interface ProvinceHistoryData {
  province: string;
  slug: string;
  region: string;
  rows: ProvinceHistoryRow[];
}

export interface ScenarioNationalRow {
  oni: number;
  scenario: string;
  extrapolation: boolean;
  palay_t: number;
  milled_t: number;
  loss_pct: number;
  people_eaten: number;
  people_available: number;
}

export interface ScenarioProvinceSlice {
  palay_t: number;
  milled_t: number;
  loss_pct: number;
}

export interface ScenariosData {
  disclaimer: string;
  national: ScenarioNationalRow[];
  by_oni: Record<string, Record<string, ScenarioProvinceSlice>>;
}

export interface ProvinceFeatureProps {
  province: string;
  region: string;
  slug: string;
}

export type BoundariesGeoJSON = FeatureCollection<Polygon | MultiPolygon, ProvinceFeatureProps>;

export interface TuyotBundle {
  summary: SummaryData;
  story: StoryData;
  provinces: ProvinceRecord[];
  scenarios: ScenariosData;
  boundaries: BoundariesGeoJSON;
}
