import { useCallback, useMemo, useRef, useState } from "react";
import type { PointerEvent as ReactPointerEvent } from "react";
import { scaleLinear, scaleLog } from "d3-scale";
import { AnimatePresence, motion, useMotionValue, useReducedMotion } from "motion/react";
import type { OniScenarioKey, ProvinceRecord, ScenariosData } from "../data/types";
import { formatInt, formatPct, regionLabel, TIER_COLOR } from "./PhilippinesMap";

export interface PriorityQuadrantProps {
  provinces: ProvinceRecord[];
  medians: { palay_t: number; loss_pct: number };
  scenarios: ScenariosData;
  scenario: OniScenarioKey;
  hoveredSlug: string | null;
  selectedSlug: string | null;
  onHoverSlug: (slug: string | null) => void;
  onSelectSlug: (slug: string) => void;
}

const W = 640;
const H = 470;
const MARGIN = { top: 24, right: 28, bottom: 52, left: 60 };
const INNER_W = W - MARGIN.left - MARGIN.right;
const INNER_H = H - MARGIN.top - MARGIN.bottom;
const TIP_W = 240;
const TIP_H = 148;

const PRIORITY = "#54278f";
const INK = "#111814";

function povertyColor(povertyPct: number | null): string {
  if (povertyPct == null) return "#b7b9b5";
  if (povertyPct >= 32) return "#8d281b";
  if (povertyPct >= 22) return "#d0532d";
  if (povertyPct >= 12) return "#e89b5d";
  return "#c9c4bc";
}

interface PlotPoint {
  province: ProvinceRecord;
  palay: number;
  milled: number;
  lossPct: number;
  cx: number;
  cy: number;
  r: number;
  fill: string;
}

const LABEL_OFFSETS: Record<string, { dx: number; dy: number; anchor?: "start" | "end" }> = {
  iloilo: { dx: -8, dy: -8, anchor: "end" },
  "zamboanga-del-norte": { dx: 8, dy: -6, anchor: "start" },
  bohol: { dx: -8, dy: 4, anchor: "end" },
  cotabato: { dx: 8, dy: -4, anchor: "start" },
  maguindanao: { dx: 8, dy: 12, anchor: "start" },
  "zamboanga-del-sur": { dx: 8, dy: 4, anchor: "start" },
  "sultan-kudarat": { dx: -8, dy: 12, anchor: "end" },
  "nueva-ecija": { dx: -8, dy: -8, anchor: "end" },
};

