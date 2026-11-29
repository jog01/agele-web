# Social Surfaces (Feed, Theses & Profiles)

Agele's social layer is backed entirely by the backend social API (`agele/openapi.json`). Demo mode and live mode share the exact same client, TanStack Query cache keys, and components — only the backend data source (`source: "demo" | "indexed"` or `X-Data-Source`) changes.

## Verified traders

The small check seal next to a trader's name is driven by the boolean introduced in [agele#38](https://github.com/jog01/agele/pull/38). Only `verified: true` shows the seal; it is not inferred from rank, wallet, display name, or data source. The seal is labelled **Verified trader** for assistive technology and on hover.

[OpenAPI contract](https://github.com/jog01/agele/blob/0afe66dad7e72935a956658aee55e2755c2ffdbc/openapi.json):

| Surface | Request | Verification field |
| --- | --- | --- |
| Feed | `GET /v1/feed` | `items[].verified` on trader-authored items; `items[].members[].verified` on grouped activity |
| Profile | `GET /v1/traders/{wallet}` | `verified` |
| Holders | `GET /v1/tokens/{mint}/holders` | `holders[].trader.verified` when the trader identity is present |
| Search | `GET /v1/search` | `traders[].verified` |
| Trader leaderboard and top traders | `GET /v1/leaderboard` | `entries[].verified` |
| Positions leaderboard | `GET /v1/leaderboard/positions` | `entries[].trader.verified` |
| Token trader rankings | `GET /v1/tokens/{mint}/traders` | `traders[].verified` |

```mermaid
flowchart LR
  API[Agele API trader identity] --> Flag{verified is true?}
  Flag -->|Yes| Seal[Show labelled check seal next to the trader name]
  Flag -->|No or no trader identity| Name[Show the existing row without a seal]
```

The screenshots below use the backend's seeded demo identities.

| Surface | Desktop | Mobile |
| --- | --- | --- |
| Feed | [Desktop](screenshots/verified-trader/desktop-feed.png) | [Mobile](screenshots/verified-trader/mobile-feed.png) |
| Profile | [Desktop](screenshots/verified-trader/desktop-profile.png) | [Mobile](screenshots/verified-trader/mobile-profile.png) |
| Holders | [Desktop](screenshots/verified-trader/desktop-holders.png) | [Mobile](screenshots/verified-trader/mobile-holders.png) |
| Search | [Desktop](screenshots/verified-trader/desktop-search.png) | [Mobile](screenshots/verified-trader/mobile-search.png) |
| Trader leaderboard | [Desktop](screenshots/verified-trader/desktop-leaderboard-traders.png) | [Mobile](screenshots/verified-trader/mobile-leaderboard-traders.png) |
| Positions leaderboard | [Desktop](screenshots/verified-trader/desktop-leaderboard-positions.png) | [Mobile](screenshots/verified-trader/mobile-leaderboard-positions.png) |

## Trader avatars

Trader avatars render the API's `avatarUrl` if it is an HTTP(S) URL without embedded credentials. The backend chooses the image provider. If a registered trader has no picture or the image cannot load, the shared circular fallback shows initials from the display name or handle. Demo traders and identities without a name or handle use a neutral silhouette if the image is unavailable.

The trader leaderboard endpoint (`GET /v1/leaderboard`) does not yet return `entries[].avatarUrl`, so trader rankings, Top Traders, and the feed's trader watch use the shared fallback. The positions leaderboard already returns `entries[].trader.avatarUrl`. Demo photo coverage depends on the backend replacing its DiceBear seed URLs with real images and exposing those URLs in the leaderboard response.

The demo profile uses the legacy DiceBear image still supplied by the backend. The demo leaderboard shows the neutral fallback because its rows have no avatar URL.

| State | Desktop | Mobile |
| --- | --- | --- |
| API image on a demo profile | [Desktop](screenshots/trader-avatars/desktop-demo-profile-image.png) | [Mobile](screenshots/trader-avatars/mobile-demo-profile-image.png) |
| Neutral leaderboard fallback | [Desktop](screenshots/trader-avatars/desktop-demo-placeholder.png) | [Mobile](screenshots/trader-avatars/mobile-demo-placeholder.png) |

## Read & Mutation Flow

```mermaid
sequenceDiagram
  autonumber
  participant UI as Feed / ThesisPanel / Profile
  participant RQ as TanStack Query Cache
  participant API as agele Social API

  UI->>RQ: useFeed(scope, filters) / tokenCommentsQuery(mint) / traderProfileQuery(wallet)
  RQ->>API: GET /v1/feed | /v1/tokens/:mint/comments | /v1/traders/:wallet
  API-->>RQ: Cursor page + source / X-Data-Source header
  RQ-->>UI: Render cards, avatars, token logos, counts

  UI->>RQ: useReactToPost(id, liked)
  RQ->>RQ: Optimistic toggle across feed, comments, thread caches
  RQ->>API: PUT/DELETE /v1/posts/:id/reaction (Bearer)
  alt 204 OK
    API-->>RQ: 204 No Content
    RQ->>API: Invalidate viewer-scoped feed & token discussion
  else Error
    API-->>RQ: 4xx/5xx
    RQ->>RQ: Rollback snapshot
  end
```

## Feed Filters

```mermaid
flowchart LR
  Scope["Global / Following"] --> Stored["Load applied filters for this scope from local storage"]
  Stored --> Draft["Filter sheet: edit or reset draft"]
  Stored --> Query
  Draft -->|Apply valid draft| Save["Save applied values for this scope"]
  Draft -->|Close without applying| Stored
  Save --> Query["Query key: feed, viewer, scope, filter parameters"]
  Query --> Api["GET /v1/feed with types, USD bounds and cursor"]
  Api --> Rows["Render rows by kind: trader activity or token events"]
  Rows --> Cursor{"nextCursor is non-null?"}
  Cursor -->|Yes, even for short or empty pages| More["Offer Load more"]
  More -->|Pass the cursor unchanged| Query
  Cursor -->|No| End["End of feed"]
```

All activity explicitly requests buys, increases, sells, closed trades, theses,
milestones, multi-user trades, and new traders. Global also offers and requests
price spikes and new listings.
Trades and Theses are shortcuts for the same activity checklist. The API applies
the selection and USD bounds; price spikes and new listings are token events
with no trader or thread and are eligible only in Global without trader-specific
filters. Group members, milestone replay links, and new-trader bios come from
the API. The browser stores only filter preferences, never demo feed data.

Trade replay links retain their discussion key even when the feed already knows
the thesis ID. If the selected feed filters omit the thesis, the replay looks it
up by exact position and displays it independently of the trade replies.

### Feed API contract

The feed uses [`GET /v1/feed`](https://github.com/jog01/agele/blob/main/openapi.json).
Its query includes `scope` (`global` or `following`, which requires sign-in),
`limit` (25), optional opaque `cursor`, and optional USD bounds
(`minSizeUsd`, `minPortfolioUsd`, `minMarketCapUsd`, `maxMarketCapUsd`).
The `types` value is a comma-separated subset of `bought`, `sold`, `closed`,
`thesis`, `milestone`, `multi-user`, `new-trader`, `increased`, `price-spike`,
and `new-listing`. The replay's thesis lookup also sends the exact `wallet`
and `mint` with `types=thesis`.

The response is `{ items, nextCursor }`. Follow a non-null `nextCursor`
even when `items` is shorter than `limit` or empty. Rows share `id`, `kind`,
`eventType`, `mint`, `symbol`, `imageUrl`, `createdAt` (epoch seconds),
`source`, and nullable `marketCapUsd`. Trader rows also carry `wallet`,
`handle`, `verified`, and nullable `avatarUrl`.

| Item kind | Additional fields used by the feed |
| --- | --- |
| `trade` | `side` and `amountUsd`; `positionId` (fall back to `id` for the fill) and `discussionKey` for replay. `eventType` includes `increased`. |
| `thesis` | `body`, `position`, `pinned`, `thesisId`, `positionId`, `likes`, `likedByMe`, `replyCount`. |
| `milestone` | `realizedPnlUsd` and nullable `positionId` for replay. |
| `multi-user` | `side`, `amountUsd`, `traderCount`, and at most five `members` with `wallet`, `handle`, `avatarUrl`, and `verified`. |
| `new-trader` | Nullable `bio` in addition to the trader identity. |
| `price-spike` | `priceChangePct`, `windowSeconds`, and `volumeUsd`. No trader or conversation. |
| `new-listing` | `venue`. No trader or conversation. |

Replay loads trade replies from `GET /v1/feed/{key}/comments` and the
thesis from `GET /v1/tokens/{mint}/theses/{thesisId}`; neither replaces the
other.

### Touch controls

Feed scope, activity presets and card-footer actions have actual 44px minimum
height and width on coarse pointers, including wide touch screens. Their visible
icons stay small. Footer actions wrap at narrow widths rather than overflowing
or borrowing overlapping hit regions. Fine-pointer controls keep their compact
sizes. Keyboard focus is visible, the replies action has a descriptive name, and
reduced motion disables the color transition. These changes do not alter filter
parameters, share destinations or authentication.

### Demo screenshots

| View | Desktop | Mobile |
| --- | --- | --- |
| Filter sheet | [1440 px](./images/feed/desktop-filters.png) | [390 px](./images/feed/mobile-filters.png) |
| Price spikes and listings | [1440 px](./images/feed/desktop-system-rows.png) | [390 px](./images/feed/mobile-system-rows.png) |

## Thesis Threads, Versioning & Pinning

```mermaid
flowchart LR
  FeedCard[Feed Thesis Card] -->|Open thread| Sheet[ThesisThreadSheet]
  TokenTab[Token ThesisPanel] -->|Thread| Sheet
  Sheet --> ThreadQ["GET /v1/tokens/:mint/theses/:thesisId"]
  ThreadQ --> Pinned[Pinned version highlight]
  ThreadQ --> Versions[Thesis versions + nested replies]
  Versions -->|Author only| Pin["PUT/DELETE /v1/posts/:id/pin"]
  Versions -->|Reply| Comment["POST /v1/tokens/:mint/comments (parentId)"]
  TokenTab -->|New thesis| Thesis["POST /v1/tokens/:mint/theses"]
  FeedCard -->|Write thesis| Thesis
```

## Cache Isolation & Provenance

- **Viewer isolation:** All social queries include `socialViewer(auth)` in their query keys so `isFollowing` and `likedByMe` never leak across sign-out or account switches.
- **Provenance:** Feed items carry `source: "demo" | "indexed"`; profiles and trades carry `X-Data-Source`. Trade attachments show whether activity is simulated or indexed without a separate feed banner.
- **Token imagery:** Token chips render API-provided `imageUrl` via `AssetAvatar` (falling back to `TokenAssetAvatar` or the generic `Coins` glyph, never text initials).
