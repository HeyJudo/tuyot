import { useEffect, useMemo, useRef } from "react";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";

gsap.registerPlugin(ScrollTrigger);

export interface ScrollRevealTextProps {
  text: string;
  className?: string;
  /** Optional external 0..1 progress; when omitted, scrubs smoothly via ScrollTrigger */
  progress?: number;
}

export function ScrollRevealText({ text, className = "", progress }: ScrollRevealTextProps) {
  const wrapRef = useRef<HTMLParagraphElement | null>(null);
  const wordRefs = useRef<Array<HTMLSpanElement | null>>([]);
  const cursorRef = useRef<HTMLSpanElement | null>(null);

  const words = useMemo(() => text.trim().split(/\s+/), [text]);

  const paintProgress = (p: number) => {
    const clamped = Math.max(0, Math.min(1, p));
    const total = words.length;
    const revealedFloat = clamped * total;
    const activeIdx = Math.min(total - 1, Math.floor(revealedFloat));

    for (let i = 0; i < total; i++) {
      const el = wordRefs.current[i];
      if (!el) continue;
      if (i < activeIdx) {
        el.style.color = "var(--ink)";
      } else if (i === activeIdx && clamped > 0.01) {
        el.style.color = "var(--ink)";
      } else {
        el.style.color = "var(--ink-unrevealed)";
      }
    }

    const cursor = cursorRef.current;
    const activeWord = wordRefs.current[activeIdx];
    const container = wrapRef.current;
    if (cursor && activeWord && container) {
      if (clamped > 0.015 && clamped < 0.985) {
        cursor.style.opacity = "1";
        cursor.style.transform = `translate3d(${activeWord.offsetLeft + activeWord.offsetWidth + 2}px, ${activeWord.offsetTop + 3}px, 0)`;
        cursor.style.height = `${Math.max(16, activeWord.offsetHeight - 6)}px`;
      } else {
        cursor.style.opacity = "0";
      }
    }
  };

  useEffect(() => {
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (reduced) {
      paintProgress(1);
      return;
    }

    if (typeof progress === "number") {
      paintProgress(progress);
      return;
    }

    const el = wrapRef.current;
    if (!el) return;

    paintProgress(0);

    const ctx = gsap.context(() => {
      ScrollTrigger.create({
        trigger: el,
        start: "top 78%",
        end: "bottom 42%",
        scrub: true,
        onUpdate: (self) => {
          paintProgress(self.progress);
        },
      });
    }, el);

    return () => ctx.revert();
  }, [progress, words]);

  return (
    <p ref={wrapRef} className={`relative ${className}`}>
      <span
        ref={cursorRef}
        aria-hidden="true"
        className="pointer-events-none absolute left-0 top-0 w-[2px] rounded-full bg-[#c2452d] opacity-0 transition-opacity duration-150"
        style={{ willChange: "transform" }}
      />
      {words.map((word, idx) => (
        <span
          key={`${word}-${idx}`}
          ref={(node) => {
            wordRefs.current[idx] = node;
          }}
          className="transition-colors duration-150"
          style={{ color: "var(--ink-unrevealed)" }}
        >
          {word}
          {idx < words.length - 1 ? " " : ""}
        </span>
      ))}
    </p>
  );
}
