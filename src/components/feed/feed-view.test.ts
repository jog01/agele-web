// @vitest-environment jsdom
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { createElement } from "react";
import { afterEach, expect, it, vi } from "vitest";
import { AuthContext, type AuthState, demoAuth } from "@/components/auth/auth-context";
import type { FeedItem, LeaderboardPage } from "@/lib/api/client";
import { FeedView } from "./feed-view";

const { get, post, put, del } = vi.hoisted(() => ({
  get: vi.fn(),
  post: vi.fn(),
  put: vi.fn(),
  del: vi.fn(),
}));
vi.mock("@/lib/api/client", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/api/client")>()),
  api: { GET: get, POST: post, PUT: put, DELETE: del },
}));

const signedIn: AuthState = {
  ...demoAuth,
  configured: true,
  authenticated: true,
  walletAddress: "viewer-wallet",
  getAccessToken: async () => "test-token",
};

const thesisPost: Extract<FeedItem, { kind: "thesis" }> = {
  verified: false,
  id: "first",
  thesisId: "thesis-1",
  positionId: "pos-1",
  pinned: true,
  kind: "thesis",
  viewCount: 0,
  eventType: "thesis",
  wallet: "trader-wallet",
  handle: "Orca",
  avatarUrl: null,
  source: "demo",
  mint: "sol",
  symbol: "SOL",
  imageUrl: "https://example.com/sol.webp",
  position: "long",
  body: "Watching Solana liquidity.",
  marketCapUsd: 80_000_000_000,
  likes: 4,
  likeCount: 4,
  replyCount: 2,
  likedByMe: false,
  viewerLiked: false,
  createdAt: 1700000000,
};

const tradePost: Extract<FeedItem, { kind: "trade" }> = {
  verified: false,
  name: "Solana",
  id: "trade-1",
  kind: "trade",
  eventType: "bought",
  wallet: "trader-wallet",
  handle: "Orca",
  avatarUrl: null,
  source: "demo",
  mint: "sol",
  symbol: "SOL",
  imageUrl: "https://example.com/sol.webp",
  position: "long",
  side: "buy",
  amountUsd: 2500,
  tokenAmount: 15,
  positionId: "pos-1",
  realizedPnlUsd: null,
  priceSinceFirstBuyPct: 12.4,
  marketCapUsd: 80_000_000_000,
  likeCount: 0,
  replyCount: 0,
  viewerLiked: false,
  discussionKey: "trade:trade-1",
  createdAt: 1700000100,
};

function ok(data: unknown, headers?: Record<string, string>) {
  return { data, response: new Response(null, { status: 200, headers }) };
}
function feedOk(items: unknown[], nextCursor: string | null = null) {
  return ok({ items, nextCursor });
}
function deferred<T = ReturnType<typeof feedOk>>() {
  let resolve!: (value: T) => void;
  let reject!: (error: Error) => void;
  const promise = new Promise<T>((res, rej) => {
    resolve = res;
    reject = rej;
  });
  return { promise, resolve, reject };
}

const clients: QueryClient[] = [];
function renderFeed(auth: AuthState = demoAuth) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  clients.push(client);
  render(
    createElement(
      QueryClientProvider,
      { client },
      createElement(AuthContext, { value: auth }, createElement(FeedView)),
    ),
  );
  return client;
}

afterEach(() => {
  cleanup();
  localStorage.clear();
  for (const client of clients) client.clear();
  clients.length = 0;
  get.mockReset();
  post.mockReset();
  put.mockReset();
  del.mockReset();
});

