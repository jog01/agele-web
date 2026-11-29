"use client";

import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useCallback, useRef } from "react";
import type { Candle, Interval, Trade } from "@/lib/api/client";
import { tokenQueries } from "@/lib/api/queries";
import { CANDLE_INTERVALS, foldTrade } from "@/lib/candles";
import { useLiveTrades } from "./use-live-trades";

const EMPTY_CANDLES: Candle[] = [];

export function useLiveCandles(mint: string, interval: Interval, enabled = true) {
  const client = useQueryClient();
  const snapshot = useQuery({
    ...tokenQueries.candles(mint, interval, "live"),
    ...(!enabled && { enabled: false }),
  });
  const seen = useRef({ mint, signatures: new Set<string>() });
  const onTrade = useCallback(
    (trade: Trade) => {
      if (seen.current.mint !== mint) seen.current = { mint, signatures: new Set() };
      const { signatures } = seen.current;
      if (signatures.has(trade.signature)) return;
      signatures.add(trade.signature);
      const oldest = signatures.values().next().value;
      if (signatures.size > 500 && oldest !== undefined) signatures.delete(oldest);

      for (const cachedInterval of CANDLE_INTERVALS) {
        const { queryKey } = tokenQueries.candles(mint, cachedInterval, "live");
        const state = client.getQueryState(queryKey);
        if (!state?.data?.length) continue;
        const candles = foldTrade(state.data, trade, cachedInterval);
        if (candles === state.data) continue;
        // Live fills don't change the age of the REST snapshot or reset the chart viewport.
        client.setQueryData(queryKey, candles, { updatedAt: state.dataUpdatedAt });
        if (state.isInvalidated) {
          void client.invalidateQueries({ queryKey, exact: true, refetchType: "none" });
        }
      }
    },
    [client, mint],
  );
  useLiveTrades(mint, onTrade);
  return {
    ...snapshot,
    data: enabled ? (snapshot.data ?? EMPTY_CANDLES) : EMPTY_CANDLES,
    isPending: !enabled || snapshot.isPending,
    snapshotKey: `${mint}:${interval}:${snapshot.dataUpdatedAt}`,
  };
}
