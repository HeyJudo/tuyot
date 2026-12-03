import { useEffect, useRef, useState } from "react";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import type { StoryData, SummaryData } from "../data/types";
import { ScrollRevealText } from "../motion/ScrollRevealText";
import { StoryStage } from "../charts/StoryStage";

gsap.registerPlugin(ScrollTrigger);

export interface ScrollyStoryProps {
  story: StoryData;
  summary: SummaryData;
}

interface StoryBeat {
  num: string;
  tag: string;
  heading: string;
  narrative: string;
  metrics: Array<{ value: string; label: string; tone?: "rust" | "irrigated" | "rainfed" | "purple" }>;
}

const BEATS: StoryBeat[] = [
  {
    num: "01",
    tag: "Dry-Season Trap",
    heading: "Nearly half of Philippine rice grows in the dry window",
    narrative:
      "Jan–Jun harvests supply 44.5% of the nation's palay—9.42 million tonnes in a normal dry season—the exact months El Niño dries fields.",
    metrics: [
      { value: "44.5%", label: "Jan–Jun palay share", tone: "rust" },
      { value: "9.42M t", label: "Normal dry-season palay" },
      { value: "Q1–Q2", label: "Peak El Niño window" },
    ],
  },
  {
    num: "02",
    tag: "Twelve El Niños",
    heading: "El Niño pulls quarterly harvests down by 6.31 points",
    narrative:
      "Across 39 years of PSA data, El Niño quarters average 6.31 percentage points below neutral quarters, and severe drops occur 3.32 times as often.",
    metrics: [
      { value: "-6.31 pp", label: "H1 El Niño gap", tone: "rust" },
      { value: "p = 0.028", label: "Year-block permutation" },
      { value: "3.32×", label: "Severe-drop rate (z ≤ -2)" },
    ],
  },
  {
    num: "03",
    tag: "Irrigation Shield",
    heading: "Rainfed farms lose 12.15 points more than irrigated fields",
    narrative:
      "Inside the same province, rainfed palay loses 12.15 percentage points more than irrigated palay. Unharvested area—not lower yield—drove 8 of 11 losing events.",
    metrics: [
      { value: "-12.15 pp", label: "Rainfed vs. irrigated (H2)", tone: "rainfed" },
      { value: "42 / 49", label: "Provinces where H2 holds", tone: "irrigated" },
      { value: "8 / 11", label: "Area-driven events" },
    ],
  },
  {
    num: "04",
    tag: "Honest Modeling",
    heading: "Single-year forecasts fail, so we pool typical vulnerability",
    narrative:
      "Linear regression and trees failed to forecast 2023–24 province hits (Spearman rho = -0.10). Hierarchical partial pooling shrinks noisy province averages toward regional means with 80% intervals.",
    metrics: [
      { value: "rho = -0.10", label: "2023–24 out-of-sample test", tone: "rust" },
      { value: "29.24 pp", label: "Mixed LOEO RMSE" },
      { value: "10 / 11", label: "Events beaten vs. raw" },
    ],
  },
  {
    num: "05",
    tag: "Satellite Check",
    heading: "Independent crop-stress satellites confirm the harvest pattern",
    narrative:
      "NOAA STAR rice-masked Vegetation Health Index never enters the model, yet regional satellite stress tracks PSA palay losses closely across both irrigated and rainfed farms.",
    metrics: [
      { value: "r = 0.81", label: "Regional irrigated VHI", tone: "irrigated" },
      { value: "r = 0.68", label: "Provincial irrigated" },
      { value: "r = 0.62", label: "Provincial rainfed", tone: "rainfed" },
    ],
  },
  {
    num: "06",
    tag: "2027 Typical Risk",
    heading: "505,158 tonnes of milled rice sit at typical risk",
    narrative:
      "Applying validated typical losses to the 2025-trend dry-season crop puts 777,167 tonnes of palay—505,158 tonnes of milled rice—at risk, enough to feed 4.60 million Filipinos for a year.",
    metrics: [
      { value: "505,158 t", label: "Milled rice at risk", tone: "rust" },
      { value: "349k–662k t", label: "80% uncertainty range" },
      { value: "1.76M t", label: "1997–98 single-year max", tone: "purple" },
    ],
  },
];