function routeGet(handlers: {
  feed?: (query: { scope: string; types: string; cursor?: string }) => unknown;
  leaderboard?: () => unknown;
  trending?: () => unknown;
  thread?: () => unknown;
}) {
  get.mockImplementation(
    (path: string, options: { params: { query: Parameters<NonNullable<typeof handlers.feed>>[0] } }) => {
      if (path === "/v1/feed")
        return handlers.feed ? handlers.feed(options.params.query) : Promise.resolve(feedOk([]));
      if (path === "/v1/leaderboard")
        return handlers.leaderboard
          ? handlers.leaderboard()
          : Promise.resolve(ok({ window: "7d", entries: [] }, { "X-Data-Source": "demo" }));
      if (path === "/v1/tokens/trending")
        return handlers.trending
          ? handlers.trending()
          : Promise.resolve(ok({ tokens: [{ mint: "sol", symbol: "SOL", name: "Solana", imageUrl: null }] }));
      if (path === "/v1/tokens/{mint}/theses/{thesisId}")
        return handlers.thread
          ? handlers.thread()
          : Promise.resolve(ok({ pinned: null, comments: [], nextCursor: null }));
      return Promise.resolve(ok({}));
    },
  );
}

it("verifies only identities explicitly marked by the feed API", async () => {
  const group: Extract<FeedItem, { kind: "multi-user" }> = {
    ...tradePost,
    id: "group",
    kind: "multi-user",
    eventType: "multi-user",
    traderCount: 2,
    members: [
      { wallet: "first", handle: "First", avatarUrl: null, verified: true },
      { wallet: "second", handle: "Second", avatarUrl: null, verified: false },
    ],
  };
  routeGet({ feed: async () => feedOk([{ ...thesisPost, verified: true }, tradePost, group]) });
  renderFeed();
  const badge = { name: "Verified trader" };
  const [, , groupCard] = await screen.findAllByRole("article");
  expect(
    within(screen.getByRole("link", { name: "Orca Verified trader" })).getByRole("img", badge),
  ).toBeTruthy();
  expect(within(screen.getByRole("link", { name: "Orca" })).queryByRole("img", badge)).toBeNull();
  expect(within(groupCard!).getAllByRole("img", badge)).toHaveLength(1);
  expect(
    within(screen.getByRole("link", { name: "First Verified trader" })).getByRole("img", badge),
  ).toBeTruthy();
});

it("shows named post and trader skeletons independently, then replaces only resolved content", async () => {
  const feedReq = deferred();
  const boardReq = deferred();
  routeGet({ feed: () => feedReq.promise, leaderboard: () => boardReq.promise });
  renderFeed();
  expect(screen.getByRole("heading", { name: "Feed" })).toBeDefined();
  expect(screen.getByRole("status", { name: "Loading feed" })).toBeDefined();
  expect(screen.getByRole("status", { name: "Loading traders to watch" })).toBeDefined();
  await act(async () => feedReq.resolve(feedOk([thesisPost])));
  expect(await screen.findByText(thesisPost.body)).toBeDefined();
  expect(screen.getByText("Position thesis")).toBeDefined();
  expect(screen.queryByText(/no trade attached/)).toBeNull();
  expect(
    screen.getByRole("button", { name: "Replay SOL position" }).querySelector("img")?.getAttribute("src"),
  ).toBe("https://example.com/sol.webp");
  expect(screen.queryByRole("status", { name: "Loading feed" })).toBeNull();
  expect(screen.getByRole("status", { name: "Loading traders to watch" })).toBeDefined();
});

it("shows the API avatar in Traders to watch", async () => {
  const avatarUrl = "https://example.com/orca.webp";
  const board: LeaderboardPage = {
    window: "7d",
    entries: [
      {
        rank: 1,
        wallet: "orca-wallet",
        handle: "Orca",
        avatarUrl,
        verified: false,
        pnlUsd: 250,
        pnlPct: 5,
        volumeUsd: 10000,
        trades: 12,
        winRatePct: 60,
        source: "demo",
      },
    ],
  };
  routeGet({ leaderboard: async () => ok(board, { "X-Data-Source": "demo" }) });
  renderFeed();
  const link = await screen.findByRole("link", { name: "Orca" });
  expect(link.closest("li")?.querySelector("img")?.getAttribute("src")).toBe(avatarUrl);
});

