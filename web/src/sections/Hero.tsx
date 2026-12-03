import { useEffect, useMemo, useRef, useState } from "react";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { motion, useReducedMotion } from "motion/react";
import { ArrowDown, ArrowRight } from "@phosphor-icons/react";
import type { OniSeasonItem, SummaryData } from "../data/types";
import { AnimatedStat } from "../motion/AnimatedStat";

gsap.registerPlugin(ScrollTrigger);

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

export function Hero({ summary, oniSeasons }: HeroProps) {
  const reduceMotion = useReducedMotion();
  const heroRef = useRef<HTMLElement | null>(null);
  const parallaxRef = useRef<HTMLDivElement | null>(null);
  const [hoveredSeason, setHoveredSeason] = useState<OniSeasonItem | null>(null);

  const latestSeason = useMemo(
    () => oniSeasons[oniSeasons.length - 1] ?? null,
    [oniSeasons],
  );

  useEffect(() => {
    const heroEl = heroRef.current;
    const parallaxEl = parallaxRef.current;
    if (!heroEl || !parallaxEl) return;

    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const coarse = window.matchMedia("(pointer: coarse)").matches;
    if (reduced || coarse) return;

    const ctx = gsap.context(() => {
      gsap.to(parallaxEl, {
        y: -28,
        ease: "none",
        scrollTrigger: {
          trigger: heroEl,
          start: "top top",
          end: "bottom top",
          scrub: true,
        },
      });
    }, heroEl);

    return () => ctx.revert();
  }, []);

  const scrollToSection = (id: string) => {
    const el = document.getElementById(id);
    if (el) el.scrollIntoView({ behavior: "smooth", block: "start" });
  };

  const activeStripe = hoveredSeason ?? latestSeason;
  const nat = summary.national;

  return (
    <section
      ref={heroRef}
      className="flex min-h-[100dvh] flex-col justify-between bg-white text-[#111814]"
    >
      {/* Single-line minimalist header (64px) */}
      <header className="mx-auto flex h-16 w-full max-w-[1360px] items-center justify-between px-6 sm:px-10 lg:px-12">
        <div className="flex items-baseline gap-3">
          <span className="text-[16px] font-semibold tracking-[-0.02em] text-[#111814]">Tuyot</span>
          <span className="hidden font-mono-data text-[11.5px] text-[#525b56] sm:inline">
            El Niño & Philippine Rice · 1987–2025
          </span>
        </div>

        <nav aria-label="Primary sections" className="flex items-center gap-6 text-[13.5px]">
          <button
            type="button"
            onClick={() => scrollToSection("story")}
            className="pressable text-[#525b56] hover:text-[#111814]"
          >
            Evidence
          </button>
          <button
            type="button"
            onClick={() => scrollToSection("explorer")}
            className="pressable text-[#525b56] hover:text-[#111814]"
          >
            73-Province Atlas
          </button>
          <button
            type="button"
            onClick={() => scrollToSection("guardrails")}
            className="pressable hidden text-[#525b56] hover:text-[#111814] sm:inline"
          >
            Guardrails
          </button>
        </nav>
      </header>

      {/* Main Hero Canvas */}
      <div className="mx-auto w-full max-w-[1360px] px-6 pb-10 pt-8 sm:px-10 lg:px-12 lg:pb-14 lg:pt-12">
        <div className="grid grid-cols-1 gap-10 lg:grid-cols-12 lg:items-end">
          {/* Left: Oversized Title + Core Question + CTAs */}
          <motion.div
            className="lg:col-span-8"
            initial={reduceMotion ? false : { opacity: 0, y: 14 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.65, ease: [0.16, 1, 0.3, 1] }}
          >
            <h1 className="text-[clamp(4rem,11.5vw,7.5rem)] font-semibold leading-[0.94] tracking-[-0.045em] text-[#111814]">
              Tuyot
            </h1>
            <p className="mt-5 max-w-[22ch] text-[clamp(1.75rem,3.6vw,2.9rem)] font-medium leading-[1.12] tracking-[-0.03em] text-[#111814]">
              Where should rice aid go{" "}
              <span className="font-serif-accent inline-block pb-1 text-[#c2452d]">first</span>{" "}
              when El Niño hits?
            </p>
            <p className="mt-4 max-w-[54ch] text-[15.5px] leading-relaxed text-[#525b56]">
              Thirty-nine years of PSA provincial harvests identify a 6–7 province firm core for
              2026–27 pre-positioning.
            </p>

            <div className="mt-7 flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={() => scrollToSection("explorer")}
                className="pressable inline-flex items-center gap-2 whitespace-nowrap rounded-full bg-[#111814] px-5 py-2.5 text-[14px] font-medium text-white hover:bg-[#223029]"
              >
                <span>Explore 73 provinces</span>
                <ArrowRight size={15} />
              </button>
              <button
                type="button"
                onClick={() => scrollToSection("story")}
                className="pressable inline-flex items-center gap-2 whitespace-nowrap rounded-full border border-black/[0.15] bg-white px-5 py-2.5 text-[14px] font-medium text-[#111814] hover:border-[#111814]"
              >
                <span>Read the evidence</span>
                <ArrowDown size={15} />
              </button>
            </div>
          </motion.div>

          {/* Right: Parallax Scope Ledger */}
          <div ref={parallaxRef} className="lg:col-span-4 lg:pb-1">
            <dl className="divide-y divide-black/[0.08] border-y border-black/[0.08] font-mono-data text-[12px] tabular-nums">
              {[
                { k: "Coverage", v: "73 parent provinces" },
                { k: "Harvest record", v: "39 years (1987–2025)" },
                { k: "Modeled events", v: "11 analyzed El Niños" },
                { k: "Climate index", v: "Conventional ONI (ERSSTv6)" },
              ].map((item) => (
                <div key={item.k} className="flex items-center justify-between gap-4 py-2.5">
                  <dt className="text-[#525b56]">{item.k}</dt>
                  <dd className="font-medium text-[#111814]">{item.v}</dd>
                </div>
              ))}
            </dl>
          </div>
        </div>

        {/* Full-Width Interactive ONI Climate Stripe Ribbon (1987–2026) */}
        <div className="mt-10 lg:mt-12">
          <div className="mb-2 flex flex-wrap items-center justify-between gap-2 font-mono-data text-[11.5px] tabular-nums">
            <span className="text-[#525b56]">
              Conventional ONI stripe · 1987 to ASO 2026 (amber = 2026 build-up)
            </span>
            {activeStripe && (
              <span className="font-medium text-[#111814]">
                {activeStripe.season} {activeStripe.year} · ONI{" "}
                <span
                  className={
                    activeStripe.year === 2026 && activeStripe.oni >= 0.5
                      ? "text-[#b07418]"
                      : activeStripe.oni >= 0.5
                        ? "text-[#c2452d]"
                        : activeStripe.oni <= -0.5
                          ? "text-[#2474a6]"
                          : "text-[#525b56]"
                  }
                >
                  {activeStripe.oni > 0 ? "+" : ""}
                  {activeStripe.oni.toFixed(2)}°C
                </span>
              </span>
            )}
          </div>

          <motion.div
            initial={reduceMotion ? false : { clipPath: "inset(0 100% 0 0)" }}
            animate={{ clipPath: "inset(0 0% 0 0)" }}
            transition={{ duration: 0.95, delay: 0.15, ease: [0.16, 1, 0.3, 1] }}
            className="flex h-7 w-full overflow-hidden rounded-[4px] bg-[#ecece9]"
            onMouseLeave={() => setHoveredSeason(null)}
            role="img"
            aria-label="Conventional Oceanic Niño Index climate stripes from 1987 through ASO 2026"
          >
            {oniSeasons.map((s) => (
              <div
                key={`${s.year}-${s.season}`}
                onMouseEnter={() => setHoveredSeason(s)}
                className="h-full flex-1 transition-opacity duration-75 hover:opacity-80"
                style={{ backgroundColor: oniStripeColor(s.oni, s.year) }}
              />
            ))}
          </motion.div>

          <div className="mt-1.5 flex justify-between font-mono-data text-[10.5px] text-[#98a09b] tabular-nums">
            <span>1987</span>
            <span>1997–98</span>
            <span>2009–10</span>
            <span>2015–16</span>
            <span className="font-medium text-[#b07418]">2026</span>
          </div>
        </div>

        {/* 4-Column Animated KPI Strip */}
        <div className="mt-10 grid grid-cols-2 gap-x-8 gap-y-7 border-t border-black/[0.08] pt-8 lg:mt-12 lg:grid-cols-4">
          <div>
            <p className="text-[clamp(1.75rem,3vw,2.5rem)] font-semibold leading-none tracking-[-0.03em] text-[#111814]">
              <AnimatedStat value={nat.typical_palay_t} suffix=" t" animateOnMount />
            </p>
            <p className="mt-2 text-[13.5px] font-medium text-[#111814]">
              Typical dry-season palay at risk
            </p>
            <p className="mt-0.5 font-mono-data text-[11.5px] text-[#525b56] tabular-nums">
              {nat.typical_loss_pct.toFixed(2)}% · 80% CI: 536k–1.02M t
            </p>
          </div>

          <div>
            <p className="text-[clamp(1.75rem,3vw,2.5rem)] font-semibold leading-none tracking-[-0.03em] text-[#c2452d]">
              <AnimatedStat value={nat.typical_milled_t} suffix=" t" animateOnMount />
            </p>
            <p className="mt-2 text-[13.5px] font-medium text-[#111814]">
              Milled rice equivalent
            </p>
            <p className="mt-0.5 font-mono-data text-[11.5px] text-[#525b56] tabular-nums">
              palay × 0.65 · 80% CI: 349k–662k t
            </p>
          </div>

          <div>
            <p className="text-[clamp(1.75rem,3vw,2.5rem)] font-semibold leading-none tracking-[-0.03em] text-[#111814]">
              <AnimatedStat value={nat.people_eaten / 1e6} decimals={2} suffix="M" animateOnMount />
            </p>
            <p className="mt-2 text-[13.5px] font-medium text-[#111814]">
              People's annual rice eaten
            </p>
            <p className="mt-0.5 font-mono-data text-[11.5px] text-[#525b56] tabular-nums">
              {(nat.people_available / 1e6).toFixed(2)}M food-available supply
            </p>
          </div>

          <div>
            <p className="text-[clamp(1.75rem,3vw,2.5rem)] font-semibold leading-none tracking-[-0.03em] text-[#54278f] tabular-nums">
              6–7
            </p>
            <p className="mt-2 text-[13.5px] font-medium text-[#111814]">
              Firm core priority provinces
            </p>
            <p className="mt-0.5 font-mono-data text-[11.5px] text-[#525b56]">
              Plus close margin · never a rigid top 10
            </p>
          </div>
        </div>
      </div>
    </section>
  );
}
