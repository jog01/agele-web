# fomo social parity audit

This audit compares fomo’s social trading features with Agele. The Status column reflects Agele web `main` after the v0.2 frontend merges: **Shipped** means the listed flow is implemented; **Partial** means some of it is implemented and the Gap column names what is missing; **Planned** means the listed flow is not implemented, not that it has a release date.

**Sources (November 2026):** a signed-in session on fomo web (read-only), screenshots from Jogeshwar, the strings in fomo's signed-in route bundles (`profile`, `token`, `leaderboard`, `clan`, `discover`), fomo's [release notes](https://fomo.family/release-notes), its [social features guide](https://fomo.family/blog/guide/leveraging-fomos-social-features), the [Discover filters post](https://fomo.family/blog/news/discover-filters-on-fomo), and `fomo-social-spec.md`.

We copy fomo's information density and interaction patterns, not its look. Agele keeps its own green, graphite and sage brand ([brand.md](./brand.md)).

## How the social loop fits together

```mermaid
flowchart LR
  Feed["Feed<br/>trades · theses · closes · milestones"] -->|tap trader| Profile
  Feed -->|tap trade or thesis| Position["Position modal<br/>replay chart · fills · thesis thread"]
  Leaderboard["Leaderboard<br/>Traders · Positions · Clans"] --> Profile
  Leaderboard --> Position
  Search["Search<br/>tokens · traders · perps · CA"] --> Profile
  Search --> Token
  Token["Token page<br/>Holders + theses · Swaps · Thesis"] --> Position
  Profile["Profile<br/>top 5 trades · portfolio · positions · feed"] --> Position
  Position -->|Buy · own quote| Ticket["Order ticket"]
  Position -->|Share| Card["Share card / replay export"]
  Notifs["Notification center"] --> Position
  Notifs --> Profile
```

## Screens

### Profile

![fomo profile](./images/fomo-parity/profile.jpg)

| fomo element | Agele today | Gap | Owner | Status |
| --- | --- | --- | --- | --- |
| Banner image, avatar, name, @handle, bio | Avatar, display name, @handle, and bio | Banner image | FE + BE | Partial |
| Mutuals · Following · Followers counts, each opening a list | Follower and Following counts, and viewer-specific mutuals when available | Relationship lists | FE + BE | Partial |
| Follow / **Follow back** / Following, Share profile | Follow / Following toggle | Follow back and profile sharing | FE + BE | Partial |
| Meta row: avg. hold, trade count, joined date | Average hold, trade count, joined date | — | — | Shipped |
| **#1 to #5 Trade** strip: realized PnL and %, opens the position | Top five trades with realized PnL, return, and replay links | — | — | Shipped |
| Portfolio value with a 24H / 7D / 30D chart and change, total cash | Portfolio value, change, and 24h / 7d / 30d chart | Separate total cash | BE + FE | Partial |
| Positions: Open / Closed / **Top trades**, All / Tokens / Perps, **Show dust** | Open, Closed, and Top trades tabs | Asset-type and dust filters | FE + BE | Partial |
| Closed rows: "$3,232 invested · 2mo", PnL, % | Closed positions with close date and realized PnL | Invested amount, relative time, and percentage return in the list | FE + BE | Partial |
| **Most Liked** thesis card: likes, views, "8 newer" | Most-liked thesis with likes, replies, views, and newer-version count | — | — | Shipped |
| Feed / Transactions tabs, All filter, **Min size** | Feed and Transactions tabs with feed type and minimum-size filters | — | — | Shipped |
| Send panel (tip in cash, 200-character note) | Not implemented | P2 in the spec | Later | Planned |

### Position modal (trade detail and replay)

![fomo position modal](./images/fomo-parity/position-thesis.jpg)

Opens from supported trade, thesis, profile, and leaderboard rows. Its shareable URL preserves the selected trader and position.

| fomo element | Agele today | Gap | Owner | Status |
| --- | --- | --- | --- | --- |
| Header: trader link, Share, Follow, expand | Trader link, shareable replay link, and link to the token terminal | Follow inside the modal | FE | Partial |
| Token, CA copy, Open/Closed badge, socials, watchlist star, MC and 24h change | Token identity, address copy, Open/Closed badge, watchlist, market cap or price, and 24h change | Token social links | FE | Partial |
| Chart with B/S fill markers, avg-entry line, thesis markers, 7D / 1M / ALL, **Swaps** and **Thesis** toggles, MCap/price | Replay chart with fills, average entry, theses, time ranges, and a market-cap/price toggle | — | — | Shipped |
| Buy / Sell buttons (viewer's own quote) | Buy and Sell open the viewer’s own order ticket | — | — | Shipped |
| PnL and % card, **avg. entry / avg. exit as MC** | PnL, return, average entry/exit MC, and total invested | — | — | Shipped |
| Transactions (N), total invested, **Min size**, rows "21.1K at $124.2M MC", pages | Paginated fills with minimum-size filter and fill market cap when available | — | — | Shipped |
| Thesis thread under the chart: versions, likes, views | Embedded thesis thread with versions, likes, and replies | View counts in the thread | FE | Partial |
| About token, 5M/1H/4H/1D, buys/sells, volume, buyers/sellers bars | Asset summary exists in the terminal, not the modal | About-token and interval activity summary in the modal | FE | Planned |

### Token page

![fomo token page](./images/fomo-parity/token.jpg)

| fomo element | Agele today | Gap | Owner | Status |
| --- | --- | --- | --- | --- |
| Stats strip: MC, price, 24H, volume, liquidity, holders, **Top 10 holding** | Market cap, price, 24h change, volume, liquidity, and holders; top-10 share in Holders when available | — | — | Shipped |
| **Holders** tab: trader with avg. hold, position, PnL, avg. entry MC, **latest thesis and its age** | Holders with average hold, position, PnL, average entry MC, and latest thesis with age where available | — | — | Shipped |
| **Thesis only** and **Following only** toggles; "No one you follow is holding" | Thesis only and signed-in Following only filters with filter-specific empty states | — | — | Shipped |
| **Swaps** tab with Min size (>$1K) | Live Trades with minimum-size filtering | — | — | Shipped |
| **Thesis (3,261)** tab: Closed badge, "1w · $11.8K MC", PnL at writing, likes, views, "32 older" | Thesis panel with likes, position context, and access to the versioned thread | Tab count, view counts, and at-writing metrics | FE + BE | Partial |
| Chart overlays: thesis markers and the viewer's avg entry | Thesis and average-entry overlays are in replay, not the terminal chart | Thesis and average-entry overlays in the terminal | FE | Planned |
| Safety: low liquidity, low volume, unverified token, team tag | Liquidity and volume are shown | Dedicated safety labels including unverified and team tags | FE + BE | Partial |

### Feed (side panel and full page)

![fomo feed filters](./images/fomo-parity/feed-filters.jpg)

| fomo element | Agele today | Gap | Owner | Status |
| --- | --- | --- | --- | --- |
| Row types: Buy, Sell, **Increased**, Closed position, Thesis, **New listing, Price spike, Profit milestone, New trader** | Buy, Sell, Increased, Closed, Thesis, New listing, Price spike, Profit milestone, and New trader; also multi-trader rows | — | — | Shipped |
| Pinned house post (fomo recap) | Pinned theses are supported; no pinned house announcement | Pinned announcement | BE + FE | Planned |
| Filters sheet: asset type, feed type checklist, **Min size**, **Portfolio size**, **Market cap** range, Reset | Feed types, minimum trade and portfolio sizes, market-cap bounds, and Reset | Asset-type filter | FE + BE | Partial |
| "Show new activity" pill on live updates | No new-activity pill | User-controlled live prepend | FE | Planned |
| Likes, replies and views on every card; hold to see likers | Thesis likes and replies; trade replies in replay | Views, likers list, and likes on trade cards | FE + BE | Partial |

### Leaderboard

![fomo positions leaderboard](./images/fomo-parity/leaderboard-positions.jpg)

| fomo element | Agele today | Gap | Owner | Status |
| --- | --- | --- | --- | --- |
| Traders tab: 24H / 7D / 30D / ALL, **Your rank**, PnL, held-token avatars, Follow | 24h / 7d / 30d trader rankings with PnL, return, win rate, and Follow | All-time trader rankings, viewer rank, and held-token avatars | FE + BE | Partial |
| **Positions** tab: invested bucket (<$100 to >$100K), **hold-time slider**, trader, thesis, token, avg. entry MC, PnL, invested | Positions tab with invested buckets, hold-time range, and position, token, and thesis context | — | — | Shipped |
| Clans strip and tab | Not implemented | P2 | Later | Planned |

### Search

| fomo element | Agele today | Gap | Owner | Status |
| --- | --- | --- | --- | --- |
| `/` shortcut, **Paste**, ESC; "Search for tokens, perps or traders" | Keyboard shortcuts, Paste, Escape, token, exact-address and trader search | Perps | BE + FE | Partial |
| **Recents** with Clear all; rows with MC, price, change, social icons, star | Recent tokens with Clear all; token result rows show market cap, price, and change | Social links and watchlist stars in results | FE | Partial |

### Notifications and alerts

| fomo element | Agele today | Gap | Owner | Status |
| --- | --- | --- | --- | --- |
| Bell: one timeline of likes (open the thesis), grouped follows, clan invites, sends, leaderboard events | Inbox for thesis likes and comments, grouped follows, trader trades, and leaderboard events | Clan invites and sends | BE + FE | Partial |
| Trader activity alerts with sound, synced across devices | Trader activity and sound settings sync across devices; audio requires a browser gesture | — | — | Shipped |

### Clans, rewards, referrals (later)

![fomo clan page](./images/fomo-parity/clan.jpg)

Clan pages show members, trades, clan PnL by window, top tokens, combined holdings and "Replay clan portfolio". Creator rewards pay for theses and following, and referrals pay a share of fees. All three stay P2.

## Original implementation order

Partial items still have the gaps listed above.

| # | Work | Why first | Owner | Status |
| --- | --- | --- | --- | --- |
| 1 | Position modal with replay chart, fills, avg entry/exit MC, thesis thread, Buy/Sell, and a shareable URL | Every other surface links here | FE | Shipped |
| 2 | Profile v2: meta row, top 5 trades, portfolio chart, Open/Closed/Top trades, Most Liked, Feed/Transactions | The screen Jogeshwar sent most | FE + BE | Shipped |
| 3 | Token Holders with theses, Thesis only / Following only, min-size filters | The social layer on every token | FE + BE | Shipped |
| 4 | Feed filters (size, portfolio, MC) and system rows (closed, milestone, spike, new trader) | Makes the demo feed feel live | BE + FE | Shipped |
| 5 | Positions leaderboard with invested buckets and hold time | Finds traders of every size | BE + FE | Shipped |
| 6 | Trader search, notification center, follow back, mutuals | Retention loop | BE + FE | Partial |
| 7 | Share cards and replay export, views and likers | Growth | FE | Partial |

Demo data comes from the backend ([social.md](./social.md)). Viewer-specific features such as Following and the notification inbox still require sign-in.