it("links a trade to the thesis on its exact position episode without leaving the feed", async () => {
  routeGet({ feed: async () => feedOk([thesisPost, tradePost]) });
  const original = window.location.href;
  try {
    renderFeed();
    const [, trade] = await screen.findAllByRole("button", { name: "Replay SOL position" });
    fireEvent.click(trade!);
    const params = new URL(window.location.href).searchParams;
    expect(window.location.pathname).toBe(new URL(original).pathname);
    expect(params.get("trader")).toBe(tradePost.wallet);
    expect(params.get("position")).toBe(tradePost.positionId);
    expect(params.get("thesis")).toBe(thesisPost.thesisId);
    expect(params.get("discussion")).toBe(tradePost.discussionKey);
  } finally {
    window.history.replaceState(null, "", original);
  }
});

it("sends the exact episode and discussion key when Trades excludes the linked thesis", async () => {
  const increase = { ...tradePost, eventType: "increased" } as const;
  routeGet({
    feed: ({ types }) =>
      feedOk([thesisPost, increase].filter((item) => types.split(",").includes(item.eventType))),
  });
  const original = window.location.href;
  try {
    renderFeed();
    await screen.findByText(thesisPost.body);
    fireEvent.click(screen.getByRole("button", { name: "Trades" }));
    await screen.findByText("Increased");
    expect(screen.queryByText(thesisPost.body)).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Replay SOL position" }));
    const params = new URL(window.location.href).searchParams;
    expect(params.get("position")).toBe(increase.positionId);
    expect(params.has("thesis")).toBe(false);
    expect(params.get("discussion")).toBe(increase.discussionKey);
  } finally {
    window.history.replaceState(null, "", original);
  }
});

it("keeps activity without a position linked to the token in the Trades filter", async () => {
  const activity: Extract<FeedItem, { kind: "multi-user" }> = {
    ...tradePost,
    id: "activity-1",
    kind: "multi-user",
    eventType: "multi-user",
    traderCount: 3,
    members: [{ wallet: "group-member", handle: "group-member", avatarUrl: null, verified: false }],
  };
  routeGet({
    feed: async ({ types }) =>
      feedOk([thesisPost, activity].filter((item) => types.split(",").includes(item.eventType))),
  });
  renderFeed();
  await screen.findByText(thesisPost.body);
  fireEvent.click(screen.getByRole("button", { name: "Trades" }));
  expect(await screen.findByText("3 traders bought $2,500.00")).toBeDefined();
  expect(screen.getByRole("link", { name: /SOL/ }).getAttribute("href")).toBe("/trade/sol");
  expect(screen.getByRole("link", { name: "SOL Market cap · $80B" })).toBeDefined();
  expect(screen.queryByRole("button", { name: "Replay SOL position" })).toBeNull();
  expect(screen.getByRole("link", { name: "group-member" }).getAttribute("href")).toBe(
    "/traders/group-member",
  );
});

it("shows only the token symbol on a system chip when market cap is unavailable", async () => {
  const milestone: Extract<FeedItem, { kind: "milestone" }> = {
    ...tradePost,
    kind: "milestone",
    eventType: "milestone",
    positionId: null,
    realizedPnlUsd: 150,
    marketCapUsd: null,
  };
  routeGet({ feed: async () => feedOk([milestone]) });
  renderFeed();
  expect(await screen.findByText("+$150.00 realized PnL")).toBeDefined();
  expect(screen.getByRole("link", { name: "SOL" }).getAttribute("href")).toBe("/trade/sol");
});

