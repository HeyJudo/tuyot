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
  const [openIds, setOpenIds] = useState<number[]>([1]);

  const allOpen = openIds.length === summary.guardrails.length;

  const toggleOne = (id: number) => {
    setOpenIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id],
    );
  };

  const toggleAll = () => {
    setOpenIds(allOpen ? [] : summary.guardrails.map((g) => g.id));
  };

  return (
    <div id="guardrails" className="border-t border-black/[0.08] bg-white">
      {/* Act 3A: Four Hypotheses */}
      <section className="mx-auto max-w-[1360px] px-6 py-24 sm:px-10 lg:px-12 lg:py-32">
        <div className="max-w-2xl">
          <h2 className="text-3xl font-semibold tracking-[-0.03em] text-[#111814] sm:text-4xl lg:text-[2.5rem] lg:leading-[1.1]">
            What the four hypotheses show
          </h2>
          <p className="mt-4 max-w-[65ch] text-[15.5px] leading-relaxed text-[#525b56]">
            Every claim is tested across 39 years of PSA provincial harvests using paired tests,
            year-block permutations, and hierarchical mixed models.
          </p>
        </div>

        <div className="mt-12 divide-y divide-black/[0.08] border-y border-black/[0.08]">
          {summary.hypotheses.map((h) => (
            <div
              key={h.id}
              className="grid grid-cols-1 gap-5 py-7 lg:grid-cols-12 lg:items-start lg:gap-8"
            >
              <div className="flex items-center justify-between gap-3 lg:col-span-2 lg:flex-col lg:items-start">
                <span className="font-mono-data text-[13px] font-medium text-[#525b56]">
                  {h.id}
                </span>
                <VerdictBadge verdict={h.verdict} />
              </div>

              <div className="lg:col-span-6">
                <p className="text-[17px] font-medium leading-snug tracking-[-0.01em] text-[#111814]">
                  {h.statement}
                </p>
                <p className="mt-2 max-w-[62ch] text-[14.5px] leading-relaxed text-[#525b56]">
                  {h.meaning}
                </p>
              </div>

              <div className="lg:col-span-4 lg:text-right">
                <p className="font-mono-data text-[20px] font-semibold tracking-[-0.02em] text-[#111814] tabular-nums">
                  {h.stat}
                </p>
                <p className="mt-1.5 text-[12.5px] leading-relaxed text-[#525b56]">
                  {h.detail}
                </p>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Act 3B: Seven Mandatory Guardrails */}
      <section className="mx-auto max-w-[1360px] border-t border-black/[0.08] px-6 py-24 sm:px-10 lg:px-12 lg:py-28">
        <div className="flex flex-col gap-5 sm:flex-row sm:items-end sm:justify-between">
          <div className="max-w-2xl">
            <h2 className="text-3xl font-semibold tracking-[-0.03em] text-[#111814] sm:text-4xl lg:text-[2.5rem] lg:leading-[1.1]">
              Seven guardrails before acting
            </h2>
            <p className="mt-4 max-w-[65ch] text-[15.5px] leading-relaxed text-[#525b56]">
              Long-run vulnerability baselines guide pre-positioning, but they are not a deterministic
              2027 forecast. Read these limits alongside live PAGASA and NIA advisories.
            </p>
          </div>

          <button
            type="button"
            onClick={toggleAll}
            className="pressable self-start rounded-full border border-black/[0.14] px-4 py-2 text-[13px] font-medium text-[#111814] hover:border-[#111814] sm:self-auto"
          >
            {allOpen ? "Collapse all" : "Expand all seven"}
          </button>
        </div>

        <div className="mt-12 divide-y divide-black/[0.08] border-y border-black/[0.08]">
          {summary.guardrails.map((g) => {
            const isOpen = openIds.includes(g.id);
            const panelId = `guardrail-panel-${g.id}`;
            return (
              <div key={g.id}>
                <button
                  type="button"
                  onClick={() => toggleOne(g.id)}
                  aria-expanded={isOpen}
                  aria-controls={panelId}
                  className="group flex w-full items-center justify-between gap-6 py-5 text-left"
                >
                  <span className="flex items-baseline gap-4 sm:gap-6">
                    <span className="font-mono-data text-[12.5px] text-[#98a09b] tabular-nums">
                      {String(g.id).padStart(2, "0")}
                    </span>
                    <span className="text-[16px] font-medium tracking-[-0.01em] text-[#111814] group-hover:text-[#c2452d] sm:text-[17px]">
                      {g.title}
                    </span>
                  </span>

                  <CaretDown
                    size={16}
                    className={`shrink-0 text-[#525b56] transition-transform duration-200 ${
                      isOpen ? "rotate-180 text-[#111814]" : ""
                    }`}
                  />
                </button>

                <AnimatePresence initial={false}>
                  {isOpen && (
                    <motion.div
                      id={panelId}
                      initial={reduceMotion ? false : { opacity: 0, height: 0 }}
                      animate={{ opacity: 1, height: "auto" }}
                      exit={reduceMotion ? { opacity: 0 } : { opacity: 0, height: 0 }}
                      transition={{ type: "spring", bounce: 0, duration: 0.28 }}
                      className="overflow-hidden"
                    >
                      <p className="max-w-[68ch] pb-6 pl-9 text-[14.5px] leading-relaxed text-[#525b56] sm:pl-11">
                        {g.body}
                      </p>
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>
            );
          })}
        </div>
      </section>

      {/* Colophon & APA Data Sources Footer */}
      <footer className="border-t border-black/[0.08] bg-white">
        <div className="mx-auto grid max-w-[1360px] grid-cols-1 gap-12 px-6 py-16 sm:px-10 lg:grid-cols-12 lg:px-12 lg:py-20">
          <div className="lg:col-span-5">
            <p className="text-[22px] font-semibold tracking-[-0.03em] text-[#111814]">Tuyot</p>
            <p className="mt-2 max-w-sm text-[13.5px] leading-relaxed text-[#525b56]">
              El Niño and Philippine Rice (1987–2025). Introduction to Data Science final project.
            </p>
            <p className="mt-5 max-w-sm text-[12.5px] leading-relaxed text-[#525b56]">
              All figures are exported directly from R into static JSON and GeoJSON; this site
              performs zero client-side modeling. Rice weights state palay (PSA unmilled) or milled
              rice (palay × 0.65). All ONI figures use conventional ONI (ERSSTv6).
            </p>
          </div>

          <div className="lg:col-span-7">
            <h3 className="text-[13px] font-semibold tracking-[-0.01em] text-[#111814]">
              Data sources
            </h3>
            <ul className="mt-4 space-y-2.5 text-[12.5px] leading-relaxed text-[#525b56]">
              {APA_SOURCES.map((src) => (
                <li key={src}>{src}</li>
              ))}
            </ul>
          </div>
        </div>
      </footer>
    </div>
  );
}
