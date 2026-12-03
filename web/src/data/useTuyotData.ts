import { useCallback, useEffect, useRef, useState } from "react";
import type {
  BoundariesGeoJSON,
  ProvinceHistoryData,
  ProvinceRecord,
  ScenariosData,
  StoryData,
  SummaryData,
  TuyotBundle,
} from "./types";

export function useTuyotData() {
  const [data, setData] = useState<TuyotBundle | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [summaryRes, storyRes, provincesRes, scenariosRes, boundariesRes] = await Promise.all([
        fetch("/data/summary.json"),
        fetch("/data/story.json"),
        fetch("/data/provinces.json"),
        fetch("/data/scenarios.json"),
        fetch("/data/boundaries_1987.geojson"),
      ]);

      if (!summaryRes.ok || !storyRes.ok || !provincesRes.ok || !scenariosRes.ok || !boundariesRes.ok) {
        throw new Error("Could not load Tuyot exported datasets from /data/.");
      }

      const [summary, story, provinces, scenarios, boundaries] = (await Promise.all([
        summaryRes.json(),
        storyRes.json(),
        provincesRes.json(),
        scenariosRes.json(),
        boundariesRes.json(),
      ])) as [SummaryData, StoryData, ProvinceRecord[], ScenariosData, BoundariesGeoJSON];

      setData({ summary, story, provinces, scenarios, boundaries });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load data.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  return { data, loading, error, retry: load };
}

export function useProvinceHistory(slug: string | null) {
  const cacheRef = useRef<Map<string, ProvinceHistoryData>>(new Map());
  const [history, setHistory] = useState<ProvinceHistoryData | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const fetchSlug = useCallback(async (targetSlug: string) => {
    const cached = cacheRef.current.get(targetSlug);
    if (cached) {
      setHistory(cached);
      setError(null);
      setLoading(false);
      return;
    }

    setLoading(true);
    setError(null);
    try {
      const res = await fetch(`/data/provinces/${targetSlug}.json`);
      if (!res.ok) {
        throw new Error(`Could not load harvest history for ${targetSlug}.`);
      }
      const parsed = (await res.json()) as ProvinceHistoryData;
      cacheRef.current.set(targetSlug, parsed);
      setHistory(parsed);
    } catch (err) {
      setHistory(null);
      setError(err instanceof Error ? err.message : "Failed to load province history.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (!slug) {
      setHistory(null);
      setError(null);
      setLoading(false);
      return;
    }
    void fetchSlug(slug);
  }, [slug, fetchSlug]);

  const retry = useCallback(() => {
    if (slug) {
      cacheRef.current.delete(slug);
      void fetchSlug(slug);
    }
  }, [slug, fetchSlug]);

  return { history, loading, error, retry };
}
