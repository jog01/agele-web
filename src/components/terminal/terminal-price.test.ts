// @vitest-environment jsdom

import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { createElement } from "react";
import { afterEach, expect, it, vi } from "vitest";
import { pulseQuery } from "@/hooks/use-pulse";
import type { Token, Trade } from "@/lib/api/client";
import type { PulseSnapshot, PulseToken } from "@/lib/api/pulse";
import { tokenQueries } from "@/lib/api/queries";
import { useTerminalStore } from "@/stores/terminal";
import { Terminal } from "./terminal";

const { listeners, setData } = vi.hoisted(() => ({
  listeners: new Map<string, (data: unknown) => void>(),
  setData: vi.fn(),
}));

vi.mock("@/lib/realtime", () => ({
  realtime: {
    subscribe: (topic: string, listener: (data: unknown) => void) => {
      listeners.set(topic, listener);
      return () => listeners.delete(topic);
    },
    onReconnect: () => () => {},
  },
}));
vi.mock("lightweight-charts", () => ({
  CandlestickSeries: "candles",
  LineSeries: "line",
  HistogramSeries: "volume",
  ColorType: { Solid: "solid" },
  PriceScaleMode: { Normal: 0 },
  createChart: () => ({
    addSeries: (kind: string) => ({
      setData: kind === "candles" ? setData : vi.fn(),
      applyOptions: vi.fn(),
      priceScale: () => ({ applyOptions: vi.fn() }),
    }),
    subscribeCrosshairMove: vi.fn(),
    timeScale: () => ({ fitContent: vi.fn() }),
    priceScale: () => ({ applyOptions: vi.fn() }),
    remove: vi.fn(),
  }),
}));
vi.mock("@/hooks/use-market-data-source", () => ({ useMarketDataMode: () => ({ demoMode: true }) }));
vi.mock("@/hooks/use-swap-overlay", () => ({ useSwapOverlay: () => ({ label: "Swaps" }) }));
vi.mock("./activity-panel", () => ({ ActivityPanel: () => null }));
vi.mock("./market-explorer", () => ({ MarketExplorer: () => null }));
vi.mock("./order-ticket", () => ({ OrderTicket: () => null, MarketContext: () => null }));

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  useTerminalStore.setState({ interval: "15m" });
});

function mockChartViewport() {
  vi.stubGlobal("matchMedia", () => ({
    matches: false,
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
  }));
  vi.stubGlobal(
    "ResizeObserver",
    class {
      observe() {}
      disconnect() {}
    },
  );
}

it("keeps the header and chart aligned across live trades, cached navigation and interval switches", async () => {
  mockChartViewport();
  const client = new QueryClient({ defaultOptions: { queries: { refetchOnMount: false } } });
  client.setQueryData(pulseQuery.queryKey, { source: "demo", new: [], finalStretch: [], migrated: [] });
  const token: Token = {
    mint: "a",
    symbol: "A",
    name: "Token A",
    decimals: 9,
    imageUrl: null,
    priceUsd: 10,
    marketCapUsd: 1000,
    priceChange24hPct: 0,
    liquidityUsd: 0,
    volume24hUsd: 0,
    holders: 0,
  };
  const { interval } = useTerminalStore.getState();
  for (const market of [token, { ...token, mint: "b", symbol: "B" }]) {
    client.setQueryData(tokenQueries.detail(market.mint).queryKey, market);
    client.setQueryData(tokenQueries.candles(market.mint, interval, "live").queryKey, [
      { time: 0, open: 10, high: 12, low: 9, close: 11, volume: 3 },
    ]);
  }
  client.setQueryData(tokenQueries.candles("a", "1m", "live").queryKey, [
    { time: 0, open: 10, high: 12, low: 9, close: 11, volume: 3 },
  ]);
  const view = (mint: string) =>
    createElement(QueryClientProvider, { client }, createElement(Terminal, { mint }));
  const { rerender, unmount } = render(view("a"));
  const assertPrice = (price: number) => {
    const priceText = `$${price.toFixed(2)}`;
    const summary = within(screen.getByRole("region", { name: "A summary" }));
    const chart = within(screen.getByRole("region", { name: "A price chart" }));
    expect(summary.getByText(priceText)).toBeTruthy();
    expect(chart.getByText((text) => text.startsWith(`C ${priceText} ·`))).toBeTruthy();
    expect(setData).toHaveBeenLastCalledWith([expect.objectContaining({ close: price })]);
  };
  assertPrice(11);
  fireEvent.click(screen.getByRole("button", { name: "Trade" }));
  expect(screen.getByRole("dialog", { name: "Trade A" })).toBeTruthy();
  fireEvent.click(screen.getByRole("button", { name: "Close" }));
  rerender(view("b"));
  rerender(view("a"));
  assertPrice(11);

  const trade: Trade = {
    mint: "a",
    signature: "trade",
    trader: "wallet",
    side: "buy",
    time: 42,
    priceUsd: 12,
    tokenAmount: 1,
    amountUsd: 12,
  };
  act(() => listeners.get("token:a:trades")?.(trade));
  await waitFor(() => assertPrice(12));
  act(() => useTerminalStore.getState().setInterval("1m"));
  assertPrice(12);
  act(() => useTerminalStore.getState().setInterval(interval));
  rerender(view("b"));
  rerender(view("a"));
  assertPrice(12);
  unmount();
  client.clear();
});

