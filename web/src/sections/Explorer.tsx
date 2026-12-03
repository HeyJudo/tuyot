import { useEffect, useMemo, useRef, useState } from "react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import {
  ArrowLeft,
  ChartScatter,
  MagnifyingGlass,
  MapTrifold,
  SlidersHorizontal,
  WarningCircle,
  X,
} from "@phosphor-icons/react";
import type {
  BoundariesGeoJSON,
  OniScenarioKey,
  ProvinceEcosystemDetail,
  ProvinceRecord,
  RankingLens,
  ScenariosData,
  SummaryData,
} from "../data/types";
import { AnimatedStat } from "../motion/AnimatedStat";
import {
  formatCompact,
  formatInt,
  formatPct,
  PhilippinesMap,
  regionLabel,
  TIER_COLOR,
} from "../charts/PhilippinesMap";
import { PriorityQuadrant } from "../charts/PriorityQuadrant";
import { ProvinceTimeline } from "../charts/ProvinceTimeline";

export interface ExplorerProps {
  summary: SummaryData;
  provinces: ProvinceRecord[];
  scenarios: ScenariosData;
  boundaries: BoundariesGeoJSON;
  selectedSlug: string | null;
  onSelectSlug: (slug: string | null) => void;
}

type ViewMode = "map" | "quadrant";

const LENS_OPTIONS: Array<{ id: RankingLens; label: string; hint: string }> = [
  { id: "main", label: "Composite Main", hint: "Equal weight: tonnes at risk, % loss, and 2023 poverty" },
  { id: "tonnes", label: "Tonnes at Risk", hint: "Dry-season palay volume exposed (omits poverty)" },
  { id: "loss_pct", label: "% Loss", hint: "Typical percentage crop hit (omits poverty)" },
  { id: "tonnes_x_poverty", label: "Tonnes × Poverty", hint: "Exposed volume weighted by 2023 poverty rate" },
  { id: "actual_2324", label: "2023–24 Replay", hint: "Single-event actual harvest loss in 2023–24" },
];

const ONI_OPTIONS: Array<{ id: OniScenarioKey; label: string; tag?: string }> = [
  { id: "typical", label: "Typical (Validated)" },
  { id: "2.4", label: "ONI 2.4", tag: "1997–98 strength" },
  { id: "2.6", label: "ONI 2.6", tag: "2015–16 strength" },
  { id: "3", label: "ONI 3.0", tag: "Extrapolation" },
];

