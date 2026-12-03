import { useEffect, useRef, useState } from "react";
import type { Icon } from "@phosphor-icons/react";
import { Drop, Grains, Planet, Scales, SunDim, Thermometer } from "@phosphor-icons/react";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { motion, useReducedMotion } from "motion/react";
import type { NationalSummary, StoryData, SummaryData } from "../data/types";
import { StoryStage } from "../charts/StoryStage";
import { formatCompact, formatInt } from "../charts/PhilippinesMap";

gsap.registerPlugin(ScrollTrigger);

export interface ScrollyStoryProps {
  story: StoryData;
  summary: SummaryData;
}

interface StoryStep {
  num: string;
  icon: Icon;
  tag: string;
  heading: string;
  value: string;
  tone: string;
  sentence: string;
}

function buildSteps(nat: NationalSummary): StoryStep[] {
  return [
    {
      num: "01",
      icon: SunDim,
      tag: "Dry-season trap",
      heading: "Nearly half of Philippine rice grows in the dry window",
      value: "44.5%",
      tone: "#c2452d",
      sentence:
        "of yearly palay is harvested Jan–Jun, the months El Niño dries fields. That is 9.42M t palay in a normal dry season.",
    },
    {
      num: "02",
      icon: Thermometer,
      tag: "Twelve El Niños",
      heading: "El Niño quarters harvest less",
      value: "−6.31 pp",
      tone: "#c2452d",
      sentence:
        "El Niño quarters fall this far below neutral ones across 39 years. Severe drops happen 3.32× as often (p = 0.028).",
    },
    {
      num: "03",
      icon: Drop,
      tag: "Irrigation shield",
      heading: "Irrigation is the shield",
      value: "−12.15 pp",
      tone: "#955d34",
      sentence:
        "Rainfed palay loses this much more than irrigated in the same province, in 42 of 49 provinces. Lost area, not yield, drove 8 of 11 losing events.",
    },
    {
      num: "04",
      icon: Scales,
      tag: "Honest modeling",
      heading: "Single-year forecasts fail, so we pool",
      value: "ρ = −0.10",
      tone: "#c2452d",
      sentence:
        "Regression and trees could not predict which provinces 2023–24 hit hardest. So we estimate each province's typical loss, pulled toward its region. It beat raw averages in 10 of 11 events.",
    },
    {
      num: "05",
      icon: Planet,
      tag: "Satellite check",
      heading: "Satellites see the same pattern",
      value: "r = 0.81",
      tone: "#2474a6",
      sentence:
        "Rice-field vegetation stress (VHI) never enters the model, yet it tracks PSA losses by region. Province level: r = 0.68 irrigated, 0.62 rainfed.",
    },
    {
      num: "06",
      icon: Grains,
      tag: "Typical risk",
      heading: "What a typical El Niño puts at risk",
      value: `${formatInt(nat.typical_milled_t)} t milled`,
      tone: "#c2452d",
      sentence: `${formatInt(nat.typical_palay_t)} t palay. 80% range ${formatCompact(nat.typical_milled_lo80)}–${formatCompact(nat.typical_milled_hi80)} t milled, enough rice for ${(nat.people_eaten / 1e6).toFixed(2)}M Filipinos for a year. The worst single event, 1997–98, cost ${formatCompact(nat.replay_max_milled_t)} t milled.`,
    },
  ];
}

/** Headline words go muted → ink once when the step becomes active. */
function RevealHeading({ text, active }: { text: string; active: boolean }) {
  const reduceMotion = useReducedMotion();
  const words = text.split(" ");
  return (
    <h2 className="type-headline mt-5 max-w-[18ch]">
      {words.map((w, i) => (
        <motion.span
          key={i}
          initial={false}
          animate={{ color: active || reduceMotion ? "#111814" : "#d1d5d2" }}
          transition={{ duration: 0.35, delay: active && !reduceMotion ? i * 0.04 : 0 }}
        >
          {w}
          {i < words.length - 1 ? " " : ""}
        </motion.span>
      ))}
    </h2>
  );
}

