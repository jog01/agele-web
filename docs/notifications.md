# Notification center

The header bell opens a right-hand drawer (432px on desktop, full width on small
screens). The timeline keeps server order and groups items into Today, This week
(starting Monday), and Earlier in the viewer’s local time. Opening a notification
never places a trade.

## Demo screenshots

| Desktop (1440 × 900) | Mobile (390 × 844) |
| --- | --- |
| ![Populated desktop drawer, signed-out demo](./images/notification-center-guest-desktop.png) | ![Populated mobile drawer, signed-out demo](./images/notification-center-guest-mobile.png) |

To reproduce the screenshots, run the backend with the demo chain (no Yellowstone
credentials) and `MARKET_DATA_PROVIDER=indexed`. Open the bell in the signed-out
web demo. No Privy credentials are needed. A production-mode API also needs
`DEMO_KEYLESS_NOTIFICATIONS=true`.

```mermaid
flowchart LR
  API["Paginated notification inbox"] --> Timeline["Today / This week / Earlier"]
  Timeline --> Thesis["Liked thesis version or exact reply"]
  Timeline --> Trade["Position replay when an episode is available"]
  Timeline --> Profile["Follower profile"]
  Timeline --> Leaderboard["Leaderboard window"]
  Timeline --> Read["Mark an opened item or the whole inbox read"]
  Read -->|Signed out in demo| Browser["Store read IDs in this browser"]
  Read -->|Signed in| API
```

## API and synchronization

The frontend uses generated types from [Agele's OpenAPI](https://github.com/jog01/agele/blob/2c0a510/openapi.json).
All inbox routes are under `/v1/me/notifications`. Signed-in accounts use a
Privy bearer token; signed-in demo accounts receive their own seeded inbox.
When the public Pulse endpoint reports `source: "demo"`, the signed-out web
inbox and unread-count GET requests send
`X-Agele-Demo-Viewer: 1` without a bearer. The API returns the fixed seeded
viewer's demo rows with `source: "demo"`. The header does not grant access in
live mode, and a supplied bearer takes precedence. If keyless access is
rejected, the drawer shows the sign-in state. There are no browser-side demo
fixtures.

The keyless drawer reads all pages so its badge and mark-all cover the full
seeded inbox. It stores read IDs in `localStorage` and never sends a read
mutation. Read state survives reloads in the same browser and does not affect
signed-in accounts. Settings, account lookup, and the private socket still
require sign-in.

| Method | Path suffix | Request | 200 response |
| --- | --- | --- | --- |
| GET | None | Optional `limit` (integer 1–100, default 25), optional opaque `cursor` (up to 256 characters; omit for first page) | `{ source, items: Notification[], nextCursor }`; source is `indexed` or `demo`, next cursor is a string or null |
| GET | `/unread-count` | None | `{ unreadCount: number }`; each unread group counts as one |
| PUT | `/{id}/read` | Item or group ID in the path | `{ unreadCount: number }` |
| PUT | `/read-all` | None | `{ unreadCount: number }` |
| GET | `/settings` | None | `{ traderActivity: boolean, sound: boolean }` |
| PUT | `/settings` | Both booleans: `{ traderActivity, sound }` | `{ traderActivity: boolean, sound: boolean }` |

An inbox item has `id`, `createdAt` and nullable `readAt` (Unix seconds),
`actorCount`, and up to three `actors` with nullable `wallet`, `handle`,
`displayName`, and `avatarUrl`. The server owns sorting, grouping, and read
state for signed-in accounts. The top-level `kind` determines `target`:

| Kind | Target |
| --- | --- |
| `thesis_like`, `thesis_comment` | `wallet`, `positionId`, `thesisId`, `commentId`, `mint`, `symbol`, nullable `imageUrl` |
| `trader_trade` | `wallet`, nullable `positionId`, `sizeUsd`, `side` (`buy` or `sell`), `mint`, `symbol`, nullable `imageUrl` |
| `follow` | Nullable `wallet` |
| `leaderboard` | `window` (`24h`, `7d`, or `30d`), `rank`, nullable `previousRank` |

- Use `GET /v1/me` for `walletAddress`, or fall back to a linked Solana wallet
  (primary first, then address order). On `/ws`, send
  `{op: "authenticate", token}` with a fresh Privy token, wait for
  `{type: "authenticated"}`, then send `{op: "subscribe", topic}` for
  `user:<wallet>:notifications`. The gateway sends
  `{type: "event", topic, data: {type: "changed"}}`. Refresh inbox, unread count,
  and settings on this event and on reconnect. The inbox also polls while open
  and refreshes on window focus.
- Device audio requires a browser gesture, even when the synced sound preference
  is already enabled. Once armed, sound plays for new trade notifications when
  the account’s sound setting is on, not for changes to existing items.

Thesis notifications use the supplied mint and thesis ID to open the thread and
focus the post or reply in `target.commentId`. The actor is not the thesis owner.
Trade notifications use the supplied wallet, mint, and position episode ID. When
that ID is absent, the row can be marked read without opening a different episode.

## Design gaps in the current backend contract

Alert settings do not provide minimum trade size or per-trader enable/pause.
Trader alerts include an episode ID when available, not the alerted fill ID or
transaction signature. Clan invites and sends are not notification kinds in this
contract.

```mermaid
sequenceDiagram
  actor Viewer
  participant Web as Notification center
  participant API as Agele REST API
  participant WS as Private alerts socket
  Viewer->>Web: Open drawer
  alt Signed-out demo
    Web->>API: GET inbox and unread count with X-Agele-Demo-Viewer: 1
    API-->>Web: Seeded demo rows and unread count
    Viewer->>Web: Open an alert or mark all read
    Web->>Web: Save read IDs in localStorage
  else Signed-in account
    Web->>API: GET /v1/me/notifications
    API-->>Web: source, items, nextCursor
    Web->>API: GET /v1/me
    API-->>Web: Account wallet and linked wallets
    Web->>WS: Authenticate with Privy token
    WS-->>Web: authenticated
    Web->>WS: Subscribe to user:<wallet>:notifications
    Viewer->>Web: Change alert settings
    Web->>API: PUT /v1/me/notifications/settings
    WS-->>Web: changed
    Web->>API: Refresh inbox, unread count and settings
  end
```
