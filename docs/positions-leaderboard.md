# Positions leaderboard

Open **Leaderboard → Positions** to compare fully closed positions. The window defaults to **24h** and is based on close time. Invested buckets are lower-inclusive and upper-exclusive; the dual-thumb hold-time filter omits the upper bound at **3m+**. The API filters before ranking by realized PnL in USD and paginating. Demo positions come from the same API and are marked **Demo fixtures**; mixed results mark individual **Demo** rows.

```mermaid
flowchart TD
  Leaderboard --> Traders["Traders · default"]
  Leaderboard --> Positions["Positions · ?tab=positions"]
  Positions --> Filters["Window · invested USD · hold time"]
  Filters -->|Window or invested bucket| Rankings["API ranks matching closed positions"]
  Filters -->|Hold time| Draft["Preview hold range while dragging"]
  Draft -->|Release or keyboard change| Rankings
  Draft -->|Browser cancels for vertical scroll| Restore["Restore last committed range; no request"]
  Rankings --> Results["Ranked positions · next cursor"]
  Results -->|Trader| Profile["Public trader profile"]
  Results -->|Position row| Replay["Replay for the exact position episode"]
```

## API contract

`GET /v1/leaderboard/positions` ranks matching fully closed position episodes.
The response has `window`, `entries` and `nextCursor`; `X-Data-Source` and
per-entry `source` determine the demo labels.

| Query | UI behavior |
| --- | --- |
| `window` | `24h`, `7d`, `30d` or `all` |
| `invested` | Omitted for All; otherwise `lt100`, `100-1k`, `1k-10k`, `10k-100k` or `gt100k` |
| `minHoldSeconds`, `maxHoldSeconds` | Selected stop values in seconds; no upper bound at 3m+ |
| `cursor`, `limit` | Next server cursor and 10 entries per request |

Dragging previews the range locally. Release commits the filter; canceled touch
gestures restore the committed range and issue no request. Keyboard changes
commit directly. Changing a filter starts a fresh server-ranked result set.
Trader links and position replay remain independent destinations.

## Touch geometry

Coarse-pointer chips and profile links have 44px minimum targets. Slider visuals
stay 16px, with centered 44px hit regions that do not change the thumb width
Radix uses for value geometry. Vertical page scrolling remains available.
Check both rail endpoints at 320px after any slider geometry change.

## Request sequence

```mermaid
sequenceDiagram
  actor Viewer
  participant Board as Positions panel
  participant Query as TanStack Query
  participant API as Agele API
  participant Replay as Position replay
  Viewer->>Board: Change window, bucket or hold range
  Board->>Query: Select query keyed by filters
  Query->>API: GET /v1/leaderboard/positions with filters
  API-->>Query: Ranked entries, nextCursor, X-Data-Source
  Query-->>Board: Render current filter results
  opt More positions available
    Viewer->>Board: Load more
    Query->>API: Same filters and next cursor
    API-->>Board: Append the next ranked page
  end
  Viewer->>Board: Open a position
  Board->>Replay: URL contains wallet, mint and positionId
  Replay->>API: GET /v1/traders/{wallet}/positions/{mint}?positionId=…
  API-->>Replay: Exact episode and fills
```
