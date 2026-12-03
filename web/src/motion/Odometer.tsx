import { motion, useReducedMotion } from "motion/react";

const DIGITS = ["0", "1", "2", "3", "4", "5", "6", "7", "8", "9"];

/** Rolls each digit column to its value on mount. Non-digits stay static. */
export function Odometer({
  value,
  format,
  className = "",
}: {
  value: number;
  format: (n: number) => string;
  className?: string;
}) {
  const reduceMotion = useReducedMotion();
  const text = format(value);
  const chars = text.split("");
  const digitCount = chars.filter((c) => /\d/.test(c)).length;
  let digitIdx = 0;

  return (
    <span className={`inline-flex ${className}`} aria-label={text}>
      {chars.map((c, i) => {
        if (!/\d/.test(c)) {
          return (
            <span key={i} aria-hidden="true">
              {c === " " ? " " : c}
            </span>
          );
        }
        const fromRight = digitCount - 1 - digitIdx++;
        if (reduceMotion) return <span key={i} aria-hidden="true">{c}</span>;
        return (
          <span key={i} aria-hidden="true" className="relative inline-block h-[1em] overflow-hidden leading-none">
            <motion.span
              className="flex flex-col"
              initial={{ y: "0em" }}
              animate={{ y: `${-Number(c)}em` }}
              transition={{ type: "spring", bounce: 0, duration: 0.9, delay: 0.1 + fromRight * 0.04 }}
            >
              {DIGITS.map((d) => (
                <span key={d} className="block h-[1em] leading-none">
                  {d}
                </span>
              ))}
            </motion.span>
          </span>
        );
      })}
    </span>
  );
}
