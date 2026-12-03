import { useState } from "react";
import { motion, useReducedMotion } from "motion/react";
import { ArrowDown } from "@phosphor-icons/react";
import type { OniSeasonItem, SummaryData } from "../data/types";
import { Odometer } from "../motion/Odometer";
import { formatCompact, formatInt } from "../charts/PhilippinesMap";

export interface HeroProps {
  summary: SummaryData;
  oniSeasons: OniSeasonItem[];
}

function oniStripeColor(oni: number, year: number): string {
  if (year === 2026 && oni >= 0.5) return "#b07418";
  if (oni >= 2.0) return "#8d281b";
  if (oni >= 1.5) return "#c2452d";
  if (oni >= 1.0) return "#e27d4e";
  if (oni >= 0.5) return "#f3b58c";
  if (oni <= -1.5) return "#1f5a85";
  if (oni <= -1.0) return "#4f8bb5";
  if (oni <= -0.5) return "#a5c8de";
  return "#ecece9";
}

const NAV = [
  { id: "story", label: "Story" },
  { id: "explorer", label: "Explorer" },
  { id: "method", label: "Method" },
];

function scrollToSection(id: string) {
  document.getElementById(id)?.scrollIntoView({ behavior: "smooth", block: "start" });
}

export function Hero({ summary, oniSeasons }: HeroProps) {
  const reduceMotion = useReducedMotion();
  const [hovered, setHovered] = useState<OniSeasonItem | null>(null);
  const nat = summary.national;
  const rise = (delay: number) =>
    reduceMotion
      ? {}
      : {
          initial: { opacity: 0, y: 12 },
          animate: { opacity: 1, y: 0 },
          transition: { type: "spring" as const, bounce: 0, duration: 0.8, delay },
        };

  return (
    <section className="flex min-h-[100dvh] flex-col bg-white text-[#111814]">
      <header className="mx-auto flex h-16 w-full max-w-[1280px] items-center justify-between px-6 sm:px-10">
        <span className="text-[16px] font-semibold tracking-[-0.02em]">Tuyot</span>
        <nav aria-label="Sections" className="flex items-center gap-7 text-[14px]">
          {NAV.map((n) => (
            <button
              key={n.id}
              type="button"
              onClick={() => scrollToSection(n.id)}
              className="pressable text-[#525b56] hover:text-[#111814]"
            >
              {n.label}
            </button>
          ))}
        </nav>
      </header>

      <div className="mx-auto flex w-full max-w-[1280px] flex-1 flex-col justify-center px-6 py-16 sm:px-10">
        <motion.p className="type-display" {...rise(0)}>
          A typical El Niño puts
        </motion.p>
        <p
          className="type-number my-3 text-[clamp(3.5rem,10vw,8rem)] text-[#c2452d]"
          style={{ fontWeight: 500 }}
        >
          <Odometer value={nat.typical_milled_t} format={(n) => `${formatInt(n)} t`} />
        </p>
        <motion.p className="type-display" {...rise(0.15)}>
          of milled rice at risk.
        </motion.p>
        <motion.p className="type-label mt-8" {...rise(0.3)}>
          {formatInt(nat.typical_palay_t)} t palay · 80% range {formatCompact(nat.typical_milled_lo80)}–
          {formatCompact(nat.typical_milled_hi80)} t milled
        </motion.p>
      </div>

      <div className="mx-auto w-full max-w-[1280px] px-6 pb-10 sm:px-10">
        <div className="mb-2 flex h-4 items-center justify-between type-label text-[11.5px]">
          <span>El Niño strength, 1987–2026</span>
          {hovered && (
            <span className="text-[#111814]">
              {hovered.season} {hovered.year} · ONI {hovered.oni > 0 ? "+" : ""}
              {hovered.oni.toFixed(2)}
            </span>
          )}
        </div>
        <motion.div
          initial={reduceMotion ? false : { clipPath: "inset(0 100% 0 0)" }}
          animate={{ clipPath: "inset(0 0% 0 0)" }}
          transition={{ duration: 1.2, delay: 0.5, ease: [0.16, 1, 0.3, 1] }}
          className="flex h-8 w-full overflow-hidden rounded-[3px]"
          onMouseLeave={() => setHovered(null)}
          role="img"
          aria-label="Conventional Oceanic Niño Index stripes from 1987 through 2026"
        >
          {oniSeasons.map((s) => (
            <div
              key={`${s.year}-${s.season}`}
              onMouseEnter={() => setHovered(s)}
              className="h-full flex-1 hover:opacity-70"
              style={{ backgroundColor: oniStripeColor(s.oni, s.year) }}
            />
          ))}
        </motion.div>
        <div className="mt-1.5 flex justify-between type-label text-[10.5px] text-[#98a09b]">
          <span>1987</span>
          <span>1997–98</span>
          <span>2015–16</span>
          <span className="text-[#b07418]">2026</span>
        </div>

        <motion.button
          type="button"
          aria-label="Scroll to the story"
          onClick={() => scrollToSection("story")}
          className="pressable mx-auto mt-10 flex text-[#98a09b] hover:text-[#111814]"
          animate={reduceMotion ? undefined : { y: [0, 6, 0] }}
          transition={{ duration: 1.4, repeat: 1, delay: 1.6, ease: "easeInOut" }}
        >
          <ArrowDown size={20} />
        </motion.button>
      </div>
    </section>
  );
}
