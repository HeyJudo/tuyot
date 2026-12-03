import { useEffect, useRef, useState } from "react";

interface AnimatedStatProps {
  value: number;
  decimals?: number;
  prefix?: string;
  suffix?: string;
  durationMs?: number;
  className?: string;
  animateOnMount?: boolean;
}

function easeOutExpo(t: number): number {
  return t >= 1 ? 1 : 1 - Math.pow(2, -10 * t);
}

function formatNumber(n: number, decimals: number): string {
  return n.toLocaleString("en-US", {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  });
}

export function AnimatedStat({
  value,
  decimals = 0,
  prefix = "",
  suffix = "",
  durationMs = 780,
  className = "",
  animateOnMount = false,
}: AnimatedStatProps) {
  const ref = useRef<HTMLSpanElement | null>(null);
  const prevValueRef = useRef<number>(animateOnMount ? 0 : value);
  const [display, setDisplay] = useState<number>(animateOnMount ? 0 : value);
  const [inView, setInView] = useState<boolean>(animateOnMount);

  useEffect(() => {
    const el = ref.current;
    if (!el || animateOnMount) return;

    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (reduced) {
      setInView(true);
      setDisplay(value);
      prevValueRef.current = value;
      return;
    }

    const observer = new IntersectionObserver(
      (entries) => {
        if (entries[0]?.isIntersecting) {
          setInView(true);
          observer.disconnect();
        }
      },
      { threshold: 0.25 }
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, [animateOnMount, value]);

  useEffect(() => {
    if (!inView) return;
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (reduced) {
      setDisplay(value);
      prevValueRef.current = value;
      return;
    }

    const from = prevValueRef.current === value ? 0 : prevValueRef.current;
    const to = value;
    const start = performance.now();
    let frameId = 0;

    const tick = (now: number) => {
      const progress = Math.min(1, (now - start) / durationMs);
      const eased = easeOutExpo(progress);
      setDisplay(from + (to - from) * eased);
      if (progress < 1) {
        frameId = requestAnimationFrame(tick);
      } else {
        setDisplay(to);
        prevValueRef.current = to;
      }
    };

    frameId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frameId);
  }, [inView, value, durationMs]);

  return (
    <span ref={ref} className={`tabular-nums ${className}`}>
      {prefix}
      {formatNumber(display, decimals)}
      {suffix}
    </span>
  );
}
