// @vitest-environment jsdom

import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { createElement } from "react";
import { afterEach, expect, it, vi } from "vitest";
import type { Token, Trade } from "@/lib/api/client";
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
});

it("keeps the header and chart aligned across live trades, cached navigation and interval switches", async () => {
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
  const client = new QueryClient({ defaultOptions: { queries: { refetchOnMount: false } } });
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
