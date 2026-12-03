import { useEffect, useState } from "react";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import gsap from "gsap";
import { useTuyotData } from "./data/useTuyotData";
import { SmoothScroll } from "./motion/SmoothScroll";
import { Hero } from "./sections/Hero";
import { ScrollyStory } from "./sections/ScrollyStory";
import { StickyPrefixRoll } from "./motion/StickyPrefixRoll";
import { Explorer } from "./sections/Explorer";
import { GuardrailsFooter } from "./sections/GuardrailsFooter";

gsap.registerPlugin(ScrollTrigger);

export default function App() {
  const { data, loading, error, retry } = useTuyotData();
  const [selectedSlug, setSelectedSlug] = useState<string | null>(null);

  useEffect(() => {
    if (!data) return;
    let active = true;
    const refresh = () => {
      if (active) ScrollTrigger.refresh();
    };
    if (document.fonts && document.fonts.ready) {
      document.fonts.ready.then(() => {
        requestAnimationFrame(refresh);
      });
    } else {
      requestAnimationFrame(refresh);
    }
    return () => {
      active = false;
    };
  }, [data]);

  const handleJumpToProvince = (slug: string) => {
    setSelectedSlug(slug);
    const el = document.getElementById("explorer");
    if (el) {
      el.scrollIntoView({ behavior: "smooth", block: "start" });
    }
  };

  if (loading) {
    return (
      <main className="min-h-[100dvh] bg-white px-6 py-20 sm:px-12">
        <div className="mx-auto max-w-[1360px] animate-pulse space-y-10">
          <div className="h-3 w-28 rounded bg-black/[0.06]" />
          <div className="h-24 w-72 rounded bg-black/[0.06]" />
          <div className="h-7 w-96 max-w-full rounded bg-black/[0.05]" />
          <div className="grid grid-cols-2 gap-8 border-t border-black/[0.08] pt-10 lg:grid-cols-4">
            {[0, 1, 2, 3].map((i) => (
              <div key={i} className="space-y-3">
                <div className="h-9 w-28 rounded bg-black/[0.06]" />
                <div className="h-4 w-36 rounded bg-black/[0.04]" />
              </div>
            ))}
          </div>
        </div>
      </main>
    );
  }

  if (error || !data) {
    return (
      <main className="flex min-h-[100dvh] items-center justify-center bg-white px-6">
        <div className="max-w-md space-y-4 text-left">
          <h1 className="text-2xl font-semibold tracking-tight text-[#111814]">
            Could not load Tuyot data
          </h1>
          <p className="text-sm leading-relaxed text-[#525b56]">
            {error ?? "The exported R data files were unavailable."}
          </p>
          <button
            type="button"
            onClick={retry}
            className="pressable inline-flex items-center border border-[#111814] bg-[#111814] px-4 py-2 text-sm font-medium text-white hover:bg-[#1f3329]"
          >
            Try again
          </button>
        </div>
      </main>
    );
  }

  return (
    <SmoothScroll>
      <main className="min-h-[100dvh] bg-white text-[#111814]">
        <Hero summary={data.summary} oniSeasons={data.story.oni_seasons} />
        <ScrollyStory story={data.story} summary={data.summary} />
        <StickyPrefixRoll
          firmCore={data.summary.firm_core}
          onSelectProvince={handleJumpToProvince}
        />
        <div className="relative z-10 rounded-t-[24px] bg-white shadow-[0_-24px_48px_rgba(17,24,20,0.06)]">
        <Explorer
          summary={data.summary}
          provinces={data.provinces}
          scenarios={data.scenarios}
          boundaries={data.boundaries}
          selectedSlug={selectedSlug}
          onSelectSlug={setSelectedSlug}
        />
        </div>
        <GuardrailsFooter summary={data.summary} />
      </main>
    </SmoothScroll>
  );
}
