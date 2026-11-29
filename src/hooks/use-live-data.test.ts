// @vitest-environment jsdom
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, renderHook } from "@testing-library/react";
import { createElement, type ReactNode } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { Token } from "@/lib/api/client";
import { tokenQueries } from "@/lib/api/queries";
import { type TraderAuth, traderProfileQuery } from "@/lib/api/traders";
import { useLiveLeaderboard } from "./use-live-leaderboard";
import { useLivePrices } from "./use-live-prices";
import { useTraderProfile } from "./use-trader-profile";

const { listeners, reconnects, subscribe } = vi.hoisted(() => {
  const listeners = new Map<string, (data: unknown) => void>();
  const reconnects = new Set<() => void>();
  return {
    listeners,
    reconnects,
    subscribe: vi.fn((topic: string, cb: (data: unknown) => void) => {
      listeners.set(topic, cb);
      return () => listeners.delete(topic);
    }),
  };
});

vi.mock("@/lib/realtime", () => ({
  realtime: {
    subscribe,
    onReconnect: (cb: () => void) => {
      reconnects.add(cb);
      return () => reconnects.delete(cb);
    },
  },
}));

function setup() {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false, refetchOnMount: false } } });
  const wrapper = ({ children }: { children: ReactNode }) =>
    createElement(QueryClientProvider, { client: qc }, children);
  return { qc, wrapper };
}

afterEach(() => vi.useRealTimers());

describe("live data hooks", () => {
  it("merges ticks into both caches, ignores invalid/wrong-mint payloads, and re-snapshots on reconnect", () => {
    const { qc, wrapper } = setup();
    const token: Token = {
      mint: "a",
      symbol: "A",
      name: "A",
      decimals: 9,
      imageUrl: null,
      priceUsd: 1,
      marketCapUsd: 10,
      priceChange24hPct: 0,
      liquidityUsd: 0,
      volume24hUsd: 0,
      holders: 0,
    };
    qc.setQueryData(tokenQueries.detail("a").queryKey, token);
    qc.setQueryData(tokenQueries.trending().queryKey, [token]);
    const { rerender, unmount } = renderHook(({ mints }) => useLivePrices(mints), {
      wrapper,
      initialProps: { mints: ["a", "a"] },
    });
    const calls = subscribe.mock.calls.length;
    rerender({ mints: ["a"] });
    expect(subscribe).toHaveBeenCalledTimes(calls);
    const tick = { mint: "a", priceUsd: 2, marketCapUsd: 20, time: 100 };
    act(() => {
      listeners.get("token:a:price")?.(null);
      listeners.get("token:a:price")?.({ ...tick, mint: "b" });
    });
    expect(qc.getQueryData(tokenQueries.detail("a").queryKey)).toBe(token);
    act(() => listeners.get("token:a:price")?.(tick));
    expect(qc.getQueryData(tokenQueries.detail("a").queryKey)).toMatchObject({
      priceUsd: 2,
      marketCapUsd: 20,
    });
    expect(qc.getQueryData(tokenQueries.trending().queryKey)).toMatchObject([
      { priceUsd: 2, marketCapUsd: 20 },
    ]);
    act(() => {
      for (const cb of reconnects) cb();
    });
    expect(qc.getQueryState(tokenQueries.detail("a").queryKey)?.isInvalidated).toBe(true);
    expect(qc.getQueryState(tokenQueries.trending().queryKey)?.isInvalidated).toBe(true);
    unmount();
    expect(listeners.size).toBe(0);
    expect(reconnects.size).toBe(0);
    qc.clear();
  });

  it("invalidates only the signaled leaderboard window, all windows on reconnect, and cleans up", () => {
    const { qc, wrapper } = setup();
    for (const window of ["24h", "7d", "30d"]) qc.setQueryData(["leaderboard", window], { entries: [] });
    qc.setQueryData(["leaderboard", "7d", "viewer"], { entries: [] });
    const { unmount } = renderHook(() => useLiveLeaderboard(), { wrapper });
    act(() => listeners.get("leaderboard:global")?.({ window: "bogus", updatedAt: 1 }));
    expect(qc.getQueryState(["leaderboard", "24h"])?.isInvalidated).toBe(false);
    act(() => listeners.get("leaderboard:global")?.({ window: "7d", updatedAt: 1 }));
    expect(qc.getQueryState(["leaderboard", "7d"])?.isInvalidated).toBe(true);
    expect(qc.getQueryState(["leaderboard", "7d", "viewer"])?.isInvalidated).toBe(true);
    expect(qc.getQueryState(["leaderboard", "24h"])?.isInvalidated).toBe(false);
    act(() => {
      for (const cb of reconnects) cb();
    });
    for (const window of ["24h", "7d", "30d"]) {
      expect(qc.getQueryState(["leaderboard", window])?.isInvalidated).toBe(true);
    }
    unmount();
    expect(listeners.size).toBe(0);
    expect(reconnects.size).toBe(0);
    qc.clear();
  });

  it("coalesces changed position prices into an exact profile refresh and recovers after reconnect", () => {
    vi.useFakeTimers();
    const { qc, wrapper } = setup();
    const auth: TraderAuth = {
      ready: true,
      authenticated: false,
      walletAddress: null,
      userLabel: null,
      getAccessToken: async () => null,
    };
    const { queryKey } = traderProfileQuery("wallet", auth);
    qc.setQueryData([...queryKey], {
      positions: [
        { mint: "a", priceUsd: 1 },
        { mint: "b", priceUsd: 2 },
      ],
    });
    const invalidate = vi.spyOn(qc, "invalidateQueries").mockResolvedValue();
    const { unmount } = renderHook(() => useTraderProfile("wallet", auth), { wrapper });
    expect([...listeners.keys()]).toEqual(["token:a:price", "token:b:price"]);

    const tick = { mint: "a", priceUsd: 1, marketCapUsd: 10, time: 100 };
    const send = listeners.get("token:a:price");
    send?.(tick);
    send?.({ ...tick, mint: "other", priceUsd: 4 });
    send?.({ ...tick, priceUsd: "bad" });
    vi.runOnlyPendingTimers();
    expect(invalidate).not.toHaveBeenCalled();

    send?.({ ...tick, priceUsd: 3 });
    listeners.get("token:b:price")?.({ ...tick, mint: "b", priceUsd: 4 });
    vi.runOnlyPendingTimers();
    expect(invalidate.mock.calls.map(([filters]) => filters)).toEqual([
      { queryKey, exact: true },
      { queryKey: ["trader-portfolio", "wallet"], type: "active" },
    ]);

    for (const reconnect of reconnects) reconnect();
    vi.runOnlyPendingTimers();
    expect(invalidate).toHaveBeenCalledTimes(4);
    send?.({ ...tick, priceUsd: 5 });
    unmount();
    vi.runOnlyPendingTimers();
    expect(invalidate).toHaveBeenCalledTimes(4);
    expect(listeners.size).toBe(0);
    expect(reconnects.size).toBe(0);
    qc.clear();
  });
});