it("uses 1m for young launches without changing established markets or overriding a manual selection", async () => {
  mockChartViewport();
  const client = new QueryClient({ defaultOptions: { queries: { enabled: false } } });
  const market: Token = {
    mint: "new",
    symbol: "NEW",
    name: "New market",
    decimals: 9,
    imageUrl: null,
    priceUsd: 10,
    marketCapUsd: 1000,
    priceChange24hPct: 0,
    liquidityUsd: 0,
    volume24hUsd: 0,
    holders: 0,
  };
  const now = Math.floor(Date.now() / 1000);
  const launch: PulseToken = {
    ...market,
    launchedAt: now - 120,
    creator: "creator",
    venue: "pump.fun",
    stage: "new",
    curveProgressBps: 0,
    migratedAt: null,
    migratedVenue: null,
    txCount24h: 0,
    buys24h: 0,
    sells24h: 0,
  };
  const old = { ...launch, mint: "old", symbol: "OLD", launchedAt: now - 3600 };
  const snapshot: PulseSnapshot = { source: "demo", new: [launch, old], finalStretch: [], migrated: [] };
  for (const token of [market, { ...market, mint: old.mint, symbol: old.symbol }]) {
    client.setQueryData(tokenQueries.detail(token.mint).queryKey, token);
    for (const interval of ["1m", "5m", "15m"] as const) {
      client.setQueryData(tokenQueries.candles(token.mint, interval, "live").queryKey, [
        { time: 0, open: 10, high: 12, low: 9, close: interval === "1m" ? 11 : 10, volume: 3 },
      ]);
    }
  }
  const view = (mint: string) =>
    createElement(QueryClientProvider, { client }, createElement(Terminal, { mint }));
  const { rerender, unmount } = render(view("new"));
  const intervalButton = (name: string) => screen.getByRole("radio", { name });
  const selected = (name: string) => expect(intervalButton(name).getAttribute("aria-checked")).toBe("true");

  expect(intervalButton("5m").hasAttribute("disabled")).toBe(true);
  fireEvent.click(intervalButton("5m"));
  expect(useTerminalStore.getState().interval).toBe("15m");
  act(() => client.setQueryData(pulseQuery.queryKey, snapshot));
  await waitFor(() => selected("1m"));
  expect(setData).toHaveBeenLastCalledWith([expect.objectContaining({ close: 11 })]);
  expect(useTerminalStore.getState().interval).toBe("15m");

  fireEvent.click(intervalButton("5m"));
  selected("5m");
  act(() => client.setQueryData(pulseQuery.queryKey, { ...snapshot, new: [old] }));
  await waitFor(() => selected("5m"));

  rerender(view("old"));
  selected("15m");
  unmount();
  client.clear();
});

it("changes the interval from the mobile dropdown without calling global setInterval", async () => {
  mockChartViewport();
  const setIntervalSpy = vi.spyOn(globalThis, "setInterval");
  const client = new QueryClient({ defaultOptions: { queries: { enabled: false } } });
  const token: Token = {
    mint: "sol",
    symbol: "SOL",
    name: "Solana",
    decimals: 9,
    imageUrl: null,
    priceUsd: 100,
    marketCapUsd: 10000,
    priceChange24hPct: 0,
    liquidityUsd: 0,
    volume24hUsd: 0,
    holders: 0,
  };
  client.setQueryData(tokenQueries.detail("sol").queryKey, token);
  client.setQueryData(tokenQueries.candles("sol", "15m", "live").queryKey, [
    { time: 0, open: 100, high: 102, low: 99, close: 101, volume: 3 },
  ]);
  client.setQueryData(tokenQueries.candles("sol", "5m", "live").queryKey, [
    { time: 0, open: 100, high: 106, low: 99, close: 105, volume: 4 },
  ]);

  const { unmount } = render(
    createElement(QueryClientProvider, { client }, createElement(Terminal, { mint: "sol" })),
  );

  const trigger = screen.getByRole("button", { name: "Candle interval: 15m" });
  expect(trigger.hasAttribute("disabled")).toBe(true);

  act(() =>
    client.setQueryData(pulseQuery.queryKey, { source: "demo", new: [], finalStretch: [], migrated: [] }),
  );
  await waitFor(() => expect(trigger.hasAttribute("disabled")).toBe(false));

  setIntervalSpy.mockClear();
  fireEvent.pointerDown(trigger, { button: 0, ctrlKey: false });
  const option5m = await screen.findByRole("menuitemradio", { name: "5m" });
  fireEvent.click(option5m);

  await waitFor(() => expect(screen.getByRole("button", { name: "Candle interval: 5m" })).toBeTruthy());
  expect(useTerminalStore.getState().interval).toBe("5m");
  expect(setData).toHaveBeenLastCalledWith([expect.objectContaining({ close: 105 })]);
  expect(setIntervalSpy.mock.calls.some(([handler]) => typeof handler === "string")).toBe(false);

  setIntervalSpy.mockRestore();
  unmount();
  client.clear();
});
