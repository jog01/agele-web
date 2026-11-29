# Token holders

The Holders tab opens on **All holders** (the largest owner wallets). **Agele traders** shows traders with an open indexed position in the token, ordered by holding amount. Known traders with a public wallet link to their profiles; unidentified wallets link to the explorer. Position value and token balance are snapshot values. **Avg. hold** is the trader's average across closed positions; **Hold age** is time since the current position's first buy. Selecting the invested amount opens the matching position replay; selecting the latest thesis opens its thread.

**Thesis only**, **Following only**, and **Min size (USD)** can be combined within either scope. The USD minimum applies to current holding value, not invested cost. The backend applies filters before the response limit, within the market snapshot or the indexed trader candidate set. Following is only available to a signed-in viewer with a wallet. Query results are keyed by mint, viewer, scope and filters. Demo and indexed markets use the same API; the browser does not generate holder data.

## API contract

[`GET /v1/tokens/{mint}/holders`](https://github.com/jog01/agele/blob/0a4c439eb4357243539ebdc693336d96312344d1/openapi.json) uses the contract updated by [agele#43](https://github.com/jog01/agele/pull/43). The path parameter is a 32–44 character Solana mint.

| Query parameter | Meaning |
| --- | --- |
| `scope` | `all` (default): largest market owner wallets. `traders`: up to 200 candidate Agele traders with an open position, ordered by token amount. |
| `thesisOnly` | Send `true` to return only holders with a thesis on this mint. |
| `followingOnly` | Send `true` to return only holders the authenticated viewer follows. |
| `minValueUsd` | Inclusive minimum current holding value (number ≥ 0; defaults to 0). |
| `limit` | Integer 1–50, defaults to 20. The UI uses 20; the API applies this limit after filtering candidates. |

A successful response includes `mint`, `scope`, market-wide `totalHolders` (from token-detail stats), `trackedHolders` (Agele users with a positive indexed position), `top10Pct` (top-ten supply share in the selected scope, before filters and limit), `updatedAt` (Unix seconds), and `holders`. Positive supply shares below 0.01% display as `<0.01%`; zero still displays as `0.00%`. Each holder includes:

- `rank` (before filtering within the scope), `wallet`, `amount`, `pctSupply`, `valueUsd`, optional `isPool` and `label`, and `isFollowed` (false for anonymous viewers).
- Nullable `trader`: `wallet`, `handle`, `displayName`, `avatarUrl`, `avgHoldSeconds`, and `source` (`demo` or `indexed`). Identity fields can be null; a holder without a name can still be shown by wallet.
- Nullable `position`: `positionId`, `firstBoughtAt`, `investedUsd`, `avgEntryMarketCapUsd`, `valueUsd`, `remainingCostBasisUsd`, `realizedProceedsUsd`, `realizedPnlUsd`, `unrealizedPnlUsd`, `pnlUsd`, and `pnlPct`. **All holders** shows the outer wallet value used by Min size, plus the nested position value when it differs. **Agele traders** shows nested `position.valueUsd` when a position exists; the API also uses it for Min size in that case. `investedUsd` is total buys before sales, not the remaining cost basis.
- Nullable `latestThesis`: `thesisId`, `postId`, `positionId`, `body`, `createdAt`, `likeCount`, `replyCount`, and `viewCount`. Replay requests the thesis only if its `positionId` matches the open position.

Bearer authentication is optional unless `followingOnly=true`; a missing required viewer or invalid bearer token returns `401`. Empty results return `200` with an empty `holders` array. Other documented errors are `404` for an unknown mint, `502` for an unavailable market-data provider, and `503` when authentication is not configured.

## Flow

The token header and the Holders tab's **Market holders** stat both use `holders` from the terminal's single `GET /v1/tokens/{mint}` query, which polls every 15 seconds. The holders endpoint still returns `totalHolders` for API callers, but this tab does not display it. Filters and snapshot refreshes can update the holder rows, tracked count, and top-10 share without changing the displayed market count.

```mermaid
flowchart TD
  A[Open Holders tab] --> B[Select scope and optional filters]
  B --> C[Load holder snapshot for mint, viewer and filters]
  C -->|Pending| D[Show skeletons]
  C -->|Error| E[Show error and retry]
  C -->|No matches| F[Show filter-specific empty state]
  C -->|Matches| G[Render holders with available position and thesis context]
  G -->|Select trader| H[Trader profile]
  G -->|Select invested amount| J[Position replay]
  G -->|Select latest thesis| I[Thesis thread sheet]
```

```mermaid
sequenceDiagram
  actor Viewer
  participant Panel as Holders tab
  participant Terminal as Token page
  participant API as Agele API
  loop Every 15 seconds
    Terminal->>API: GET /v1/tokens/{mint}
    API-->>Terminal: Token detail including holders
    Terminal->>Terminal: Display count in header
    Terminal->>Panel: Display the same market count
  end
  Viewer->>Panel: Choose scope and filters
  opt Following only
    Panel->>Panel: Resolve viewer bearer token
  end
  Panel->>API: GET /v1/tokens/{mint}/holders with filters
  API->>API: Filter eligible holders before applying the limit
  API-->>Panel: Snapshot and holder rows
  opt Latest thesis selected
    Viewer->>Panel: Open thesis preview
    Panel->>API: GET /v1/tokens/{mint}/theses/{thesisId}
    API-->>Panel: Thesis thread
  end
```

## Touch controls

On coarse pointers, filters and profile links have 44px minimum targets at every
viewport width. Native selects use 16px text. The avatar, name and handle share
one profile link. Invested replay buttons reserve 44px of layout height, with
matching metric-cell alignment, so their targets cannot cover the next thesis
button. Fine-pointer rows keep the compact layout.

## Demo screenshots

The screenshots use the backend's seeded SOL positions in the **Agele traders** scope. No browser-side demo data is used.

![Desktop Holders with seeded thesis previews and one holder without a thesis](screenshots/holders/desktop.png)

![Mobile Holders with Thesis only active and two seeded thesis previews](screenshots/holders/mobile-thesis-only.png)

![Desktop Holders with a $10K minimum and no matching positions](screenshots/holders/desktop-minimum-size.png)

### Market count refresh

In the backend demo, MOODANG's header and Holders tab updated together when the token-detail count changed.

![MOODANG desktop: the header and Holders tab both show 90 market holders](screenshots/holders/count-sync-desktop.png)

![MOODANG mobile: the header and Holders tab both show 94 market holders](screenshots/holders/count-sync-mobile.png)
