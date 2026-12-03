import { useEffect, useMemo, useRef, useState } from "react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { MagnifyingGlass, Target, X } from "@phosphor-icons/react";
import type {
  BoundariesGeoJSON,
  OniScenarioKey,
  ProvinceRecord,
  RankingLens,
  ScenariosData,
  SummaryData,
} from "../data/types";
import { PhilippinesMap, formatInt, regionLabel } from "../charts/PhilippinesMap";
import { PriorityQuadrant } from "../charts/PriorityQuadrant";
import { firmCoreAndMargin, searchProvinces } from "../lib/explorer";
import type { ExplorerState } from "../lib/explorer";
import { ProvinceCard } from "./explorer/ProvinceCard";
import { AdvancedPanel } from "./explorer/AdvancedPanel";
import type { ViewMode } from "./explorer/AdvancedPanel";

export interface ExplorerProps {
  summary: SummaryData;
  provinces: ProvinceRecord[];
  scenarios: ScenariosData;
  boundaries: BoundariesGeoJSON;
  selectedSlug: string | null;
  onSelectSlug: (slug: string | null) => void;
}

function SearchBox({ provinces, onPick }: { provinces: ProvinceRecord[]; onPick: (slug: string) => void }) {
  const [query, setQuery] = useState("");
  const [cursor, setCursor] = useState(0);
  const matches = useMemo(() => searchProvinces(provinces, query), [provinces, query]);
  const pick = (slug: string) => {
    setQuery("");
    onPick(slug);
  };

  return (
    <div className="relative">
      <label htmlFor="province-search" className="sr-only">
        Type a province
      </label>
      <MagnifyingGlass size={20} className="pointer-events-none absolute left-5 top-1/2 -translate-y-1/2 text-[#525b56]" />
      <input
        id="province-search"
        type="text"
        autoComplete="off"
        value={query}
        onChange={(e) => {
          setQuery(e.target.value);
          setCursor(0);
        }}
        onKeyDown={(e) => {
          if (e.key === "ArrowDown") {
            e.preventDefault();
            setCursor((c) => Math.min(c + 1, Math.max(0, matches.length - 1)));
          } else if (e.key === "ArrowUp") {
            e.preventDefault();
            setCursor((c) => Math.max(c - 1, 0));
          } else if (e.key === "Enter" && matches[cursor]) {
            e.preventDefault();
            pick(matches[cursor].slug);
          } else if (e.key === "Escape") {
            setQuery("");
          }
        }}
        placeholder="Type a province…"
        role="combobox"
        aria-expanded={query.trim().length > 0}
        aria-controls="province-search-results"
        aria-autocomplete="list"
        aria-activedescendant={matches[cursor] ? `province-option-${matches[cursor].slug}` : undefined}
        className="h-14 w-full rounded-full border border-black/[0.12] bg-white pl-14 pr-12 text-[17px] text-[#111814] placeholder:text-[#98a09b] focus:border-[#111814] focus:outline-none"
      />
      {query && (
        <button
          type="button"
          onClick={() => setQuery("")}
          aria-label="Clear search"
          className="pressable absolute right-4 top-1/2 -translate-y-1/2 rounded-full p-1 text-[#525b56] hover:text-[#111814]"
        >
          <X size={16} />
        </button>
      )}
      {query.trim() && matches.length === 0 && (
        <p role="status" className="absolute left-0 right-0 top-[calc(100%+8px)] z-30 rounded-[20px] border border-black/[0.08] bg-white px-5 py-3 text-[14px] text-[#525b56] shadow-[0_16px_40px_-12px_rgba(17,24,20,0.18)]">
          No province matches "{query.trim()}".
        </p>
      )}
      {query.trim() && matches.length > 0 && (
        <ul
          id="province-search-results"
          role="listbox"
          className="absolute left-0 right-0 top-[calc(100%+8px)] z-30 overflow-hidden rounded-[20px] border border-black/[0.08] bg-white py-2 shadow-[0_16px_40px_-12px_rgba(17,24,20,0.18)]"
        >
          {matches.map((p, i) => (
            <li
              key={p.slug}
              id={`province-option-${p.slug}`}
              role="option"
              aria-selected={i === cursor}
              onMouseEnter={() => setCursor(i)}
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => pick(p.slug)}
              className={`flex cursor-pointer items-baseline justify-between gap-3 px-5 py-2.5 ${
                i === cursor ? "bg-black/[0.035]" : ""
              }`}
            >
              <span className="text-[15px] text-[#111814]">{p.province}</span>
              <span className="type-label">{regionLabel(p.region)}</span>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

export function Explorer({ summary, provinces, scenarios, boundaries, selectedSlug, onSelectSlug }: ExplorerProps) {
  const reduceMotion = useReducedMotion();
  const [state, setState] = useState<ExplorerState>("find");
  const [cameFromHelp, setCameFromHelp] = useState(false);
  const [lens, setLens] = useState<RankingLens>("main");
  const [scenario, setScenario] = useState<OniScenarioKey>("typical");
  const [view, setView] = useState<ViewMode>("map");
  const [hoveredSlug, setHoveredSlug] = useState<string | null>(null);
  const stateRef = useRef(state);
  stateRef.current = state;

  // Any selection (search, map, list, bridge jump) opens the province card.
  useEffect(() => {
    if (selectedSlug) {
      setCameFromHelp(stateRef.current === "help");
      setState("province");
    }
  }, [selectedSlug]);

  const bySlug = useMemo(() => new Map(provinces.map((p) => [p.slug, p])), [provinces]);
  const selected = selectedSlug ? bySlug.get(selectedSlug) ?? null : null;
  const { core, margin } = useMemo(() => firmCoreAndMargin(provinces), [provinces]);
  const natIrrPct = summary.national.by_ecosystem.find((e) => e.ecosystem === "irrigated")?.loss_pct ?? 0;
  const natRainPct = summary.national.by_ecosystem.find((e) => e.ecosystem === "rainfed")?.loss_pct ?? 0;

  const pick = (slug: string) => onSelectSlug(slug);
  const goFind = () => {
    onSelectSlug(null);
    setScenario("typical");
    setView("map");
    setState("find");
  };
  const openHelp = () => {
    onSelectSlug(null);
    setState("help");
  };

  const slide = reduceMotion
    ? { initial: { opacity: 0 }, animate: { opacity: 1 }, exit: { opacity: 0 }, transition: { duration: 0.15 } }
    : {
        initial: { opacity: 0, x: 24 },
        animate: { opacity: 1, x: 0 },
        exit: { opacity: 0, x: 24 },
        transition: { type: "spring" as const, bounce: 0, duration: 0.45 },
      };

  const mapState: ExplorerState = state === "province" && !selected ? "find" : state;

  return (
    <section id="explorer" className="mx-auto max-w-[1280px] px-6 py-28 sm:px-10 lg:py-36">
      <div className="grid grid-cols-1 gap-14 lg:grid-cols-12 lg:gap-16">
        {/* Task column: one task at a time */}
        <div className="lg:col-span-5">
          <AnimatePresence mode="wait" initial={false}>
            {state === "find" && (
              <motion.div key="find" {...slide} className="lg:pt-[18vh]">
                <h2 className="type-display">Find your province</h2>
                <p className="type-body mt-4 max-w-[36ch]">
                  See what a typical El Niño puts at risk there, irrigated and rainfed, with 39 years of harvests.
                </p>
                <div className="mt-10">
                  <SearchBox provinces={provinces} onPick={pick} />
                </div>
                <button
                  type="button"
                  onClick={openHelp}
                  className="pressable mt-6 inline-flex items-center gap-2 text-[15px] text-[#54278f] hover:text-[#111814]"
                >
                  <Target size={18} /> or see where help goes first
                </button>
              </motion.div>
            )}

            {state === "province" && selected && (
              <motion.div key={`province-${selected.slug}`} {...slide}>
                <ProvinceCard
                  province={selected}
                  scenario={scenario}
                  scenarios={scenarios}
                  natIrrPct={natIrrPct}
                  natRainPct={natRainPct}
                  onClose={goFind}
                  onBackToHelp={cameFromHelp ? openHelp : null}
                />
              </motion.div>
            )}

            {state === "help" && (
              <motion.div key="help" {...slide}>
                <div className="flex items-start justify-between gap-4">
                  <h2 className="type-headline">Help goes first</h2>
                  <button
                    type="button"
                    onClick={goFind}
                    aria-label="Back to search"
                    className="pressable rounded-full p-2 text-[#525b56] hover:bg-black/[0.04] hover:text-[#111814]"
                  >
                    <X size={18} />
                  </button>
                </div>
                <p className="type-body mt-3 max-w-[38ch]">
                  A firm core of seven, then a close margin. Long-run vulnerability, not a forecast of the next event.
                </p>
                <ol className="mt-8">
                  {core.map((p, i) => (
                    <HelpRow key={p.slug} n={i + 1} p={p} strong onPick={pick} onHover={setHoveredSlug} />
                  ))}
                </ol>
                <p className="type-label my-4 flex items-center gap-3">
                  <span className="h-px flex-1 bg-black/[0.08]" /> Close margin <span className="h-px flex-1 bg-black/[0.08]" />
                </p>
                <ol>
                  {margin.map((p) => (
                    <HelpRow key={p.slug} n={p.ranks.main as number} p={p} onPick={pick} onHover={setHoveredSlug} />
                  ))}
                </ol>
              </motion.div>
            )}
          </AnimatePresence>

          {state !== "find" && (
            <div className="mt-12">
              <AdvancedPanel
                summary={summary}
                provinces={provinces}
                scenarios={scenarios}
                lens={lens}
                onLens={setLens}
                view={view}
                onView={setView}
                scenario={scenario}
                onScenario={setScenario}
                onPick={pick}
              />
            </div>
          )}
        </div>

        {/* Map column */}
        <div className="lg:col-span-7">
          <div className="lg:sticky lg:top-8">
            {view === "quadrant" && state !== "find" ? (
              <PriorityQuadrant
                provinces={provinces}
                medians={summary.quadrant_medians}
                scenarios={scenarios}
                scenario={scenario}
                hoveredSlug={hoveredSlug}
                selectedSlug={selectedSlug}
                onHoverSlug={setHoveredSlug}
                onSelectSlug={pick}
              />
            ) : (
              <PhilippinesMap
                boundaries={boundaries}
                provinces={provinces}
                scenarios={scenarios}
                lens={lens}
                scenario={scenario}
                hoveredSlug={hoveredSlug}
                selectedSlug={selectedSlug}
                onHoverSlug={setHoveredSlug}
                onSelectSlug={pick}
                state={mapState}
                outlineSlugs={state === "help" ? core.map((p) => p.slug) : []}
                zoomToSlug={state === "province" ? selectedSlug : null}
                showLegend={state === "help"}
              />
            )}
          </div>
        </div>
      </div>
    </section>
  );
}

function HelpRow({
  n,
  p,
  strong = false,
  onPick,
  onHover,
}: {
  n: number;
  p: ProvinceRecord;
  strong?: boolean;
  onPick: (slug: string) => void;
  onHover: (slug: string | null) => void;
}) {
  return (
    <li>
      <button
        type="button"
        onClick={() => onPick(p.slug)}
        onPointerEnter={() => onHover(p.slug)}
        onPointerLeave={() => onHover(null)}
        className="pressable flex w-full items-baseline justify-between gap-4 py-2 text-left hover:text-[#54278f]"
      >
        <span className="flex items-baseline gap-4">
          <span className={`w-5 font-mono-data text-[12px] ${strong ? "text-[#54278f]" : "text-[#98a09b]"}`}>{n}</span>
          <span className={strong ? "text-[18px] text-[#111814]" : "text-[15px] text-[#525b56]"}>{p.province}</span>
        </span>
        <span className="type-label">{formatInt(p.milled_risk_t ?? 0)} t milled</span>
      </button>
    </li>
  );
}
