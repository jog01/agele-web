# Terminal presentation

The terminal uses the [Sage / Ink brand contract](brand.md) in `src/app/globals.css`. shadcn controls supply keyboard and dialog behavior; prices use tabular Geist Mono figures. Chart and activity behavior remain separate from layout and identity rendering.

## Token identity

Token avatars use remote HTTPS logos from the token API, in demo and live modes. Rows with only a mint read the token detail and trending query caches, and can fetch token details when needed. The browser loads the logo without a referrer; missing, invalid, or broken URLs show a neutral coin glyph, never initials. The landing illustration is separate.

```mermaid
flowchart LR
  Token[API token with metadata] --> URL{Usable imageUrl?}
  Mint[Mint-only token row] --> Lookup[Cached detail, trending, or fetched detail]
  Lookup --> URL
  URL -->|Yes| Remote[Browser loads remote logo]
  URL -->|No| Fallback[Neutral coin glyph]
  Remote -->|Load error| Fallback
```

## Discover and watch

Trending preserves the provider order. Most held sorts only the supported set by holder count; it does not claim to rank every Solana token. The watchlist is a separate, locally persisted list. Collapsing the explorer preserves token navigation and gives the chart more room.

```mermaid
flowchart TD
  Markets[Supported markets] --> Search[Filter symbol / name / mint]
  Search --> Rank[Trending or Most held]
  Rank --> Select[Select token]
  Rank --> Star[Star token]
  Star --> Watch[Local watchlist]
  Watch --> Select
  Select --> Terminal[Update terminal route]
```

## Focused workspace

At 1440 × 900, the default workspace has 12px gutters and a 240px markets explorer, an 832px center and a 320px order rail. The chart and activity split their available space to start at 480px and 222px. The order ticket starts at 456px with 16px content padding. Shorter viewports keep minimum chart and activity heights. Resize handles support dragging and arrow keys; Enter or double-click resets that dimension. Legacy saved dimensions matching old defaults adopt the new defaults; other saved dimensions are carried over.

At 390 × 844, the chart is about 300px tall and about 262px of activity is visible above the primary navigation. The token header’s **Trade** button opens the same ticket in a sheet, with Buy selected by default and Sell available inside. Phones use a current-interval menu; **Display** reveals range, scale, chart style, moving averages and overlays at any size. **Fees & price impact** and **Market details** disclose secondary information without clipping the ticket. Quote review still shows the complete available fee breakdown before signing.

The terminal still reads token details, candles, trades and holders from `GET /v1/tokens/{mint}` and its `/candles`, `/trades` and `/holders` routes, with live updates over the same WebSocket gateway. See the [live data contract](live-data.md). No quote or signing calls were changed.

```mermaid
flowchart LR
  Chart[Chart and interval controls] --> Display[Display disclosure]
  Display --> Style[Range, scale and overlays]
  Header[Mobile token header: Trade] --> Sheet[Order sheet: Buy or Sell]
  Rail[Desktop order rail] --> Ticket[Shared order ticket]
  Sheet --> Ticket
  Ticket --> Estimate[Receive and slippage]
  Estimate --> Fees[Optional fee details]
  Estimate --> Review[Quote review with fees]
  Fees --> Review
```

| Demo viewport | Screenshot |
| --- | --- |
| Desktop, 1440 × 900 | [SOL terminal with pinned watchlist](images/terminal-spacing-desktop.png) |
| Mobile, 390 × 844 | [SOL terminal with header Trade button](images/terminal-spacing-mobile.png) |

## Trade states

**Trade settings** edits the four USDC buy amounts and four whole sell percentages. Saved amounts persist in the browser across markets and desktop/mobile tickets. Buy presets normally fill the amount; sell presets stay disabled until the ticket has a real token balance.

**Instant buy** is off when a ticket opens. It applies only to buy presets, never typed amounts or sells. Preview consent does not enable it for a signed-in wallet; enable it again when ready to trade. Demo without trading access previews the amounts without creating a swap, signing, or fabricating a fill.

```mermaid
flowchart TD
  Settings[Trade settings] --> Save[Validate and save amounts to this browser]
  Save --> Preset[Press a buy preset]
  Preset --> Mode{Instant buy enabled?}
  Mode -->|No| Fill[Fill amount; normal review]
  Mode -->|Yes| Wallet{Trading wallet available?}
  Wallet -->|No| Preview[Quote preview only]
  Wallet -->|Yes| Quote[Fetch fresh quote and create order]
  Quote --> Minimum{Created minimum worsened?}
  Minimum -->|Yes| Review[Show updated quote for review]
  Minimum -->|No| Sign[Open wallet signing]
```

The market overview uses the existing 24h change, liquidity and holder count. Social URLs, descriptions, top-10 concentration, intraday changes, buy/sell ratios and order-book depth are explicitly unavailable when absent from the contract. Empty bars are placeholders, not invented ratios. Terms are not linked until a real policy is published. Trader discovery links to the leaderboard; global trader search is not represented as working.

The UI PR contains desktop/mobile screenshots and browser-verification evidence. Presentation changes do not enable authentication, deposits or live order submission without their existing provider configuration.
