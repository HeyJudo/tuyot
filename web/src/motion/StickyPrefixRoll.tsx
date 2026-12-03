import { useEffect, useRef, useState } from "react";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { ArrowUpRight } from "@phosphor-icons/react";
import { useReducedMotion } from "motion/react";
import type { FirmCoreEntry } from "../data/types";

gsap.registerPlugin(ScrollTrigger);

export interface StickyPrefixRollProps {
  firmCore: FirmCoreEntry[];
  onSelectProvince: (slug: string) => void;
}

export function StickyPrefixRoll({ firmCore, onSelectProvince }: StickyPrefixRollProps) {
  const sectionRef = useRef<HTMLElement | null>(null);
  const [activeIndex, setActiveIndex] = useState<number>(0);
  const reduceMotion = useReducedMotion();

  useEffect(() => {
    const el = sectionRef.current;
    if (!el) return;

    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    const ctx = gsap.context(() => {
      const items = gsap.utils.toArray<HTMLElement>("[data-firm-core-row]");
      items.forEach((item, index) => {
        ScrollTrigger.create({
          trigger: item,
          start: "top 58%",
          end: "bottom 42%",
          onEnter: () => setActiveIndex(index),
          onEnterBack: () => setActiveIndex(index),
        });
      });
      // Stack reveal: hold the bridge's last screen while the explorer slides up over it.
      if (!reduced) {
        ScrollTrigger.create({ trigger: el, start: "bottom bottom", end: "+=100%", pin: true, pinSpacing: false });
      }
    }, el);

    return () => ctx.revert();
  }, [firmCore]);

  return (
    <section
      ref={sectionRef}
      aria-label="Seven firm core priority provinces"
      className="relative z-0 bg-white"
    >
      <div className="mx-auto max-w-[1280px] px-6 py-32 sm:px-10 lg:py-44">
        <div className="grid grid-cols-1 gap-12 lg:grid-cols-12 lg:gap-16">
          <div className="lg:col-span-5">
            <div className="lg:sticky lg:top-[38vh]">
              <p className="type-display text-[#98a09b]">
                Help goes first to
              </p>
              <p className="type-body mt-6 max-w-[34ch]">
                Seven provinces stay near the top across every ranking lens and 5,000 uncertainty
                redraws.
              </p>
            </div>
          </div>

          <div className="lg:col-span-7">
            <ul className="space-y-4 lg:space-y-8">
              {firmCore.map((entry, idx) => {
                // Reduced motion: no scroll-driven highlight, every name fully readable.
                const isActive = reduceMotion || idx === activeIndex;
                return (
                  <li key={entry.slug} data-firm-core-row>
                    <button
                      type="button"
                      onClick={() => onSelectProvince(entry.slug)}
                      onMouseEnter={() => setActiveIndex(idx)}
                      onFocus={() => setActiveIndex(idx)}
                      className="pressable group flex w-full items-baseline gap-4 text-left"
                    >
                      <span
                        className={`type-display transition-colors duration-300 ${
                          isActive ? "text-[#111814]" : "text-[#d1d5d2] group-hover:text-[#525b56]"
                        }`}
                      >
                        {entry.province}
                      </span>
                      <span
                        className={`type-label whitespace-nowrap transition-opacity duration-300 ${
                          isActive ? "opacity-100" : "opacity-0"
                        }`}
                      >
                        {Math.round(entry.milled_risk_t).toLocaleString("en-US")} t milled
                      </span>
                      <ArrowUpRight
                        size={20}
                        className={`ml-auto shrink-0 transition-opacity duration-300 ${
                          isActive ? "text-[#54278f] opacity-100" : "opacity-0"
                        }`}
                      />
                    </button>
                  </li>
                );
              })}
            </ul>
            <p className="type-body mt-10">and a close margin of seven more.</p>
          </div>
        </div>
      </div>
    </section>
  );
}