export function Explorer({
  summary,
  provinces,
  scenarios,
  boundaries,
  selectedSlug,
  onSelectSlug,
}: ExplorerProps) {
  const reduceMotion = useReducedMotion();
  const [view, setView] = useState<ViewMode>("map");
  const [lens, setLens] = useState<RankingLens>("main");
  const [scenario, setScenario] = useState<OniScenarioKey>("typical");
  const [sensitivityOpen, setSensitivityOpen] = useState(false);
  const [hoveredSlug, setHoveredSlug] = useState<string | null>(null);
  const [showAllRanked, setShowAllRanked] = useState(false);

  // Search combobox state
  const [query, setQuery] = useState("");
  const [searchFocused, setSearchFocused] = useState(false);
  const searchWrapRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const onPointerDown = (e: PointerEvent) => {
      if (searchWrapRef.current && !searchWrapRef.current.contains(e.target as Node)) {
        setSearchFocused(false);
      }
    };
    window.addEventListener("pointerdown", onPointerDown);
    return () => window.removeEventListener("pointerdown", onPointerDown);
  }, []);

  const bySlug = useMemo(() => {
    const m = new Map<string, ProvinceRecord>();
    for (const p of provinces) m.set(p.slug, p);
    return m;
  }, [provinces]);

  const selectedProvince = selectedSlug ? bySlug.get(selectedSlug) ?? null : null;

  const searchMatches = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return provinces.slice(0, 8);
    return provinces
      .filter(
        (p) =>
          p.province.toLowerCase().includes(q) || regionLabel(p.region).toLowerCase().includes(q),
      )
      .slice(0, 8);
  }, [provinces, query]);

  const rankedList = useMemo(() => {
    return provinces
      .filter((p) => p.ranks[lens] != null)
      .sort((a, b) => (a.ranks[lens] as number) - (b.ranks[lens] as number));
  }, [provinces, lens]);

  const visibleRows = showAllRanked ? rankedList : rankedList.slice(0, 14);
  const isWhatIf = scenario !== "typical";
  const activeNationalScenario = isWhatIf
    ? scenarios.national.find((s) => String(s.oni) === scenario) ?? null
    : null;

  const activeLensMeta = LENS_OPTIONS.find((l) => l.id === lens) ?? LENS_OPTIONS[0];
  const natIrrPct =
    summary.national.by_ecosystem.find((e) => e.ecosystem === "irrigated")?.loss_pct ?? 6.33;
  const natRainPct =
    summary.national.by_ecosystem.find((e) => e.ecosystem === "rainfed")?.loss_pct ?? 16.68;

  const handlePickProvince = (slug: string) => {
    onSelectSlug(slug);
    setQuery("");
    setSearchFocused(false);
  };

  return (
    <section
      id="explorer"
      className="mx-auto max-w-[1360px] border-t border-black/[0.08] px-6 py-24 sm:px-10 lg:px-12 lg:py-32"
    >
      {/* Clean section header — no eyebrow */}
      <div className="max-w-2xl">
        <h2 className="text-3xl font-semibold tracking-[-0.03em] text-[#111814] sm:text-4xl lg:text-[2.75rem] lg:leading-[1.08]">
          Explore all 73 provinces
        </h2>
        <p className="mt-4 max-w-[64ch] text-[15.5px] leading-relaxed text-[#525b56]">
          Select any province on the map, quadrant, or ranking list to inspect its typical dry-season
          risk, irrigated versus rainfed uncertainty, and 39-year PSA palay record.
        </p>
      </div>

      {/* Controls Bar */}
      <div className="mt-10 space-y-5 border-y border-black/[0.08] py-5">
        {/* Top Row: Search, View Switcher, Sensitivity Toggle */}
        <div className="flex flex-col gap-3.5 lg:flex-row lg:items-center lg:justify-between">
          {/* Search combobox */}
          <div ref={searchWrapRef} className="relative w-full lg:max-w-sm">
            <label htmlFor="province-search" className="sr-only">
              Find any of the 73 parent provinces
            </label>
            <div className="relative flex items-center">
              <MagnifyingGlass
                size={16}
                weight="regular"
                className="pointer-events-none absolute left-3.5 text-[#525b56]"
              />
              <input
                id="province-search"
                type="text"
                value={query}
                onFocus={() => setSearchFocused(true)}
                onChange={(e) => {
                  setQuery(e.target.value);
                  setSearchFocused(true);
                }}
                onKeyDown={(e) => {
                  if (e.key === "Escape") {
                    setSearchFocused(false);
                    (e.target as HTMLInputElement).blur();
                  } else if (e.key === "Enter" && searchMatches.length > 0) {
                    e.preventDefault();
                    handlePickProvince(searchMatches[0].slug);
                  }
                }}
                placeholder="Find a province (e.g. Iloilo, Bohol, Sulu)..."
                className="w-full rounded-full border border-black/[0.12] bg-white py-2 pl-10 pr-9 text-[13.5px] text-[#111814] placeholder:text-[#525b56]/70 focus:border-[#54278f] focus:outline-none"
                role="combobox"
                aria-expanded={searchFocused}
                aria-controls="province-search-listbox"
                aria-autocomplete="list"
              />
              {query && (
                <button
                  type="button"
                  onClick={() => setQuery("")}
                  aria-label="Clear search"
                  className="pressable absolute right-2.5 rounded-full p-1 text-[#525b56] hover:text-[#111814]"
                >
                  <X size={14} />
                </button>
              )}
            </div>

            <AnimatePresence>
              {searchFocused && (
                <motion.ul
                  id="province-search-listbox"
                  role="listbox"
                  initial={{ opacity: 0, y: 4 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: 2 }}
                  transition={{ duration: 0.14 }}
                  className="absolute left-0 right-0 top-[calc(100%+6px)] z-30 max-h-72 overflow-y-auto rounded-[12px] border border-black/[0.1] bg-white py-1.5 shadow-[0_12px_32px_-8px_rgba(17,24,20,0.16)]"
                >
                  {searchMatches.length === 0 ? (
                    <li className="px-4 py-3 text-[13px] text-[#525b56]">
                      No province matches "{query}".
                    </li>
                  ) : (
                    searchMatches.map((p) => (
                      <li key={p.slug} role="option" aria-selected={p.slug === selectedSlug}>
                        <button
                          type="button"
                          onClick={() => handlePickProvince(p.slug)}
                          className="flex w-full items-center justify-between gap-3 px-4 py-2 text-left text-[13px] hover:bg-[#fafafa]"
                        >
                          <span>
                            <span className="font-medium text-[#111814]">{p.province}</span>
                            <span className="ml-2 text-[12px] text-[#525b56]">
                              {regionLabel(p.region)}
                            </span>
                          </span>
                          <span className="shrink-0 font-mono-data text-[11.5px] text-[#525b56]">
                            {p.ranked && p.ranks.main != null ? `#${p.ranks.main}` : "Unranked"}
                          </span>
                        </button>
                      </li>
                    ))
                  )}
                </motion.ul>
              )}
            </AnimatePresence>
          </div>

          {/* View Switcher + Sensitivity Toggle */}
          <div className="flex flex-wrap items-center gap-2.5">
            <div
              className="inline-flex rounded-full border border-black/[0.1] bg-[#fafafa] p-1"
              role="tablist"
              aria-label="Explorer visualization mode"
            >
              {(
                [
                  { id: "map", label: "Philippine Map", Icon: MapTrifold },
                  { id: "quadrant", label: "Priority Quadrant", Icon: ChartScatter },
                ] as const
              ).map(({ id, label, Icon }) => {
                const active = view === id;
                return (
                  <button
                    key={id}
                    type="button"
                    role="tab"
                    aria-selected={active}
                    onClick={() => setView(id)}
                    className={`pressable relative inline-flex items-center gap-1.5 whitespace-nowrap rounded-full px-3.5 py-1.5 text-[13px] font-medium ${
                      active ? "text-white" : "text-[#525b56] hover:text-[#111814]"
                    }`}
                  >
                    {active && (
                      <motion.span
                        layoutId="explorer-view-pill"
                        transition={
                          reduceMotion
                            ? { duration: 0.01 }
                            : { type: "spring", bounce: 0, duration: 0.32 }
                        }
                        className="absolute inset-0 rounded-full bg-[#111814]"
                      />
                    )}
                    <Icon size={15} className="relative z-10" />
                    <span className="relative z-10">{label}</span>
                  </button>
                );
              })}
            </div>

            <button
              type="button"
              onClick={() => setSensitivityOpen((o) => !o)}
              aria-expanded={sensitivityOpen}
              className={`pressable inline-flex items-center gap-1.5 whitespace-nowrap rounded-full border px-3.5 py-2 text-[12.5px] font-medium ${
                isWhatIf
                  ? "border-[#b07418] bg-[#b07418]/10 text-[#7a4e0d]"
                  : sensitivityOpen
                    ? "border-[#111814] bg-white text-[#111814]"
                    : "border-black/[0.12] bg-white text-[#525b56] hover:border-black/[0.25] hover:text-[#111814]"
              }`}
            >
              <SlidersHorizontal size={14} />
              <span>
                {isWhatIf
                  ? `Sensitivity: ONI ${scenario === "3" ? "3.0" : scenario}`
                  : "Sensitivity: Unvalidated ONI What-Ifs"}
              </span>
            </button>
          </div>
        </div>

        {/* Collapsible Sensitivity Strip */}
        <AnimatePresence initial={false}>
          {(sensitivityOpen || isWhatIf) && (
            <motion.div
              initial={reduceMotion ? false : { opacity: 0, height: 0 }}
              animate={{ opacity: 1, height: "auto" }}
              exit={reduceMotion ? { opacity: 0 } : { opacity: 0, height: 0 }}
              transition={{ type: "spring", bounce: 0, duration: 0.3 }}
              className="overflow-hidden"
            >
              <div className="space-y-3 border-t border-black/[0.06] pt-4">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="flex flex-wrap items-center gap-1.5">
                    {ONI_OPTIONS.map((opt) => {
                      const active = scenario === opt.id;
                      return (
                        <button
                          key={opt.id}
                          type="button"
                          onClick={() => setScenario(opt.id)}
                          className={`pressable inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-[12.5px] font-medium tabular-nums ${
                            active
                              ? opt.id === "typical"
                                ? "border-[#111814] bg-[#111814] text-white"
                                : "border-[#b07418] bg-[#b07418] text-white"
                              : "border-black/[0.1] bg-white text-[#525b56] hover:border-black/[0.25] hover:text-[#111814]"
                          }`}
                        >
                          <span>{opt.label}</span>
                          {opt.tag && (
                            <span className={`text-[11px] ${active ? "text-white/80" : "text-[#98a09b]"}`}>
                              · {opt.tag}
                            </span>
                          )}
                        </button>
                      );
                    })}
                  </div>
                  {isWhatIf && (
                    <button
                      type="button"
                      onClick={() => setScenario("typical")}
                      className="pressable text-[12.5px] font-medium text-[#7a4e0d] underline underline-offset-4 hover:text-[#111814]"
                    >
                      Return to validated typical
                    </button>
                  )}
                </div>

                {/* Permanent amber disclaimer whenever ONI what-if is open/active */}
                <div className="flex items-start gap-2.5 rounded-[10px] border border-[#b07418]/30 bg-[#b07418]/[0.05] px-3.5 py-2.5 text-[12.5px] leading-relaxed text-[#7a4e0d]">
                  <WarningCircle size={16} className="mt-0.5 shrink-0 text-[#b07418]" />
                  <div>
                    <p>{scenarios.disclaimer}</p>
                    {activeNationalScenario && (
                      <p className="mt-1 font-medium tabular-nums text-[#5c3906]">
                        National ONI {scenario === "3" ? "3.0" : scenario} what-if:{" "}
                        {formatInt(activeNationalScenario.palay_t)} t palay ·{" "}
                        {formatInt(activeNationalScenario.milled_t)} t milled rice (
                        {formatPct(activeNationalScenario.loss_pct)}%) ·{" "}
                        {formatCompact(activeNationalScenario.people_eaten)} people's annual rice eaten.
                      </p>
                    )}
                  </div>
                </div>
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Second Row: Ranking Lenses + Firm Core Quick-Jump Chips */}
        <div className="flex flex-col gap-4 border-t border-black/[0.06] pt-4 xl:flex-row xl:items-center xl:justify-between">
          <div className="flex flex-wrap items-center gap-x-5 gap-y-2" role="tablist" aria-label="Ranking lens">
            {LENS_OPTIONS.map((opt) => {
              const active = lens === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => setLens(opt.id)}
                  className={`pressable relative pb-1.5 text-[13px] font-medium whitespace-nowrap ${
                    active ? "text-[#111814]" : "text-[#525b56] hover:text-[#111814]"
                  }`}
                >
                  {opt.label}
                  {active && (
                    <motion.span
                      layoutId="lens-underline"
                      transition={
                        reduceMotion
                          ? { duration: 0.01 }
                          : { type: "spring", bounce: 0, duration: 0.3 }
                      }
                      className="absolute bottom-0 left-0 right-0 h-[2px] bg-[#c2452d]"
                    />
                  )}
                </button>
              );
            })}
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            <span className="mr-1 text-[11.5px] font-medium text-[#525b56]">Firm core:</span>
            {summary.firm_core.map((fc) => {
              const active = selectedSlug === fc.slug;
              return (
                <button
                  key={fc.slug}
                  type="button"
                  onClick={() => onSelectSlug(fc.slug)}
                  onPointerEnter={() => setHoveredSlug(fc.slug)}
                  onPointerLeave={() => setHoveredSlug(null)}
                  className={`pressable inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[12px] font-medium ${
                    active
                      ? "border-[#54278f] bg-[#54278f] text-white"
                      : "border-black/[0.1] bg-white text-[#111814] hover:border-[#54278f]/50"
                  }`}
                >
                  <span
                    className="h-1.5 w-1.5 rounded-full"
                    style={{ background: active ? "#ffffff" : "#54278f" }}
                  />
                  {fc.province}
                </button>
              );
            })}
            {selectedSlug && (
              <button
                type="button"
                onClick={() => onSelectSlug(null)}
                className="pressable ml-1 rounded-full border border-black/[0.14] px-2.5 py-1 text-[12px] font-medium text-[#525b56] hover:border-[#111814] hover:text-[#111814]"
              >
                Reset national
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Main Two-Column Explorer Stage */}
      <div className="mt-10 grid grid-cols-1 items-start gap-12 lg:grid-cols-12 lg:gap-14">
        {/* Left Canvas: Map or Quadrant (~58%) */}
        <div className="lg:col-span-7">
          {view === "map" ? (
            <PhilippinesMap
              boundaries={boundaries}
              provinces={provinces}
              scenarios={scenarios}
              lens={lens}
              scenario={scenario}
              hoveredSlug={hoveredSlug}
              selectedSlug={selectedSlug}
              onHoverSlug={setHoveredSlug}
              onSelectSlug={(slug) => onSelectSlug(slug)}
            />
          ) : (
            <PriorityQuadrant
              provinces={provinces}
              medians={summary.quadrant_medians}
              scenarios={scenarios}
              scenario={scenario}
              hoveredSlug={hoveredSlug}
              selectedSlug={selectedSlug}
              onHoverSlug={setHoveredSlug}
              onSelectSlug={(slug) => onSelectSlug(slug)}
            />
          )}
        </div>

        {/* Right Column: Live Province Inspector or Ranked List (~42%) */}
        <div className="lg:sticky lg:top-10 lg:col-span-5">
          <AnimatePresence mode="wait">
            {selectedProvince ? (
              <motion.div
                key={`inspector-${selectedProvince.slug}`}
                initial={reduceMotion ? false : { opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                exit={reduceMotion ? { opacity: 0 } : { opacity: 0, y: -6 }}
                transition={{ type: "spring", bounce: 0, duration: 0.3 }}
              >
                <ProvinceInspector
                  province={selectedProvince}
                  lens={lens}
                  scenario={scenario}
                  scenarios={scenarios}
                  natIrrPct={natIrrPct}
                  natRainPct={natRainPct}
                  onBack={() => onSelectSlug(null)}
                />
              </motion.div>
            ) : (
              <motion.div
                key={`list-${lens}-${scenario}`}
                initial={reduceMotion ? false : { opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                exit={reduceMotion ? { opacity: 0 } : { opacity: 0, y: -4 }}
                transition={{ type: "spring", bounce: 0, duration: 0.28 }}
                className="space-y-6"
              >
                {/* National Baseline Strip */}
                <div className="border-b border-black/[0.08] pb-5">
                  <div className="flex items-baseline justify-between gap-3">
                    <h3 className="text-[19px] font-semibold tracking-[-0.02em] text-[#111814]">
                      {isWhatIf
                        ? `National ONI ${scenario === "3" ? "3.0" : scenario} what-if`
                        : "National typical El Niño risk"}
                    </h3>
                    <span className="font-mono-data text-[11.5px] text-[#525b56]">
                      69 ranked · 4 unranked
                    </span>
                  </div>
                  <p className="mt-1 text-[13px] text-[#525b56]">{activeLensMeta.hint}.</p>

                  <div className="mt-4 grid grid-cols-3 gap-4 tabular-nums">
                    <div>
                      <p className="text-[11.5px] text-[#525b56]">Milled rice</p>
                      <p className="mt-0.5 text-[22px] font-semibold tracking-[-0.02em] text-[#111814]">
                        <AnimatedStat
                          value={
                            activeNationalScenario
                              ? activeNationalScenario.milled_t
                              : summary.national.typical_milled_t
                          }
                          suffix=" t"
                          animateOnMount
                        />
                      </p>
                    </div>
                    <div>
                      <p className="text-[11.5px] text-[#525b56]">Palay</p>
                      <p className="mt-0.5 text-[22px] font-semibold tracking-[-0.02em] text-[#111814]">
                        <AnimatedStat
                          value={
                            activeNationalScenario
                              ? activeNationalScenario.palay_t
                              : summary.national.typical_palay_t
                          }
                          suffix=" t"
                          animateOnMount
                        />
                      </p>
                    </div>
                    <div>
                      <p className="text-[11.5px] text-[#525b56]">People fed (eaten)</p>
                      <p className="mt-0.5 text-[22px] font-semibold tracking-[-0.02em] text-[#c2452d]">
                        <AnimatedStat
                          value={
                            (activeNationalScenario
                              ? activeNationalScenario.people_eaten
                              : summary.national.people_eaten) / 1e6
                          }
                          decimals={2}
                          suffix="M"
                          animateOnMount
                        />
                      </p>
                    </div>
                  </div>
                </div>

                {/* Synced Ranked List */}
                <div>
                  <div className="mb-2 flex items-center justify-between text-[11.5px] text-[#525b56]">
                    <span>
                      {lens === "actual_2324"
                        ? "2023–24 single-event harvest loss"
                        : "6–7 firm core + close margin"}
                    </span>
                    <span className="font-mono-data">Milled rice · % loss</span>
                  </div>

                  <div className="divide-y divide-black/[0.06] border-t border-black/[0.08]">
                    {visibleRows.map((p, idx) => {
                      const rank = p.ranks[lens] ?? idx + 1;
                      const isHovered = hoveredSlug === p.slug;
                      const showMarginDivider = idx === 7 && lens !== "actual_2324";

                      const whatIfSlice = isWhatIf ? scenarios.by_oni[scenario]?.[p.slug] : undefined;
                      const milledVal =
                        lens === "actual_2324"
                          ? p.actual_2324?.milled_loss_t ?? 0
                          : whatIfSlice
                            ? whatIfSlice.milled_t
                            : p.milled_risk_t ?? 0;
                      const pctVal =
                        lens === "actual_2324"
                          ? p.actual_2324?.loss_pct ?? 0
                          : whatIfSlice
                            ? whatIfSlice.loss_pct
                            : p.loss_pct ?? 0;

                      return (
                        <div key={p.slug}>
                          {showMarginDivider && (
                            <div className="flex items-center gap-3 py-2 text-[11px] font-medium text-[#525b56]">
                              <span className="h-px flex-1 bg-black/[0.08]" />
                              <span>Margin (ranks 8–14)</span>
                              <span className="h-px flex-1 bg-black/[0.08]" />
                            </div>
                          )}
                          <button
                            type="button"
                            onClick={() => onSelectSlug(p.slug)}
                            onPointerEnter={() => setHoveredSlug(p.slug)}
                            onPointerLeave={() => setHoveredSlug(null)}
                            className={`pressable flex w-full items-center justify-between gap-3 py-2.5 text-left transition-colors ${
                              isHovered ? "bg-[#fafafa] px-2 -mx-2 rounded-md" : ""
                            }`}
                          >
                            <div className="flex min-w-0 items-center gap-3">
                              <span
                                className={`w-6 shrink-0 font-mono-data text-[12px] ${
                                  p.firm_core && lens === "main"
                                    ? "font-semibold text-[#54278f]"
                                    : "text-[#98a09b]"
                                }`}
                              >
                                {String(rank).padStart(2, "0")}
                              </span>
                              <div className="min-w-0">
                                <div className="flex items-center gap-1.5">
                                  <span className="truncate text-[14px] font-medium text-[#111814]">
                                    {p.province}
                                  </span>
                                  {p.firm_core && (
                                    <span
                                      className="h-1.5 w-1.5 shrink-0 rounded-full bg-[#54278f]"
                                      title="Firm core priority province"
                                    />
                                  )}
                                </div>
                                <p className="truncate text-[11.5px] text-[#525b56]">
                                  {regionLabel(p.region)}
                                </p>
                              </div>
                            </div>

                            <div className="shrink-0 text-right font-mono-data text-[12.5px] tabular-nums">
                              <span className="font-medium text-[#111814]">
                                {milledVal < 0
                                  ? `+${formatInt(Math.abs(milledVal))} t`
                                  : `${formatInt(milledVal)} t`}
                              </span>
                              <span
                                className={`ml-2 inline-block w-14 text-right ${
                                  pctVal < 0 ? "text-[#3b7a6c]" : "text-[#c2452d]"
                                }`}
                              >
                                {pctVal < 0
                                  ? `+${formatPct(Math.abs(pctVal))}%`
                                  : `-${formatPct(pctVal)}%`}
                              </span>
                            </div>
                          </button>
                        </div>
                      );
                    })}
                  </div>

                  {rankedList.length > 14 && (
                    <div className="mt-4 flex items-center justify-between border-t border-black/[0.08] pt-3">
                      <button
                        type="button"
                        onClick={() => setShowAllRanked((s) => !s)}
                        className="pressable text-[13px] font-medium text-[#111814] underline underline-offset-4 hover:text-[#c2452d]"
                      >
                        {showAllRanked
                          ? "Show top 14 only"
                          : `Show all ${rankedList.length} ranked provinces`}
                      </button>
                      <span className="text-[11.5px] text-[#98a09b]">Click any row to inspect</span>
                    </div>
                  )}
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </div>
    </section>
  );
}

/* ------------------------------------------------------------------ */
/* Live Province Inspector                                             */
/* ------------------------------------------------------------------ */

function ProvinceInspector({
  province,
  lens,
  scenario,
  scenarios,
  natIrrPct,
  natRainPct,
  onBack,
}: {
  province: ProvinceRecord;
  lens: RankingLens;
  scenario: OniScenarioKey;
  scenarios: ScenariosData;
  natIrrPct: number;
  natRainPct: number;
  onBack: () => void;
}) {
  const isWhatIf = scenario !== "typical";
  const whatIfSlice = isWhatIf ? scenarios.by_oni[scenario]?.[province.slug] : undefined;

  const displayMilled =
    lens === "actual_2324" && province.actual_2324
      ? province.actual_2324.milled_loss_t
      : whatIfSlice
        ? whatIfSlice.milled_t
        : province.milled_risk_t;

  const displayPalay =
    lens === "actual_2324" && province.actual_2324
      ? province.actual_2324.palay_loss_t
      : whatIfSlice
        ? whatIfSlice.palay_t
        : province.palay_risk_t;

  const displayLossPct =
    lens === "actual_2324" && province.actual_2324
      ? province.actual_2324.loss_pct
      : whatIfSlice
        ? whatIfSlice.loss_pct
        : province.loss_pct;

  const isGain = (displayLossPct ?? 0) < 0;

  return (
    <div className="space-y-6">
      {/* Header row */}
      <div className="flex items-center justify-between gap-3">
        <button
          type="button"
          onClick={onBack}
          className="pressable inline-flex items-center gap-1.5 text-[13px] font-medium text-[#525b56] hover:text-[#111814]"
        >
          <ArrowLeft size={15} />
          <span>Back to ranked list</span>
        </button>

        <div className="flex items-center gap-2">
          {province.firm_core && (
            <span className="rounded-full bg-[#54278f]/10 px-2.5 py-0.5 text-[11.5px] font-medium text-[#54278f]">
              Firm core #{province.firm_core_order}
            </span>
          )}
          <span
            className="inline-flex items-center gap-1.5 rounded-full border border-black/[0.08] px-2.5 py-0.5 text-[11.5px] font-medium"
            style={{ color: TIER_COLOR[province.tier] }}
          >
            <span
              className="h-1.5 w-1.5 rounded-full"
              style={{ background: TIER_COLOR[province.tier] }}
            />
            {province.tier}
          </span>
        </div>
      </div>

      {/* Province Title */}
      <div>
        <h3 className="text-3xl font-semibold tracking-[-0.03em] text-[#111814]">
          {province.province}
        </h3>
        <p className="mt-1 text-[13.5px] text-[#525b56]">{regionLabel(province.region)}</p>
      </div>

      {/* Guardrail 1 Notice for Unranked Provinces */}
      {!province.ranked ? (
        <div className="space-y-4">
          <div className="rounded-[12px] border border-[#b07418]/35 bg-[#b07418]/[0.05] p-4 text-[13.5px] leading-relaxed text-[#7a4e0d]">
            <p className="font-semibold text-[#5c3906]">Unranked does not mean zero risk</p>
            <p className="mt-1.5">
              {province.unranked_reason ??
                "Excluded because dry-season palay fell below the 500 t quarterly floor or was harvested only in Q3."}
            </p>
          </div>

          <div className="grid grid-cols-2 gap-6 border-t border-black/[0.08] pt-4 tabular-nums">
            <div>
              <p className="text-[12px] text-[#525b56]">2023 PSA poverty rate</p>
              <p className="mt-1 text-[26px] font-semibold tracking-[-0.02em] text-[#111814]">
                {province.poverty_pct != null ? (
                  <AnimatedStat value={province.poverty_pct} decimals={1} suffix="%" animateOnMount />
                ) : (
                  "—"
                )}
              </p>
            </div>
            <div>
              <p className="text-[12px] text-[#525b56]">Dry-season series</p>
              <p className="mt-1 text-[16px] font-medium text-[#525b56]">Below 500 t floor</p>
            </div>
          </div>

          <ProvinceTimeline province={province} />
        </div>
      ) : (
        <>
          {/* 4-Metric Animated KPI Strip */}
          <div className="grid grid-cols-2 gap-x-6 gap-y-5 border-t border-black/[0.08] pt-5 tabular-nums">
            <div>
              <p className="text-[12px] text-[#525b56]">
                {isWhatIf
                  ? `ONI ${scenario === "3" ? "3.0" : scenario} milled rice`
                  : lens === "actual_2324"
                    ? "2023–24 milled rice"
                    : isGain
                      ? "Typical milled gain"
                      : "Milled rice at risk"}
              </p>
              <p
                className={`mt-1 text-[26px] font-semibold tracking-[-0.02em] ${
                  isGain ? "text-[#3b7a6c]" : "text-[#111814]"
                }`}
              >
                {displayMilled != null ? (
                  <AnimatedStat
                    value={Math.abs(displayMilled)}
                    prefix={isGain ? "+" : ""}
                    suffix=" t"
                    animateOnMount
                  />
                ) : (
                  "—"
                )}
              </p>
            </div>

            <div>
              <p className="text-[12px] text-[#525b56]">
                {isGain ? "Typical palay gain" : "Palay at risk"}
              </p>
              <p className="mt-1 text-[26px] font-semibold tracking-[-0.02em] text-[#111814]">
                {displayPalay != null ? (
                  <AnimatedStat
                    value={Math.abs(displayPalay)}
                    prefix={isGain ? "+" : ""}
                    suffix=" t"
                    animateOnMount
                  />
                ) : (
                  "—"
                )}
              </p>
            </div>

            <div>
              <p className="text-[12px] text-[#525b56]">
                {isWhatIf
                  ? "What-if % loss"
                  : lens === "actual_2324"
                    ? "2023–24 % change"
                    : isGain
                      ? "Typical % gain"
                      : "Typical % loss"}
              </p>
              <p
                className={`mt-1 text-[26px] font-semibold tracking-[-0.02em] ${
                  isGain ? "text-[#3b7a6c]" : "text-[#c2452d]"
                }`}
              >
                {displayLossPct != null ? (
                  <AnimatedStat
                    value={Math.abs(displayLossPct)}
                    decimals={1}
                    prefix={isGain ? "+" : "-"}
                    suffix="%"
                    animateOnMount
                  />
                ) : (
                  "—"
                )}
              </p>
            </div>

            <div>
              <p className="text-[12px] text-[#525b56]">2023 poverty (PSA)</p>
              <p className="mt-1 text-[26px] font-semibold tracking-[-0.02em] text-[#111814]">
                {province.poverty_pct != null ? (
                  <AnimatedStat value={province.poverty_pct} decimals={1} suffix="%" animateOnMount />
                ) : (
                  "—"
                )}
              </p>
            </div>
          </div>

          {/* Ecosystem Breakdown (Irrigated vs. Rainfed 80% CI) */}
          <EcosystemCIBars
            irrigated={province.ecosystems.irrigated}
            rainfed={province.ecosystems.rainfed}
            natIrrPct={natIrrPct}
            natRainPct={natRainPct}
          />

          {/* Ranking Stability Matrix */}
          <div className="border-t border-black/[0.08] pt-5">
            <div className="flex items-baseline justify-between gap-2">
              <h4 className="text-[13px] font-semibold tracking-[-0.01em] text-[#111814]">
                Rank across four lenses
              </h4>
              {province.redraw_top10_share != null && (
                <span className="font-mono-data text-[12px] font-medium text-[#54278f] tabular-nums">
                  {formatPct(province.redraw_top10_share)}% in top-10 redraws
                </span>
              )}
            </div>

            <div className="mt-3 grid grid-cols-4 gap-2 tabular-nums">
              {(
                [
                  { label: "Composite", val: province.ranks.main },
                  { label: "Tonnes", val: province.ranks.tonnes },
                  { label: "% Loss", val: province.ranks.loss_pct },
                  { label: "Vol × Pov", val: province.ranks.tonnes_x_poverty },
                ] as const
              ).map((r) => (
                <div
                  key={r.label}
                  className="rounded-lg border border-black/[0.08] px-2.5 py-2 text-center"
                >
                  <p className="text-[11px] text-[#525b56]">{r.label}</p>
                  <p
                    className={`mt-0.5 font-mono-data text-[15px] font-semibold ${
                      r.val != null && r.val <= 10 ? "text-[#54278f]" : "text-[#111814]"
                    }`}
                  >
                    {r.val != null ? `#${r.val}` : "—"}
                  </p>
                </div>
              ))}
            </div>
            <p className="mt-2 text-[11.5px] leading-snug text-[#525b56]">
              5,000-draw top-10 share reflects long-run vulnerability uncertainty, not 2027 odds.
              {province.people_eaten != null && province.people_eaten > 0 && (
                <>
                  {" "}
                  Typical exposure equals{" "}
                  <strong className="font-medium text-[#111814]">
                    {formatCompact(province.people_eaten)}
                  </strong>{" "}
                  people's annual rice eaten.
                </>
              )}
            </p>
          </div>

          {/* Lazy-Loaded 1987-2025 Quarterly Harvest Chart */}
          <ProvinceTimeline province={province} />
        </>
      )}
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Ecosystem 80% CI Range Bars                                         */
/* ------------------------------------------------------------------ */

function EcosystemCIBars({
  irrigated,
  rainfed,
  natIrrPct,
  natRainPct,
}: {
  irrigated: ProvinceEcosystemDetail | null;
  rainfed: ProvinceEcosystemDetail | null;
  natIrrPct: number;
  natRainPct: number;
}) {
  const minVal = -60;
  const maxVal = 20;
  const toPct = (v: number) =>
    `${Math.max(0, Math.min(100, ((v - minVal) / (maxVal - minVal)) * 100))}%`;
  const zeroLeft = toPct(0);

  const rows: Array<{
    label: string;
    detail: ProvinceEcosystemDetail | null;
    color: string;
    natRef: number;
  }> = [
    { label: "Irrigated", detail: irrigated, color: "#2474a6", natRef: -natIrrPct },
    { label: "Rainfed", detail: rainfed, color: "#955d34", natRef: -natRainPct },
  ];

  return (
    <div className="border-t border-black/[0.08] pt-5">
      <div className="flex items-baseline justify-between">
        <h4 className="text-[13px] font-semibold tracking-[-0.01em] text-[#111814]">
          Irrigated vs. rainfed (80% CI)
        </h4>
        <span className="font-mono-data text-[11px] text-[#98a09b]">-60% to +20% anomaly</span>
      </div>

      <div className="mt-3.5 space-y-4">
        {rows.map(({ label, detail, color, natRef }) => (
          <div key={label} className="space-y-1.5">
            <div className="flex items-baseline justify-between text-[12.5px] tabular-nums">
              <span className="inline-flex items-center gap-2 font-medium text-[#111814]">
                <span className="h-2 w-2 rounded-full" style={{ background: color }} />
                {label}
              </span>
              {detail ? (
                <span className="font-mono-data text-[12px] text-[#525b56]">
                  <strong className="font-semibold text-[#111814]">
                    {detail.typical_pct > 0 ? "+" : ""}
                    {formatPct(detail.typical_pct)}%
                  </strong>{" "}
                  <span className="text-[#98a09b]">
                    ({formatPct(detail.lo80_pct)}% to {detail.hi80_pct > 0 ? "+" : ""}
                    {formatPct(detail.hi80_pct)}%)
                  </span>
                </span>
              ) : (
                <span className="text-[12px] text-[#98a09b]">No kept dry-season series</span>
              )}
            </div>

            {detail && (
              <div className="relative h-5 w-full rounded bg-black/[0.03]">
                {/* Zero reference line */}
                <div
                  className="absolute bottom-0 top-0 w-px bg-black/[0.22]"
                  style={{ left: zeroLeft }}
                />
                {/* National mean tick */}
                <div
                  className="absolute top-0.5 h-4 w-[1.5px] opacity-40"
                  style={{ left: toPct(natRef), background: color }}
                  title={`National ${label.toLowerCase()} mean: ${natRef.toFixed(1)}%`}
                />
                {/* 80% CI interval */}
                <div
                  className="absolute top-1/2 h-[4px] -translate-y-1/2 rounded-full opacity-35"
                  style={{
                    left: toPct(Math.min(detail.lo80_pct, detail.hi80_pct)),
                    width: `calc(${toPct(Math.max(detail.lo80_pct, detail.hi80_pct))} - ${toPct(
                      Math.min(detail.lo80_pct, detail.hi80_pct),
                    )})`,
                    background: color,
                  }}
                />
                {/* Point estimate dot */}
                <div
                  className="absolute top-1/2 h-2.5 w-2.5 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-white shadow-sm"
                  style={{ left: toPct(detail.typical_pct), background: color }}
                />
              </div>
            )}
          </div>
        ))}
      </div>

      <p className="mt-3 text-[11.5px] text-[#98a09b] tabular-nums">
        Vertical line = 0% baseline · Faint ticks = national averages (-{formatPct(natIrrPct)}%
        irrigated, -{formatPct(natRainPct)}% rainfed).
      </p>
    </div>
  );
}