function toneColor(tone?: "rust" | "irrigated" | "rainfed" | "purple"): string {
  switch (tone) {
    case "rust":
      return "#c2452d";
    case "irrigated":
      return "#2474a6";
    case "rainfed":
      return "#955d34";
    case "purple":
      return "#54278f";
    default:
      return "#111814";
  }
}

export function ScrollyStory({ story, summary }: ScrollyStoryProps) {
  const sectionRef = useRef<HTMLElement | null>(null);
  const progressBarRef = useRef<HTMLDivElement | null>(null);
  const railFillRef = useRef<HTMLDivElement | null>(null);
  const [activeBeat, setActiveBeat] = useState<number>(0);

  useEffect(() => {
    const section = sectionRef.current;
    if (!section) return;

    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    const ctx = gsap.context(() => {
      // Overall top progress line + vertical rail fill (direct DOM transform, zero React re-renders)
      ScrollTrigger.create({
        trigger: section,
        start: "top top",
        end: "bottom bottom",
        onUpdate: (self) => {
          const p = Math.max(0, Math.min(1, self.progress));
          if (progressBarRef.current) {
            progressBarRef.current.style.transform = `scaleX(${p})`;
            progressBarRef.current.style.opacity = self.isActive ? "1" : "0";
          }
          if (railFillRef.current) {
            railFillRef.current.style.transform = `scaleY(${p})`;
          }
        },
        onLeave: () => {
          if (progressBarRef.current) progressBarRef.current.style.opacity = "0";
        },
        onLeaveBack: () => {
          if (progressBarRef.current) progressBarRef.current.style.opacity = "0";
        },
      });

      if (reduced) return;

      // Desktop split-screen beat activation via matchMedia
      const mm = gsap.matchMedia();
      mm.add("(min-width: 1024px)", () => {
        const beatEls = gsap.utils.toArray<HTMLElement>("[data-story-beat]");
        beatEls.forEach((el, idx) => {
          ScrollTrigger.create({
            trigger: el,
            start: "top 54%",
            end: "bottom 46%",
            onEnter: () => setActiveBeat(idx),
            onEnterBack: () => setActiveBeat(idx),
          });
        });
      });
    }, section);

    return () => ctx.revert();
  }, []);

  const currentBeat = BEATS[activeBeat] ?? BEATS[0];

  const jumpToBeat = (index: number) => {
    const el = sectionRef.current?.querySelector<HTMLElement>(`[data-story-beat="${index}"]`);
    if (el) {
      el.scrollIntoView({ behavior: "smooth", block: "center" });
    }
    setActiveBeat(index);
  };

  return (
    <section
      id="story"
      ref={sectionRef}
      aria-label="Six-step evidence walkthrough"
      className="relative border-t border-black/[0.08] bg-white"
    >
      {/* Thin 2px rust top reading progress line (visible while inside Act 1) */}
      <div
        aria-hidden="true"
        className="pointer-events-none fixed left-0 right-0 top-0 z-40 h-[2px] bg-transparent"
      >
        <div
          ref={progressBarRef}
          className="h-full w-full origin-left bg-[#c2452d] opacity-0 transition-opacity duration-200"
          style={{ transform: "scaleX(0)", willChange: "transform" }}
        />
      </div>

      {/* Desktop Sticky Split-Screen (38% text left / 62% pinned chart stage right) */}
      <div className="mx-auto max-w-[1360px] px-6 sm:px-10 lg:px-12">
        <div className="hidden lg:grid lg:grid-cols-12 lg:gap-14">
          {/* Left Scroll Narrative Column */}
          <div className="relative lg:col-span-5">
            {/* Subtle vertical progress rail */}
            <div
              aria-hidden="true"
              className="pointer-events-none absolute bottom-24 left-0 top-24 w-[1.5px] bg-black/[0.06]"
            >
              <div
                ref={railFillRef}
                className="h-full w-full origin-top bg-[#c2452d]"
                style={{ transform: "scaleY(0)", willChange: "transform" }}
              />
            </div>

            <div className="pl-7">
              {BEATS.map((beat, idx) => {
                const isActive = idx === activeBeat;
                return (
                  <article
                    key={beat.num}
                    data-story-beat={idx}
                    className="flex min-h-[78vh] flex-col justify-center py-20"
                  >
                    <div className="flex items-center gap-3 font-mono-data text-[12px] tabular-nums">
                      <span
                        className={`font-medium transition-colors duration-200 ${
                          isActive ? "text-[#c2452d]" : "text-[#98a09b]"
                        }`}
                      >
                        {beat.num} / 06
                      </span>
                      <span className="text-[#98a09b]">·</span>
                      <span className="text-[#525b56]">{beat.tag}</span>
                    </div>

                    <h2 className="mt-4 text-[1.85rem] font-semibold leading-[1.15] tracking-[-0.03em] text-[#111814]">
                      {beat.heading}
                    </h2>

                    <ScrollRevealText
                      text={beat.narrative}
                      className="mt-5 max-w-[44ch] text-[18px] leading-[1.55] tracking-[-0.01em]"
                    />
                  </article>
                );
              })}
            </div>
          </div>

          {/* Right Pinned Data Visualization Stage */}
          <div className="lg:col-span-7">
            <div className="sticky top-0 flex min-h-[100dvh] flex-col justify-center py-12">
              {/* Quiet beat switcher dots */}
              <div className="mb-6 flex items-center justify-between border-b border-black/[0.08] pb-3.5">
                <span className="font-mono-data text-[11.5px] text-[#525b56] tabular-nums">
                  FIG. {currentBeat.num} · {currentBeat.tag.toUpperCase()}
                </span>
                <div className="flex items-center gap-1.5" role="tablist" aria-label="Evidence chapters">
                  {BEATS.map((b, idx) => (
                    <button
                      key={b.num}
                      type="button"
                      role="tab"
                      aria-selected={idx === activeBeat}
                      aria-label={`Jump to chapter ${b.num}: ${b.tag}`}
                      onClick={() => jumpToBeat(idx)}
                      className={`pressable h-1.5 rounded-full transition-all duration-300 ${
                        idx === activeBeat
                          ? "w-6 bg-[#c2452d]"
                          : "w-1.5 bg-black/[0.15] hover:bg-black/[0.35]"
                      }`}
                    />
                  ))}
                </div>
              </div>

              {/* Borderless SVG Stage */}
              <div className="min-h-[380px] w-full">
                <StoryStage beat={activeBeat} story={story} summary={summary} />
              </div>

              {/* 3 Compact Summary Callouts under Stage */}
              <div className="mt-7 grid grid-cols-3 gap-6 border-t border-black/[0.08] pt-5 tabular-nums">
                {currentBeat.metrics.map((m) => (
                  <div key={m.label}>
                    <p
                      className="font-mono-data text-[20px] font-semibold tracking-[-0.02em]"
                      style={{ color: toneColor(m.tone) }}
                    >
                      {m.value}
                    </p>
                    <p className="mt-1 text-[12.5px] text-[#525b56]">{m.label}</p>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>

        {/* Mobile & Tablet Clean Stacked Layout (< 1024px) */}
        <div className="divide-y divide-black/[0.08] lg:hidden">
          {BEATS.map((beat, idx) => (
            <article key={beat.num} className="space-y-6 py-16">
              <div>
                <p className="font-mono-data text-[11.5px] text-[#c2452d] tabular-nums">
                  {beat.num} / 06 · {beat.tag}
                </p>
                <h2 className="mt-3 text-2xl font-semibold leading-tight tracking-[-0.025em] text-[#111814] sm:text-3xl">
                  {beat.heading}
                </h2>
                <p className="mt-3 max-w-[60ch] text-[15.5px] leading-relaxed text-[#525b56]">
                  {beat.narrative}
                </p>
              </div>

              <div className="w-full">
                <StoryStage beat={idx} story={story} summary={summary} />
              </div>

              <div className="grid grid-cols-3 gap-4 border-t border-black/[0.08] pt-4 tabular-nums">
                {beat.metrics.map((m) => (
                  <div key={m.label}>
                    <p
                      className="font-mono-data text-[16px] font-semibold sm:text-[18px]"
                      style={{ color: toneColor(m.tone) }}
                    >
                      {m.value}
                    </p>
                    <p className="mt-0.5 text-[11.5px] text-[#525b56]">{m.label}</p>
                  </div>
                ))}
              </div>
            </article>
          ))}
        </div>
      </div>
    </section>
  );
}
