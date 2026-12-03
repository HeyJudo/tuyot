import { memo, useCallback, useId, useMemo, useRef, useState } from "react";
import type { PointerEvent as ReactPointerEvent } from "react";
import { geoMercator, geoPath } from "d3-geo";
import type { Feature, MultiPolygon, Polygon, Position } from "geojson";
import { AnimatePresence, motion, useMotionValue, useReducedMotion } from "motion/react";
import type {
  BoundariesGeoJSON,
  OniScenarioKey,
  ProvinceFeatureProps,
  ProvinceRecord,
  RankingLens,
  ScenariosData,
} from "../data/types";

/* ------------------------------------------------------------------ */
/* Shared display helpers (formatting only, no statistics)             */
/* ------------------------------------------------------------------ */

const REGION_LABELS: Record<string, string> = {
  "BANGSAMORO AUTONOMOUS REGION IN MUSLIM MINDANAO (BARMM)": "BARMM",
  "CORDILLERA ADMINISTRATIVE REGION (CAR)": "Cordillera (CAR)",
  "MIMAROPA REGION": "MIMAROPA",
  "NEGROS ISLAND REGION": "Negros Island Region",
  "REGION I (ILOCOS REGION)": "Ilocos Region",
  "REGION II (CAGAYAN VALLEY)": "Cagayan Valley",
  "REGION III (CENTRAL LUZON)": "Central Luzon",
  "REGION IV-A (CALABARZON)": "CALABARZON",
  "REGION IX (ZAMBOANGA PENINSULA)": "Zamboanga Peninsula",
  "REGION V (BICOL REGION)": "Bicol Region",
  "REGION VI (WESTERN VISAYAS)": "Western Visayas",
  "REGION VII (CENTRAL VISAYAS)": "Central Visayas",
  "REGION VIII (EASTERN VISAYAS)": "Eastern Visayas",
  "REGION X (NORTHERN MINDANAO)": "Northern Mindanao",
  "REGION XI (DAVAO REGION)": "Davao Region",
  "REGION XII (SOCCSKSARGEN)": "SOCCSKSARGEN",
  "REGION XIII (CARAGA)": "Caraga",
};

export function regionLabel(region: string): string {
  const known = REGION_LABELS[region];
  if (known) return known;
  return region.toLowerCase().replace(/\b([a-z])/g, (m) => m.toUpperCase());
}

export function formatInt(n: number): string {
  return Math.round(n).toLocaleString("en-US");
}

/** Up to 2 decimals, at least 1 — mirrors how R exports % values (19.2, 22.49). */
export function formatPct(n: number): string {
  return n.toLocaleString("en-US", { minimumFractionDigits: 1, maximumFractionDigits: 2 });
}

export function formatCompact(n: number): string {
  const a = Math.abs(n);
  if (a >= 1e6) return `${(n / 1e6).toFixed(2)}M`;
  if (a >= 1e3) return `${Math.round(n / 1e3).toLocaleString("en-US")}k`;
  return Math.round(n).toLocaleString("en-US");
}

export const TIER_COLOR: Record<ProvinceRecord["tier"], string> = {
  "Likely High": "#c2452d",
  Uncertain: "#525b56",
  "Typical Gain": "#3b7a6c",
  Unranked: "#b07418",
};

export const LOSS_RAMP = ["#8d281b", "#d0532d", "#f39b60", "#fbd8b7"] as const;
export const GAIN_FILL = "#c0dcd5";
export const UNRANKED_FILL = "#ecece9";

const PRIORITY = "#54278f";
const INK = "#111814";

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