export function PriorityQuadrant({
  provinces,
  medians,
  scenarios,
  scenario,
  hoveredSlug,
  selectedSlug,
  onHoverSlug,
  onSelectSlug,
}: PriorityQuadrantProps) {
  const reduceMotion = useReducedMotion();
  const wrapRef = useRef<HTMLDivElement | null>(null);
  const tipX = useMotionValue(0);
  const tipY = useMotionValue(0);
  const [tipSlug, setTipSlug] = useState<string | null>(null);

  const isWhatIf = scenario !== "typical";

  const { plotted, gainProvinces, unrankedProvinces, xScale, yScale, xTicks, yTicks } = useMemo(() => {
    const rawPositive: Array<{ province: ProvinceRecord; palay: number; milled: number; lossPct: number }> = [];
    const gains: ProvinceRecord[] = [];
    const unranked: ProvinceRecord[] = [];

    for (const p of provinces) {
      if (!p.ranked) {
        unranked.push(p);
        continue;
      }
      if (isWhatIf) {
        const slice = scenarios.by_oni[scenario]?.[p.slug];
        if (!slice || slice.palay_t <= 0 || slice.loss_pct <= 0) {
          gains.push(p);
        } else {
          rawPositive.push({
            province: p,
            palay: slice.palay_t,
            milled: slice.milled_t,
            lossPct: slice.loss_pct,
          });
        }
      } else {
        if (p.typical_gain || p.palay_risk_t == null || p.palay_risk_t <= 0 || p.loss_pct == null) {
          gains.push(p);
        } else {
          rawPositive.push({
            province: p,
            palay: p.palay_risk_t,
            milled: p.milled_risk_t ?? Math.round(p.palay_risk_t * 0.65),
            lossPct: p.loss_pct,
          });
        }
      }
    }

    const maxPalay = Math.max(120000, ...rawPositive.map((d) => d.palay)) * 1.25;
    const maxLoss = Math.max(25, ...rawPositive.map((d) => d.lossPct)) + 3;

    const xs = scaleLog().domain([20, maxPalay]).range([0, INNER_W]).clamp(true);
    const ys = scaleLinear().domain([0, Math.ceil(maxLoss / 5) * 5]).range([INNER_H, 0]);

    const pts: PlotPoint[] = rawPositive
      .map((d) => ({
        ...d,
        cx: xs(Math.max(20, d.palay)),
        cy: ys(d.lossPct),
        r: d.province.firm_core ? 6.2 : 4.6,
        fill: povertyColor(d.province.poverty_pct),
      }))
      .sort((a, b) => Number(a.province.firm_core) - Number(b.province.firm_core));

    const xTickCandidates = [50, 200, 1000, 5000, 20000, 100000, 200000].filter(
      (v) => v >= 20 && v <= maxPalay,
    );
    const yTickValues = ys.ticks(5);

    gains.sort((a, b) => (a.loss_pct ?? 0) - (b.loss_pct ?? 0));
    unranked.sort((a, b) => a.province.localeCompare(b.province));

    return {
      plotted: pts,
      gainProvinces: gains,
      unrankedProvinces: unranked,
      xScale: xs,
      yScale: ys,
      xTicks: xTickCandidates,
      yTicks: yTickValues,
    };
  }, [provinces, scenarios, scenario, isWhatIf]);

  const bySlug = useMemo(() => {
    const m = new Map<string, PlotPoint>();
    for (const p of plotted) m.set(p.province.slug, p);
    return m;
  }, [plotted]);

  const placeTip = useCallback(
    (clientX: number, clientY: number) => {
      const el = wrapRef.current;
      if (!el) return;
      const rect = el.getBoundingClientRect();
      const px = clientX - rect.left;
      const py = clientY - rect.top;
      const x = px + 14 + TIP_W > rect.width ? px - 14 - TIP_W : px + 14;
      const y = py + 14 + TIP_H > rect.height ? py - 12 - TIP_H : py + 14;
      tipX.set(Math.max(0, x));
      tipY.set(Math.max(0, y));
    },
    [tipX, tipY],
  );

  const handleDotEnter = useCallback(
    (slug: string, e: ReactPointerEvent<SVGCircleElement>) => {
      onHoverSlug(slug);
      if (e.pointerType !== "touch") {
        setTipSlug(slug);
        placeTip(e.clientX, e.clientY);
      }
    },
    [onHoverSlug, placeTip],
  );

  const handleDotMove = useCallback(
    (e: ReactPointerEvent<SVGCircleElement>) => {
      if (e.pointerType !== "touch") placeTip(e.clientX, e.clientY);
    },
    [placeTip],
  );

  const handleDotLeave = useCallback(() => {
    setTipSlug(null);
    onHoverSlug(null);
  }, [onHoverSlug]);

  const medianX = xScale(medians.palay_t);
  const medianY = yScale(medians.loss_pct);
  const tipPoint = tipSlug ? bySlug.get(tipSlug) : undefined;

  return (
    <div className="space-y-6">
      <div ref={wrapRef} className="relative w-full">
        <svg
          viewBox={`0 0 ${W} ${H}`}
          className="h-auto w-full select-none"
          role="img"
          aria-label="Priority quadrant plotting palay tonnes at risk on a log axis against typical dry-season percent loss"
        >
          <g transform={`translate(${MARGIN.left},${MARGIN.top})`}>
            {/* Top-right priority quadrant soft tint (typical view only) */}
            {!isWhatIf && (
              <rect
                x={medianX}
                y={0}
                width={Math.max(0, INNER_W - medianX)}
                height={Math.max(0, medianY)}
                fill="rgba(84, 39, 143, 0.032)"
              />
            )}

            {/* Horizontal grid lines */}
            {yTicks.map((t) => (
              <g key={`y-${t}`} transform={`translate(0,${yScale(t)})`}>
                <line x1={0} x2={INNER_W} stroke="rgba(17, 24, 20, 0.06)" strokeWidth={1} />
                <text
                  x={-10}
                  y={4}
                  textAnchor="end"
                  fontSize={11}
                  fill="#98a09b"
                  className="font-mono-data"
                >
                  {t}%
                </text>
              </g>
            ))}

            {/* Vertical grid lines */}
            {xTicks.map((t) => (
              <g key={`x-${t}`} transform={`translate(${xScale(t)},0)`}>
                <line y1={0} y2={INNER_H} stroke="rgba(17, 24, 20, 0.05)" strokeWidth={1} />
                <text
                  y={INNER_H + 18}
                  textAnchor="middle"
                  fontSize={11}
                  fill="#98a09b"
                  className="font-mono-data"
                >
                  {t >= 1000 ? `${t / 1000}k` : t}
                </text>
              </g>
            ))}

            {/* Axes baselines */}
            <line x1={0} x2={INNER_W} y1={INNER_H} y2={INNER_H} stroke="rgba(17, 24, 20, 0.14)" />
            <line x1={0} x2={0} y1={0} y2={INNER_H} stroke="rgba(17, 24, 20, 0.14)" />

            {/* Median reference lines */}
            {!isWhatIf && (
              <>
                <line
                  x1={medianX}
                  x2={medianX}
                  y1={0}
                  y2={INNER_H}
                  stroke="rgba(17, 24, 20, 0.24)"
                  strokeDasharray="3 3"
                />
                <line
                  x1={0}
                  x2={INNER_W}
                  y1={medianY}
                  y2={medianY}
                  stroke="rgba(17, 24, 20, 0.24)"
                  strokeDasharray="3 3"
                />
                <text
                  x={medianX + 6}
                  y={INNER_H - 6}
                  fontSize={10.5}
                  fill="#525b56"
                  className="font-mono-data"
                >
                  Median {formatInt(medians.palay_t)} t palay
                </text>
                <text
                  x={6}
                  y={medianY - 6}
                  fontSize={10.5}
                  fill="#525b56"
                  className="font-mono-data"
                >
                  Median {formatPct(medians.loss_pct)}%
                </text>
                <text
                  x={INNER_W - 8}
                  y={16}
                  textAnchor="end"
                  fontSize={11}
                  fontWeight={500}
                  fill={PRIORITY}
                  opacity={0.85}
                >
                  High volume · High % loss
                </text>
              </>
            )}

            {/* Axis titles */}
            <text
              x={INNER_W / 2}
              y={INNER_H + 42}
              textAnchor="middle"
              fontSize={11.5}
              fill="#525b56"
            >
              {isWhatIf
                ? `ONI ${scenario === "3" ? "3.0" : scenario} what-if palay loss (tonnes, log scale)`
                : "Typical dry-season palay at risk (tonnes, log scale)"}
            </text>
            <text
              transform={`translate(-44, ${INNER_H / 2}) rotate(-90)`}
              textAnchor="middle"
              fontSize={11.5}
              fill="#525b56"
            >
              {isWhatIf ? "What-if % loss" : "Typical loss (%)"}
            </text>

            {/* Province points */}
            {plotted.map((pt) => {
              const slug = pt.province.slug;
              const isSelected = slug === selectedSlug;
              const isHovered = slug === hoveredSlug;
              const isCore = pt.province.firm_core;
              const dimmed =
                (hoveredSlug != null && !isHovered && !isSelected) ||
                (selectedSlug != null && !isSelected && !isHovered && !isCore);

              return (
                <g key={slug}>
                  {isCore && (
                    <circle
                      cx={pt.cx}
                      cy={pt.cy}
                      r={isSelected ? 10.5 : 8.8}
                      fill="none"
                      stroke={PRIORITY}
                      strokeWidth={isSelected ? 1.8 : 1.1}
                      opacity={dimmed ? 0.35 : 0.9}
                      pointerEvents="none"
                    />
                  )}
                  <motion.circle
                    cx={pt.cx}
                    cy={pt.cy}
                    r={isSelected ? pt.r + 1.8 : isHovered ? pt.r + 1.2 : pt.r}
                    fill={pt.fill}
                    stroke={isSelected ? PRIORITY : isHovered ? INK : "#ffffff"}
                    strokeWidth={isSelected ? 2 : 1.2}
                    opacity={dimmed ? 0.38 : 0.95}
                    style={{ cursor: "pointer" }}
                    transition={
                      reduceMotion
                        ? { duration: 0.01 }
                        : { type: "spring", bounce: 0, duration: 0.35 }
                    }
                    onPointerEnter={(e) => handleDotEnter(slug, e)}
                    onPointerMove={handleDotMove}
                    onPointerLeave={handleDotLeave}
                    onClick={() => onSelectSlug(slug)}
                  />
                </g>
              );
            })}

            {/* Direct labels for 7 Firm Core + Nueva Ecija reference */}
            <g pointerEvents="none">
              {plotted.map((pt) => {
                const slug = pt.province.slug;
                const pos = LABEL_OFFSETS[slug];
                const show = Boolean(pos) || slug === selectedSlug;
                if (!show) return null;
                const offset = pos ?? { dx: 8, dy: -6, anchor: "start" as const };
                const isCore = pt.province.firm_core;

                return (
                  <text
                    key={`lbl-${slug}`}
                    x={pt.cx + offset.dx}
                    y={pt.cy + offset.dy}
                    textAnchor={offset.anchor ?? "start"}
                    fontSize={11}
                    fontWeight={isCore || slug === selectedSlug ? 600 : 400}
                    fill={isCore || slug === selectedSlug ? INK : "#525b56"}
                    stroke="#ffffff"
                    strokeWidth={3}
                    strokeLinejoin="round"
                    paintOrder="stroke"
                  >
                    {pt.province.province}
                  </text>
                );
              })}
            </g>
          </g>
        </svg>

        {/* Pointer-following tooltip */}
        <AnimatePresence>
          {tipPoint && (
            <motion.div
              key="quad-tip"
              className="pointer-events-none absolute left-0 top-0 z-20"
              style={{ x: tipX, y: tipY, width: TIP_W }}
              initial={{ opacity: 0, scale: 0.97 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.98 }}
              transition={{ duration: 0.12, ease: "easeOut" }}
            >
              <div className="rounded-[10px] border border-black/[0.08] bg-white/95 px-3.5 py-3 shadow-[0_1px_2px_rgba(17,24,20,0.06),0_12px_32px_-8px_rgba(17,24,20,0.18)] backdrop-blur-md">
                <p className="text-[14px] font-semibold leading-tight text-[#111814]">
                  {tipPoint.province.province}
                </p>
                <p className="mt-0.5 text-[12px] text-[#525b56]">
                  {regionLabel(tipPoint.province.region)}
                </p>
                <div className="mt-2.5 space-y-1 border-t border-black/[0.08] pt-2 text-[12px] tabular-nums">
                  <div className="flex justify-between gap-3">
                    <span className="text-[#98a09b]">Palay at risk</span>
                    <span className="font-medium text-[#111814]">{formatInt(tipPoint.palay)} t</span>
                  </div>
                  <div className="flex justify-between gap-3">
                    <span className="text-[#98a09b]">Milled rice</span>
                    <span className="font-medium text-[#111814]">{formatInt(tipPoint.milled)} t</span>
                  </div>
                  <div className="flex justify-between gap-3">
                    <span className="text-[#98a09b]">{isWhatIf ? "What-if loss" : "Typical loss"}</span>
                    <span className="font-medium text-[#c2452d]">{formatPct(tipPoint.lossPct)}%</span>
                  </div>
                  <div className="flex justify-between gap-3">
                    <span className="text-[#98a09b]">2023 poverty</span>
                    <span className="font-medium text-[#111814]">
                      {tipPoint.province.poverty_pct != null
                        ? `${formatPct(tipPoint.province.poverty_pct)}%`
                        : "—"}
                    </span>
                  </div>
                </div>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      {/* Poverty color legend */}
      <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 text-[11.5px] text-[#525b56] tabular-nums">
        <span className="font-medium text-[#111814]">2023 poverty:</span>
        {[
          { label: "<12%", color: "#c9c4bc" },
          { label: "12–22%", color: "#e89b5d" },
          { label: "22–32%", color: "#d0532d" },
          { label: "32%+", color: "#8d281b" },
        ].map((item) => (
          <span key={item.label} className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-full" style={{ background: item.color }} />
            {item.label}
          </span>
        ))}
        <span className="inline-flex items-center gap-1.5">
          <span
            className="h-2.5 w-2.5 rounded-full border-[1.5px] bg-white"
            style={{ borderColor: PRIORITY }}
          />
          Firm core (7)
        </span>
      </div>

      {/* Separated lower strip: Typical-gain & Unranked provinces */}
      <div className="grid grid-cols-1 gap-4 border-t border-black/[0.08] pt-4 sm:grid-cols-2">
        <div>
          <p className="text-[12px] font-medium text-[#3b7a6c]">
            Typical gain on average ({gainProvinces.length})
          </p>
          <p className="mt-0.5 text-[11.5px] text-[#525b56]">
            Excluded from the log-loss axis. Click to inspect.
          </p>
          <div className="mt-2.5 flex flex-wrap gap-1.5">
            {gainProvinces.map((p) => {
              const active = p.slug === selectedSlug;
              return (
                <button
                  key={p.slug}
                  type="button"
                  onClick={() => onSelectSlug(p.slug)}
                  onPointerEnter={() => onHoverSlug(p.slug)}
                  onPointerLeave={() => onHoverSlug(null)}
                  className={`pressable rounded-full border px-2.5 py-1 text-[12px] tabular-nums ${
                    active
                      ? "border-[#54278f] bg-[#54278f] text-white"
                      : "border-[#3b7a6c]/25 bg-[#3b7a6c]/[0.06] text-[#1f4d43] hover:border-[#3b7a6c]/50"
                  }`}
                >
                  {p.province}
                  {p.loss_pct != null && !isWhatIf && (
                    <span className="ml-1 opacity-75">+{formatPct(Math.abs(p.loss_pct))}%</span>
                  )}
                </button>
              );
            })}
          </div>
        </div>

        <div>
          <p className="text-[12px] font-medium" style={{ color: TIER_COLOR.Unranked }}>
            Unranked · below 500 t floor ({unrankedProvinces.length})
          </p>
          <p className="mt-0.5 text-[11.5px] text-[#525b56]">
            Unranked does not mean zero risk.
          </p>
          <div className="mt-2.5 flex flex-wrap gap-1.5">
            {unrankedProvinces.map((p) => {
              const active = p.slug === selectedSlug;
              return (
                <button
                  key={p.slug}
                  type="button"
                  onClick={() => onSelectSlug(p.slug)}
                  onPointerEnter={() => onHoverSlug(p.slug)}
                  onPointerLeave={() => onHoverSlug(null)}
                  className={`pressable rounded-full border px-2.5 py-1 text-[12px] ${
                    active
                      ? "border-[#54278f] bg-[#54278f] text-white"
                      : "border-black/[0.12] bg-[#fafafa] text-[#525b56] hover:border-black/[0.25] hover:text-[#111814]"
                  }`}
                >
                  {p.province}
                </button>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}