it("renders token events without trader actions, and uses real milestone and new-trader details", async () => {
  const token = {
    mint: "listed",
    name: "New token",
    symbol: "NEW",
    imageUrl: null,
    source: "demo",
    createdAt: 1700000200,
    marketCapUsd: null,
  } as const;
  const listing: Extract<FeedItem, { kind: "new-listing" }> = {
    ...token,
    id: "listing",
    kind: "new-listing",
    eventType: "new-listing",
    venue: "pump.fun",
    creator: "listing-creator",
  };
  const spike: Extract<FeedItem, { kind: "price-spike" }> = {
    ...token,
    id: "spike",
    kind: "price-spike",
    eventType: "price-spike",
    priceChangePct: 28,
    windowSeconds: 900,
    priceUsd: 1.28,
    volumeUsd: 2_000,
  };
  const milestone: Extract<FeedItem, { kind: "milestone" }> = {
    ...tradePost,
    kind: "milestone",
    eventType: "milestone",
    realizedPnlUsd: 150,
  };
  const entrant: Extract<FeedItem, { kind: "new-trader" }> = {
    ...tradePost,
    id: "entrant",
    kind: "new-trader",
    eventType: "new-trader",
    bio: "Trades with the tide.",
  };
  routeGet({ feed: () => feedOk([listing, spike, milestone, entrant]) });
  const original = window.location.href;
  try {
    renderFeed();
    const card = (await screen.findByText("NEW launched on pump.fun")).closest("article");
    expect(card?.querySelector('a[href="/trade/listed"]')).not.toBeNull();
    expect(card?.querySelector('a[href^="/traders/"]')).toBeNull();
    expect(screen.getByText("+28.00%")).toBeDefined();
    expect(screen.getByText("$2K volume", { exact: false })).toBeDefined();
    expect(screen.getByText("Trades with the tide.")).toBeDefined();
    fireEvent.click(screen.getByRole("button", { name: "Replay SOL position" }));
    expect(new URL(window.location.href).searchParams.get("position")).toBe(milestone.positionId);
  } finally {
    window.history.replaceState(null, "", original);
  }
});

it.each(["global", "following"])("keeps %s pageable even when an API page has no rows", async (scope) => {
  routeGet({ feed: ({ cursor }) => (cursor ? feedOk([tradePost]) : feedOk([], "continue")) });
  renderFeed(signedIn);
  if (scope === "following") fireEvent.click(screen.getByRole("button", { name: "following" }));
  const more = await screen.findByRole("button", { name: "Load more" });
  expect(screen.queryByText("No feed activity yet.")).toBeNull();
  expect(screen.queryByText("You aren't following any traders yet")).toBeNull();
  fireEvent.click(more);
  expect(await screen.findByText("Bought $2,500.00")).toBeDefined();
  expect(screen.queryByRole("button", { name: "Load more" })).toBeNull();
});

it("keeps saved USD filters and expands a previously saved All activity selection", async () => {
  localStorage.setItem(
    "agele:feed-filters:global",
    JSON.stringify({
      activities: ["bought", "sold", "closed", "thesis", "milestone", "multi-user", "new-trader"],
      minMarketCapUsd: 5000,
    }),
  );
  routeGet({});
  renderFeed();
  await screen.findByText("No activity matches these filters.");
  expect(screen.getByRole("button", { name: "Filters 1 active" })).toBeDefined();
  expect(get.mock.calls.filter(([path]) => path === "/v1/feed").at(-1)?.[1].params.query).toMatchObject({
    minMarketCapUsd: 5000,
    types: "bought,sold,closed,thesis,milestone,multi-user,new-trader,increased,price-spike,new-listing",
  });
});

it.each([
  [{ activities: ["bought", "sold", "closed", "multi-user"] }, "bought,sold,closed,multi-user,increased"],
  [{ activities: ["sold"] }, "sold"],
  [{ activities: ["bought"] }, "bought,increased"],
  [{ activities: ["thesis"] }, "thesis"],
  [{ activities: ["bought"], version: 2 }, "bought"],
])("restores saved activities %j as %s", async (saved, types) => {
  localStorage.setItem("agele:feed-filters:global", JSON.stringify(saved));
  routeGet({});
  renderFeed();
  await screen.findByText("No activity matches these filters.");
  expect(get.mock.calls.filter(([path]) => path === "/v1/feed").at(-1)?.[1].params.query.types).toBe(types);
});

