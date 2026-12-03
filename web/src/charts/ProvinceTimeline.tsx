import { useCallback, useMemo, useRef, useState } from "react";
import type { PointerEvent as ReactPointerEvent } from "react";
import { scaleLinear } from "d3-scale";
import { line } from "d3-shape";
import { ArrowCounterClockwise } from "@phosphor-icons/react";
import type { ProvinceHistoryRow, ProvinceRecord } from "../data/types";
import { useProvinceHistory } from "../data/useTuyotData";
import { formatCompact, formatInt, formatPct } from "./PhilippinesMap";

type EcoMode = "combined" | "irrigated" | "rainfed";
type SeasonFilter = "dry" | "all";

interface AggPoint {
  key: string;
  time: number;
  y: number;
  q: number;
  prod: number;
  exp: number;
  anom: number;
  phase: "el_nino" | "la_nina" | "neutral";
  ev: string;
}

const W = 540;
const H = 204;
const MARGIN = { top: 14, right: 12, bottom: 26, left: 48 };
const INNER_W = W - MARGIN.left - MARGIN.right;
const INNER_H = H - MARGIN.top - MARGIN.bottom;

const ECO_COLORS: Record<EcoMode, string> = {
  combined: "#111814",
  irrigated: "#2474a6",
  rainfed: "#955d34",
};

