# agele-web

Next.js 16 frontend for Agele, a social trading terminal for Solana spot markets: a TradingView-style token terminal, a social feed of trades and theses, Pulse launch tracking, leaderboards, trader profiles with position replay, and gasless swaps through the backend. The backend (REST, WebSocket, jobs) lives in [jog01/agele](https://github.com/jog01/agele); production manifests live in [jog01/agele-infra](https://github.com/jog01/agele-infra).

## Screenshots

Captured against the local demo backend, which replays recorded market history for SOL and other seeded tokens alongside simulated launches and fictional trader activity. These are not live trading results. Portfolio shows the signed-out state, and the notification drawer shows the seeded demo inbox without signing in.

| Landing | Trading terminal |
| --- | --- |
| [![Agele landing page](docs/images/landing.png)](docs/images/landing.png) | [![Trading terminal with chart, live demo trades, order ticket, and pinned watchlist](docs/images/terminal-desktop.png)](docs/images/terminal-desktop.png) |

| Pulse | Feed |
| --- | --- |
| [![Pulse lifecycle board with demo markets](docs/images/pulse.png)](docs/images/pulse.png) | [![Social trading feed](docs/images/feed.png)](docs/images/feed.png) |

| Trader leaderboard | Positions leaderboard |
| --- | --- |
| [![Trader rankings](docs/images/leaderboard.png)](docs/images/leaderboard.png) | [![Closed-position rankings and filters](docs/images/positions.png)](docs/images/positions.png) |

| Trader profile | Portfolio |
| --- | --- |
| [![Public trader profile and portfolio history](docs/images/trader-profile.png)](docs/images/trader-profile.png) | [![Signed-out portfolio](docs/images/portfolio.png)](docs/images/portfolio.png) |

| Search | Position replay |
| --- | --- |
| [![Global search with token and trader results](docs/images/search.png)](docs/images/search.png) | [![Position replay chart and performance](docs/images/position-replay.png)](docs/images/position-replay.png) |

| Token holders | Notifications |
| --- | --- |
| [![Token holders with thesis previews](docs/images/holders.png)](docs/images/holders.png) | [![Seeded demo notification inbox](docs/images/notification-center-guest-desktop.png)](docs/images/notification-center-guest-desktop.png) |

Additional views: [desktop feed filters](docs/images/feed-filters.png) · [mobile feed filters](docs/images/feed-filters-mobile.png) · [mobile buy ticket](docs/images/mobile-buy.png).

<details>
<summary>Mobile screenshots (390 × 844)</summary>

- [Landing](docs/images/landing-mobile.png) — Agele landing page.
- [Trading terminal](docs/images/terminal-mobile.png) — Chart, live demo trades, and Buy/Sell controls.
- [Pulse](docs/images/pulse-mobile.png) — Pulse lifecycle board with demo markets.
- [Feed](docs/images/feed-mobile.png) — Social trading feed.
- [Trader leaderboard](docs/images/leaderboard-mobile.png) — Trader rankings.
- [Positions leaderboard](docs/images/positions-mobile.png) — Closed-position rankings and filters.
- [Trader profile](docs/images/trader-profile-mobile.png) — Public trader profile and portfolio history.
- [Portfolio](docs/images/portfolio-mobile.png) — Signed-out portfolio.
- [Search](docs/images/search-mobile.png) — Global search with token and trader results.
- [Position replay](docs/images/position-replay-mobile.png) — Position replay chart and performance.
- [Token holders](docs/images/holders-mobile.png) — Token holders with thesis previews.
- [Notifications](docs/images/notification-center-guest-mobile.png) — Seeded demo notification inbox.

</details>

## How it fits

```mermaid
flowchart LR
  user([Browser]) --> web
  subgraph web[agele-web]
    pages["App Router pages<br/>/trade, /feed, /pulse, /leaderboard, /traders, /portfolio"]
    query["TanStack Query + openapi-fetch"]
    rt["Realtime client"]
    privy["Privy SDK + embedded Solana wallet"]
    pages --> query & rt & privy
  end
  query -->|REST /v1| api["agele api :4000"]
  rt <-->|/ws topics| ws["agele ws :4001"]
  privy -->|sign swap| api
  privy --> rpc["Solana RPC<br/>wallet balances"]
```

REST snapshots seed each view and WebSocket topics keep them fresh; see [live data](docs/live-data.md) for recovery and demo labelling, and [architecture](docs/architecture.md) for components and routing.

| Route | Page |
| --- | --- |
| `/` | Landing page |
| `/trade/[mint]` | Terminal: markets list, chart, activity tabs, order ticket (`/trade` opens SOL) |
| `/pulse` | Launch lifecycle: New, Final stretch, Migrated |
| `/feed` | Social feed of trades, theses and price moves, with filters |
| `/leaderboard` | Trader and closed-position rankings (`?tab=positions`) |
| `/traders/[wallet]` | Public trader profile, portfolio history and position replay |
| `/portfolio` | Signed-in equity, holdings and PnL |

## Stack

Next.js 16 (App Router, Turbopack, Cache Components), React 19, shadcn/ui, Tailwind v4, TradingView `lightweight-charts`, TanStack Query + `openapi-fetch`, Zustand, Privy, Biome, Vitest.

## Run locally

Requires Bun 1.4+ and the [backend](https://github.com/jog01/agele#run-locally) running (REST on `:4000`, WebSocket gateway on `:4001/ws`).

```bash
bun install
cp .env.example .env.local
bun run dev          # http://localhost:3000
```

| Variable | Purpose |
| --- | --- |
| `NEXT_PUBLIC_API_URL` / `NEXT_PUBLIC_WS_URL` | REST and WebSocket endpoints (absolute, or same-origin paths when proxied) |
| `DEMO_ASSET_PROXY_URL` | Build-time API origin for serving demo logos and avatars through the web origin |
| `NEXT_PUBLIC_PRIVY_APP_ID` / `NEXT_PUBLIC_PRIVY_CLIENT_ID` | Sign-in and embedded wallets; without them the app runs signed-out |
| `NEXT_PUBLIC_SOLANA_CLUSTER` | `mainnet-beta` by default |
| `NEXT_PUBLIC_SOLANA_RPC_URL` | Browser-safe RPC for wallet balances and signing (a domain-restricted key; the public mainnet RPC rejects token-account queries) |

Demo labels appear when the API's `/health` reports mock market data (or cannot confirm live data) or Privy is unconfigured. Swap confirmation needs sign-in, and the API's `trading_disabled` response gates submission.

## Documentation

- [Architecture](docs/architecture.md) — App Router routes, component structure, and data flow.
- [Authentication and wallet](docs/auth-wallet.md) — Privy sign-in, embedded Solana wallets, and USDC deposits.
- [Brand](docs/brand.md) — Green/graphite identity, logos, and display rules.
- [Chart and activity panels](docs/chart-and-panels.md) — Chart controls, live trades, and token activity tabs.
- [Fomo parity audit](docs/fomo-parity.md) — Agele’s current coverage, remaining gaps, and implementation priorities.
- [Landing page](docs/landing.md) — Landing-page direction, implementation, and artwork provenance.
- [Live data](docs/live-data.md) — REST snapshots, WebSocket updates, recovery, and demo labels.
- [Notification center](docs/notifications.md) — Inbox drawer, deep links, unread state, and alert settings.
- [Positions leaderboard](docs/positions-leaderboard.md) — Closed-position rankings and server-side invested and hold-time filters.
- [Pulse](docs/pulse.md) — Token lifecycle buckets and their demo and indexed data sources.
- [Global search](docs/search.md) — Token and trader discovery, exact mint lookup, and recents.
- [Social pages](docs/social-pages.md) — Feed and profile loading behavior and position replay routing.
- [Social surfaces](docs/social.md) — Feed filters, thesis threads, reactions, and cache isolation.
- [Swaps](docs/swaps.md) — Gasless quotes, signing, submission, and swap history.
- [Terminal shell](docs/terminal-shell.md) — Responsive shell, address search, and the market ticker.
- [Terminal UI](docs/terminal-ui.md) — Token identity, market discovery, watchlist, and trading workspace.
- [Token holders](docs/token-holders.md) — Holder data, filters, position links, and thesis previews.
- [Trader profile](docs/trader-profile.md) — Trader identity, performance, positions, portfolio history, and activity.

### Social v0.2 design

- [Design handoff](docs/design/social-v0.2/README.md) — Design boards, interaction contracts, and acceptance criteria.
- [Implementation review](docs/design/social-v0.2/implementation-review.md) — Audited design gaps and visual sign-off criteria.
- [Board renderer](docs/design/social-v0.2/render.py) — Source script for rebuilding the design boards.

<details>
<summary>Design boards and supporting images</summary>

- Feed design board: [PNG](docs/design/social-v0.2/01-feed.png) · [SVG](docs/design/social-v0.2/01-feed.svg)
- Trader profile design board: [PNG](docs/design/social-v0.2/02-profile.png) · [SVG](docs/design/social-v0.2/02-profile.svg)
- Pulse design board: [PNG](docs/design/social-v0.2/03-pulse.png) · [SVG](docs/design/social-v0.2/03-pulse.svg)
- Position replay design board: [PNG](docs/design/social-v0.2/04-replay.png) · [SVG](docs/design/social-v0.2/04-replay.svg)
- Share card design board: [PNG](docs/design/social-v0.2/05-share-card.png) · [SVG](docs/design/social-v0.2/05-share-card.svg)
- Mobile layout design board: [PNG](docs/design/social-v0.2/06-mobile.png) · [SVG](docs/design/social-v0.2/06-mobile.svg)
- Thesis threads and feed filters design board: [PNG](docs/design/social-v0.2/07-thesis-thread-filters.png) · [SVG](docs/design/social-v0.2/07-thesis-thread-filters.svg)
- Mobile replay design board: [PNG](docs/design/social-v0.2/08-mobile-replay.png) · [SVG](docs/design/social-v0.2/08-mobile-replay.svg)
- Social continuations design board: [PNG](docs/design/social-v0.2/09-social-continuations.png) · [SVG](docs/design/social-v0.2/09-social-continuations.svg)
- UI states design board: [PNG](docs/design/social-v0.2/10-states.png) · [SVG](docs/design/social-v0.2/10-states.svg)
- Search and discovery design board: [PNG](docs/design/social-v0.2/11-search-discovery.png) · [SVG](docs/design/social-v0.2/11-search-discovery.svg)

**Account and portfolio**

- [Signed-in account menu](docs/images/account-menu.png)
- Terminal spacing: [desktop](docs/images/terminal-spacing-desktop.png) · [mobile](docs/images/terminal-spacing-mobile.png)
- [USDC deposit dialog](docs/images/deposit-dialog.png)
- [Demo portfolio example](docs/images/portfolio-demo.png)
- [Signed-in portfolio](docs/images/portfolio-signed-in.png)

**Chart and holders**

- [Desktop subscript price notation](docs/images/chart/demo-subscript-desktop.png)
- [Mobile subscript price notation](docs/images/chart/demo-subscript-mobile.png)
- [Holders list](docs/images/chart/holders-list.png)
- [Holders unavailable state](docs/images/chart/holders-unavailable.png)
- [Line chart with moving average and percentage range](docs/images/chart/line-ma-percentage-range.png)
- [Market-cap chart with live trades](docs/images/chart/market-cap-live-trades.png)
- [Signed-out token positions panel](docs/images/chart/positions-signed-out.png)
- [Price chart with live trades](docs/images/chart/price-live-trades.png)
- [Indexed token traders](docs/images/chart/traders-indexed-local.png)
- [Empty trades-filter result](docs/images/chart/trades-filter-empty.png)
- [Holder count in sync: desktop](docs/screenshots/holders/count-sync-desktop.png) · [mobile](docs/screenshots/holders/count-sync-mobile.png)
- [Holders minimum-size empty state](docs/screenshots/holders/desktop-minimum-size.png)
- [Holders with thesis previews](docs/screenshots/holders/desktop.png)
- [Mobile Thesis only filter](docs/screenshots/holders/mobile-thesis-only.png)

**Trader avatars and verified badges**

- Leaderboard avatars: [desktop](docs/screenshots/leaderboard-avatars/desktop-leaderboard.png) · [mobile](docs/screenshots/leaderboard-avatars/mobile-leaderboard.png)
- Traders to watch avatars: [desktop](docs/screenshots/leaderboard-avatars/desktop-traders-to-watch.png) · [mobile](docs/screenshots/leaderboard-avatars/mobile-traders-to-watch.png)
- Demo profile image: [desktop](docs/screenshots/trader-avatars/desktop-demo-profile-image.png) · [mobile](docs/screenshots/trader-avatars/mobile-demo-profile-image.png)
- Demo avatar placeholder: [desktop](docs/screenshots/trader-avatars/desktop-demo-placeholder.png) · [mobile](docs/screenshots/trader-avatars/mobile-demo-placeholder.png)
- Verified badge in feed: [desktop](docs/screenshots/verified-trader/desktop-feed.png) · [mobile](docs/screenshots/verified-trader/mobile-feed.png)
- Verified badge in holders: [desktop](docs/screenshots/verified-trader/desktop-holders.png) · [mobile](docs/screenshots/verified-trader/mobile-holders.png)
- Verified badge in trader rankings: [desktop](docs/screenshots/verified-trader/desktop-leaderboard-traders.png) · [mobile](docs/screenshots/verified-trader/mobile-leaderboard-traders.png)
- Verified badge in position rankings: [desktop](docs/screenshots/verified-trader/desktop-leaderboard-positions.png) · [mobile](docs/screenshots/verified-trader/mobile-leaderboard-positions.png)
- Verified badge on profile: [desktop](docs/screenshots/verified-trader/desktop-profile.png) · [mobile](docs/screenshots/verified-trader/mobile-profile.png)
- Verified badge in search: [desktop](docs/screenshots/verified-trader/desktop-search.png) · [mobile](docs/screenshots/verified-trader/mobile-search.png)

**Feed and watchlist**

- [Desktop feed filter sheet](docs/images/feed/desktop-filters.png)
- [Desktop feed system rows](docs/images/feed/desktop-system-rows.png)
- [Mobile feed filter sheet](docs/images/feed/mobile-filters.png)
- [Mobile feed system rows](docs/images/feed/mobile-system-rows.png)
- [Desktop pinned watchlist](docs/images/watchlist-desktop.png)
- [Mobile pinned watchlist](docs/images/watchlist-mobile.png)

**Swap flows**

- [Mobile sell ticket](docs/images/mobile-sell.png)
- [Trading-disabled review screen](docs/images/swap-disabled-review.png)
- [Trading-disabled order ticket](docs/images/swap-disabled-ticket.png)
- [Swap history list](docs/images/swap-history-list.png)
- [Swap history chart overlay](docs/images/swap-history-overlay.png)
- [Rejected swap](docs/images/swap-rejected.png)
- [Buy quote review](docs/images/swap-review.png)
- [Sell quote review](docs/images/swap-sell-review.png)
- [Swap order ticket](docs/images/swap-ticket.png)
- [Mock-mode trade page](docs/images/trade-mock.png)
- [Trade quote review example](docs/images/trade-review.png)

**Fomo references**

- [Clan page](docs/images/fomo-parity/clan.jpg)
- [Feed filters](docs/images/fomo-parity/feed-filters.jpg)
- [Positions leaderboard](docs/images/fomo-parity/leaderboard-positions.jpg)
- [Position replay and thesis](docs/images/fomo-parity/position-thesis.jpg)
- [Trader profile](docs/images/fomo-parity/profile.jpg)
- [Token page](docs/images/fomo-parity/token.jpg)

</details>

## API types

`src/lib/api/schema.d.ts` is generated from the API's OpenAPI document and committed. After the API changes:

```bash
bun run api:types                                         # from a local API at :4000
OPENAPI_URL=../agele/openapi.json bun run api:types       # or from a checkout of jog01/agele
```

## Checks

```bash
bun run check   # biome, tsc, vitest
bun run build
```

The product name is set in one place: `src/lib/config.ts` (`PRODUCT_NAME`).