it("keeps loaded posts while a cursor page loads and appends the resolved page", async () => {
  const nextReq = deferred();
  let calls = 0;
  routeGet({
    feed: () => {
      calls += 1;
      return calls === 1 ? Promise.resolve(feedOk([thesisPost], "cursor-2")) : nextReq.promise;
    },
  });
  renderFeed();
  await screen.findByText(thesisPost.body);
  fireEvent.click(screen.getByRole("button", { name: "Load more" }));
  expect(await screen.findByRole("status", { name: "Loading feed" })).toBeDefined();
  expect(screen.getByText(thesisPost.body)).toBeDefined();
  expect(screen.getByRole("button", { name: "Loading…" }).hasAttribute("disabled")).toBe(true);
  await act(async () =>
    nextReq.resolve(feedOk([{ ...thesisPost, id: "second", body: "Second market idea." }])),
  );
  expect(await screen.findByText("Second market idea.")).toBeDefined();
  expect(screen.getByText(thesisPost.body)).toBeDefined();
  expect(screen.queryByRole("status", { name: "Loading feed" })).toBeNull();
  const feedCalls = get.mock.calls.filter(([path]) => path === "/v1/feed");
  expect(feedCalls[1][1].params.query.cursor).toBe("cursor-2");
});

it("does not replace visible posts with skeletons during background refresh or refresh failure", async () => {
  const refreshReq = deferred();
  let calls = 0;
  routeGet({
    feed: () => {
      calls += 1;
      return calls === 1 ? Promise.resolve(feedOk([thesisPost])) : refreshReq.promise;
    },
  });
  const client = renderFeed();
  await screen.findByText(thesisPost.body);
  act(() => {
    void client.invalidateQueries({ queryKey: ["feed"] });
  });
  await waitFor(() => expect(get.mock.calls.filter(([path]) => path === "/v1/feed")).toHaveLength(2));
  expect(screen.getByText(thesisPost.body)).toBeDefined();
  expect(screen.queryByRole("status", { name: "Loading feed" })).toBeNull();
  await act(async () => refreshReq.reject(new Error("Network unavailable")));
  expect((await screen.findByRole("alert")).textContent).toContain("Couldn't update the feed.");
  expect(screen.getByText(thesisPost.body)).toBeDefined();
});

it("shows the signed-out Following gate without a perpetual skeleton or protected request", async () => {
  routeGet({ feed: () => Promise.resolve(feedOk([])) });
  renderFeed();
  await screen.findByText("No feed activity yet.");
  fireEvent.click(screen.getByRole("button", { name: "following" }));
  expect(screen.getByText("Sign in to see traders you follow")).toBeDefined();
  expect(screen.getByRole("button", { name: "Sign in" }).hasAttribute("disabled")).toBe(true);
  expect(screen.queryByRole("status", { name: "Loading feed" })).toBeNull();
  expect(get.mock.calls.filter(([path]) => path === "/v1/feed")).toHaveLength(1);
});