function fillFor(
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

export const LENS_SHORT: Record<RankingLens, string> = {
  main: "Composite rank",
  tonnes: "Tonnes-at-risk rank",
  loss_pct: "% loss rank",
  tonnes_x_poverty: "Tonnes × poverty rank",
  actual_2324: "2023–24 actual loss rank",
};

/* ------------------------------------------------------------------ */
/* Geometry: exported rings are RFC 7946 counter-clockwise; d3-geo     */
/* expects clockwise exteriors on the sphere. Rewind so fitExtent and  */
/* fills behave. Pure geometry orientation, no data change.            */
/* ------------------------------------------------------------------ */

function ringIsClockwise(ring: Position[]): boolean {
  let s = 0;
  for (let i = 0, n = ring.length, j = n - 1; i < n; j = i++) {
    s += (ring[j][0] - ring[i][0]) * (ring[j][1] + ring[i][1]);
  }
  return s < 0;
}

function rewindPolygon(poly: Position[][]): Position[][] {
  return poly.map((ring, i) => {
    const wantClockwise = i === 0;
    return ringIsClockwise(ring) === wantClockwise ? ring : [...ring].reverse();
  });
}

type ProvinceFeature = Feature<Polygon | MultiPolygon, ProvinceFeatureProps>;

function rewindFeature(f: ProvinceFeature): ProvinceFeature {
  const g = f.geometry;
  const geometry: Polygon | MultiPolygon =
    g.type === "Polygon"
      ? { type: "Polygon", coordinates: rewindPolygon(g.coordinates) }
      : { type: "MultiPolygon", coordinates: g.coordinates.map(rewindPolygon) };
  return { ...f, geometry };
}

const VIEW_W = 560;
const VIEW_H = 900;
const TIP_W = 248;
const TIP_H = 150;

interface Shape {
  slug: string;
  d: string;
}

/* ------------------------------------------------------------------ */
/* Static province layer — memoised so hover never re-renders 73 paths */
/* ------------------------------------------------------------------ */

const ProvinceLayer = memo(function ProvinceLayer({
  shapes,
  fills,
}: {
  shapes: Shape[];
  fills: Map<string, string>;
}) {
  return (
    <>
      {shapes.map((s) => (
        <path
          key={s.slug}
          data-slug={s.slug}
          d={s.d}
          fill={fills.get(s.slug) ?? UNRANKED_FILL}
          stroke="#ffffff"
          strokeWidth={0.6}
          vectorEffect="non-scaling-stroke"
          strokeLinejoin="round"
          style={{ transition: "fill 320ms cubic-bezier(0.22, 1, 0.36, 1)", cursor: "pointer" }}
        />
      ))}
    </>
  );
});

/* ------------------------------------------------------------------ */

export interface PhilippinesMapProps {
  boundaries: BoundariesGeoJSON;
  provinces: ProvinceRecord[];
  scenarios: ScenariosData;
  lens: RankingLens;
  scenario: OniScenarioKey;
  hoveredSlug: string | null;
  selectedSlug: string | null;
  onHoverSlug: (slug: string | null) => void;
  onSelectSlug: (slug: string) => void;
}

export function PhilippinesMap({
  boundaries,
  provinces,
  scenarios,
  lens,
  scenario,
  hoveredSlug,
  selectedSlug,
  onHoverSlug,
  onSelectSlug,
}: PhilippinesMapProps) {
  const reduceMotion = useReducedMotion();
  const rawId = useId();
  const filterId = `tuyot-map-shadow-${rawId.replace(/[^a-zA-Z0-9_-]/g, "")}`;

  const containerRef = useRef<HTMLDivElement | null>(null);
  const tipX = useMotionValue(0);
  const tipY = useMotionValue(0);
  const [tipSlug, setTipSlug] = useState<string | null>(null);
  const tipSlugRef = useRef<string | null>(null);

  const bySlug = useMemo(() => {
    const m = new Map<string, ProvinceRecord>();
    for (const p of provinces) m.set(p.slug, p);
    return m;
  }, [provinces]);

  const geo = useMemo(() => {
    const features = boundaries.features.map((f) => rewindFeature(f as ProvinceFeature));
    const collection = { type: "FeatureCollection" as const, features };
    const projection = geoMercator().fitExtent(
      [
        [18, 18],
        [VIEW_W - 18, VIEW_H - 18],
      ],
      collection,
    );
    const path = geoPath(projection);
    const shapes: Shape[] = features.map((f) => ({ slug: f.properties.slug, d: path(f) ?? "" }));
    const shapeBySlug = new Map(shapes.map((s) => [s.slug, s.d]));
    return { projection, silhouette: path(collection) ?? "", shapes, shapeBySlug };
  }, [boundaries]);

  const centroids = useMemo(() => {
    const m = new Map<string, [number, number]>();
    for (const p of provinces) {
      const xy = geo.projection(p.centroid);
      if (xy) m.set(p.slug, [xy[0], xy[1]]);
    }
    return m;
  }, [provinces, geo]);

  const fills = useMemo(() => {
    const m = new Map<string, string>();
    for (const p of provinces) m.set(p.slug, fillFor(p, lens, scenario, scenarios));
    return m;
  }, [provinces, lens, scenario, scenarios]);

  const pinSlugs = useMemo(() => {
    return provinces
      .filter((p) => p.ranks[lens] != null && (p.ranks[lens] as number) <= 7)
      .sort((a, b) => (a.ranks[lens] as number) - (b.ranks[lens] as number))
      .map((p) => p.slug);
  }, [provinces, lens]);

  const placeTip = useCallback(
    (clientX: number, clientY: number) => {
      const el = containerRef.current;
      if (!el) return;
      const rect = el.getBoundingClientRect();
      const px = clientX - rect.left;
      const py = clientY - rect.top;
      const x = px + 16 + TIP_W > rect.width ? px - 16 - TIP_W : px + 16;
      const y = py + 16 + TIP_H > rect.height ? py - 12 - TIP_H : py + 16;
      tipX.set(Math.max(0, x));
      tipY.set(Math.max(0, y));
    },
    [tipX, tipY],
  );

  const handlePointerMove = useCallback(
    (e: ReactPointerEvent<SVGGElement>) => {
      const slug = (e.target as Element).getAttribute("data-slug");
      if (slug !== tipSlugRef.current) {
        tipSlugRef.current = slug;
        onHoverSlug(slug);
        setTipSlug(e.pointerType === "touch" ? null : slug);
      }
      if (e.pointerType !== "touch") placeTip(e.clientX, e.clientY);
    },
    [onHoverSlug, placeTip],
  );

  const handlePointerLeave = useCallback(() => {
    tipSlugRef.current = null;
    setTipSlug(null);
    onHoverSlug(null);
  }, [onHoverSlug]);

  const handleClick = useCallback(
    (e: React.MouseEvent<SVGGElement>) => {
      const slug = (e.target as Element).getAttribute("data-slug");
      if (slug) onSelectSlug(slug);
    },
    [onSelectSlug],
  );

  const hoveredD = hoveredSlug ? geo.shapeBySlug.get(hoveredSlug) : undefined;
  const selectedD = selectedSlug ? geo.shapeBySlug.get(selectedSlug) : undefined;
  const selectedXY = selectedSlug ? centroids.get(selectedSlug) : undefined;
  const selectedRecord = selectedSlug ? bySlug.get(selectedSlug) : undefined;
  const tipRecord = tipSlug ? bySlug.get(tipSlug) : undefined;
  const isWhatIf = scenario !== "typical";

  const legend = isWhatIf
    ? {
        caption: `ONI ${scenario === "3" ? "3.0" : scenario} what-if % loss (unvalidated)`,
        steps: ["25%+", "18–25%", "12–18%", "<12%"],
        gain: "Gain",
        unranked: "Unranked",
      }
    : {
        caption: LENS_SHORT[lens],
        steps: ["1–7", "8–14", "15–30", "31+"],
        gain: lens === "actual_2324" ? "Gained in 2023–24" : "Typical gain",
        unranked: lens === "actual_2324" ? "No 2023–24 data" : "Unranked",
      };

  return (
    <div className="relative">
      <div
        ref={containerRef}
        className="relative h-[min(132vw,820px)] w-full lg:h-[clamp(620px,82vh,860px)]"
      >
        <svg
          viewBox={`0 0 ${VIEW_W} ${VIEW_H}`}
          preserveAspectRatio="xMidYMid meet"
          className="h-full w-full select-none"
          role="img"
          aria-label="Map of 73 Philippine parent provinces colored by typical El Niño rice loss"
        >
          <defs>
            <filter id={filterId} x="-20%" y="-20%" width="140%" height="140%">
              <feDropShadow dx="0" dy="1" stdDeviation="0.8" floodColor={INK} floodOpacity="0.14" result="contact" />
              <feDropShadow
                in="SourceGraphic"
                dx="0"
                dy="12"
                stdDeviation="14"
                floodColor={INK}
                floodOpacity="0.10"
                result="ambient"
              />
              <feMerge>
                <feMergeNode in="ambient" />
                <feMergeNode in="contact" />
              </feMerge>
            </filter>
          </defs>

          {/* Floating archipelago silhouette (static, filtered once) */}
          <path d={geo.silhouette} fill="#ffffff" filter={`url(#${filterId})`} aria-hidden="true" />

          <motion.g
            initial={reduceMotion ? false : { opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ duration: 0.6, ease: [0.22, 1, 0.36, 1] }}
            onPointerMove={handlePointerMove}
            onPointerLeave={handlePointerLeave}
            onClick={handleClick}
          >
            <ProvinceLayer shapes={geo.shapes} fills={fills} />
          </motion.g>

          {/* Highlight overlays drawn above neighbours so strokes never clip */}
          {hoveredD && hoveredSlug !== selectedSlug && (
            <path
              d={hoveredD}
              fill="none"
              stroke={INK}
              strokeWidth={1.4}
              vectorEffect="non-scaling-stroke"
              strokeLinejoin="round"
              pointerEvents="none"
            />
          )}
          {selectedD && (
            <path
              d={selectedD}
              fill="none"
              stroke={PRIORITY}
              strokeWidth={2}
              vectorEffect="non-scaling-stroke"
              strokeLinejoin="round"
              pointerEvents="none"
            />
          )}

          {/* Elevated pins: active lens top 7 */}
          <g pointerEvents="none">
            {pinSlugs.map((slug, i) => {
              const xy = centroids.get(slug);
              if (!xy || slug === selectedSlug) return null;
              return (
                <g key={`${lens}-${slug}`} transform={`translate(${xy[0]},${xy[1]})`}>
                  <motion.g
                    initial={reduceMotion ? false : { opacity: 0, y: 8 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ type: "spring", bounce: 0, duration: 0.5, delay: reduceMotion ? 0 : i * 0.035 }}
                  >
                    <circle r={1.6} fill={INK} opacity={0.55} />
                    <line y1={0} y2={-18} stroke={PRIORITY} strokeWidth={1} vectorEffect="non-scaling-stroke" />
                    <circle cy={-18} r={4} fill={PRIORITY} stroke="#ffffff" strokeWidth={1.5} vectorEffect="non-scaling-stroke" />
                  </motion.g>
                </g>
              );
            })}

            {selectedXY && selectedRecord && (
              <g key={`sel-${selectedSlug}`} transform={`translate(${selectedXY[0]},${selectedXY[1]})`}>
                <motion.g
                  initial={reduceMotion ? false : { opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ type: "spring", bounce: 0, duration: 0.45 }}
                >
                  <circle r={1.8} fill={INK} opacity={0.7} />
                  <line y1={0} y2={-24} stroke={PRIORITY} strokeWidth={1.2} vectorEffect="non-scaling-stroke" />
                  {!reduceMotion && (
                    <motion.circle
                      cy={-24}
                      fill="none"
                      stroke={PRIORITY}
                      strokeWidth={1}
                      vectorEffect="non-scaling-stroke"
                      initial={{ r: 5, opacity: 0.55 }}
                      animate={{ r: 15, opacity: 0 }}
                      transition={{ duration: 1.8, repeat: Infinity, ease: [0.22, 1, 0.36, 1] }}
                    />
                  )}
                  <circle cy={-24} r={9} fill={PRIORITY} opacity={0.12} />
                  <circle cy={-24} r={5} fill={PRIORITY} stroke="#ffffff" strokeWidth={1.6} vectorEffect="non-scaling-stroke" />
                  <text
                    x={11}
                    y={-20}
                    fontSize={13}
                    fontWeight={600}
                    fill={INK}
                    stroke="#ffffff"
                    strokeWidth={3.5}
                    strokeLinejoin="round"
                    paintOrder="stroke"
                    style={{ letterSpacing: "-0.01em" }}
                  >
                    {selectedRecord.province}
                  </text>
                </motion.g>
              </g>
            )}
          </g>
        </svg>

        {/* Pointer-following tooltip */}
        <AnimatePresence>
          {tipRecord && (
            <motion.div
              key="tip"
              className="pointer-events-none absolute left-0 top-0 z-20"
              style={{ x: tipX, y: tipY, width: TIP_W }}
              initial={{ opacity: 0, scale: 0.97 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.98 }}
              transition={{ duration: 0.12, ease: "easeOut" }}
            >
              <MapTooltip record={tipRecord} lens={lens} scenario={scenario} scenarios={scenarios} />
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      {/* Legend */}
      <div className="mt-4 lg:absolute lg:bottom-2 lg:left-0 lg:mt-0">
        <p className="mb-2 text-[12px] font-medium text-[#525b56]">{legend.caption}</p>
        <div className="flex flex-wrap items-center gap-x-3.5 gap-y-1.5 text-[11.5px] text-[#525b56] tabular-nums">
          {LOSS_RAMP.map((c, i) => (
            <span key={c} className="inline-flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-[2px]" style={{ background: c }} />
              {legend.steps[i]}
            </span>
          ))}
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-[2px]" style={{ background: GAIN_FILL }} />
            {legend.gain}
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span
              className="h-2.5 w-2.5 rounded-[2px] ring-1 ring-inset ring-black/[0.06]"
              style={{ background: UNRANKED_FILL }}
            />
            {legend.unranked}
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2 w-2 rounded-full" style={{ background: PRIORITY }} />
            Top 7 pin
          </span>
        </div>
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */

function MapTooltip({
  record,
  lens,
  scenario,
  scenarios,
}: {
  record: ProvinceRecord;
  lens: RankingLens;
  scenario: OniScenarioKey;
  scenarios: ScenariosData;
}) {
  const whatIf = scenario !== "typical" ? scenarios.by_oni[scenario]?.[record.slug] : undefined;
  const gain = record.typical_gain;

  return (
    <div className="rounded-[10px] border border-black/[0.08] bg-white/95 px-3.5 py-3 shadow-[0_1px_2px_rgba(17,24,20,0.06),0_12px_32px_-8px_rgba(17,24,20,0.18)] backdrop-blur-md">
      <p className="text-[14px] font-semibold leading-tight tracking-[-0.01em] text-[#111814]">
        {record.province}
      </p>
      <p className="mt-0.5 text-[12px] text-[#525b56]">{regionLabel(record.region)}</p>

      <div className="mt-2.5 space-y-1 border-t border-black/[0.08] pt-2.5 text-[12px] tabular-nums">
        {record.ranked && record.milled_risk_t != null && record.loss_pct != null ? (
          <>
            <Row
              label={gain ? "Milled rice gained" : "Milled rice at risk"}
              value={`${formatInt(Math.abs(record.milled_risk_t))} t`}
            />
            <Row
              label={gain ? "Typical gain" : "Typical loss"}
              value={gain ? `+${formatPct(Math.abs(record.loss_pct))}%` : `${formatPct(record.loss_pct)}%`}
              color={gain ? "#3b7a6c" : undefined}
            />
            {lens === "actual_2324" && record.actual_2324 && (
              <Row
                label="2023–24 milled loss"
                value={`${formatInt(record.actual_2324.milled_loss_t)} t`}
              />
            )}
            {whatIf && (
              <Row
                label={`ONI ${scenario === "3" ? "3.0" : scenario} what-if`}
                value={`${formatInt(whatIf.milled_t)} t`}
                color="#b07418"
              />
            )}
          </>
        ) : (
          <p className="leading-snug text-[#525b56]">Below the 500 t dry-season floor. Unranked, not safe.</p>
        )}
        <div className="flex items-center justify-between pt-0.5">
          <span className="text-[#98a09b]">Tier</span>
          <span className="inline-flex items-center gap-1.5 font-medium" style={{ color: TIER_COLOR[record.tier] }}>
            <span className="h-1.5 w-1.5 rounded-full" style={{ background: TIER_COLOR[record.tier] }} />
            {record.tier}
            {record.firm_core && <span className="text-[#54278f]">· Firm core</span>}
          </span>
        </div>
      </div>
    </div>
  );
}

function Row({ label, value, color }: { label: string; value: string; color?: string }) {
  return (
    <div className="flex items-center justify-between gap-3">
      <span className="text-[#98a09b]">{label}</span>
      <span className="font-medium text-[#111814]" style={color ? { color } : undefined}>
        {value}
      </span>
    </div>
  );
}
