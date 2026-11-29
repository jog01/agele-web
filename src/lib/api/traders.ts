import { infiniteQueryOptions, queryOptions } from "@tanstack/react-query";
import type { AuthState } from "@/components/auth/auth-context";
import { ApiError, api, unwrap } from "./client";
import { leaderboardDataSource } from "./leaderboard";
import { socialHeaders, socialViewer } from "./social";

export type TraderAuth = Pick<
  AuthState,
  "ready" | "authenticated" | "walletAddress" | "userLabel" | "getAccessToken"
>;

function retry(count: number, error: Error) {
  return count < 1 && !(error instanceof ApiError && error.status >= 400 && error.status < 500);
}

export function traderPositionQuery(wallet: string, mint: string, positionId?: string) {
  return queryOptions({
    queryKey: ["trader-position", wallet, mint, positionId],
    retry,
    queryFn: async ({ signal }) =>
      unwrap(
        await api.GET("/v1/traders/{wallet}/positions/{mint}", {
          params: { path: { wallet, mint }, query: { positionId } },
          signal,
        }),
      ),
  });
}

export function positionTransactionsQuery(
  wallet: string,
  mint: string,
  positionId: string,
  { page, limit, minSizeUsd }: { page: number; limit: number; minSizeUsd: number },
) {
  return queryOptions({
    queryKey: ["position-transactions", wallet, mint, positionId, page, limit, minSizeUsd],
    retry,
    queryFn: async ({ signal }) =>
      unwrap(
        await api.GET("/v1/traders/{wallet}/positions/{mint}/transactions", {
          params: { path: { wallet, mint }, query: { positionId, page, limit, minSizeUsd } },
          signal,
        }),
      ),
  });
}

export function traderProfileQuery(wallet: string, auth: TraderAuth) {
  return queryOptions({
    queryKey: ["trader", socialViewer(auth), wallet] as const,
    enabled: auth.ready,
    retry,
    queryFn: async ({ signal }) => {
      const result = await api.GET("/v1/traders/{wallet}", {
        params: { path: { wallet } },
        headers: await socialHeaders(auth),
        signal,
      });
      return { ...unwrap(result), dataSource: leaderboardDataSource(result.response.headers) };
    },
  });
}

export function traderTradesQuery(wallet: string, auth: TraderAuth) {
  return infiniteQueryOptions({
    queryKey: ["trader-trades", wallet, socialViewer(auth)],
    enabled: auth.ready,
    initialPageParam: undefined as string | undefined,
    retry,
    queryFn: async ({ pageParam, signal }) => {
      const result = await api.GET("/v1/traders/{wallet}/trades", {
        params: { path: { wallet }, query: { limit: 25, cursor: pageParam } },
        headers: await socialHeaders(auth),
        signal,
      });
      return { ...unwrap(result), dataSource: leaderboardDataSource(result.response.headers) };
    },
    getNextPageParam: (page) => page.nextCursor ?? undefined,
  });
}

export type TraderHistoryRange = "24h" | "7d" | "30d";
export type TraderFeedFilter = "all" | "trades" | "theses";

const FEED_TYPES: Record<TraderFeedFilter, string | undefined> = {
  all: undefined,
  trades: "bought,sold,closed,increased",
  theses: "thesis",
};

export function traderPortfolioHistoryQuery(wallet: string, range: TraderHistoryRange, auth: TraderAuth) {
  return queryOptions({
    queryKey: ["trader-portfolio", wallet, range],
    enabled: auth.ready,
    retry,
    queryFn: async ({ signal }) =>
      unwrap(
        await api.GET("/v1/traders/{wallet}/portfolio/history", {
          params: { path: { wallet }, query: { range } },
          signal,
        }),
      ),
  });
}

export function traderFeedQuery(
  wallet: string,
  { filter, minSizeUsd, types }: { filter?: TraderFeedFilter; minSizeUsd?: number; types?: string },
  auth: TraderAuth,
) {
  const eventTypes = types ?? FEED_TYPES[filter ?? "all"];
  return infiniteQueryOptions({
    queryKey: ["trader-feed", wallet, socialViewer(auth), eventTypes ?? "all", minSizeUsd ?? 0],
    enabled: auth.ready,
    initialPageParam: undefined as string | undefined,
    retry,
    queryFn: async ({ pageParam, signal }) =>
      unwrap(
        await api.GET("/v1/feed", {
          params: {
            query: { scope: "global", wallet, types: eventTypes, minSizeUsd, cursor: pageParam, limit: 25 },
          },
          headers: await socialHeaders(auth),
          signal,
        }),
      ),
    getNextPageParam: (page) => page.nextCursor ?? undefined,
  });
}
