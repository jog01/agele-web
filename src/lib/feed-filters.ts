import type { FeedItem, FeedScope } from "@/lib/api/client";

const FEED_ACTIVITIES = [
  ["bought", "Buys"],
  ["sold", "Sells"],
  ["closed", "Closed positions"],
  ["thesis", "Theses"],
  ["milestone", "Milestones"],
  ["multi-user", "Multi-user trades"],
  ["new-trader", "New traders"],
  ["increased", "Position increases"],
  ["price-spike", "Price spikes"],
  ["new-listing", "New listings"],
] as const satisfies readonly (readonly [FeedItem["eventType"], string])[];

type FeedActivity = (typeof FEED_ACTIVITIES)[number][0];

export const FEED_USD_FIELDS = [
  "minSizeUsd",
  "minPortfolioUsd",
  "minMarketCapUsd",
  "maxMarketCapUsd",
] as const;

export type FeedUsdField = (typeof FEED_USD_FIELDS)[number];
export type FeedFilters = Partial<Record<FeedUsdField, number>> & { activities: readonly FeedActivity[] };

const TRADE_ACTIVITIES = ["bought", "sold", "closed", "multi-user", "increased"] as const;

export function feedActivities(scope: FeedScope) {
  return FEED_ACTIVITIES.filter(
    ([type]) => scope === "global" || (type !== "price-spike" && type !== "new-listing"),
  );
}

export function feedPresets(scope: FeedScope) {
  return [
    { label: "All", activities: DEFAULT_FEED_FILTERS[scope].activities },
    { label: "Trades", activities: TRADE_ACTIVITIES },
    { label: "Theses", activities: ["thesis"] },
  ] as const;
}

export const DEFAULT_FEED_FILTERS: Record<FeedScope, FeedFilters> = {
  global: { activities: feedActivities("global").map(([value]) => value) },
  following: { activities: feedActivities("following").map(([value]) => value) },
};

const LEGACY_ALL_ACTIVITIES: readonly FeedActivity[] = [
  "bought",
  "sold",
  "closed",
  "thesis",
  "milestone",
  "multi-user",
  "new-trader",
];

export function feedFilterParams(scope: FeedScope, { activities, ...amounts }: FeedFilters) {
  const available = DEFAULT_FEED_FILTERS[scope].activities;
  const selected = available.filter((value) => activities.includes(value));
  return {
    ...amounts,
    types: (selected.length ? selected : available).join(","),
  };
}

export function activeFeedFilterCount(scope: FeedScope, filters: FeedFilters) {
  return (
    Number(filters.activities.length !== DEFAULT_FEED_FILTERS[scope].activities.length) +
    Number(filters.minSizeUsd !== undefined) +
    Number(filters.minPortfolioUsd !== undefined) +
    Number(filters.minMarketCapUsd !== undefined || filters.maxMarketCapUsd !== undefined)
  );
}

function storageKey(scope: FeedScope) {
  return `agele:feed-filters:${scope}`;
}

export function readFeedFilters(scope: FeedScope): FeedFilters {
  const defaults = DEFAULT_FEED_FILTERS[scope];
  try {
    const saved: unknown = JSON.parse(localStorage.getItem(storageKey(scope)) ?? "null");
    if (!saved || typeof saved !== "object" || !("activities" in saved)) return defaults;
    const selected: unknown = saved.activities;
    const activities = Array.isArray(selected)
      ? defaults.activities.filter((value) => selected.includes(value))
      : [];
    const isLegacy = !("version" in saved);
    const wasAll =
      isLegacy &&
      activities.length === LEGACY_ALL_ACTIVITIES.length &&
      LEGACY_ALL_ACTIVITIES.every((activity) => activities.includes(activity));
    if (
      isLegacy &&
      !activities.includes("increased") &&
      TRADE_ACTIVITIES.some((type) => activities.includes(type))
    ) {
      activities.push("increased");
    }
    const filters: FeedFilters = {
      activities: activities.length && !wasAll ? activities : defaults.activities,
    };
    for (const field of FEED_USD_FIELDS) {
      const value = (saved as Record<string, unknown>)[field];
      if (typeof value === "number" && Number.isFinite(value) && value >= 0) filters[field] = value;
    }
    if (
      filters.minMarketCapUsd !== undefined &&
      filters.maxMarketCapUsd !== undefined &&
      filters.minMarketCapUsd > filters.maxMarketCapUsd
    ) {
      delete filters.minMarketCapUsd;
      delete filters.maxMarketCapUsd;
    }
    return filters;
  } catch {
    return defaults;
  }
}

export function saveFeedFilters(scope: FeedScope, filters: FeedFilters) {
  try {
    localStorage.setItem(storageKey(scope), JSON.stringify({ ...filters, version: 2 }));
  } catch {
    // Filters still apply for the current visit when storage is unavailable.
  }
}
