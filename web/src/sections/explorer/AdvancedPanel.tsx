import { useMemo, useState } from "react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { CaretDown, ChartScatter, MapTrifold, SlidersHorizontal, WarningCircle } from "@phosphor-icons/react";
import type { OniScenarioKey, ProvinceRecord, RankingLens, ScenariosData, SummaryData } from "../../data/types";
import { formatInt, formatPct } from "../../charts/PhilippinesMap";

export type ViewMode = "map" | "quadrant";

const LENS_OPTIONS: Array<{ id: RankingLens; label: string; hint: string }> = [
  { id: "main", label: "Composite", hint: "Equal weight: tonnes at risk, % loss, and 2023 poverty" },
  { id: "tonnes", label: "Tonnes at risk", hint: "Dry-season palay volume exposed (omits poverty)" },
  { id: "loss_pct", label: "% loss", hint: "Typical percentage crop hit (omits poverty)" },
  { id: "tonnes_x_poverty", label: "Tonnes × poverty", hint: "Exposed volume weighted by 2023 poverty rate" },
  { id: "actual_2324", label: "2023–24 replay", hint: "Single-event actual harvest loss in 2023–24" },
];

const ONI_OPTIONS: Array<{ id: OniScenarioKey; label: string }> = [
  { id: "typical", label: "Typical" },
  { id: "2.4", label: "ONI 2.4" },
  { id: "2.6", label: "ONI 2.6" },
  { id: "3", label: "ONI 3.0" },
];

export interface AdvancedPanelProps {
  summary: SummaryData;
  provinces: ProvinceRecord[];
  scenarios: ScenariosData;
  lens: RankingLens;
  onLens: (l: RankingLens) => void;
  view: ViewMode;
  onView: (v: ViewMode) => void;
  scenario: OniScenarioKey;
  onScenario: (s: OniScenarioKey) => void;
  onPick: (slug: string) => void;
}

function Pill({ active, onClick, children }: { active: boolean; onClick: () => void; children: React.ReactNode }) {
  return (
    <button
      type="button"
      aria-pressed={active}
      onClick={onClick}
      className={`pressable inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-[13px] ${
        active ? "bg-[#111814] text-white" : "text-[#525b56] hover:bg-black/[0.04] hover:text-[#111814]"
      }`}
    >
      {children}
    </button>
  );
}

