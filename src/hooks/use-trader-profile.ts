"use client";

import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect } from "react";
import { priceTickSchema } from "@/lib/api/live-data";
import type { components } from "@/lib/api/schema";
import { type TraderAuth, traderProfileQuery } from "@/lib/api/traders";
import { realtime } from "@/lib/realtime";

const REFRESH_DELAY_MS = 1000;

export function useTraderProfile(wallet: string, auth: TraderAuth) {
  const options = traderProfileQuery(wallet, auth);
  const query = useQuery(options);
  const [resource, viewer] = options.queryKey;
  const client = useQueryClient();
  const mintKey = JSON.stringify([...new Set(query.data?.positions.map((p) => p.mint))].sort());

  useEffect(() => {
    const mints = JSON.parse(mintKey) as string[];
    if (!auth.ready || !mints.length) return;

    const queryKey = [resource, viewer, wallet] as const;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const scheduleRefresh = () => {
      if (timer !== undefined) return;
      timer = setTimeout(() => {
        timer = undefined;
        void client.invalidateQueries({ queryKey, exact: true }, { cancelRefetch: false });
        void client.invalidateQueries(
          { queryKey: ["trader-portfolio", wallet], type: "active" },
          { cancelRefetch: false },
        );
      }, REFRESH_DELAY_MS);
    };
    const unsubscribe = mints.map((mint) =>
      realtime.subscribe(`token:${mint}:price`, (data) => {
        const tick = priceTickSchema.safeParse(data);
        if (!tick.success || tick.data.mint !== mint || tick.data.priceUsd <= 0) return;
        const cached = client.getQueryData<components["schemas"]["TraderProfile"]>(queryKey);
        const position = cached?.positions.find((p) => p.mint === mint);
        if (position && position.priceUsd !== tick.data.priceUsd) scheduleRefresh();
      }),
    );
    const offReconnect = realtime.onReconnect(scheduleRefresh);
    return () => {
      clearTimeout(timer);
      for (const off of unsubscribe) off();
      offReconnect();
    };
  }, [auth.ready, client, mintKey, resource, viewer, wallet]);

  return query;
}
