import { useState } from "react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { CaretDown, CheckCircle, MinusCircle, Warning } from "@phosphor-icons/react";
import type { HypothesisEntry, SummaryData } from "../data/types";

export interface GuardrailsFooterProps {
  summary: SummaryData;
}

function VerdictBadge({ verdict }: { verdict: HypothesisEntry["verdict"] }) {
  if (verdict === "Supported") {
    return (
      <span className="inline-flex items-center gap-1.5 rounded-full bg-[#3b7a6c]/10 px-3 py-1 text-[12px] font-medium text-[#22574b] whitespace-nowrap">
        <CheckCircle size={14} weight="fill" className="text-[#3b7a6c]" />
        Supported
      </span>
    );
  }
  if (verdict === "Supported with caveat") {
    return (
      <span className="inline-flex items-center gap-1.5 rounded-full bg-[#b07418]/12 px-3 py-1 text-[12px] font-medium text-[#7a4e0d] whitespace-nowrap">
        <Warning size={14} weight="fill" className="text-[#b07418]" />
        Supported with caveat
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1.5 rounded-full bg-black/[0.06] px-3 py-1 text-[12px] font-medium text-[#525b56] whitespace-nowrap">
      <MinusCircle size={14} weight="fill" className="text-[#98a09b]" />
      Not supported
    </span>
  );
}

const APA_SOURCES = [
  "Philippine Statistics Authority. (2025). OpenSTAT Palay: Volume of Production, Area Harvested, and Yield by Ecosystem, Province, and Quarter (1987–2025) and 2023 Full Year Official Poverty Statistics.",
  "National Oceanic and Atmospheric Administration, Climate Prediction Center. (2026). Conventional Oceanic Niño Index (ONI, ERSSTv6, 1987–2026) and February 2026 Relative ONI (RONI) technical transition note.",
  "Funk, C., et al. (2015). The climate hazards infrared precipitation with stations (CHIRPS v2.0) — a new environmental record for monitoring extremes. Scientific Data, 2, 150066.",
  "National Mapping and Resource Information Authority & Philippine Statistics Authority. (2025). PSGC administrative boundaries dissolved to 73 consistent 1987 parent provinces.",
  "NOAA Center for Satellite Applications and Research (STAR). (2025). Vegetation Health Index (VHI) cropland-masked regional validation series.",
  "CARE Philippines. (2026). October–November 2026 PAGASA El Niño drought outlook review for Eastern Visayas, Bicol, and Caraga.",
];

export function GuardrailsFooter({ summary }: GuardrailsFooterProps) {
  const reduceMotion = useReducedMotion();
  const [openIds, setOpenIds] = useState<number[]>([]);
  const [openH, setOpenH] = useState<string | null>(null);

  const allOpen = openIds.length === summary.guardrails.length;

  const toggleOne = (id: number) => {
    setOpenIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id],
    );
  };

  const toggleAll = () => {
    setOpenIds(allOpen ? [] : summary.guardrails.map((g) => g.id));
  };

  const fold = {
    initial: reduceMotion ? false : { opacity: 0, height: 0 },
    animate: { opacity: 1, height: "auto" },
    exit: { opacity: 0, height: 0 },
    transition: { type: "spring" as const, bounce: 0, duration: 0.35 },
    className: "overflow-hidden",
  };

  return (
    <div id="method" className="bg-white">
      <section className="mx-auto max-w-[1280px] px-6 py-28 sm:px-10 lg:py-36">
        <h2 className="type-display">What the evidence says</h2>
        <p className="type-body mt-4 max-w-[52ch]">
          Four hypotheses, tested on 39 years of PSA provincial harvests.
        </p>

        <div className="mt-14 divide-y divide-black/[0.08] border-y border-black/[0.08]">
          {summary.hypotheses.map((h) => {
            const isOpen = openH === h.id;
            return (
              <div key={h.id}>
                <button
                  type="button"
                  aria-expanded={isOpen}
                  onClick={() => setOpenH(isOpen ? null : h.id)}
                  className="grid w-full grid-cols-1 gap-3 py-6 text-left sm:grid-cols-12 sm:items-baseline sm:gap-6"
                >
                  <span className="type-label sm:col-span-1">{h.id}</span>
                  <span className="text-[17px] leading-snug text-[#111814] sm:col-span-6">{h.statement}</span>
                  <span className="sm:col-span-3">
                    <VerdictBadge verdict={h.verdict} />
                  </span>
                  <span className="type-label flex items-center justify-between gap-2 sm:col-span-2 sm:justify-end">
                    {h.stat}
                    <CaretDown size={14} className={`shrink-0 transition-transform ${isOpen ? "rotate-180" : ""}`} />
                  </span>
                </button>
                <AnimatePresence initial={false}>
                  {isOpen && (
                    <motion.div {...fold}>
                      <div className="grid grid-cols-1 pb-6 sm:grid-cols-12 sm:gap-6">
                        <div className="space-y-2 sm:col-span-8 sm:col-start-2">
                          <p className="type-body">{h.meaning}</p>
                          <p className="text-[13px] text-[#525b56]">{h.detail}</p>
                        </div>
                      </div>
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>
            );
          })}
        </div>
      </section>

      <section className="mx-auto max-w-[1280px] px-6 pb-28 sm:px-10 lg:pb-36">
        <div className="flex flex-col gap-5 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <h2 className="type-headline">Seven guardrails before acting</h2>
            <p className="type-body mt-3 max-w-[52ch]">
              Long-run vulnerability, not a forecast. Read with live PAGASA and NIA advisories.
            </p>
          </div>
          <button
            type="button"
            onClick={toggleAll}
            className="pressable self-start text-[13px] text-[#111814] underline underline-offset-4 sm:self-auto"
          >
            {allOpen ? "Close all" : "Open all"}
          </button>
        </div>

        <div className="mt-10 divide-y divide-black/[0.08] border-y border-black/[0.08]">
          {summary.guardrails.map((g) => {
            const isOpen = openIds.includes(g.id);
            return (
              <div key={g.id}>
                <button
                  type="button"
                  onClick={() => toggleOne(g.id)}
                  aria-expanded={isOpen}
                  className="flex w-full items-center justify-between gap-6 py-5 text-left"
                >
                  <span className="flex items-baseline gap-5">
                    <span className="type-label">{String(g.id).padStart(2, "0")}</span>
                    <span className="text-[16px] text-[#111814]">{g.title}</span>
                  </span>
                  <CaretDown size={14} className={`shrink-0 transition-transform ${isOpen ? "rotate-180" : ""}`} />
                </button>
                <AnimatePresence initial={false}>
                  {isOpen && (
                    <motion.div {...fold}>
                      <p className="type-body max-w-[68ch] pb-6 pl-10">{g.body}</p>
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>
            );
          })}
        </div>
      </section>

      <footer className="border-t border-black/[0.08]">
        <div className="mx-auto grid max-w-[1280px] grid-cols-1 gap-10 px-6 py-16 sm:px-10 lg:grid-cols-12">
          <div className="lg:col-span-4">
            <p className="text-[16px] font-semibold tracking-[-0.02em]">Tuyot</p>
            <p className="mt-2 text-[13px] leading-relaxed text-[#525b56]">
              El Niño and Philippine rice, 1987–2025. All figures exported from R. Palay is PSA unmilled
              rice. Milled rice = palay × 0.65. Conventional ONI (ERSSTv6).
            </p>
          </div>
          <ul className="space-y-2 text-[13px] leading-relaxed text-[#98a09b] lg:col-span-8">
            {APA_SOURCES.map((src) => (
              <li key={src}>{src}</li>
            ))}
          </ul>
        </div>
      </footer>
    </div>
  );
}
