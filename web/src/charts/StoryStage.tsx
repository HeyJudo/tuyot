import { useCallback, useMemo, useRef, useState } from "react";
import type { PointerEvent as ReactPointerEvent } from "react";
import { scaleBand, scaleLinear } from "d3-scale";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import type {
  EventAreaYieldItem,
  EventMeta,
  EventShieldItem,
  HarvestClockItem,
  NationalSummary,
  OniSeasonItem,
  PartialPoolingItem,
  PredActual2324Item,
  StoryData,
  SummaryData,
  VhiRegionItem,
} from "../data/types";

/* ------------------------------------------------------------------ */
/* Public API                                                          */
/* ------------------------------------------------------------------ */

export interface StoryStageProps {
  beat: number; // 0..5
  story: StoryData;
  summary: SummaryData;
}

/* ------------------------------------------------------------------ */
/* Locked Editorial Color Tokens                                       */
/* ------------------------------------------------------------------ */

const INK = "#111814";
const INK_SECONDARY = "#525b56";
const INK_MUTED = "#98a09b";
const HAIRLINE = "rgba(17, 24, 20, 0.08)";
const HAIRLINE_AXIS = "rgba(17, 24, 20, 0.18)";
const STONE = "#ecece9";

const RUST = "#c2452d";
const RUST_LIGHT = "#e27d4e";
const IRRIGATED = "#2474a6";
const RAINFED = "#955d34";
const SAGE = "#3b7a6c";
const AMBER = "#b07418";

/* ------------------------------------------------------------------ */
/* Pure Display Formatters (Zero client-side statistical modeling)     */
/* ------------------------------------------------------------------ */

function formatInt(n: number): string {
  return Math.round(n).toLocaleString("en-US");
}

function formatOneDec(n: number): string {
  return n.toLocaleString("en-US", {
    minimumFractionDigits: 1,
    maximumFractionDigits: 1,
  });
}