it("filters by Trades and Theses and optimistically likes a thesis via the social API", async () => {
  let liked = false;
  routeGet({
    feed: ({ types }) =>
      Promise.resolve(
        feedOk(
          [
            tradePost,
            { ...thesisPost, likedByMe: liked, likes: liked ? thesisPost.likes + 1 : thesisPost.likes },
          ].filter((item) => types.split(",").includes(item.eventType)),
        ),
      ),
  });
  const likeReq = deferred<{ response: Response }>();
  put.mockReturnValue(likeReq.promise);
  renderFeed(signedIn);
  expect(await screen.findByText(thesisPost.body)).toBeDefined();
  expect(screen.getByText(/Bought \$2,500/)).toBeDefined();

  fireEvent.click(screen.getByRole("button", { name: "Trades" }));
  expect(await screen.findByText(/Bought \$2,500/)).toBeDefined();
  expect(screen.queryByText(thesisPost.body)).toBeNull();

  fireEvent.click(screen.getByRole("button", { name: "Theses" }));
  expect(await screen.findByText(thesisPost.body)).toBeDefined();
  expect(screen.queryByText(/Bought \$2,500/)).toBeNull();

  const likeBtn = screen.getByRole("button", { name: "Like thesis" });
  expect(likeBtn.textContent).toContain("4");
  fireEvent.click(likeBtn);
  await waitFor(() =>
    expect(screen.getByRole("button", { name: "Unlike thesis" }).textContent).toContain("5"),
  );
  liked = true;
  await act(async () => likeReq.resolve({ response: new Response(null, { status: 204 }) }));
  expect(put).toHaveBeenCalledWith("/v1/posts/{id}/reaction", {
    params: { path: { id: thesisPost.id } },
    headers: { Authorization: "Bearer test-token" },
  });
});

it("validates drafts, saves applied filters per scope, and resets only on Apply", async () => {
  routeGet({});
  renderFeed(signedIn);
  await screen.findByText("No feed activity yet.");
  fireEvent.click(screen.getByRole("button", { name: "Filters" }));
  fireEvent.change(screen.getByRole("spinbutton", { name: "Minimum trade size USD" }), {
    target: { value: "25" },
  });
  fireEvent.change(screen.getByRole("spinbutton", { name: "Trader portfolio size USD" }), {
    target: { value: "300" },
  });
  fireEvent.change(screen.getByRole("spinbutton", { name: "Minimum USD" }), { target: { value: "1000" } });
  fireEvent.change(screen.getByRole("spinbutton", { name: "Maximum USD" }), { target: { value: "500" } });
  fireEvent.click(screen.getByRole("checkbox", { name: "Theses" }));
  fireEvent.click(screen.getByRole("button", { name: "Apply filters" }));
  expect(screen.getByRole("alert").textContent).toContain("Minimum market cap must not exceed the maximum.");
  expect(get.mock.calls.filter(([path]) => path === "/v1/feed")).toHaveLength(1);
  fireEvent.change(screen.getByRole("spinbutton", { name: "Maximum USD" }), { target: { value: "5000" } });
  fireEvent.click(screen.getByRole("button", { name: "Apply filters" }));
  await screen.findByText("No activity matches these filters.");
  expect(screen.getByRole("button", { name: "Filters 4 active" })).toBeDefined();
  expect(get.mock.calls.filter(([path]) => path === "/v1/feed").at(-1)?.[1].params.query).toEqual({
    scope: "global",
    cursor: undefined,
    limit: 25,
    minSizeUsd: 25,
    minPortfolioUsd: 300,
    minMarketCapUsd: 1000,
    maxMarketCapUsd: 5000,
    types: "bought,sold,closed,milestone,multi-user,new-trader,increased,price-spike,new-listing",
  });

  fireEvent.click(screen.getByRole("button", { name: /^following$/i }));
  await screen.findByText("You aren't following any traders yet");
  expect(screen.getByRole("button", { name: "Filters" })).toBeDefined();
  cleanup();
  renderFeed(signedIn);
  await screen.findByText("No activity matches these filters.");
  fireEvent.click(screen.getByRole("button", { name: "Filters 4 active" }));
  expect((screen.getByRole("spinbutton", { name: "Minimum trade size USD" }) as HTMLInputElement).value).toBe(
    "25",
  );
  fireEvent.click(screen.getByRole("button", { name: "Reset" }));
  fireEvent.click(screen.getByRole("button", { name: "Close" }));
  fireEvent.click(screen.getByRole("button", { name: "Filters 4 active" }));
  expect((screen.getByRole("spinbutton", { name: "Minimum trade size USD" }) as HTMLInputElement).value).toBe(
    "25",
  );
  fireEvent.click(screen.getByRole("button", { name: "Reset" }));
  fireEvent.click(screen.getByRole("button", { name: "Apply filters" }));
  await screen.findByText("No feed activity yet.");
  expect(screen.getByRole("button", { name: "Filters" })).toBeDefined();
});

