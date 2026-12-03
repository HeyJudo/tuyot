import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { ArrowLeft, WarningCircle, X } from "@phosphor-icons/react";
import type { OniScenarioKey, ProvinceEcosystemDetail, ProvinceRecord, ScenariosData } from "../../data/types";
import { formatInt, formatPct, regionLabel } from "../../charts/PhilippinesMap";
import { ProvinceTimeline } from "../../charts/ProvinceTimeline";
import { whatIfLine } from "../../lib/explorer";

export interface ProvinceCardProps {
  province: ProvinceRecord;
  scenario: OniScenarioKey;
  scenarios: ScenariosData;
  natIrrPct: number;
  natRainPct: number;
  onClose: () => void;
  onBackToHelp: (() => void) | null;
}

export function ProvinceCard({
  province: p,
  scenario,
  scenarios,
  natIrrPct,
  natRainPct,
  onClose,
  onBackToHelp,
}: ProvinceCardProps) {
  const reduceMotion = useReducedMotion();
  const whatIf = whatIfLine(p, scenario, scenarios);
  const gain = p.typical_gain;
  const mainRank = p.ranks.main;
  const standing = p.firm_core
    ? `Firm core #${p.firm_core_order}`
    : mainRank != null && mainRank >= 8 && mainRank <= 14
      ? "Close margin"
      : mainRank != null
        ? `Main rank ${mainRank} of 69`
        : "Unranked";
  const poverty = p.poverty_pct != null ? `${formatPct(p.poverty_pct)}%` : "not reported";

  return (
    <div className="space-y-8">
      <div className="flex items-start justify-between gap-4">
        <div>
          {onBackToHelp && (
            <button
              type="button"
              onClick={onBackToHelp}
              className="pressable mb-4 inline-flex items-center gap-1.5 text-[13px] text-[#525b56] hover:text-[#111814]"
            >
              <ArrowLeft size={14} /> Back to priorities
            </button>
          )}
          <h3 className="type-headline">{p.province}</h3>
          <p className="type-label mt-2">{regionLabel(p.region)}</p>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close province"
          className="pressable rounded-full p-2 text-[#525b56] hover:bg-black/[0.04] hover:text-[#111814]"
        >
          <X size={18} />
        </button>
      </div>

      {!p.ranked ? (
        <div className="space-y-3">
          <p className="type-number text-[2.5rem] text-[#b07418]">Unranked</p>
          <p className="type-body max-w-[42ch]">
            {p.unranked_reason ?? "Dry-season palay too small to estimate a typical El Niño loss. Unranked does not mean safe."}
          </p>
        </div>
      ) : gain ? (
        <div className="space-y-2">
          <p className="type-number text-[2.5rem] text-[#3b7a6c]">Typically gains</p>
          <p className="type-body">
            +{formatInt(Math.abs(p.milled_risk_t ?? 0))} t milled · +{formatInt(Math.abs(p.palay_risk_t ?? 0))} t palay
            in a typical El Niño.
          </p>
        </div>
      ) : (
        <div className="space-y-2">
          <p className="type-number text-[clamp(2.5rem,4vw,3.5rem)] text-[#c2452d]">
            {formatInt(p.milled_risk_t ?? 0)} t
          </p>
          <p className="text-[15px] text-[#111814]">milled rice at risk in a typical El Niño</p>
          <p className="type-label">
            {formatInt(p.palay_risk_t ?? 0)} t palay · {formatPct(p.loss_pct ?? 0)}% typical loss
          </p>
        </div>
      )}

      <AnimatePresence initial={false}>
        {whatIf && (
          <motion.div
            key={scenario}
            initial={reduceMotion ? false : { opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: "auto" }}
            exit={{ opacity: 0, height: 0 }}
            transition={{ type: "spring", bounce: 0, duration: 0.35 }}
            className="overflow-hidden"
          >
            <div className="border-l-2 border-[#b07418] pl-4">
              <p className="type-label flex items-center gap-2 text-[#7a4e0d]">
                {whatIf.label}
                {whatIf.extrapolation && (
                  <span className="rounded-full bg-[#b07418]/12 px-2 py-0.5 text-[11px]">Extrapolation</span>
                )}
              </p>
              <p className="mt-1 text-[15px] text-[#111814]">
                {formatInt(whatIf.milled_t)} t milled · {formatInt(whatIf.palay_t)} t palay ·{" "}
                {formatPct(whatIf.loss_pct)}%
              </p>
              <p className="mt-2 flex items-start gap-2 text-[12.5px] leading-relaxed text-[#7a4e0d]">
                <WarningCircle size={15} className="mt-0.5 shrink-0" />
                {scenarios.disclaimer}
              </p>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {p.ranked && (
        <EcosystemCIBars
          irrigated={p.ecosystems.irrigated}
          rainfed={p.ecosystems.rainfed}
          natIrrPct={natIrrPct}
          natRainPct={natRainPct}
        />
      )}

      <ProvinceTimeline province={p} />

      <p className="type-label border-t border-black/[0.08] pt-4">
        <span className={p.firm_core ? "text-[#54278f]" : "text-[#111814]"}>{standing}</span> · 2023 poverty{" "}
        {poverty}
      </p>
    </div>
  );
}

function EcosystemCIBars({
  irrigated,
  rainfed,
  natIrrPct,
  natRainPct,
}: {
  irrigated: ProvinceEcosystemDetail | null;
  rainfed: ProvinceEcosystemDetail | null;
  natIrrPct: number;
  natRainPct: number;
}) {
  const minVal = -60;
  const maxVal = 20;
  const toPct = (v: number) =>
    `${Math.max(0, Math.min(100, ((v - minVal) / (maxVal - minVal)) * 100))}%`;
  const zeroLeft = toPct(0);

  const rows: Array<{
    label: string;
    detail: ProvinceEcosystemDetail | null;
    color: string;
    natRef: number;
  }> = [
    { label: "Irrigated", detail: irrigated, color: "#2474a6", natRef: -natIrrPct },
    { label: "Rainfed", detail: rainfed, color: "#955d34", natRef: -natRainPct },
  ];

  return (
    <div className="border-t border-black/[0.08] pt-5">
      <div className="flex items-baseline justify-between">
        <h4 className="text-[13px] font-semibold tracking-[-0.01em] text-[#111814]">
          Irrigated vs. rainfed (80% CI)
        </h4>
        <span className="font-mono-data text-[11px] text-[#98a09b]">-60% to +20% anomaly</span>
      </div>

      <div className="mt-3.5 space-y-4">
        {rows.map(({ label, detail, color, natRef }) => (
          <div key={label} className="space-y-1.5">
            <div className="flex items-baseline justify-between text-[12.5px] tabular-nums">
              <span className="inline-flex items-center gap-2 font-medium text-[#111814]">
                <span className="h-2 w-2 rounded-full" style={{ background: color }} />
                {label}
              </span>
              {detail ? (
                <span className="font-mono-data text-[12px] text-[#525b56]">
                  <strong className="font-semibold text-[#111814]">
                    {detail.typical_pct > 0 ? "+" : ""}
                    {formatPct(detail.typical_pct)}%
                  </strong>{" "}
                  <span className="text-[#98a09b]">
                    ({formatPct(detail.lo80_pct)}% to {detail.hi80_pct > 0 ? "+" : ""}
                    {formatPct(detail.hi80_pct)}%)
                  </span>
                </span>
              ) : (
                <span className="text-[12px] text-[#98a09b]">No kept dry-season series</span>
              )}
            </div>

            {detail && (
              <div className="relative h-5 w-full rounded bg-black/[0.03]">
                {/* Zero reference line */}
                <div
                  className="absolute bottom-0 top-0 w-px bg-black/[0.22]"
                  style={{ left: zeroLeft }}
                />
                {/* National mean tick */}
                <div
                  className="absolute top-0.5 h-4 w-[1.5px] opacity-40"
                  style={{ left: toPct(natRef), background: color }}
                  title={`National ${label.toLowerCase()} mean: ${natRef.toFixed(1)}%`}
                />
                {/* 80% CI interval */}
                <div
                  className="absolute top-1/2 h-[4px] -translate-y-1/2 rounded-full opacity-35"
                  style={{
                    left: toPct(Math.min(detail.lo80_pct, detail.hi80_pct)),
                    width: `calc(${toPct(Math.max(detail.lo80_pct, detail.hi80_pct))} - ${toPct(
                      Math.min(detail.lo80_pct, detail.hi80_pct),
                    )})`,
                    background: color,
                  }}
                />
                {/* Point estimate dot */}
                <div
                  className="absolute top-1/2 h-2.5 w-2.5 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-white shadow-sm"
                  style={{ left: toPct(detail.typical_pct), background: color }}
                />
              </div>
            )}
          </div>
        ))}
      </div>

      <p className="mt-3 text-[11.5px] text-[#98a09b] tabular-nums">
        Vertical line = 0% baseline · Faint ticks = national averages (-{formatPct(natIrrPct)}%
        irrigated, -{formatPct(natRainPct)}% rainfed).
      </p>
    </div>
  );
}