function formatTwoDec(n: number): string {
  return n.toLocaleString("en-US", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
}

function formatSigned(n: number, decimals = 1): string {
  const sign = n > 0 ? "+" : "";
  return `${sign}${n.toFixed(decimals)}`;
}

function formatMillions(n: number, decimals = 2): string {
  return `${(n / 1e6).toFixed(decimals)}M`;
}

function formatCompactTonnes(n: number): string {
  const abs = Math.abs(n);
  if (abs >= 1e6) return `${(n / 1e6).toFixed(1)}M`;
  if (abs >= 1e3) return `${Math.round(n / 1e3)}k`;
  return `${Math.round(n)}`;
}

function shortEventLabel(eventId: string): string {
  const parts = eventId.split("-");
  if (parts.length !== 2) return eventId;
  return `'${parts[0].slice(2)}–${parts[1]}`;
}

function formatEventRange(eventId: string): string {
  return eventId.replace("-", "–");
}

function formatMonthsRange(months: string): string {
  return months.replace("-", "–");
}

function sanitizeVhiRegion(raw: string): string {
  const cleaned = raw.replace(/\([^)]*$/, "").trim();
  const lower = raw.toLowerCase();
  if (lower.includes("calabarzon")) return "CALABARZON";
  if (lower.includes("cordillera") || lower.includes("(car")) return "CAR";
  if (lower.includes("bangsamoro") || lower.includes("barmm")) return "BARMM";
  if (lower.includes("soccsksargen")) return "SOCCSKSARGEN";
  if (lower.includes("mimaropa")) return "MIMAROPA";
  if (lower.includes("negros island")) return "Negros Island";
  if (lower.includes("zamboanga")) return "Zamboanga Pen.";
  return cleaned;
}

/* ------------------------------------------------------------------ */
/* Beat 0: Harvest Clock                                               */
/* ------------------------------------------------------------------ */

function BeatHarvestClock({ items }: { items: HarvestClockItem[] }) {
  const [hoveredQuarter, setHoveredQuarter] = useState<string | null>(null);

  const W = 640;
  const H = 400;
  const PAD_X = 28;
  const INNER_W = W - PAD_X * 2;
  const GAP = 3;
  const BAR_Y = 128;
  const BAR_H = 78;

  const { segments, totalTonnes, dryTonnes, wetTonnes } = useMemo(() => {
    const total = items.reduce((acc, d) => acc + d.tonnes, 0);
    const dry = items.filter((d) => d.dry_season).reduce((acc, d) => acc + d.tonnes, 0);
    const wet = total - dry;
    const usableW = INNER_W - GAP * Math.max(0, items.length - 1);

    let cursor = PAD_X;
    const segs = items.map((item) => {
      const w = total > 0 ? (item.tonnes / total) * usableW : usableW / Math.max(1, items.length);
      const x = cursor;
      cursor += w + GAP;
      const fill =
        item.quarter === "Q1" ? RUST : item.quarter === "Q2" ? RUST_LIGHT : STONE;
      const textFill = item.dry_season ? "#ffffff" : INK;
      return {
        ...item,
        x,
        w,
        cx: x + w / 2,
        fill,
        textFill,
      };
    });

    return { segments: segs, totalTonnes: total, dryTonnes: dry, wetTonnes: wet };
  }, [items, INNER_W]);

  const drySegs = segments.filter((s) => s.dry_season);
  const wetSegs = segments.filter((s) => !s.dry_season);
  const dryStartX = drySegs[0]?.x ?? PAD_X;
  const dryEndX =
    drySegs.length > 0
      ? drySegs[drySegs.length - 1].x + drySegs[drySegs.length - 1].w
      : PAD_X;
  const dryMidX = (dryStartX + dryEndX) / 2;

  const wetStartX = wetSegs[0]?.x ?? dryEndX + GAP;
  const wetEndX =
    wetSegs.length > 0
      ? wetSegs[wetSegs.length - 1].x + wetSegs[wetSegs.length - 1].w
      : PAD_X + INNER_W;
  const wetMidX = (wetStartX + wetEndX) / 2;

  const activeSeg = segments.find((s) => s.quarter === hoveredQuarter) ?? null;

  return (
    <div className="w-full bg-white">
      {/* Live editorial readout header */}
      <div className="mb-3 flex min-h-[26px] flex-wrap items-baseline justify-between gap-2 border-b border-black/[0.08] pb-2.5 text-[12px] tabular-nums">
        <span className="font-mono-data uppercase tracking-[0.04em] text-[#525b56]">
          PSA Quarterly Palay Harvest · 1987–2025
        </span>
        {activeSeg ? (
          <span className="font-mono-data text-[#111814]">
            <strong>{activeSeg.quarter}</strong> ({formatMonthsRange(activeSeg.months)}) ·{" "}
            <strong style={{ color: activeSeg.dry_season ? RUST : INK }}>
              {formatOneDec(activeSeg.share)}%
            </strong>{" "}
            · {formatInt(activeSeg.tonnes)} t palay
          </span>
        ) : (
          <span className="font-mono-data text-[#98a09b]">
            All volumes in unmilled palay · milled rice = palay × 0.65
          </span>
        )}
      </div>

      <svg
        viewBox={`0 0 ${W} ${H}`}
        className="h-auto w-full select-none"
        role="img"
        aria-label="Four-quarter Philippine palay harvest share strip showing Q1 23.4% and Q2 21.2% totaling 44.5% dry season from Jan to Jun, and Q3 17.9% plus Q4 37.6% in the wet season"
      >
        {/* Dry season bracket (Q1 + Q2) */}
        <g>
          <path
            d={`M ${dryStartX + 1} ${BAR_Y - 14} L ${dryStartX + 1} ${BAR_Y - 26} L ${dryEndX - 1} ${BAR_Y - 26} L ${dryEndX - 1} ${BAR_Y - 14}`}
            fill="none"
            stroke={RUST}
            strokeWidth={1.3}
          />
          <line
            x1={dryMidX}
            x2={dryMidX}
            y1={BAR_Y - 26}
            y2={BAR_Y - 36}
            stroke={RUST}
            strokeWidth={1.3}
          />
          <text
            x={dryMidX}
            y={BAR_Y - 46}
            textAnchor="middle"
            fontSize={13}
            fontWeight={600}
            fill={RUST}
            className="tabular-nums"
          >
            44.5% dry season · Jan–Jun
          </text>
          <text
            x={dryMidX}
            y={BAR_Y - 64}
            textAnchor="middle"
            fontSize={10.5}
            fill={INK_SECONDARY}
            className="font-mono-data"
          >
            EL NIÑO EXPOSURE WINDOW
          </text>
        </g>

        {/* Wet season bracket (Q3 + Q4) */}
        <g>
          <path
            d={`M ${wetStartX + 1} ${BAR_Y - 14} L ${wetStartX + 1} ${BAR_Y - 26} L ${wetEndX - 1} ${BAR_Y - 26} L ${wetEndX - 1} ${BAR_Y - 14}`}
            fill="none"
            stroke="rgba(17, 24, 20, 0.2)"
            strokeWidth={1}
          />
          <text
            x={wetMidX}
            y={BAR_Y - 36}
            textAnchor="middle"
            fontSize={11.5}
            fontWeight={500}
            fill={INK_MUTED}
            className="tabular-nums"
          >
            55.5% wet season · Jul–Dec
          </text>
        </g>

        {/* Horizontal 4-quarter strip */}
        {segments.map((seg) => {
          const isHovered = hoveredQuarter === seg.quarter;
          const isDimmed = hoveredQuarter != null && !isHovered;
          return (
            <g
              key={seg.quarter}
              style={{ cursor: "pointer" }}
              opacity={isDimmed ? 0.45 : 1}
              onPointerEnter={() => setHoveredQuarter(seg.quarter)}
              onPointerLeave={() => setHoveredQuarter(null)}
            >
              <rect
                x={seg.x}
                y={BAR_Y}
                width={seg.w}
                height={BAR_H}
                rx={2}
                fill={seg.fill}
                stroke={isHovered ? INK : seg.dry_season ? "none" : "rgba(17, 24, 20, 0.08)"}
                strokeWidth={isHovered ? 1.5 : 1}
              />

              {/* Inside segment label: Quarter + % share */}
              <text
                x={seg.cx}
                y={BAR_Y + 33}
                textAnchor="middle"
                fontSize={13}
                fontWeight={600}
                fill={seg.textFill}
              >
                {seg.quarter}
              </text>
              <text
                x={seg.cx}
                y={BAR_Y + 54}
                textAnchor="middle"
                fontSize={15}
                fontWeight={600}
                fill={seg.textFill}
                className="font-mono-data"
              >
                {formatOneDec(seg.share)}%
              </text>

              {/* Vertical hairline tick below segment */}
              <line
                x1={seg.cx}
                x2={seg.cx}
                y1={BAR_Y + BAR_H + 8}
                y2={BAR_Y + BAR_H + 22}
                stroke={seg.dry_season ? RUST : "rgba(17, 24, 20, 0.2)"}
                strokeWidth={1}
              />

              {/* Quarter months + cumulative palay tonnage */}
              <text
                x={seg.cx}
                y={BAR_Y + BAR_H + 40}
                textAnchor="middle"
                fontSize={12}
                fontWeight={500}
                fill={seg.dry_season ? INK : INK_SECONDARY}
              >
                {formatMonthsRange(seg.months)}
              </text>
              <text
                x={seg.cx}
                y={BAR_Y + BAR_H + 58}
                textAnchor="middle"
                fontSize={11}
                fill={seg.dry_season ? RUST : INK_MUTED}
                className="font-mono-data"
              >
                {formatMillions(seg.tonnes, 1)} t
              </text>
              <text
                x={seg.cx}
                y={BAR_Y + BAR_H + 73}
                textAnchor="middle"
                fontSize={9.8}
                fill={INK_MUTED}
              >
                palay
              </text>
            </g>
          );
        })}

        {/* Bottom editorial ledger */}
        <line
          x1={PAD_X}
          x2={W - PAD_X}
          y1={322}
          y2={322}
          stroke={HAIRLINE}
          strokeWidth={1}
        />

        <g transform={`translate(${PAD_X}, 346)`}>
          <text x={0} y={0} fontSize={10.5} fill={INK_MUTED} className="font-mono-data">
            DRY SEASON (Q1–Q2)
          </text>
          <text x={0} y={20} fontSize={13.5} fontWeight={600} fill={RUST} className="font-mono-data">
            {formatMillions(dryTonnes, 2)} t palay
          </text>
        </g>

        <g transform={`translate(${PAD_X + 204}, 346)`}>
          <text x={0} y={0} fontSize={10.5} fill={INK_MUTED} className="font-mono-data">
            WET SEASON (Q3–Q4)
          </text>
          <text
            x={0}
            y={20}
            fontSize={13.5}
            fontWeight={600}
            fill={INK_SECONDARY}
            className="font-mono-data"
          >
            {formatMillions(wetTonnes, 2)} t palay
          </text>
        </g>

        <g transform={`translate(${W - PAD_X}, 346)`}>
          <text
            x={0}
            y={0}
            textAnchor="end"
            fontSize={10.5}
            fill={INK_MUTED}
            className="font-mono-data"
          >
            39-YEAR CUMULATIVE TOTAL
          </text>
          <text
            x={0}
            y={20}
            textAnchor="end"
            fontSize={13.5}
            fontWeight={600}
            fill={INK}
            className="font-mono-data"
          >
            {formatMillions(totalTonnes, 2)} t palay
          </text>
        </g>
      </svg>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Beat 1: Conventional ONI (ERSSTv6) Timeline 1987–2026              */
/* ------------------------------------------------------------------ */

function BeatOniTimeline({
  seasons,
  events,
}: {
  seasons: OniSeasonItem[];
  events: EventMeta[];
}) {
  const [hoveredIdx, setHoveredIdx] = useState<number | null>(null);
  const svgRef = useRef<SVGSVGElement | null>(null);

  const W = 640;
  const H = 400;
  const M = { top: 44, right: 24, bottom: 52, left: 48 };
  const INNER_W = W - M.left - M.right;
  const INNER_H = H - M.top - M.bottom;

  const chart = useMemo(() => {
    const n = Math.max(1, seasons.length);
    const xScale = scaleLinear().domain([0, n - 1]).range([0, INNER_W]);
    const yScale = scaleLinear().domain([-2.2, 3.1]).range([INNER_H, 0]);
    const barW = Math.max(1.15, INNER_W / n + 0.15);

    const findIdx = (year: number, season: string) =>
      seasons.findIndex((s) => s.year === year && s.season === season);

    const yearTicks = [1987, 1990, 1995, 2000, 2005, 2010, 2015, 2020, 2026]
      .map((yr) => {
        const idx = seasons.findIndex((s) => s.year === yr);
        return idx >= 0 ? { yr, x: xScale(idx) } : null;
      })
      .filter((d): d is { yr: number; x: number } => d != null);

    // Map peak_season lookup for annotations
    const peaks = {
      e87: findIdx(1987, "ASO"),
      e97: findIdx(1997, "NDJ"),
      e15: findIdx(2015, "NDJ"),
      e23: findIdx(2023, "NDJ"),
      e26: seasons.length - 1,
    };

    const excludedMeta = events.find((e) => !e.analyzed);
    const analyzedCount = events.filter((e) => e.analyzed).length;

    return { xScale, yScale, barW, yearTicks, peaks, excludedMeta, analyzedCount };
  }, [seasons, events, INNER_W, INNER_H]);

  const handlePointerMove = useCallback(
    (e: ReactPointerEvent<SVGSVGElement>) => {
      if (!svgRef.current || seasons.length === 0) return;
      const rect = svgRef.current.getBoundingClientRect();
      const svgX = ((e.clientX - rect.left) / rect.width) * W - M.left;
      const rawIdx = Math.round(chart.xScale.invert(svgX));
      const clamped = Math.max(0, Math.min(seasons.length - 1, rawIdx));
      setHoveredIdx(clamped);
    },
    [chart.xScale, seasons.length, M.left],
  );

  const activeSeason = hoveredIdx != null ? seasons[hoveredIdx] : null;
  const activeStatus = useMemo(() => {
    if (!activeSeason) return null;
    if (activeSeason.year === 2026 && activeSeason.oni >= 0.5) {
      return { label: "2026 build-up", color: AMBER };
    }
    if ((activeSeason.year === 1987 || activeSeason.year === 1988) && activeSeason.oni >= 0.5) {
      return { label: "1987–88 excluded (flat-edge baseline)", color: INK_SECONDARY };
    }
    if (activeSeason.oni >= 0.5) {
      return { label: "El Niño (>= +0.5°C)", color: RUST };
    }
    if (activeSeason.oni <= -0.5) {
      return { label: "La Niña (<= -0.5°C)", color: IRRIGATED };
    }
    return { label: "Neutral", color: INK_MUTED };
  }, [activeSeason]);

  const yZero = chart.yScale(0);
  const yThresh = chart.yScale(0.5);
  const yTicks = [-2, -1, 0, 1, 2, 3];

  return (
    <div className="w-full bg-white">
      {/* Interactive hover readout */}
      <div className="mb-3 flex min-h-[26px] flex-wrap items-baseline justify-between gap-2 border-b border-black/[0.08] pb-2.5 text-[12px] tabular-nums">
        <span className="font-mono-data uppercase tracking-[0.04em] text-[#525b56]">
          Conventional ONI (ERSSTv6) · 1987–2026
        </span>
        {activeSeason && activeStatus ? (
          <span className="font-mono-data text-[#111814]">
            <strong>
              {activeSeason.season} {activeSeason.year}
            </strong>{" "}
            ·{" "}
            <strong style={{ color: activeStatus.color }}>
              {formatSigned(activeSeason.oni, 2)}°C
            </strong>{" "}
            · <span className="text-[#525b56]">{activeStatus.label}</span>
          </span>
        ) : (
          <span className="font-mono-data text-[#98a09b]">
            Hover any season · {chart.analyzedCount} analyzed events + 2026 ASO (+2.46°C)
          </span>
        )}
      </div>

      <svg
        ref={svgRef}
        viewBox={`0 0 ${W} ${H}`}
        className="h-auto w-full cursor-crosshair select-none touch-none"
        role="img"
        aria-label="Conventional Oceanic Niño Index (ERSSTv6) anomaly bar chart from 1987 through ASO 2026 with +0.5 degree Celsius El Niño threshold and 2026 highlighted in amber"
        onPointerMove={handlePointerMove}
        onPointerLeave={() => setHoveredIdx(null)}
      >
        <g transform={`translate(${M.left},${M.top})`}>
          {/* Horizontal grid lines */}
          {yTicks.map((t) => (
            <g key={`yt-${t}`} transform={`translate(0,${chart.yScale(t)})`}>
              <line
                x1={0}
                x2={INNER_W}
                stroke={t === 0 ? "rgba(17, 24, 20, 0.28)" : "rgba(17, 24, 20, 0.06)"}
                strokeWidth={t === 0 ? 1.1 : 1}
              />
              <text
                x={-10}
                y={3.5}
                textAnchor="end"
                fontSize={10.5}
                fill={t === 0 ? INK : INK_MUTED}
                className="font-mono-data"
              >
                {t > 0 ? `+${t.toFixed(1)}` : t.toFixed(1)}°
              </text>
            </g>
          ))}

          {/* Season anomaly bars around 0.0°C */}
          {seasons.map((s, i) => {
            const x = chart.xScale(i);
            const yVal = chart.yScale(s.oni);
            const barTop = Math.min(yZero, yVal);
            const barH = Math.max(0.5, Math.abs(yVal - yZero));

            let fill = "#dcdcd8";
            if (s.year === 2026 && s.oni >= 0.5) {
              fill = AMBER;
            } else if ((s.year === 1987 || s.year === 1988) && s.oni >= 0.5) {
              fill = "rgba(152, 160, 155, 0.58)";
            } else if (s.oni >= 0.5) {
              fill = RUST;
            } else if (s.oni > 0) {
              fill = "rgba(194, 69, 45, 0.24)";
            } else if (s.oni <= -0.5) {
              fill = "rgba(36, 116, 166, 0.42)";
            }

            const isHovered = hoveredIdx === i;

            return (
              <rect
                key={`${s.year}-${s.season}`}
                x={x - chart.barW / 2}
                y={barTop}
                width={chart.barW}
                height={barH}
                fill={fill}
                opacity={hoveredIdx != null && !isHovered ? 0.78 : 1}
              />
            );
          })}

          {/* +0.5°C El Niño threshold dashed line */}
          <line
            x1={0}
            x2={INNER_W}
            y1={yThresh}
            y2={yThresh}
            stroke={RUST}
            strokeWidth={1.1}
            strokeDasharray="4 3"
            opacity={0.78}
          />
          <text
            x={172}
            y={yThresh - 6}
            textAnchor="start"
            fontSize={9.8}
            fontWeight={500}
            fill={RUST}
            stroke="#ffffff"
            strokeWidth={3}
            paintOrder="stroke"
            className="font-mono-data"
          >
            +0.5°C El Niño threshold
          </text>

          {/* Peak annotations */}
          {/* 1987-88 excluded */}
          {chart.peaks.e87 >= 0 && (
            <g pointerEvents="none">
              <line
                x1={chart.xScale(chart.peaks.e87)}
                x2={chart.xScale(chart.peaks.e87)}
                y1={chart.yScale(seasons[chart.peaks.e87].oni) - 3}
                y2={chart.yScale(seasons[chart.peaks.e87].oni) - 22}
                stroke={INK_MUTED}
                strokeWidth={1}
              />
              <text
                x={chart.xScale(chart.peaks.e87)}
                y={chart.yScale(seasons[chart.peaks.e87].oni) - 36}
                textAnchor="start"
                fontSize={10}
                fontWeight={600}
                fill={INK_SECONDARY}
              >
                1987–88 excluded
              </text>
              <text
                x={chart.xScale(chart.peaks.e87)}
                y={chart.yScale(seasons[chart.peaks.e87].oni) - 25}
                textAnchor="start"
                fontSize={9.5}
                fill={INK_MUTED}
                className="font-mono-data"
              >
                +{seasons[chart.peaks.e87].oni.toFixed(2)} · flat-edge baseline
              </text>
            </g>
          )}

          {/* 1997-98 +2.37 */}
          {chart.peaks.e97 >= 0 && (
            <g pointerEvents="none">
              <line
                x1={chart.xScale(chart.peaks.e97)}
                x2={chart.xScale(chart.peaks.e97)}
                y1={chart.yScale(seasons[chart.peaks.e97].oni) - 3}
                y2={chart.yScale(seasons[chart.peaks.e97].oni) - 18}
                stroke={RUST}
                strokeWidth={1}
              />
              <text
                x={chart.xScale(chart.peaks.e97)}
                y={chart.yScale(seasons[chart.peaks.e97].oni) - 23}
                textAnchor="middle"
                fontSize={10.5}
                fontWeight={600}
                fill={INK}
                className="font-mono-data"
              >
                1997–98 +2.37
              </text>
            </g>
          )}

          {/* 2015-16 +2.59 */}
          {chart.peaks.e15 >= 0 && (
            <g pointerEvents="none">
              <line
                x1={chart.xScale(chart.peaks.e15)}
                x2={chart.xScale(chart.peaks.e15)}
                y1={chart.yScale(seasons[chart.peaks.e15].oni) - 3}
                y2={chart.yScale(seasons[chart.peaks.e15].oni) - 18}
                stroke={RUST}
                strokeWidth={1}
              />
              <text
                x={chart.xScale(chart.peaks.e15)}
                y={chart.yScale(seasons[chart.peaks.e15].oni) - 23}
                textAnchor="middle"
                fontSize={10.5}
                fontWeight={600}
                fill={INK}
                className="font-mono-data"
              >
                2015–16 +2.59
              </text>
            </g>
          )}

          {/* 2023-24 +1.99 (angled slightly left to stay clear of 2026) */}
          {chart.peaks.e23 >= 0 && (
            <g pointerEvents="none">
              <polyline
                points={`${chart.xScale(chart.peaks.e23)},${chart.yScale(seasons[chart.peaks.e23].oni) - 3} ${chart.xScale(chart.peaks.e23)},${chart.yScale(seasons[chart.peaks.e23].oni) - 16} ${chart.xScale(chart.peaks.e23) - 14},${chart.yScale(seasons[chart.peaks.e23].oni) - 16}`}
                fill="none"
                stroke={RUST}
                strokeWidth={1}
              />
              <text
                x={chart.xScale(chart.peaks.e23) - 18}
                y={chart.yScale(seasons[chart.peaks.e23].oni) - 12}
                textAnchor="end"
                fontSize={10.5}
                fontWeight={600}
                fill={INK}
                stroke="#ffffff"
                strokeWidth={3}
                paintOrder="stroke"
                className="font-mono-data"
              >
                2023–24 +1.99
              </text>
            </g>
          )}

          {/* 2026 +2.46 ASO (amber) */}
          {chart.peaks.e26 >= 0 && (
            <g pointerEvents="none">
              <circle
                cx={chart.xScale(chart.peaks.e26)}
                cy={chart.yScale(seasons[chart.peaks.e26].oni)}
                r={3.2}
                fill={AMBER}
                stroke="#ffffff"
                strokeWidth={1.2}
              />
              <line
                x1={chart.xScale(chart.peaks.e26)}
                x2={chart.xScale(chart.peaks.e26)}
                y1={chart.yScale(seasons[chart.peaks.e26].oni) - 5}
                y2={chart.yScale(seasons[chart.peaks.e26].oni) - 22}
                stroke={AMBER}
                strokeWidth={1.2}
              />
              <text
                x={chart.xScale(chart.peaks.e26)}
                y={chart.yScale(seasons[chart.peaks.e26].oni) - 27}
                textAnchor="end"
                fontSize={11}
                fontWeight={600}
                fill={AMBER}
                className="font-mono-data"
              >
                2026 +2.46 ASO
              </text>
            </g>
          )}

          {/* X-axis ticks */}
          <line x1={0} x2={INNER_W} y1={INNER_H} y2={INNER_H} stroke={HAIRLINE_AXIS} />
          {chart.yearTicks.map(({ yr, x }) => (
            <g key={`xt-${yr}`} transform={`translate(${x},${INNER_H})`}>
              <line y1={0} y2={4} stroke={HAIRLINE_AXIS} />
              <text
                y={17}
                textAnchor={yr === 2026 ? "end" : yr === 1987 ? "start" : "middle"}
                fontSize={10.5}
                fontWeight={yr === 2026 ? 600 : 400}
                fill={yr === 2026 ? AMBER : INK_MUTED}
                className="font-mono-data"
              >
                {yr}
              </text>
            </g>
          ))}

          {/* Hover crosshair */}
          {hoveredIdx != null && activeSeason && (
            <g pointerEvents="none">
              <line
                x1={chart.xScale(hoveredIdx)}
                x2={chart.xScale(hoveredIdx)}
                y1={0}
                y2={INNER_H}
                stroke="rgba(17, 24, 20, 0.35)"
                strokeWidth={1}
              />
              <circle
                cx={chart.xScale(hoveredIdx)}
                cy={chart.yScale(activeSeason.oni)}
                r={4}
                fill={activeStatus?.color ?? INK}
                stroke="#ffffff"
                strokeWidth={1.6}
              />
            </g>
          )}

          {/* Bottom legend strip */}
          <g transform={`translate(0, ${INNER_H + 38})`} fontSize={10.5} fill={INK_SECONDARY}>
            <rect x={0} y={-8} width={8} height={8} rx={1} fill={RUST} />
            <text x={13} y={0}>
              Analyzed El Niño (11)
            </text>

            <rect x={142} y={-8} width={8} height={8} rx={1} fill={AMBER} />
            <text x={155} y={0} fill={AMBER} fontWeight={500}>
              2026 build-up
            </text>

            <rect x={252} y={-8} width={8} height={8} rx={1} fill="rgba(152, 160, 155, 0.58)" />
            <text x={265} y={0}>
              1987–88 excluded
            </text>

            <rect x={378} y={-8} width={8} height={8} rx={1} fill="rgba(36, 116, 166, 0.42)" />
            <text x={391} y={0}>
              La Niña
            </text>
          </g>
        </g>
      </svg>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Beat 2: Irrigation Shield & Area vs. Yield Driver Strip             */
/* ------------------------------------------------------------------ */

function BeatEventShield({
  shield,
  areaYield,
}: {
  shield: EventShieldItem[];
  areaYield: EventAreaYieldItem[];
}) {
  const [hoveredEvent, setHoveredEvent] = useState<string | null>(null);

  const W = 640;
  const H = 412;
  const M = { top: 28, right: 20, bottom: 26, left: 48 };
  const INNER_W = W - M.left - M.right;

  const TOP_H = 212;
  const AXIS_Y = M.top + TOP_H;
  const STRIP_TOP = AXIS_Y + 46;
  const STRIP_H = 68;

  const areaByEvent = useMemo(() => {
    const map = new Map<string, EventAreaYieldItem>();
    for (const row of areaYield) map.set(row.event_id, row);
    return map;
  }, [areaYield]);

  const areaDrivenCount = useMemo(
    () => areaYield.filter((d) => d.area_driven).length,
    [areaYield],
  );

  const { xBand, yTop, yStrip } = useMemo(() => {
    const ids = shield.map((d) => d.event_id);
    const xb = scaleBand<string>().domain(ids).range([0, INNER_W]).paddingInner(0.22).paddingOuter(0.08);
    const yt = scaleLinear().domain([-4, 60]).range([TOP_H, 0]);
    const ys = scaleLinear().domain([0, 22]).range([0, STRIP_H - 18]);
    return { xBand: xb, yTop: yt, yStrip: ys };
  }, [shield, INNER_W, TOP_H, STRIP_H]);

  const yZeroTop = yTop(0);
  const topTicks = [0, 15, 30, 45, 60];
  const bandW = xBand.bandwidth();
  const pairGap = 2;
  const singleBarW = Math.max(6, (bandW - pairGap) / 2);

  const activeShield = shield.find((d) => d.event_id === hoveredEvent) ?? null;
  const activeAY = hoveredEvent ? areaByEvent.get(hoveredEvent) ?? null : null;

  return (
    <div className="w-full bg-white">
      {/* Live editorial readout */}
      <div className="mb-3 flex min-h-[26px] flex-wrap items-baseline justify-between gap-2 border-b border-black/[0.08] pb-2.5 text-[12px] tabular-nums">
        <span className="font-mono-data uppercase tracking-[0.04em] text-[#525b56]">
          Dry-Season Palay Loss (%) · 11 Analyzed El Niños
        </span>
        {activeShield ? (
          <span className="font-mono-data text-[#111814]">
            <strong>{formatEventRange(activeShield.event_id)}</strong> · Irr{" "}
            <strong style={{ color: IRRIGATED }}>{formatTwoDec(activeShield.irrigated)}%</strong> vs
            Rain{" "}
            <strong style={{ color: RAINFED }}>{formatTwoDec(activeShield.rainfed)}%</strong>
            {activeAY && (
              <>
                {" "}
                ·{" "}
                <span style={{ color: activeAY.area_driven ? RUST : INK_SECONDARY }}>
                  Area {formatOneDec(activeAY.area_pct)}% / Yield {formatOneDec(activeAY.yield_pct)}%
                </span>
              </>
            )}
          </span>
        ) : (
          <span className="font-mono-data text-[#98a09b]">
            Hover any event · Irrigated vs. rainfed palay & area-yield driver
          </span>
        )}
      </div>

      <svg
        viewBox={`0 0 ${W} ${H}`}
        className="h-auto w-full select-none"
        role="img"
        aria-label="Paired irrigated versus rainfed dry-season palay loss bars across 11 analyzed El Niño events, highlighting 2023–24 in amber as the sole exception, with an aligned bottom strip showing 8 of 11 events were area-driven"
      >
        {/* Top Legend */}
        <g transform={`translate(${M.left}, 14)`} fontSize={10.8} fill={INK_SECONDARY}>
          <rect x={0} y={-8} width={9} height={9} rx={1.5} fill={IRRIGATED} />
          <text x={14} y={0}>
            Irrigated palay loss
          </text>
          <rect x={146} y={-8} width={9} height={9} rx={1.5} fill={RAINFED} />
          <text x={160} y={0}>
            Rainfed palay loss
          </text>
          <rect x={286} y={-8} width={9} height={9} rx={1.5} fill={AMBER} opacity={0.25} stroke={AMBER} strokeWidth={1} />
          <text x={300} y={0} fill={AMBER} fontWeight={500}>
            2023–24 sole exception
          </text>
        </g>

        {/* TOP PANEL: Irrigated vs Rainfed Paired Loss Bars */}
        <g transform={`translate(${M.left},${M.top})`}>
          {/* Horizontal grid */}
          {topTicks.map((t) => (
            <g key={`ty-${t}`} transform={`translate(0,${yTop(t)})`}>
              <line
                x1={0}
                x2={INNER_W}
                stroke={t === 0 ? "rgba(17, 24, 20, 0.25)" : "rgba(17, 24, 20, 0.06)"}
                strokeWidth={t === 0 ? 1.1 : 1}
              />
              <text
                x={-10}
                y={3.5}
                textAnchor="end"
                fontSize={10.5}
                fill={t === 0 ? INK : INK_MUTED}
                className="font-mono-data"
              >
                {t}%
              </text>
            </g>
          ))}

          {/* Paired event columns */}
          {shield.map((ev) => {
            const x0 = xBand(ev.event_id);
            if (x0 == null) return null;
            const isException = ev.event_id === "2023-24";
            const isHovered = hoveredEvent === ev.event_id;
            const isDimmed = hoveredEvent != null && !isHovered;

            const irrY = ev.irrigated >= 0 ? yTop(ev.irrigated) : yZeroTop;
            const irrH = Math.max(1.5, Math.abs(yTop(ev.irrigated) - yZeroTop));

            const rainY = ev.rainfed >= 0 ? yTop(ev.rainfed) : yZeroTop;
            const rainH = Math.max(1.5, Math.abs(yTop(ev.rainfed) - yZeroTop));

            return (
              <g
                key={ev.event_id}
                style={{ cursor: "pointer" }}
                opacity={isDimmed ? 0.35 : 1}
                onPointerEnter={() => setHoveredEvent(ev.event_id)}
                onPointerLeave={() => setHoveredEvent(null)}
              >
                {/* Full column hover/exception highlight */}
                <rect
                  x={x0 - 4}
                  y={-4}
                  width={bandW + 8}
                  height={TOP_H + 140}
                  rx={3}
                  fill={
                    isException
                      ? "rgba(176, 116, 24, 0.09)"
                      : isHovered
                        ? "rgba(17, 24, 20, 0.035)"
                        : "transparent"
                  }
                  stroke={isException ? "rgba(176, 116, 24, 0.35)" : "none"}
                  strokeWidth={isException ? 1 : 0}
                />

                {/* Irrigated bar */}
                <rect
                  x={x0}
                  y={irrY}
                  width={singleBarW}
                  height={irrH}
                  rx={1.5}
                  fill={IRRIGATED}
                  stroke={isException ? AMBER : "none"}
                  strokeWidth={isException ? 1.1 : 0}
                />

                {/* Rainfed bar */}
                <rect
                  x={x0 + singleBarW + pairGap}
                  y={rainY}
                  width={singleBarW}
                  height={rainH}
                  rx={1.5}
                  fill={RAINFED}
                  stroke={isException ? AMBER : "none"}
                  strokeWidth={isException ? 1.1 : 0}
                />

                {/* 1997-98 peak direct label */}
                {ev.event_id === "1997-98" && (
                  <text
                    x={x0 + singleBarW + pairGap + singleBarW / 2}
                    y={rainY - 6}
                    textAnchor="middle"
                    fontSize={9.8}
                    fontWeight={600}
                    fill={RAINFED}
                    className="font-mono-data"
                  >
                    54.7%
                  </text>
                )}

                {/* 2023-24 amber exception callout */}
                {isException && (
                  <g pointerEvents="none">
                    <line
                      x1={x0 + bandW / 2}
                      x2={x0 + bandW / 2}
                      y1={Math.min(irrY, rainY) - 6}
                      y2={Math.min(irrY, rainY) - 44}
                      stroke={AMBER}
                      strokeWidth={1.1}
                    />
                    <text
                      x={x0 + bandW + 2}
                      y={Math.min(irrY, rainY) - 62}
                      textAnchor="end"
                      fontSize={10.5}
                      fontWeight={600}
                      fill={AMBER}
                    >
                      2023–24 exception
                    </text>
                    <text
                      x={x0 + bandW + 2}
                      y={Math.min(irrY, rainY) - 49}
                      textAnchor="end"
                      fontSize={9.8}
                      fill={AMBER}
                      className="font-mono-data"
                    >
                      8.77% irr · 6.18% rain
                    </text>
                  </g>
                )}

                {/* Shared Event Label */}
                <text
                  x={x0 + bandW / 2}
                  y={TOP_H + 16}
                  textAnchor="middle"
                  fontSize={10}
                  fontWeight={isException || isHovered ? 600 : 400}
                  fill={isException ? AMBER : isHovered ? INK : INK_SECONDARY}
                  className="font-mono-data"
                >
                  {shortEventLabel(ev.event_id)}
                </text>
              </g>
            );
          })}
        </g>

        {/* BOTTOM MINI STRIP: Area vs. Yield Driver (aligned to the exact 11 events) */}
        <g transform={`translate(${M.left},${STRIP_TOP})`}>
          <line x1={0} x2={INNER_W} y1={-16} y2={-16} stroke={HAIRLINE} />

          <text x={0} y={-2} fontSize={10.5} fontWeight={600} fill={INK}>
            Driver strip ·{" "}
            <tspan fill={RUST}>
              {areaDrivenCount} of {areaYield.length} area-driven
            </tspan>
          </text>
          <text x={INNER_W} y={-2} textAnchor="end" fontSize={9.8} fill={INK_MUTED} className="font-mono-data">
            Area drop (rust) vs. yield drop (sage)
          </text>

          {/* Baseline at top of downward mini bars */}
          <line x1={0} x2={INNER_W} y1={14} y2={14} stroke="rgba(17, 24, 20, 0.16)" />

          {shield.map((ev) => {
            const x0 = xBand(ev.event_id);
            const ay = areaByEvent.get(ev.event_id);
            if (x0 == null || !ay) return null;

            const isHovered = hoveredEvent === ev.event_id;
            const isDimmed = hoveredEvent != null && !isHovered;

            // Show magnitude of drop (negative anomaly = drop downward; positive yield = flat/tiny upward tick)
            const areaDrop = Math.max(0, -ay.area_pct);
            const yieldDrop = Math.max(0, -ay.yield_pct);
            const aH = Math.max(2, yStrip(Math.min(22, areaDrop)));
            const yH = yieldDrop > 0 ? Math.max(2, yStrip(Math.min(22, yieldDrop))) : 0;

            return (
              <g
                key={`ay-${ev.event_id}`}
                style={{ cursor: "pointer" }}
                opacity={isDimmed ? 0.35 : 1}
                onPointerEnter={() => setHoveredEvent(ev.event_id)}
                onPointerLeave={() => setHoveredEvent(null)}
              >
                {/* Area drop mini bar */}
                <rect
                  x={x0 + 2}
                  y={14}
                  width={singleBarW - 2}
                  height={aH}
                  rx={1}
                  fill={ay.area_driven ? RUST : "rgba(194, 69, 45, 0.35)"}
                />

                {/* Yield drop mini bar (or upward sage tick if yield gained) */}
                {yH > 0 ? (
                  <rect
                    x={x0 + singleBarW + pairGap}
                    y={14}
                    width={singleBarW - 2}
                    height={yH}
                    rx={1}
                    fill={!ay.area_driven ? SAGE : "rgba(59, 122, 108, 0.45)"}
                  />
                ) : (
                  <rect
                    x={x0 + singleBarW + pairGap}
                    y={14 - Math.min(8, yStrip(ay.yield_pct))}
                    width={singleBarW - 2}
                    height={Math.max(2, Math.min(8, yStrip(ay.yield_pct)))}
                    rx={1}
                    fill={SAGE}
                    opacity={0.7}
                  />
                )}

                {/* Crisp AREA / YLD tag */}
                <text
                  x={x0 + bandW / 2}
                  y={STRIP_H + 14}
                  textAnchor="middle"
                  fontSize={8.8}
                  fontWeight={ay.area_driven ? 600 : 500}
                  fill={ay.area_driven ? RUST : SAGE}
                  className="font-mono-data"
                >
                  {ay.area_driven ? "AREA" : "YIELD"}
                </text>
              </g>
            );
          })}
        </g>
      </svg>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Beat 3: Model Honesty (2023–24 Forecast Test & Partial Pooling)     */
/* ------------------------------------------------------------------ */

type Beat3Mode = "forecast" | "pooling";

function BeatModelHonesty({
  predActual,
  partialPooling,
}: {
  predActual: PredActual2324Item[];
  partialPooling: PartialPoolingItem[];
}) {
  const reduceMotion = useReducedMotion();
  const [mode, setMode] = useState<Beat3Mode>("forecast");
  const [hoveredForecast, setHoveredForecast] = useState<PredActual2324Item | null>(null);
  const [hoveredPool, setHoveredPool] = useState<PartialPoolingItem | null>(null);

  const subTransition = reduceMotion
    ? { duration: 0.01 }
    : { type: "spring" as const, bounce: 0, duration: 0.35 };

  return (
    <div className="w-full bg-white">
      {/* Top 2-pill toggle + readout bar */}
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2.5 border-b border-black/[0.08] pb-2.5">
        <div
          role="tablist"
          aria-label="Model diagnostic views"
          className="inline-flex rounded-full border border-black/[0.08] bg-[#fafafa] p-0.5 text-[11.5px]"
        >
          {(
            [
              { id: "forecast", label: "2023–24 Forecast Test" },
              { id: "pooling", label: "Partial Pooling Shrinkage" },
            ] as const
          ).map((tab) => {
            const active = mode === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => {
                  setMode(tab.id);
                  setHoveredForecast(null);
                  setHoveredPool(null);
                }}
                className={`pressable rounded-full px-3 py-1 font-medium ${
                  active
                    ? "bg-[#111814] text-white"
                    : "text-[#525b56] hover:text-[#111814]"
                }`}
              >
                {tab.label}
              </button>
            );
          })}
        </div>

        {/* Context-sensitive live readout */}
        <div className="min-h-[20px] font-mono-data text-[11.5px] tabular-nums">
          {mode === "forecast" ? (
            hoveredForecast ? (
              <span className="text-[#111814]">
                <strong>{hoveredForecast.province}</strong> ({hoveredForecast.ecosystem}) · Pred{" "}
                <strong>{formatOneDec(hoveredForecast.pred_lost)}%</strong> vs Actual{" "}
                <strong
                  style={{
                    color: hoveredForecast.actual_lost >= 0 ? RUST : SAGE,
                  }}
                >
                  {formatOneDec(hoveredForecast.actual_lost)}%
                </strong>
              </span>
            ) : (
              <span className="text-[#98a09b]">
                {predActual.length} province-ecosystem series · palay loss %
              </span>
            )
          ) : hoveredPool ? (
            <span className="text-[#111814]">
              <strong>{hoveredPool.province}</strong> ({hoveredPool.ecosystem}) · Raw{" "}
              {formatOneDec(hoveredPool.raw_mean)}% →{" "}
              <strong style={{ color: RAINFED }}>{formatOneDec(hoveredPool.typical_pct)}%</strong> ·
              Reg {formatOneDec(hoveredPool.region_pct)}%
            </span>
          ) : (
            <span className="text-[#98a09b]">
              Top 12 highest-loss series · palay anomaly %
            </span>
          )}
        </div>
      </div>

      <AnimatePresence mode="wait">
        {mode === "forecast" ? (
          <motion.div
            key="forecast"
            initial={reduceMotion ? false : { opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={reduceMotion ? { opacity: 0 } : { opacity: 0, y: -4 }}
            transition={subTransition}
          >
            <ForecastScatterSvg
              items={predActual}
              hovered={hoveredForecast}
              onHover={setHoveredForecast}
            />
          </motion.div>
        ) : (
          <motion.div
            key="pooling"
            initial={reduceMotion ? false : { opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={reduceMotion ? { opacity: 0 } : { opacity: 0, y: -4 }}
            transition={subTransition}
          >
            <PartialPoolingSvg
              items={partialPooling}
              hovered={hoveredPool}
              onHover={setHoveredPool}
            />
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

function ForecastScatterSvg({
  items,
  hovered,
  onHover,
}: {
  items: PredActual2324Item[];
  hovered: PredActual2324Item | null;
  onHover: (item: PredActual2324Item | null) => void;
}) {
  const W = 640;
  const H = 376;
  const M = { top: 28, right: 26, bottom: 48, left: 56 };
  const INNER_W = W - M.left - M.right;
  const INNER_H = H - M.top - M.bottom;

  const { xScale, yScale } = useMemo(() => {
    const xs = scaleLinear().domain([0, 36]).range([0, INNER_W]);
    const ys = scaleLinear().domain([-60, 108]).range([INNER_H, 0]);
    return { xScale: xs, yScale: ys };
  }, [INNER_W, INNER_H]);

  const xTicks = [0, 10, 20, 30];
  const yTicks = [-50, -25, 0, 25, 50, 75, 100];

  const notables = useMemo(() => {
    const list: Array<{
      item: PredActual2324Item;
      label: string;
      dx: number;
      dy: number;
      anchor: "start" | "end";
    }> = [];
    const pang = items.find((d) => d.province === "Pangasinan" && d.ecosystem === "rainfed");
    if (pang) list.push({ item: pang, label: "Pangasinan (rain.) 100%", dx: -8, dy: 4, anchor: "end" });
    const quir = items.find((d) => d.province === "Quirino" && d.ecosystem === "rainfed");
    if (quir) list.push({ item: quir, label: "Quirino (rain.) -54.5%", dx: -8, dy: 4, anchor: "end" });
    const mag = items.find((d) => d.province === "Maguindanao" && d.ecosystem === "irrigated");
    if (mag) list.push({ item: mag, label: "Maguindanao (irr.) -43.7%", dx: 8, dy: 4, anchor: "start" });
    return list;
  }, [items]);

  return (
    <svg
      viewBox={`0 0 ${W} ${H}`}
      className="h-auto w-full select-none"
      role="img"
      aria-label="Scatter plot comparing predicted versus actual 2023–24 palay loss percent across irrigated and rainfed province series against the y equals x diagonal, with rho equal to -0.10 and RMSE 23.6 versus 21.9 baseline"
    >
      <g transform={`translate(${M.left},${M.top})`}>
        {/* Y gridlines */}
        {yTicks.map((t) => (
          <g key={`fy-${t}`} transform={`translate(0,${yScale(t)})`}>
            <line
              x1={0}
              x2={INNER_W}
              stroke={t === 0 ? "rgba(17, 24, 20, 0.25)" : "rgba(17, 24, 20, 0.06)"}
              strokeWidth={t === 0 ? 1.1 : 1}
            />
            <text
              x={-10}
              y={3.5}
              textAnchor="end"
              fontSize={10.5}
              fill={t === 0 ? INK : INK_MUTED}
              className="font-mono-data"
            >
              {t}%
            </text>
          </g>
        ))}

        {/* X gridlines */}
        {xTicks.map((t) => (
          <g key={`fx-${t}`} transform={`translate(${xScale(t)},0)`}>
            <line y1={0} y2={INNER_H} stroke="rgba(17, 24, 20, 0.05)" />
            <text
              y={INNER_H + 17}
              textAnchor="middle"
              fontSize={10.5}
              fill={INK_MUTED}
              className="font-mono-data"
            >
              {t}%
            </text>
          </g>
        ))}

        {/* Axes */}
        <line x1={0} x2={INNER_W} y1={INNER_H} y2={INNER_H} stroke={HAIRLINE_AXIS} />
        <line x1={0} x2={0} y1={0} y2={INNER_H} stroke={HAIRLINE_AXIS} />

        {/* y = x perfect forecast diagonal (0,0) -> (36,36) */}
        <line
          x1={xScale(0)}
          y1={yScale(0)}
          x2={xScale(36)}
          y2={yScale(36)}
          stroke={INK}
          strokeWidth={1.2}
          strokeDasharray="5 4"
          opacity={0.55}
        />
        <text
          x={xScale(17.5)}
          y={yScale(17.5) - 10}
          textAnchor="middle"
          fontSize={10}
          fill={INK_SECONDARY}
          stroke="#ffffff"
          strokeWidth={3}
          paintOrder="stroke"
          className="font-mono-data"
        >
          y = x (perfect forecast)
        </text>

        {/* Key diagnostic stat callout (clear upper-left space) */}
        <g transform="translate(10, 6)" pointerEvents="none">
          <line x1={0} x2={0} y1={0} y2={30} stroke={RUST} strokeWidth={2} />
          <text
            x={10}
            y={12}
            fontSize={11.5}
            fontWeight={600}
            fill={INK}
            className="font-mono-data"
          >
            rho = -0.10 · RMSE 23.6 vs 21.9 baseline
          </text>
          <text x={10} y={27} fontSize={10.5} fill={INK_SECONDARY}>
            ONI-based forecast underperformed a flat average out-of-sample
          </text>
        </g>

        {/* Legend (top right) */}
        <g transform={`translate(${INNER_W - 160}, 14)`} fontSize={10.5} fill={INK_SECONDARY}>
          <circle cx={0} cy={-3} r={4} fill={IRRIGATED} />
          <text x={9} y={0}>
            Irrigated
          </text>
          <circle cx={78} cy={-3} r={4} fill={RAINFED} />
          <text x={87} y={0}>
            Rainfed
          </text>
        </g>

        {/* Scatter points */}
        {items.map((pt) => {
          const cx = xScale(pt.pred_lost);
          const cy = yScale(pt.actual_lost);
          const isHovered =
            hovered?.province === pt.province && hovered?.ecosystem === pt.ecosystem;
          const color = pt.ecosystem === "irrigated" ? IRRIGATED : RAINFED;
          return (
            <circle
              key={`${pt.province}-${pt.ecosystem}`}
              cx={cx}
              cy={cy}
              r={isHovered ? 6 : 4.2}
              fill={color}
              fillOpacity={hovered && !isHovered ? 0.28 : 0.78}
              stroke={isHovered ? INK : "#ffffff"}
              strokeWidth={isHovered ? 1.6 : 1}
              style={{ cursor: "pointer" }}
              onPointerEnter={() => onHover(pt)}
              onPointerLeave={() => onHover(null)}
            />
          );
        })}

        {/* Notable outlier direct labels */}
        <g pointerEvents="none">
          {notables.map(({ item, label, dx, dy, anchor }) => (
            <text
              key={`notable-${item.province}-${item.ecosystem}`}
              x={xScale(item.pred_lost) + dx}
              y={yScale(item.actual_lost) + dy}
              textAnchor={anchor}
              fontSize={9.8}
              fill={INK_SECONDARY}
              stroke="#ffffff"
              strokeWidth={3}
              paintOrder="stroke"
              className="font-mono-data"
            >
              {label}
            </text>
          ))}
        </g>

        {/* Axis labels */}
        <text
          x={INNER_W / 2}
          y={INNER_H + 38}
          textAnchor="middle"
          fontSize={11}
          fill={INK_SECONDARY}
        >
          Predicted 2023–24 palay loss (%) · conventional ONI (ERSSTv6) model
        </text>
        <text
          transform={`translate(-42, ${INNER_H / 2}) rotate(-90)`}
          textAnchor="middle"
          fontSize={11}
          fill={INK_SECONDARY}
        >
          Actual 2023–24 palay loss (%)
        </text>
      </g>
    </svg>
  );
}

function PartialPoolingSvg({
  items,
  hovered,
  onHover,
}: {
  items: PartialPoolingItem[];
  hovered: PartialPoolingItem | null;
  onHover: (item: PartialPoolingItem | null) => void;
}) {
  const W = 640;
  const H = 376;
  const M = { top: 30, right: 26, bottom: 44, left: 146 };
  const INNER_W = W - M.left - M.right;
  const INNER_H = H - M.top - M.bottom;

  // Top 12 highest-loss series (most negative typical_pct)
  const top12 = useMemo(() => {
    return items
      .filter((d) => d.typical_pct < 0)
      .slice()
      .sort((a, b) => a.typical_pct - b.typical_pct)
      .slice(0, 12);
  }, [items]);

  const { xScale, yBand } = useMemo(() => {
    const xs = scaleLinear().domain([-58, 0]).range([0, INNER_W]);
    const yb = scaleBand<string>()
      .domain(top12.map((d) => `${d.slug}-${d.ecosystem}`))
      .range([0, INNER_H])
      .padding(0.24);
    return { xScale: xs, yBand: yb };
  }, [top12, INNER_W, INNER_H]);

  const xTicks = [-50, -40, -30, -20, -10, 0];

  return (
    <svg
      viewBox={`0 0 ${W} ${H}`}
      className="h-auto w-full select-none"
      role="img"
      aria-label="Partial pooling shrinkage dumbbell chart showing top 12 highest-loss rainfed province series pulling inward from hollow raw mean dots toward solid typical loss dots and regional mean ticks"
    >
      {/* Inline top legend */}
      <g transform={`translate(${M.left}, 14)`} fontSize={10.5} fill={INK_SECONDARY}>
        <circle cx={4} cy={-3.5} r={4} fill="#ffffff" stroke={RAINFED} strokeWidth={1.6} />
        <text x={14} y={0}>
          Raw mean
        </text>

        <line x1={82} x2={98} y1={-3.5} y2={-3.5} stroke={RAINFED} strokeWidth={1.3} />
        <circle cx={104} cy={-3.5} r={4.2} fill={RAINFED} />
        <text x={114} y={0} fill={INK} fontWeight={500}>
          Shrunk typical %
        </text>

        <line x1={228} x2={228} y1={-9} y2={2} stroke={INK_SECONDARY} strokeWidth={1.8} />
        <text x={236} y={0}>
          Regional mean
        </text>
      </g>

      <g transform={`translate(${M.left},${M.top})`}>
        {/* Vertical gridlines */}
        {xTicks.map((t) => (
          <g key={`px-${t}`} transform={`translate(${xScale(t)},0)`}>
            <line
              y1={0}
              y2={INNER_H}
              stroke={t === 0 ? "rgba(17, 24, 20, 0.24)" : "rgba(17, 24, 20, 0.06)"}
              strokeWidth={t === 0 ? 1.1 : 1}
            />
            <text
              y={INNER_H + 17}
              textAnchor="middle"
              fontSize={10.5}
              fill={t === 0 ? INK : INK_MUTED}
              className="font-mono-data"
            >
              {t}%
            </text>
          </g>
        ))}

        {/* Horizontal row guides & dumbbells */}
        {top12.map((row) => {
          const key = `${row.slug}-${row.ecosystem}`;
          const y0 = yBand(key);
          if (y0 == null) return null;
          const cy = y0 + yBand.bandwidth() / 2;

          const xRaw = xScale(row.raw_mean);
          const xTyp = xScale(row.typical_pct);
          const xReg = xScale(row.region_pct);
          const color = row.ecosystem === "irrigated" ? IRRIGATED : RAINFED;

          const isHovered =
            hovered?.slug === row.slug && hovered?.ecosystem === row.ecosystem;
          const isDimmed = hovered != null && !isHovered;

          // Arrow direction from raw_mean -> typical_pct
          const dir = xTyp >= xRaw ? 1 : -1;
          const dist = Math.abs(xTyp - xRaw);
          const arrowTipX = xTyp - dir * 5.8;

          return (
            <g
              key={key}
              style={{ cursor: "pointer" }}
              opacity={isDimmed ? 0.35 : 1}
              onPointerEnter={() => onHover(row)}
              onPointerLeave={() => onHover(null)}
            >
              {/* Hover row band */}
              <rect
                x={-M.left + 4}
                y={y0 - 2}
                width={M.left + INNER_W - 4}
                height={yBand.bandwidth() + 4}
                rx={3}
                fill={isHovered ? "rgba(17, 24, 20, 0.035)" : "transparent"}
              />

              {/* Subtle row hairline */}
              <line
                x1={0}
                x2={INNER_W}
                y1={cy}
                y2={cy}
                stroke="rgba(17, 24, 20, 0.045)"
              />

              {/* Province name */}
              <text
                x={-12}
                y={cy + 3.5}
                textAnchor="end"
                fontSize={11}
                fontWeight={isHovered ? 600 : 500}
                fill={isHovered ? INK : INK_SECONDARY}
              >
                {row.province}
              </text>

              {/* Soft dotted connector from shrunk typical to regional mean */}
              <line
                x1={xTyp}
                x2={xReg}
                y1={cy}
                y2={cy}
                stroke="rgba(82, 91, 86, 0.35)"
                strokeWidth={1}
                strokeDasharray="2 2"
              />

              {/* Regional mean vertical tick */}
              <line
                x1={xReg}
                x2={xReg}
                y1={cy - 6}
                y2={cy + 6}
                stroke={INK_SECONDARY}
                strokeWidth={1.7}
              />

              {/* Hairline shrinkage arrow from raw_mean -> typical_pct */}
              {dist > 7 && (
                <>
                  <line
                    x1={xRaw + dir * 4.4}
                    x2={arrowTipX}
                    y1={cy}
                    y2={cy}
                    stroke={color}
                    strokeWidth={1.4}
                  />
                  <polygon
                    points={`${arrowTipX},${cy} ${arrowTipX - dir * 4.2},${cy - 2.6} ${arrowTipX - dir * 4.2},${cy + 2.6}`}
                    fill={color}
                  />
                </>
              )}

              {/* Hollow raw mean dot */}
              <circle
                cx={xRaw}
                cy={cy}
                r={4}
                fill="#ffffff"
                stroke={color}
                strokeWidth={1.6}
              />

              {/* Solid shrunk typical_pct dot */}
              <circle
                cx={xTyp}
                cy={cy}
                r={isHovered ? 5.2 : 4.4}
                fill={color}
                stroke="#ffffff"
                strokeWidth={1.2}
              />
            </g>
          );
        })}

        {/* Axis title */}
        <text
          x={INNER_W / 2}
          y={INNER_H + 36}
          textAnchor="middle"
          fontSize={11}
          fill={INK_SECONDARY}
        >
          Typical dry-season palay anomaly (%) · rainfed series pulled inward toward regional mean
        </text>
      </g>
    </svg>
  );
}

/* ------------------------------------------------------------------ */
/* Beat 4: Regional Satellite VHI Crop Stress vs. Palay Loss           */
/* ------------------------------------------------------------------ */

interface VhiLabelPlacement {
  dx: number;
  dy: number;
  anchor: "start" | "middle" | "end";
}

const VHI_DIRECT_LABELS: Record<string, VhiLabelPlacement> = {
  "irrigated:Eastern Visayas": { dx: -9, dy: 4, anchor: "end" },
  "irrigated:Caraga": { dx: -9, dy: 4, anchor: "end" },
  "irrigated:Negros Island": { dx: -4, dy: -11, anchor: "start" },
  "irrigated:CALABARZON": { dx: 4, dy: -11, anchor: "start" },
  "rainfed:SOCCSKSARGEN": { dx: 9, dy: 4, anchor: "start" },
  "rainfed:Northern Mindanao": { dx: 9, dy: 4, anchor: "start" },
  "rainfed:Central Visayas": { dx: 9, dy: -6, anchor: "start" },
  "rainfed:Zamboanga Pen.": { dx: 9, dy: 6, anchor: "start" },
  "rainfed:Cagayan Valley": { dx: -9, dy: -4, anchor: "end" },
  "rainfed:CAR": { dx: 9, dy: -2, anchor: "start" },
  "rainfed:BARMM": { dx: -9, dy: 3, anchor: "end" },
};

function BeatVhiRegion({ items }: { items: VhiRegionItem[] }) {
  const [hovered, setHovered] = useState<(VhiRegionItem & { cleanRegion: string }) | null>(null);

  const W = 640;
  const H = 400;
  const M = { top: 28, right: 28, bottom: 52, left: 56 };
  const INNER_W = W - M.left - M.right;
  const INNER_H = H - M.top - M.bottom;

  const { enriched, xScale, yScale } = useMemo(() => {
    const list = items.map((d) => ({
      ...d,
      cleanRegion: sanitizeVhiRegion(d.region),
      key: `${d.ecosystem}:${sanitizeVhiRegion(d.region)}`,
    }));
    const xs = scaleLinear().domain([-9.0, 0.0]).range([0, INNER_W]);
    const ys = scaleLinear().domain([-42, 12]).range([INNER_H, 0]);
    return { enriched: list, xScale: xs, yScale: ys };
  }, [items, INNER_W, INNER_H]);

  // Pair irrigated + rainfed point of hovered region to show vertical ecosystem gap
  const hoveredPair = useMemo(() => {
    if (!hovered) return null;
    const peer = enriched.find(
      (d) => d.cleanRegion === hovered.cleanRegion && d.ecosystem !== hovered.ecosystem,
    );
    return peer ?? null;
  }, [enriched, hovered]);

  const xTicks = [-8, -6, -4, -2, 0];
  const yTicks = [-40, -30, -20, -10, 0, 10];

  return (
    <div className="w-full bg-white">
      {/* Live editorial readout */}
      <div className="mb-3 flex min-h-[26px] flex-wrap items-baseline justify-between gap-2 border-b border-black/[0.08] pb-2.5 text-[12px] tabular-nums">
        <span className="font-mono-data uppercase tracking-[0.04em] text-[#525b56]">
          Regional Satellite VHI Stress vs. Palay Anomaly
        </span>
        {hovered ? (
          <span className="font-mono-data text-[#111814]">
            <strong>{hovered.cleanRegion}</strong> (
            <span style={{ color: hovered.ecosystem === "irrigated" ? IRRIGATED : RAINFED }}>
              {hovered.ecosystem}
            </span>
            ) · VHI <strong>{formatTwoDec(hovered.vhi)}</strong> · Palay{" "}
            <strong style={{ color: hovered.region_pct < 0 ? RUST : SAGE }}>
              {formatSigned(hovered.region_pct, 1)}%
            </strong>
          </span>
        ) : (
          <span className="font-mono-data text-[#98a09b]">
            17 regions × 2 ecosystems · Hover any dot to compare ecosystems
          </span>
        )}
      </div>

      <svg
        viewBox={`0 0 ${W} ${H}`}
        className="h-auto w-full select-none"
        role="img"
        aria-label="Regional scatter plot of satellite VHI crop stress anomaly versus regional typical dry-season palay loss percent for irrigated and rainfed ecosystems"
      >
        <g transform={`translate(${M.left},${M.top})`}>
          {/* Y gridlines */}
          {yTicks.map((t) => (
            <g key={`vy-${t}`} transform={`translate(0,${yScale(t)})`}>
              <line
                x1={0}
                x2={INNER_W}
                stroke={t === 0 ? "rgba(17, 24, 20, 0.26)" : "rgba(17, 24, 20, 0.06)"}
                strokeWidth={t === 0 ? 1.1 : 1}
              />
              <text
                x={-10}
                y={3.5}
                textAnchor="end"
                fontSize={10.5}
                fill={t === 0 ? INK : INK_MUTED}
                className="font-mono-data"
              >
                {t > 0 ? `+${t}%` : `${t}%`}
              </text>
            </g>
          ))}

          {/* X gridlines */}
          {xTicks.map((t) => (
            <g key={`vx-${t}`} transform={`translate(${xScale(t)},0)`}>
              <line y1={0} y2={INNER_H} stroke="rgba(17, 24, 20, 0.05)" />
              <text
                y={INNER_H + 17}
                textAnchor="middle"
                fontSize={10.5}
                fill={INK_MUTED}
                className="font-mono-data"
              >
                {t}
              </text>
            </g>
          ))}

          {/* Axes */}
          <line x1={0} x2={INNER_W} y1={INNER_H} y2={INNER_H} stroke={HAIRLINE_AXIS} />
          <line x1={0} x2={0} y1={0} y2={INNER_H} stroke={HAIRLINE_AXIS} />

          {/* Top-left legend */}
          <g transform="translate(10, 10)" fontSize={10.8} fill={INK_SECONDARY}>
            <circle cx={0} cy={-3.5} r={4.5} fill={IRRIGATED} />
            <text x={10} y={0}>
              Irrigated regional typical %
            </text>
            <circle cx={0} cy={14.5} r={4.5} fill={RAINFED} />
            <text x={10} y={18}>
              Rainfed regional typical %
            </text>
          </g>

          {/* Subtle connector hairline between hovered region's irrigated & rainfed points */}
          {hovered && hoveredPair && (
            <line
              x1={xScale(hovered.vhi)}
              y1={yScale(hovered.region_pct)}
              x2={xScale(hoveredPair.vhi)}
              y2={yScale(hoveredPair.region_pct)}
              stroke={INK_SECONDARY}
              strokeWidth={1.1}
              strokeDasharray="3 2"
              pointerEvents="none"
            />
          )}

          {/* Region scatter points */}
          {enriched.map((pt) => {
            const cx = xScale(pt.vhi);
            const cy = yScale(pt.region_pct);
            const isActive =
              hovered?.cleanRegion === pt.cleanRegion && hovered?.ecosystem === pt.ecosystem;
            const isPeer =
              hovered?.cleanRegion === pt.cleanRegion && hovered?.ecosystem !== pt.ecosystem;
            const dimmed = hovered != null && !isActive && !isPeer;
            const color = pt.ecosystem === "irrigated" ? IRRIGATED : RAINFED;

            return (
              <circle
                key={pt.key}
                cx={cx}
                cy={cy}
                r={isActive ? 6.8 : isPeer ? 5.6 : 4.8}
                fill={color}
                fillOpacity={dimmed ? 0.25 : 0.9}
                stroke={isActive ? INK : "#ffffff"}
                strokeWidth={isActive ? 1.8 : 1.2}
                style={{ cursor: "pointer" }}
                onPointerEnter={() => setHovered(pt)}
                onPointerLeave={() => setHovered(null)}
              />
            );
          })}

          {/* Direct clean labels for key regions (+ dynamically hovered region) */}
          <g pointerEvents="none">
            {enriched.map((pt) => {
              const placement = VHI_DIRECT_LABELS[pt.key];
              const isActive =
                hovered?.cleanRegion === pt.cleanRegion && hovered?.ecosystem === pt.ecosystem;
              if (!placement && !isActive) return null;

              const pos = placement ?? {
                dx: pt.vhi < -5 ? 9 : -9,
                dy: -7,
                anchor: (pt.vhi < -5 ? "start" : "end") as "start" | "end",
              };
              const dimmed = hovered != null && hovered.cleanRegion !== pt.cleanRegion;

              return (
                <text
                  key={`vlbl-${pt.key}`}
                  x={xScale(pt.vhi) + pos.dx}
                  y={yScale(pt.region_pct) + pos.dy}
                  textAnchor={pos.anchor}
                  fontSize={isActive ? 11 : 10}
                  fontWeight={isActive ? 600 : 500}
                  fill={
                    isActive
                      ? INK
                      : pt.ecosystem === "irrigated"
                        ? IRRIGATED
                        : RAINFED
                  }
                  opacity={dimmed ? 0.28 : 0.95}
                  stroke="#ffffff"
                  strokeWidth={3.2}
                  strokeLinejoin="round"
                  paintOrder="stroke"
                >
                  {pt.cleanRegion}
                </text>
              );
            })}
          </g>

          {/* Axis labels */}
          <text
            x={0}
            y={INNER_H + 38}
            textAnchor="start"
            fontSize={10}
            fill={RUST}
            className="font-mono-data"
          >
            ← Drier crop stress
          </text>
          <text
            x={INNER_W / 2}
            y={INNER_H + 38}
            textAnchor="middle"
            fontSize={11}
            fill={INK_SECONDARY}
          >
            Satellite VHI anomaly (El Niño dry seasons)
          </text>
          <text
            x={INNER_W}
            y={INNER_H + 38}
            textAnchor="end"
            fontSize={10}
            fill={INK_MUTED}
            className="font-mono-data"
          >
            Near normal →
          </text>

          <text
            transform={`translate(-42, ${INNER_H / 2}) rotate(-90)`}
            textAnchor="middle"
            fontSize={11}
            fill={INK_SECONDARY}
          >
            Regional typical palay anomaly (%)
          </text>
        </g>
      </svg>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Beat 5: National Uncertainty Decomposition & Replay Range           */
/* ------------------------------------------------------------------ */

function BeatNationalRange({ national }: { national: NationalSummary }) {
  const [hoveredReplay, setHoveredReplay] = useState<string | null>(null);

  const W = 640;
  const H = 408;
  const PAD_X = 28;
  const INNER_W = W - PAD_X * 2;

  const irrigated = national.by_ecosystem.find((e) => e.ecosystem === "irrigated");
  const rainfed = national.by_ecosystem.find((e) => e.ecosystem === "rainfed");

  const irrMilled = irrigated?.milled_risk_t ?? 316346;
  const rainMilled = rainfed?.milled_risk_t ?? 188812;
  const irrLoss = irrigated?.loss_pct ?? 6.33;
  const rainLoss = rainfed?.loss_pct ?? 16.68;
  const irrPalay = irrigated?.palay_risk_t ?? 486686;
  const rainPalay = rainfed?.palay_risk_t ?? 290480;

  // Top stacked bar scale (0 .. 760,000 t milled so 80% CI hi 661,704 t + label fits cleanly)
  const topScale = useMemo(
    () => scaleLinear().domain([0, 760000]).range([0, INNER_W]),
    [INNER_W],
  );

  // Bottom replay range scale (0 .. 1,850,000 t milled so 1997-98 max 1,759,023 t fits cleanly)
  const replayScale = useMemo(
    () => scaleLinear().domain([0, 1850000]).range([0, INNER_W]),
    [INNER_W],
  );

  const replayMilestones = useMemo(
    () => [
      {
        id: "min",
        label: "Min replay",
        value: national.replay_min_milled_t,
        detail: "Mildest single-year replay across 11 events",
        color: INK_SECONDARY,
        side: "top" as const,
        labelX: replayScale(national.replay_min_milled_t),
        anchor: "start" as const,
      },
      {
        id: "2015-16",
        label: "2015–16",
        value: national.replay_2015_16_milled_t,
        detail: "Strongest ONI (+2.59), moderate milled-rice loss",
        color: INK_SECONDARY,
        side: "bottom" as const,
        labelX: replayScale(national.replay_2015_16_milled_t) - 6,
        anchor: "end" as const,
      },
      {
        id: "median",
        label: "Median",
        value: national.replay_median_milled_t,
        detail: "Median single-year historical replay (11 events)",
        color: INK,
        side: "top" as const,
        labelX: replayScale(national.replay_median_milled_t) + 34,
        anchor: "start" as const,
      },
      {
        id: "typical",
        label: "Typical",
        value: national.typical_milled_t,
        detail: "Long-run typical milled rice at risk (palay × 0.65)",
        color: RUST,
        side: "bottom" as const,
        labelX: replayScale(national.typical_milled_t) + 18,
        anchor: "start" as const,
      },
      {
        id: "max",
        label: "1997–98 max",
        value: national.replay_max_milled_t,
        detail: "Worst single-year replay in the 39-year record",
        color: RUST,
        side: "top" as const,
        labelX: replayScale(national.replay_max_milled_t),
        anchor: "end" as const,
      },
    ],
    [national, replayScale],
  );

  const activeMilestone = replayMilestones.find((m) => m.id === hoveredReplay) ?? null;

  const topTicks = [0, 200000, 400000, 600000];
  const replayTicks = [0, 400000, 800000, 1200000, 1600000];

  const BAR_Y = 74;
  const BAR_H = 42;
  const CI_Y = BAR_Y + BAR_H + 16;

  const TRACK_Y = 304;

  return (
    <div className="w-full bg-white">
      {/* Live editorial readout */}
      <div className="mb-3 flex min-h-[26px] flex-wrap items-baseline justify-between gap-2 border-b border-black/[0.08] pb-2.5 text-[12px] tabular-nums">
        <span className="font-mono-data uppercase tracking-[0.04em] text-[#525b56]">
          National Milled Rice at Risk · palay × 0.65
        </span>
        {activeMilestone ? (
          <span className="font-mono-data text-[#111814]">
            <strong>{activeMilestone.label}:</strong>{" "}
            <strong style={{ color: activeMilestone.color }}>
              {formatInt(activeMilestone.value)} t milled
            </strong>{" "}
            · <span className="text-[#525b56]">{activeMilestone.detail}</span>
          </span>
        ) : (
          <span className="font-mono-data text-[#98a09b]">
            {formatInt(national.typical_palay_t)} t palay → {formatInt(national.typical_milled_t)} t
            milled
          </span>
        )}
      </div>

      <svg
        viewBox={`0 0 ${W} ${H}`}
        className="h-auto w-full select-none"
        role="img"
        aria-label="National typical milled rice at risk of 505,158 tonnes with 80 percent confidence interval 348,612 to 661,704 tonnes decomposed into irrigated and rainfed shares, above a horizontal single-year historical replay track from 73,615 to 1,759,023 tonnes"
      >
        {/* TOP PANEL: Stacked Milled Rice Decomposition + 80% CI */}
        <g transform={`translate(${PAD_X}, 0)`}>
          <text x={0} y={24} fontSize={13} fontWeight={600} fill={INK}>
            Typical dry-season milled rice at risk
          </text>
          <text x={0} y={42} fontSize={11} fill={INK_SECONDARY} className="font-mono-data">
            {formatInt(national.typical_milled_t)} t milled ({formatInt(national.typical_palay_t)} t
            palay × 0.65 · {formatTwoDec(national.typical_loss_pct)}%)
          </text>

          <text
            x={INNER_W}
            y={24}
            textAnchor="end"
            fontSize={11}
            fontWeight={600}
            fill={INK}
            className="font-mono-data"
          >
            80% CI: {formatInt(national.typical_milled_lo80)}–{formatInt(national.typical_milled_hi80)}{" "}
            t
          </text>
          <text
            x={INNER_W}
            y={42}
            textAnchor="end"
            fontSize={10.2}
            fill={INK_MUTED}
            className="font-mono-data"
          >
            milled rice equivalent
          </text>

          {/* Subtle vertical scale hairlines */}
          {topTicks.map((t) => (
            <g key={`nt-${t}`} transform={`translate(${topScale(t)}, 0)`}>
              <line
                y1={BAR_Y - 8}
                y2={CI_Y + 12}
                stroke="rgba(17, 24, 20, 0.06)"
                strokeWidth={1}
              />
            </g>
          ))}

          {/* Irrigated stacked bar */}
          <rect
            x={0}
            y={BAR_Y}
            width={topScale(irrMilled)}
            height={BAR_H}
            rx={2}
            fill={IRRIGATED}
          />
          <text
            x={10}
            y={BAR_Y + 18}
            fontSize={11}
            fontWeight={600}
            fill="#ffffff"
          >
            Irrigated · {formatTwoDec(irrLoss)}%
          </text>
          <text
            x={10}
            y={BAR_Y + 33}
            fontSize={10.5}
            fill="rgba(255,255,255,0.9)"
            className="font-mono-data"
          >
            {formatInt(irrMilled)} t milled
          </text>

          {/* Rainfed stacked bar */}
          <rect
            x={topScale(irrMilled) + 2}
            y={BAR_Y}
            width={Math.max(2, topScale(rainMilled) - 2)}
            height={BAR_H}
            rx={2}
            fill={RAINFED}
          />
          <text
            x={topScale(irrMilled) + 12}
            y={BAR_Y + 18}
            fontSize={11}
            fontWeight={600}
            fill="#ffffff"
          >
            Rainfed · {formatTwoDec(rainLoss)}%
          </text>
          <text
            x={topScale(irrMilled) + 12}
            y={BAR_Y + 33}
            fontSize={10.5}
            fill="rgba(255,255,255,0.9)"
            className="font-mono-data"
          >
            {formatInt(rainMilled)} t milled
          </text>

          {/* 80% CI whisker directly below stacked bar */}
          <line
            x1={topScale(national.typical_milled_lo80)}
            x2={topScale(national.typical_milled_hi80)}
            y1={CI_Y}
            y2={CI_Y}
            stroke={INK}
            strokeWidth={1.6}
          />
          <line
            x1={topScale(national.typical_milled_lo80)}
            x2={topScale(national.typical_milled_lo80)}
            y1={CI_Y - 5}
            y2={CI_Y + 5}
            stroke={INK}
            strokeWidth={1.6}
          />
          <line
            x1={topScale(national.typical_milled_hi80)}
            x2={topScale(national.typical_milled_hi80)}
            y1={CI_Y - 5}
            y2={CI_Y + 5}
            stroke={INK}
            strokeWidth={1.6}
          />
          {/* Point estimate vertical drop tick */}
          <line
            x1={topScale(national.typical_milled_t)}
            x2={topScale(national.typical_milled_t)}
            y1={BAR_Y + BAR_H}
            y2={CI_Y + 5}
            stroke={RUST}
            strokeWidth={1.4}
          />
          <circle
            cx={topScale(national.typical_milled_t)}
            cy={CI_Y}
            r={3.5}
            fill={RUST}
            stroke="#ffffff"
            strokeWidth={1.2}
          />

          <text
            x={topScale(national.typical_milled_lo80) - 8}
            y={CI_Y + 3.5}
            textAnchor="end"
            fontSize={9.8}
            fill={INK_SECONDARY}
            className="font-mono-data"
          >
            80% CI: {formatInt(national.typical_milled_lo80)}
          </text>
          <text
            x={topScale(national.typical_milled_hi80) + 8}
            y={CI_Y + 3.5}
            textAnchor="start"
            fontSize={9.8}
            fill={INK_SECONDARY}
            className="font-mono-data"
          >
            {formatInt(national.typical_milled_hi80)} t
          </text>

          {/* Compact palay -> milled ecosystem breakdown footnotes */}
          <g transform={`translate(0, ${CI_Y + 26})`} fontSize={10.2} className="font-mono-data">
            <circle cx={4} cy={-3.5} r={3.5} fill={IRRIGATED} />
            <text x={13} y={0} fill={INK_SECONDARY}>
              Irrigated ({irrigated?.series ?? 69} series): {formatInt(irrPalay)} t palay →{" "}
              <tspan fill={INK} fontWeight={500}>
                {formatInt(irrMilled)} t milled
              </tspan>
            </text>

            <circle cx={4} cy={13.5} r={3.5} fill={RAINFED} />
            <text x={13} y={17} fill={INK_SECONDARY}>
              Rainfed ({rainfed?.series ?? 49} series): {formatInt(rainPalay)} t palay →{" "}
              <tspan fill={INK} fontWeight={500}>
                {formatInt(rainMilled)} t milled
              </tspan>
            </text>
          </g>
        </g>

        {/* Hairline Section Divider */}
        <line
          x1={PAD_X}
          x2={W - PAD_X}
          y1={202}
          y2={202}
          stroke={HAIRLINE}
          strokeWidth={1}
        />

        {/* BOTTOM PANEL: Single-Year Historical Replay Track */}
        <g transform={`translate(${PAD_X}, 0)`}>
          <text x={0} y={226} fontSize={13} fontWeight={600} fill={INK}>
            Single-year historical replay range (milled rice)
          </text>
          <text x={0} y={243} fontSize={10.8} fill={INK_SECONDARY}>
            Replaying all 11 analyzed El Niños shows wide year-to-year swings around the typical
            average
          </text>

          {/* Full axis background rule */}
          <rect
            x={0}
            y={TRACK_Y - 2}
            width={INNER_W}
            height={4}
            rx={2}
            fill={STONE}
          />

          {/* Historical replay span bar (min 73,615 -> max 1,759,023) */}
          <rect
            x={replayScale(national.replay_min_milled_t)}
            y={TRACK_Y - 5}
            width={Math.max(
              4,
              replayScale(national.replay_max_milled_t) -
                replayScale(national.replay_min_milled_t),
            )}
            height={10}
            rx={5}
            fill="rgba(194, 69, 45, 0.14)"
          />

          {/* Typical 80% CI overlay on the same scale to show contrast */}
          <rect
            x={replayScale(national.typical_milled_lo80)}
            y={TRACK_Y - 5}
            width={Math.max(
              4,
              replayScale(national.typical_milled_hi80) -
                replayScale(national.typical_milled_lo80),
            )}
            height={10}
            rx={2}
            fill="rgba(17, 24, 20, 0.16)"
          />

          {/* Replay scale axis ticks */}
          {replayTicks.map((t) => {
            const tx = replayScale(t);
            return (
              <g key={`rt-${t}`} transform={`translate(${tx}, ${TRACK_Y + 62})`}>
                <line y1={-6} y2={0} stroke={HAIRLINE_AXIS} />
                <text
                  y={13}
                  textAnchor={t === 0 ? "start" : "middle"}
                  fontSize={10}
                  fill={INK_MUTED}
                  className="font-mono-data"
                >
                  {t === 0 ? "0" : `${formatCompactTonnes(t)} t`}
                </text>
              </g>
            );
          })}
          <line
            x1={0}
            x2={INNER_W}
            y1={TRACK_Y + 56}
            y2={TRACK_Y + 56}
            stroke={HAIRLINE}
          />

          {/* 5 Interactive Replay Milestone Markers & Staggered Callouts */}
          {replayMilestones.map((m) => {
            const mx = replayScale(m.value);
            const isHovered = hoveredReplay === m.id;
            const isTop = m.side === "top";
            const stemY = isTop ? TRACK_Y - 20 : TRACK_Y + 20;
            const labelY1 = isTop ? TRACK_Y - 38 : TRACK_Y + 33;
            const labelY2 = isTop ? TRACK_Y - 26 : TRACK_Y + 45;

            return (
              <g
                key={m.id}
                style={{ cursor: "pointer" }}
                opacity={hoveredReplay != null && !isHovered ? 0.38 : 1}
                onPointerEnter={() => setHoveredReplay(m.id)}
                onPointerLeave={() => setHoveredReplay(null)}
              >
                {/* Invisible generous hit target */}
                <circle cx={mx} cy={TRACK_Y} r={14} fill="transparent" />

                {/* Stepped leader polyline */}
                <polyline
                  points={`${mx},${TRACK_Y + (isTop ? -6 : 6)} ${mx},${stemY} ${m.labelX},${stemY}`}
                  fill="none"
                  stroke={m.color}
                  strokeWidth={isHovered || m.id === "typical" ? 1.4 : 1}
                  opacity={0.75}
                />

                {/* Marker dot/tick on track */}
                {m.id === "typical" ? (
                  <circle
                    cx={mx}
                    cy={TRACK_Y}
                    r={isHovered ? 6.2 : 5.2}
                    fill={RUST}
                    stroke="#ffffff"
                    strokeWidth={1.6}
                  />
                ) : (
                  <circle
                    cx={mx}
                    cy={TRACK_Y}
                    r={isHovered ? 5.2 : 4.2}
                    fill={m.id === "max" ? RUST : "#ffffff"}
                    stroke={m.color}
                    strokeWidth={1.8}
                  />
                )}

                {/* Label + exact milled tonnes */}
                <text
                  x={m.labelX}
                  y={labelY1}
                  textAnchor={m.anchor}
                  fontSize={10.2}
                  fontWeight={m.id === "typical" || m.id === "max" || isHovered ? 600 : 500}
                  fill={m.id === "typical" || m.id === "max" ? RUST : INK}
                >
                  {m.label}
                </text>
                <text
                  x={m.labelX}
                  y={labelY2}
                  textAnchor={m.anchor}
                  fontSize={9.8}
                  fill={m.id === "typical" ? RUST : INK_SECONDARY}
                  className="font-mono-data"
                >
                  {formatInt(m.value)} t
                </text>
              </g>
            );
          })}

          {/* Subtle bottom caption */}
          <text
            x={INNER_W}
            y={394}
            textAnchor="end"
            fontSize={9.8}
            fill={INK_MUTED}
            className="font-mono-data"
          >
            Hover any milestone · Dark band = typical 80% CI · All values milled rice
          </text>
        </g>
      </svg>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Main StoryStage Export                                              */
/* ------------------------------------------------------------------ */

export function StoryStage({ beat, story, summary }: StoryStageProps) {
  const reduceMotion = useReducedMotion();
  const clampedBeat = Math.max(0, Math.min(5, Math.round(beat)));

  const transition = reduceMotion
    ? { duration: 0.01 }
    : { type: "spring" as const, bounce: 0, duration: 0.4 };

  return (
    <div className="w-full bg-white text-[#111814] tabular-nums">
      <AnimatePresence mode="wait">
        <motion.div
          key={clampedBeat}
          initial={reduceMotion ? false : { opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          exit={reduceMotion ? { opacity: 0 } : { opacity: 0, y: -8 }}
          transition={transition}
          className="w-full"
        >
          {clampedBeat === 0 && <BeatHarvestClock items={story.harvest_clock} />}
          {clampedBeat === 1 && (
            <BeatOniTimeline seasons={story.oni_seasons} events={story.events} />
          )}
          {clampedBeat === 2 && (
            <BeatEventShield
              shield={story.event_shield}
              areaYield={story.event_area_yield}
            />
          )}
          {clampedBeat === 3 && (
            <BeatModelHonesty
              predActual={story.pred_actual_2324}
              partialPooling={story.partial_pooling}
            />
          )}
          {clampedBeat === 4 && <BeatVhiRegion items={story.vhi_region} />}
          {clampedBeat === 5 && <BeatNationalRange national={summary.national} />}
        </motion.div>
      </AnimatePresence>
    </div>
  );
}