export function ProvinceTimeline({ province }: { province: ProvinceRecord }) {
  const { history, loading, error, retry } = useProvinceHistory(province.slug);
  const [ecoMode, setEcoMode] = useState<EcoMode>("combined");
  const [seasonFilter, setSeasonFilter] = useState<SeasonFilter>("dry");
  const [scrubIndex, setScrubIndex] = useState<number | null>(null);
  const svgRef = useRef<SVGSVGElement | null>(null);

  const availability = useMemo(() => {
    const rows = history?.rows ?? [];
    let hasIrr = false;
    let hasRain = false;
    for (const r of rows) {
      if (r.eco === "i") hasIrr = true;
      if (r.eco === "r") hasRain = true;
    }
    return { hasIrr, hasRain };
  }, [history]);

  const effectiveEco: EcoMode = useMemo(() => {
    if (ecoMode === "rainfed" && !availability.hasRain) return availability.hasIrr ? "irrigated" : "combined";
    if (ecoMode === "irrigated" && !availability.hasIrr) return availability.hasRain ? "rainfed" : "combined";
    return ecoMode;
  }, [ecoMode, availability]);

  const points = useMemo<AggPoint[]>(() => {
    const rows = history?.rows ?? [];
    if (rows.length === 0) return [];

    const filtered = rows.filter((r) => {
      if (seasonFilter === "dry" && r.q !== 1 && r.q !== 2) return false;
      if (effectiveEco === "irrigated" && r.eco !== "i") return false;
      if (effectiveEco === "rainfed" && r.eco !== "r") return false;
      return true;
    });

    if (effectiveEco !== "combined") {
      return filtered
        .map((r: ProvinceHistoryRow) => ({
          key: `${r.y}-Q${r.q}`,
          time: r.y + (r.q - 1) / 4,
          y: r.y,
          q: r.q,
          prod: r.prod,
          exp: r.exp,
          anom: r.anom,
          phase: r.phase,
          ev: r.ev,
        }))
        .sort((a, b) => a.time - b.time);
    }

    // Group irrigated + rainfed rows by year-quarter for display
    const grouped = new Map<string, AggPoint>();
    for (const r of filtered) {
      const key = `${r.y}-Q${r.q}`;
      const prev = grouped.get(key);
      if (!prev) {
        grouped.set(key, {
          key,
          time: r.y + (r.q - 1) / 4,
          y: r.y,
          q: r.q,
          prod: r.prod,
          exp: r.exp,
          anom: r.anom,
          phase: r.phase,
          ev: r.ev,
        });
      } else {
        const nextProd = prev.prod + r.prod;
        const nextExp = prev.exp + r.exp;
        prev.prod = nextProd;
        prev.exp = nextExp;
        prev.anom = nextExp > 0 ? ((nextProd - nextExp) / nextExp) * 100 : prev.anom;
      }
    }
    return Array.from(grouped.values()).sort((a, b) => a.time - b.time);
  }, [history, effectiveEco, seasonFilter]);

  const chart = useMemo(() => {
    if (points.length === 0) return null;

    const minT = 1987;
    const maxT = 2025.75;
    const maxVal = Math.max(100, ...points.flatMap((p) => [p.prod, p.exp])) * 1.1;

    const xScale = scaleLinear().domain([minT, maxT]).range([0, INNER_W]);
    const yScale = scaleLinear().domain([0, maxVal]).range([INNER_H, 0]).nice();

    const actualPath =
      line<AggPoint>()
        .x((d) => xScale(d.time))
        .y((d) => yScale(d.prod))(points) ?? "";

    const expectedPath =
      line<AggPoint>()
        .x((d) => xScale(d.time))
        .y((d) => yScale(d.exp))(points) ?? "";

    // Build contiguous El Nino shading spans
    const bands: Array<{ x1: number; x2: number; ev: string }> = [];
    for (const p of points) {
      if (p.phase !== "el_nino") continue;
      const xStart = xScale(p.time - 0.12);
      const xEnd = xScale(p.time + 0.14);
      const last = bands[bands.length - 1];
      if (last && last.ev === p.ev && xStart - last.x2 < 12) {
        last.x2 = xEnd;
      } else {
        bands.push({ x1: Math.max(0, xStart), x2: Math.min(INNER_W, xEnd), ev: p.ev });
      }
    }

    const xTicks = [1990, 1995, 2000, 2005, 2010, 2015, 2020, 2025];
    const yTicks = yScale.ticks(4);

    return { xScale, yScale, actualPath, expectedPath, bands, xTicks, yTicks };
  }, [points]);

  const handlePointerMove = useCallback(
    (e: ReactPointerEvent<SVGSVGElement>) => {
      if (!chart || points.length === 0 || !svgRef.current) return;
      const rect = svgRef.current.getBoundingClientRect();
      const svgX = ((e.clientX - rect.left) / rect.width) * W - MARGIN.left;
      const clampedX = Math.max(0, Math.min(INNER_W, svgX));
      const targetTime = chart.xScale.invert(clampedX);

      let nearestIdx = 0;
      let bestDist = Infinity;
      for (let i = 0; i < points.length; i++) {
        const d = Math.abs(points[i].time - targetTime);
        if (d < bestDist) {
          bestDist = d;
          nearestIdx = i;
        }
      }
      setScrubIndex(nearestIdx);
    },
    [chart, points],
  );

  const activePoint = scrubIndex != null ? points[scrubIndex] : null;
  const lineColor = ECO_COLORS[effectiveEco];

  return (
    <div className="border-t border-black/[0.08] pt-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h4 className="text-[13px] font-semibold tracking-[-0.01em] text-[#111814]">
            Quarterly palay harvest (1987–2025)
          </h4>
          <p className="text-[11.5px] text-[#525b56]">
            Actual vs. expected trend · El Niño shaded in rust
          </p>
        </div>

        <div className="flex items-center gap-1.5">
          {/* Season toggle */}
          <div className="inline-flex rounded-full border border-black/[0.08] bg-[#fafafa] p-0.5 text-[11px]">
            {(
              [
                { id: "dry", label: "Q1–Q2" },
                { id: "all", label: "All Q" },
              ] as const
            ).map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => {
                  setSeasonFilter(opt.id);
                  setScrubIndex(null);
                }}
                className={`pressable rounded-full px-2 py-0.5 font-medium ${
                  seasonFilter === opt.id
                    ? "bg-[#111814] text-white"
                    : "text-[#525b56] hover:text-[#111814]"
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>

          {/* Ecosystem toggle */}
          <div className="inline-flex rounded-full border border-black/[0.08] bg-[#fafafa] p-0.5 text-[11px]">
            {(
              [
                { id: "combined", label: "All", enabled: true },
                { id: "irrigated", label: "Irr.", enabled: availability.hasIrr },
                { id: "rainfed", label: "Rain.", enabled: availability.hasRain },
              ] as const
            ).map((opt) => (
              <button
                key={opt.id}
                type="button"
                disabled={!opt.enabled}
                onClick={() => {
                  setEcoMode(opt.id);
                  setScrubIndex(null);
                }}
                className={`pressable rounded-full px-2 py-0.5 font-medium disabled:cursor-not-allowed disabled:opacity-35 ${
                  effectiveEco === opt.id
                    ? "bg-[#111814] text-white"
                    : "text-[#525b56] hover:text-[#111814]"
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Live scrub readout strip */}
      <div className="mt-3 flex min-h-[26px] flex-wrap items-center justify-between gap-2 text-[11.5px] tabular-nums">
        {activePoint ? (
          <>
            <span className="inline-flex items-center gap-2 font-medium text-[#111814]">
              <span>
                {activePoint.y} Q{activePoint.q}
              </span>
              {activePoint.phase === "el_nino" ? (
                <span className="rounded-full bg-[#c2452d]/10 px-2 py-0.5 text-[10.5px] font-medium text-[#c2452d]">
                  El Niño {activePoint.ev}
                </span>
              ) : (
                <span className="text-[#98a09b]">
                  {activePoint.phase === "la_nina" ? "La Niña" : "Neutral"}
                </span>
              )}
            </span>
            <span className="flex items-center gap-3 text-[#525b56]">
              <span>
                Actual <strong className="font-medium text-[#111814]">{formatInt(activePoint.prod)} t</strong>
              </span>
              <span>
                Exp <strong className="font-medium text-[#111814]">{formatInt(activePoint.exp)} t</strong>
              </span>
              <span
                className={`font-semibold ${
                  activePoint.anom < 0 ? "text-[#c2452d]" : "text-[#3b7a6c]"
                }`}
              >
                {activePoint.anom > 0 ? "+" : ""}
                {formatPct(activePoint.anom)}%
              </span>
            </span>
          </>
        ) : (
          <span className="text-[#98a09b]">
            Hover or drag across the timeline to inspect any quarter (palay tonnes).
          </span>
        )}
      </div>

      {/* Loading skeleton */}
      {loading && (
        <div className="mt-2 h-[180px] w-full animate-pulse rounded-lg bg-black/[0.04]" />
      )}

      {/* Error state */}
      {!loading && error && (
        <div className="mt-3 flex items-center justify-between gap-3 rounded-lg border border-[#c2452d]/25 bg-[#c2452d]/[0.04] px-3.5 py-3 text-[12.5px] text-[#8d281b]">
          <span>{error}</span>
          <button
            type="button"
            onClick={retry}
            className="pressable inline-flex shrink-0 items-center gap-1.5 rounded-full border border-[#c2452d]/35 bg-white px-3 py-1 text-[12px] font-medium text-[#8d281b] hover:bg-[#c2452d]/10"
          >
            <ArrowCounterClockwise size={13} />
            Retry
          </button>
        </div>
      )}

      {/* Empty state */}
      {!loading && !error && points.length === 0 && (
        <p className="mt-3 rounded-lg border border-black/[0.08] bg-[#fafafa] px-3.5 py-4 text-[12.5px] text-[#525b56]">
          No quarterly palay series meets the dry-season floor for this filter in {province.province}.
        </p>
      )}

      {/* Interactive SVG timeline */}
      {!loading && !error && chart && points.length > 0 && (
        <svg
          ref={svgRef}
          viewBox={`0 0 ${W} ${H}`}
          className="mt-1 h-auto w-full cursor-crosshair select-none touch-none"
          role="img"
          aria-label={`Quarterly palay harvest history for ${province.province} from 1987 to 2025`}
          onPointerMove={handlePointerMove}
          onPointerLeave={() => setScrubIndex(null)}
        >
          <g transform={`translate(${MARGIN.left},${MARGIN.top})`}>
            {/* El Nino shading bands */}
            {chart.bands.map((b, i) => (
              <rect
                key={`${b.ev}-${i}`}
                x={b.x1}
                y={0}
                width={Math.max(2, b.x2 - b.x1)}
                height={INNER_H}
                fill="rgba(194, 69, 45, 0.09)"
              />
            ))}

            {/* Y grid */}
            {chart.yTicks.map((t) => (
              <g key={`yt-${t}`} transform={`translate(0,${chart.yScale(t)})`}>
                <line x1={0} x2={INNER_W} stroke="rgba(17, 24, 20, 0.06)" />
                <text
                  x={-8}
                  y={3.5}
                  textAnchor="end"
                  fontSize={10}
                  fill="#98a09b"
                  className="font-mono-data"
                >
                  {formatCompact(t)}
                </text>
              </g>
            ))}

            {/* X ticks */}
            {chart.xTicks.map((yr) => (
              <g key={`xt-${yr}`} transform={`translate(${chart.xScale(yr)},${INNER_H})`}>
                <line y1={0} y2={4} stroke="rgba(17, 24, 20, 0.14)" />
                <text
                  y={16}
                  textAnchor="middle"
                  fontSize={10}
                  fill="#98a09b"
                  className="font-mono-data"
                >
                  {yr}
                </text>
              </g>
            ))}

            {/* Expected trend (dashed) */}
            <path
              d={chart.expectedPath}
              fill="none"
              stroke="#98a09b"
              strokeWidth={1.25}
              strokeDasharray="3 3"
            />

            {/* Actual harvest path */}
            <path d={chart.actualPath} fill="none" stroke={lineColor} strokeWidth={1.6} />

            {/* El Nino drop markers */}
            {points.map((p, i) => {
              if (p.phase !== "el_nino" || p.prod >= p.exp) return null;
              return (
                <circle
                  key={`drop-${p.key}-${i}`}
                  cx={chart.xScale(p.time)}
                  cy={chart.yScale(p.prod)}
                  r={2.3}
                  fill="#c2452d"
                />
              );
            })}

            {/* Active scrub crosshair */}
            {activePoint && (
              <g pointerEvents="none">
                <line
                  x1={chart.xScale(activePoint.time)}
                  x2={chart.xScale(activePoint.time)}
                  y1={0}
                  y2={INNER_H}
                  stroke="rgba(17, 24, 20, 0.28)"
                  strokeWidth={1}
                />
                <circle
                  cx={chart.xScale(activePoint.time)}
                  cy={chart.yScale(activePoint.exp)}
                  r={3.2}
                  fill="#ffffff"
                  stroke="#98a09b"
                  strokeWidth={1.5}
                />
                <circle
                  cx={chart.xScale(activePoint.time)}
                  cy={chart.yScale(activePoint.prod)}
                  r={4.2}
                  fill={activePoint.phase === "el_nino" ? "#c2452d" : lineColor}
                  stroke="#ffffff"
                  strokeWidth={1.6}
                />
              </g>
            )}
          </g>
        </svg>
      )}
    </div>
  );
}