it("hides Global-only activities from Following and recovers a saved system-only selection", async () => {
  localStorage.setItem(
    "agele:feed-filters:following",
    JSON.stringify({ activities: ["price-spike", "new-listing"], version: 2 }),
  );
  routeGet({});
  renderFeed(signedIn);
  await screen.findByText("No feed activity yet.");
  fireEvent.click(screen.getByRole("button", { name: "Filters" }));
  expect(screen.getByRole("checkbox", { name: "Price spikes" })).toBeDefined();
  expect(screen.getByRole("checkbox", { name: "New listings" })).toBeDefined();
  fireEvent.click(screen.getByRole("button", { name: "Close" }));
  fireEvent.click(screen.getByRole("button", { name: "following" }));
  await screen.findByText("You aren't following any traders yet");
  expect(screen.getByRole("button", { name: "All" }).getAttribute("aria-pressed")).toBe("true");
  const query = get.mock.calls.filter(([path]) => path === "/v1/feed").at(-1)?.[1].params.query;
  expect(query).toMatchObject({
    scope: "following",
    types: "bought,sold,closed,thesis,milestone,multi-user,new-trader,increased",
  });
  fireEvent.click(screen.getByRole("button", { name: "Filters" }));
  expect(screen.queryByRole("checkbox", { name: "Price spikes" })).toBeNull();
  expect(screen.queryByRole("checkbox", { name: "New listings" })).toBeNull();
  expect(screen.getByRole("checkbox", { name: "Position increases" })).toBeDefined();
});

it("publishes a thesis from the feed composer via POST /v1/tokens/{mint}/theses", async () => {
  routeGet({ feed: () => Promise.resolve(feedOk([thesisPost])) });
  post.mockResolvedValue(ok({ id: "new-thesis" }));
  renderFeed(signedIn);
  await screen.findByText(thesisPost.body);
  fireEvent.click(screen.getByRole("button", { name: "Write thesis" }));
  fireEvent.change(screen.getByLabelText("Thesis"), {
    target: { value: "SOL breakout with strong spot volume." },
  });
  fireEvent.click(screen.getByRole("button", { name: "Publish thesis" }));
  await waitFor(() =>
    expect(post).toHaveBeenCalledWith("/v1/tokens/{mint}/theses", {
      params: { path: { mint: "sol" } },
      headers: { Authorization: "Bearer test-token" },
      body: { body: "SOL breakout with strong spot volume.", position: "long" },
    }),
  );
});

it("retries the failed cursor rather than refetching the already-loaded feed", async () => {
  let calls = 0;
  routeGet({
    feed: () => {
      calls += 1;
      if (calls === 1) return Promise.resolve(feedOk([thesisPost], "cursor-2"));
      if (calls === 2) return Promise.reject(new Error("Next page unavailable"));
      return Promise.resolve(feedOk([{ ...thesisPost, id: "second", body: "Recovered page." }]));
    },
  });
  renderFeed();
  await screen.findByText(thesisPost.body);
  fireEvent.click(screen.getByRole("button", { name: "Load more" }));
  expect((await screen.findByRole("alert")).textContent).toContain("Couldn't load more posts.");
  expect(screen.getByText(thesisPost.body)).toBeDefined();
  fireEvent.click(screen.getByRole("button", { name: "Retry" }));
  expect(await screen.findByText("Recovered page.")).toBeDefined();
  const feedCalls = get.mock.calls.filter(([path]) => path === "/v1/feed");
  expect(feedCalls.map(([, options]) => options.params.query.cursor)).toEqual([
    undefined,
    "cursor-2",
    "cursor-2",
  ]);
});
