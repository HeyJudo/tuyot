import { useEffect, useRef, useState } from "react";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { ArrowUpRight } from "@phosphor-icons/react";
import type { FirmCoreEntry } from "../data/types";

gsap.registerPlugin(ScrollTrigger);

export interface StickyPrefixRollProps {
  firmCore: FirmCoreEntry[];
  onSelectProvince: (slug: string) => void;
}

export function StickyPrefixRoll({ firmCore, onSelectProvince }: StickyPrefixRollProps) {
  const sectionRef = useRef<HTMLElement | null>(null);
  const [activeIndex, setActiveIndex] = useState<number>(0);

  useEffect(() => {
    const el = sectionRef.current;
    if (!el) return;

    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (reduced) return;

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
    }, el);

    return () => ctx.revert();
  }, [firmCore]);

  return (
    <section
      ref={sectionRef}
      aria-label="Seven firm core priority provinces"
      className="mx-auto max-w-[1360px] border-t border-black/[0.08] px-6 py-24 sm:px-10 lg:px-12 lg:py-36"
    >
      <div className="grid grid-cols-1 gap-10 lg:grid-cols-12 lg:gap-12">
        {/* Sticky Left Prefix */}
        <div className="lg:col-span-5">
          <div className="lg:sticky lg:top-[36vh]">
            <p className="text-3xl font-medium tracking-[-0.03em] text-[#525b56] sm:text-4xl lg:text-[2.75rem] lg:leading-[1.1]">
              Help goes{" "}
              <span className="font-serif-accent pb-1 text-[#c2452d]">first</span> to
            </p>
            <p className="mt-4 max-w-[38ch] text-[14.5px] leading-relaxed text-[#525b56]">
              Seven provinces sit in the firm core across every ranking lens and 5,000 uncertainty
              redraws. Click any province to inspect it below.
            </p>
          </div>
        </div>

        {/* Scrolling 7-Province Focus Roll */}
        <div className="lg:col-span-7">
          <ul className="space-y-6 sm:space-y-9 lg:space-y-14">
            {firmCore.map((entry, idx) => {
              const isActive = idx === activeIndex;
              return (
                <li key={entry.slug} data-firm-core-row>
                  <button
                    type="button"
                    onClick={() => onSelectProvince(entry.slug)}
                    onMouseEnter={() => setActiveIndex(idx)}
                    onFocus={() => setActiveIndex(idx)}
                    className="pressable group block w-full text-left"
                  >
                    <div className="flex flex-wrap items-baseline gap-x-4 gap-y-1">
                      <span
                        className={`text-4xl font-semibold tracking-[-0.035em] transition-colors duration-300 sm:text-5xl lg:text-[3.75rem] lg:leading-[1.06] ${
                          isActive
                            ? "text-[#54278f]"
                            : "text-[#d1d5d2] group-hover:text-[#54278f]/75"
                        }`}
                      >
                        {entry.province}.
                      </span>
                      <ArrowUpRight
                        size={22}
                        className={`transition-all duration-300 ${
                          isActive
                            ? "translate-y-0 text-[#54278f] opacity-100"
                            : "translate-y-1 text-[#98a09b] opacity-0 group-hover:opacity-70"
                        }`}
                      />
                    </div>

                    <div
                      className={`mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 font-mono-data text-[12.5px] tabular-nums transition-opacity duration-300 ${
                        isActive ? "opacity-100" : "opacity-40"
                      }`}
                    >
                      <span className="font-medium text-[#111814]">
                        {Math.round(entry.milled_risk_t).toLocaleString("en-US")} t milled rice
                      </span>
                      <span className="text-[#c2452d]">-{entry.loss_pct.toFixed(1)}% typical</span>
                      <span className="text-[#54278f]">
                        {entry.redraw_top10_share}% top-10 redraw share
                      </span>
                    </div>
                  </button>
                </li>
              );
            })}
          </ul>
        </div>
      </div>
    </section>
  );
}
