"use client";

import { useEffect, useRef, useState, useSyncExternalStore } from "react";

const LEGACY_STORAGE_KEY = "agele-panel-layout-v1";
const STORAGE_KEY = "agele-panel-layout-v2";
const LEGACY_DEFAULTS = { markets: 248, ticket: 304, chart: 0.68, order: 0.66 };
export const PANEL_GAP = 12;
export const CHART_MIN_HEIGHT = 220;
export const ACTIVITY_MIN_HEIGHT = 160;
export const DEFAULT_LAYOUT = { markets: 240, ticket: 320, chart: 480 / 702, order: 456 / 780 };
type Layout = typeof DEFAULT_LAYOUT;

export function clamp(value: number, min: number, max: number) {
  return Math.min(Math.max(value, min), Math.max(min, max));
}

export function terminalMinimumHeight(summaryHeight: number) {
  return Math.max(480, summaryHeight + CHART_MIN_HEIGHT + ACTIVITY_MIN_HEIGHT + 4 * PANEL_GAP);
}

const DESKTOP_QUERY = "(min-width: 1024px)";
function subscribeDesktop(onChange: () => void) {
  const query = window.matchMedia(DESKTOP_QUERY);
  query.addEventListener("change", onChange);
  return () => query.removeEventListener("change", onChange);
}

export function useDesktopTerminal() {
  return useSyncExternalStore(
    subscribeDesktop,
    () => window.matchMedia(DESKTOP_QUERY).matches,
    () => false,
  );
}

export function panelWidths(
  width: number,
  desktop: boolean,
  collapsed: boolean,
  layout: Pick<Layout, "markets" | "ticket">,
) {
  const gutters = (desktop ? 2 : 1) * PANEL_GAP;
  const marketsMax = collapsed ? 48 : clamp(width - 360 - gutters - clamp(layout.ticket, 260, 440), 200, 380);
  const markets = collapsed ? 48 : clamp(layout.markets, 200, marketsMax);
  const ticketMax = clamp(width - 360 - gutters - (desktop ? markets : 0), 260, 440);
  return { markets, marketsMax, ticket: clamp(layout.ticket, 260, ticketMax), ticketMax };
}

export function parseLayout(raw: string | null, legacy = false): Layout {
  try {
    const value = JSON.parse(raw ?? "null");
    return Object.fromEntries(
      (Object.keys(DEFAULT_LAYOUT) as Array<keyof Layout>).map((key) => {
        const fallback = DEFAULT_LAYOUT[key];
        const saved = value?.[key];
        const [min, max] = key === "markets" ? [200, 380] : key === "ticket" ? [260, 440] : [0, 1];
        const valid =
          typeof saved === "number" && Number.isFinite(saved) && (!legacy || saved !== LEGACY_DEFAULTS[key]);
        return [key, valid ? clamp(saved, min, max) : fallback];
      }),
    ) as Layout;
  } catch {
    return { ...DEFAULT_LAYOUT };
  }
}

export function usePanelLayout() {
  const [layout, setLayout] = useState(DEFAULT_LAYOUT);
  useEffect(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      const legacy = saved === null ? localStorage.getItem(LEGACY_STORAGE_KEY) : null;
      const next = legacy === null ? parseLayout(saved) : parseLayout(legacy, true);
      setLayout(next);
      if (legacy !== null) localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
    } catch {
      /* Storage is optional. */
    }
  }, []);
  const update = (patch: Partial<Layout>) =>
    setLayout((previous) => {
      const next = { ...previous, ...patch };
      try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
      } catch {
        /* Storage is optional. */
      }
      return next;
    });
  return { layout, update };
}

export function usePanelSize(axis: "both" | "width" | "height" = "both") {
  const [element, ref] = useState<HTMLElement | null>(null);
  const [size, setSize] = useState({ width: 0, height: 0 });
  const latest = useRef(size);
  useEffect(() => {
    if (!element) return;
    const observer = new ResizeObserver(([entry]) => {
      const { width, height } = entry.contentRect;
      const previous = latest.current;
      const sameWidth = axis === "height" || previous.width === width;
      const sameHeight = axis === "width" || previous.height === height;
      if (sameWidth && sameHeight) return;
      const next = { width, height };
      latest.current = next;
      setSize(next);
    });
    observer.observe(element);
    return () => observer.disconnect();
  }, [element, axis]);
  return { ref, ...size };
}