export function AdvancedPanel(props: AdvancedPanelProps) {
  const { summary, provinces, scenarios, lens, onLens, view, onView, scenario, onScenario, onPick } = props;
  const reduceMotion = useReducedMotion();
  const [open, setOpen] = useState(false);
  const [showAll, setShowAll] = useState(false);
  const isWhatIf = scenario !== "typical";

  const ranked = useMemo(
    () =>
      provinces
        .filter((p) => p.ranks[lens] != null)
        .sort((a, b) => (a.ranks[lens] as number) - (b.ranks[lens] as number)),
    [provinces, lens],
  );
  const rows = showAll ? ranked : ranked.slice(0, 14);
  const nat = isWhatIf ? scenarios.national.find((s) => String(s.oni) === scenario) : undefined;
  const natRow = nat
    ? { palay: nat.palay_t, milled: nat.milled_t, people: nat.people_eaten }
    : {
        palay: summary.national.typical_palay_t,
        milled: summary.national.typical_milled_t,
        people: summary.national.people_eaten,
      };

  return (
    <div className="border-t border-black/[0.08] pt-6">
      <button
        type="button"
        aria-expanded={open}
        onClick={() => setOpen((o) => !o)}
        className="pressable flex w-full items-center justify-between text-left text-[14px] text-[#111814]"
      >
        <span className="inline-flex items-center gap-2">
          <SlidersHorizontal size={16} /> More ways to look
          {isWhatIf && <span className="type-label text-[#b07418]">· what-if on</span>}
        </span>
        <CaretDown size={16} className={`transition-transform duration-200 ${open ? "rotate-180" : ""}`} />
      </button>

      {/* Always on screen while a what-if colours the map, panel open or not. */}
      {isWhatIf && (
        <p className="mt-3 flex items-start gap-2 text-[12.5px] leading-relaxed text-[#7a4e0d]">
          <WarningCircle size={15} className="mt-0.5 shrink-0 text-[#b07418]" />
          {scenarios.disclaimer}
        </p>
      )}

      <AnimatePresence initial={false}>
        {open && (
          <motion.div
            initial={reduceMotion ? false : { opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: "auto" }}
            exit={{ opacity: 0, height: 0 }}
            transition={{ type: "spring", bounce: 0, duration: 0.4 }}
            className="overflow-hidden"
          >
            <div className="space-y-8 pt-6">
              <div>
                <p className="type-label mb-2">Rank by</p>
                <div className="flex flex-wrap gap-1">
                  {LENS_OPTIONS.map((o) => (
                    <Pill key={o.id} active={lens === o.id} onClick={() => onLens(o.id)}>
                      {o.label}
                    </Pill>
                  ))}
                </div>
                <p className="mt-2 text-[13px] text-[#525b56]">
                  {LENS_OPTIONS.find((o) => o.id === lens)?.hint}.
                </p>
              </div>

              <div>
                <p className="type-label mb-2">View</p>
                <div className="flex gap-1">
                  <Pill active={view === "map"} onClick={() => onView("map")}>
                    <MapTrifold size={15} /> Map
                  </Pill>
                  <Pill active={view === "quadrant"} onClick={() => onView("quadrant")}>
                    <ChartScatter size={15} /> Priority quadrant
                  </Pill>
                </div>
              </div>

              <div>
                <p className="type-label mb-2">Stronger El Niño what-if (unvalidated)</p>
                <div className="flex flex-wrap gap-1">
                  {ONI_OPTIONS.map((o) => (
                    <Pill key={o.id} active={scenario === o.id} onClick={() => onScenario(o.id)}>
                      {o.label}
                      {o.id === "3" && <span className="text-[11px] opacity-70">· extrapolation</span>}
                    </Pill>
                  ))}
                </div>
              </div>

              <div>
                <p className="type-label mb-3">
                  National, {isWhatIf ? `ONI ${scenario === "3" ? "3.0" : scenario} what-if` : "typical El Niño"}
                </p>
                <div className="grid grid-cols-3 gap-4">
                  {[
                    { v: `${formatInt(natRow.milled)} t`, l: "milled rice" },
                    { v: `${formatInt(natRow.palay)} t`, l: "palay" },
                    { v: `${(natRow.people / 1e6).toFixed(2)}M`, l: "people's yearly rice" },
                  ].map((m) => (
                    <div key={m.l}>
                      <p className="type-number text-[18px] text-[#111814]">{m.v}</p>
                      <p className="mt-1 text-[12px] text-[#525b56]">{m.l}</p>
                    </div>
                  ))}
                </div>
              </div>

              <div>
                <p className="type-label mb-2">Ranked list · milled rice · % loss</p>
                <ol className="divide-y divide-black/[0.06]">
                  {rows.map((p) => {
                    const slice = isWhatIf ? scenarios.by_oni[scenario]?.[p.slug] : undefined;
                    const milled =
                      lens === "actual_2324" ? p.actual_2324?.milled_loss_t ?? 0 : slice ? slice.milled_t : p.milled_risk_t ?? 0;
                    const pct =
                      lens === "actual_2324" ? p.actual_2324?.loss_pct ?? 0 : slice ? slice.loss_pct : p.loss_pct ?? 0;
                    return (
                      <li key={p.slug}>
                        <button
                          type="button"
                          onClick={() => onPick(p.slug)}
                          className="pressable flex w-full items-center justify-between gap-3 py-2 text-left text-[13.5px] hover:text-[#54278f]"
                        >
                          <span className="flex items-center gap-3">
                            <span className="w-6 font-mono-data text-[12px] text-[#98a09b]">
                              {String(p.ranks[lens]).padStart(2, "0")}
                            </span>
                            {p.province}
                          </span>
                          <span className="font-mono-data text-[12px] text-[#525b56]">
                            {formatInt(Math.abs(milled))} t · {pct < 0 ? "+" : "-"}
                            {formatPct(Math.abs(pct))}%
                          </span>
                        </button>
                      </li>
                    );
                  })}
                </ol>
                {ranked.length > 14 && (
                  <button
                    type="button"
                    onClick={() => setShowAll((s) => !s)}
                    className="pressable mt-3 text-[13px] text-[#111814] underline underline-offset-4"
                  >
                    {showAll ? "Show first 14" : `Show all ${ranked.length}`}
                  </button>
                )}
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