function StepText({ step, active }: { step: StoryStep; active: boolean }) {
  const StepIcon = step.icon;
  return (
    <>
      <p className="type-label flex items-center gap-2">
        <StepIcon size={18} weight="regular" className="text-[#111814]" />
        {step.tag}
      </p>
      <RevealHeading text={step.heading} active={active} />
      <p className="type-number mt-8 text-[clamp(3rem,5vw,4.5rem)]" style={{ color: step.tone }}>
        {step.value}
      </p>
      <p className="type-body mt-4 max-w-[40ch]">{step.sentence}</p>
    </>
  );
}

export function ScrollyStory({ story, summary }: ScrollyStoryProps) {
  const sectionRef = useRef<HTMLElement | null>(null);
  const railFillRef = useRef<HTMLDivElement | null>(null);
  const [active, setActive] = useState(0);
  const steps = buildSteps(summary.national);

  useEffect(() => {
    const section = sectionRef.current;
    if (!section) return;
    const ctx = gsap.context(() => {
      const mm = gsap.matchMedia();
      mm.add("(min-width: 1024px)", () => {
        ScrollTrigger.create({
          trigger: section,
          start: "top top",
          end: "bottom bottom",
          onUpdate: (self) => {
            if (railFillRef.current) railFillRef.current.style.transform = `scaleY(${self.progress})`;
          },
        });
        gsap.utils.toArray<HTMLElement>("[data-story-step]").forEach((el, idx) => {
          ScrollTrigger.create({
            trigger: el,
            start: "top 55%",
            end: "bottom 45%",
            onToggle: (self) => self.isActive && setActive(idx),
          });
        });
      });
    }, section);
    return () => ctx.revert();
  }, []);

  const jumpTo = (idx: number) => {
    sectionRef.current
      ?.querySelector<HTMLElement>(`[data-story-step="${idx}"]`)
      ?.scrollIntoView({ behavior: "smooth", block: "center" });
  };

  return (
    <section id="story" ref={sectionRef} aria-label="Six-step evidence walkthrough" className="relative bg-white">
      <div className="mx-auto max-w-[1280px] px-6 sm:px-10">
        {/* Desktop: sticky split, one rail */}
        <div className="hidden lg:grid lg:grid-cols-12 lg:gap-16">
          <div className="relative lg:col-span-5">
            <nav
              aria-label="Story steps"
              className="sticky top-0 float-left -ml-2 flex h-[100dvh] w-12 flex-col justify-center"
            >
              <div className="relative flex flex-col gap-7">
                <div aria-hidden="true" className="absolute bottom-1 left-[5px] top-1 w-px bg-black/[0.08]">
                  <div
                    ref={railFillRef}
                    className="h-full w-full origin-top bg-[#111814]"
                    style={{ transform: "scaleY(0)" }}
                  />
                </div>
                {steps.map((s, idx) => (
                  <button
                    key={s.num}
                    type="button"
                    onClick={() => jumpTo(idx)}
                    aria-label={`Step ${s.num}: ${s.tag}`}
                    aria-current={idx === active ? "step" : undefined}
                    className="pressable relative flex items-center gap-3 font-mono-data text-[12px]"
                  >
                    <span
                      className={`h-[11px] w-[11px] rounded-full border transition-colors duration-200 ${
                        idx === active ? "border-[#111814] bg-[#111814]" : "border-black/20 bg-white"
                      }`}
                    />
                    <span className={idx === active ? "text-[#111814]" : "text-[#98a09b]"}>{s.num}</span>
                  </button>
                ))}
              </div>
            </nav>

            <div className="pl-20">
              {steps.map((s, idx) => (
                <article
                  key={s.num}
                  data-story-step={idx}
                  className="flex min-h-[100dvh] flex-col justify-center"
                >
                  <StepText step={s} active={idx === active} />
                </article>
              ))}
            </div>
          </div>

          <div className="lg:col-span-7">
            <div className="sticky top-0 flex h-[100dvh] items-center">
              <div className="w-full">
                <StoryStage beat={active} story={story} summary={summary} />
              </div>
            </div>
          </div>
        </div>

        {/* Mobile: stacked, no rail */}
        <div className="lg:hidden">
          {steps.map((s, idx) => (
            <article key={s.num} className="py-12 first:pt-20 last:pb-24">
              <StepText step={s} active />
              <div className="mt-10 w-full">
                <StoryStage beat={idx} story={story} summary={summary} />
              </div>
            </article>
          ))}
        </div>
      </div>
    </section>
  );
}
