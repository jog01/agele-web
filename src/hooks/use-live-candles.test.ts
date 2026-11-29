// @vitest-environment jsdom

import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, cleanup, renderHook, waitFor } from "@testing-library/react";
import { createElement, type ReactNode } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { Candle, Trade } from "@/lib/api/client";
import { tokenQueries } from "@/lib/api/queries";
import { useLiveCandles } from "./use-live-candles";

const subscribe = vi.hoisted(() => vi.fn());
vi.mock("./use-live-trades", () => ({ useLiveTrades: subscribe }));

const candle: Candle = { time: 120, open: 10, high: 12, low: 9, close: 11, volume: 100 };
const trade: Trade = {
  mint: "a",
  signature: "tx",
  side: "buy",
  trader: "wallet",
  time: 140,
  priceUsd: 15,
  tokenAmount: 2,
  amountUsd: 20,
};
const emit = () => act(() => subscribe.mock.lastCall?.[1](trade));

function setup() {
  const client = new QueryClient({ defaultOptions: { queries: { enabled: false } } });
  const wrapper = ({ children }: { children: ReactNode }) =>
    createElement(QueryClientProvider, { client }, children);
  return { client, wrapper };
}

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

describe("useLiveCandles", () => {
  it("merges a live trade once without changing the snapshot timestamp", async () => {
    const { client, wrapper } = setup();
    const key = tokenQueries.candles("a", "1m").queryKey;
    client.setQueryData(key, [candle], { updatedAt: 1 });
    await client.invalidateQueries({ queryKey: key, refetchType: "none" });
    const { result, unmount } = renderHook(() => useLiveCandles("a", "1m"), { wrapper });
    emit();
    emit();
    await waitFor(() => {
      expect(result.current.data[0]).toEqual({ ...candle, high: 15, close: 15, volume: 120 });
    });
    expect(result.current.snapshotKey).toBe("a:1m:1");
    expect(client.getQueryState(key)?.isInvalidated).toBe(true);
    unmount();
    client.clear();
  });
  it("does not invent candles for pending or empty snapshots", async () => {
    const { client, wrapper } = setup();
    const key = tokenQueries.candles("a", "1m").queryKey;
    const { result, unmount } = renderHook(() => useLiveCandles("a", "1m"), { wrapper });
    expect(result.current.isPending).toBe(true);
    emit();
    expect(client.getQueryData(key)).toBeUndefined();
    act(() => client.setQueryData(key, []));
    await waitFor(() => expect(result.current.isPending).toBe(false));
    expect(result.current.data).toEqual([]);
    unmount();
    client.clear();
  });
});
