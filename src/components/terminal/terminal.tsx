"use client";

import { type CSSProperties, useId, useState } from "react";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { useLiveCandles } from "@/hooks/use-live-candles";
import { usePanelTransition } from "@/hooks/use-panel-transition";
import { useTokenLaunchTime } from "@/hooks/use-pulse";
import type { Interval } from "@/lib/api/client";
import { useToken } from "@/lib/api/queries";
import { tokenSupply } from "@/lib/candles";
import { useTerminalStore } from "@/stores/terminal";
import { ActivityPanel } from "./activity-panel";
import { AssetSummary } from "./asset-summary";
import { MarketExplorer } from "./market-explorer";
import { MarketContext, OrderTicket } from "./order-ticket";
import { PanelResizer } from "./panel-resizer";
import { PriceChart } from "./price-chart";
import {
  ACTIVITY_MIN_HEIGHT,
  CHART_MIN_HEIGHT,
  clamp,
  DEFAULT_LAYOUT,
  PANEL_GAP,
  panelWidths,
  terminalMinimumHeight,
  useDesktopTerminal,
  usePanelLayout,
  usePanelSize,
} from "./use-panel-layout";
import "./terminal.css";
import "./terminal-motion.css";

const YOUNG_TOKEN_SECONDS = 15 * 60;

function chartVisit(mint: string) {
  return {
    mint,
    openedAt: Math.floor(Date.now() / 1000),
    young: undefined as boolean | undefined,
    interval: undefined as Interval | undefined,
  };
}

export function Terminal({ mint }: { mint: string }) {
  const { data: token, isError } = useToken(mint);
  const preferredInterval = useTerminalStore((state) => state.interval);
  const setPreferredInterval = useTerminalStore((state) => state.setInterval);
  const { data: launchedAt, isPending: isLaunchPending } = useTokenLaunchTime(mint);
  const [opening, setOpening] = useState(() => chartVisit(mint));
  const visit = opening.mint === mint ? opening : chartVisit(mint);
  const age = launchedAt == null ? null : visit.openedAt - launchedAt;
  const young = visit.young ?? (age === null ? undefined : age >= 0 && age < YOUNG_TOKEN_SECONDS);
  if (visit !== opening || young !== opening.young) setOpening({ ...visit, young });

  const interval = visit.interval ?? (young ? "1m" : preferredInterval);
  const series = useLiveCandles(mint, interval, !isLaunchPending);
  function selectInterval(interval: Interval) {
    if (isLaunchPending) return;
    setOpening({ ...visit, young, interval });
    if (!young) setPreferredInterval(interval);
  }
  const close = series.data.at(-1)?.close;
  const price = close ?? token?.priceUsd ?? null;
  const supply = tokenSupply(token);
  const marketCap = close !== undefined && supply !== null ? close * supply : token?.marketCapUsd;
  const [sheetOpen, setSheetOpen] = useState(false);
  const [explorerCollapsed, setExplorerCollapsed] = useState(false);
  const transitionPanels = usePanelTransition<HTMLDivElement>();
  const id = useId();
  const { layout, update } = usePanelLayout();
  const workspace = usePanelSize("width");
  const summary = usePanelSize("height");
  const center = usePanelSize("height");
  const rail = usePanelSize("height");
  const desktop = useDesktopTerminal();
  const { markets, marketsMax, ticket, ticketMax } = panelWidths(
    workspace.width || 1440,
    desktop,
    explorerCollapsed,
    layout,
  );
  const centerSpace = center.height - PANEL_GAP;
  const railSpace = rail.height - PANEL_GAP;
  const chartMax = Math.max(CHART_MIN_HEIGHT, centerSpace - ACTIVITY_MIN_HEIGHT);
  const chart = clamp(Math.round(centerSpace * layout.chart), CHART_MIN_HEIGHT, chartMax);
  const orderMax = Math.max(230, railSpace - 100);
  const order = clamp(Math.round(railSpace * layout.order), 230, orderMax);

  if (isError) {
    return (
      <div className="flex h-full items-center justify-center p-6 text-muted-foreground">
        This market isn't supported or the API is unreachable.
      </div>
    );
  }

  return (
    <div
      className="terminal-workspace grid min-h-0 min-w-0 grid-cols-1 md:h-full"
      ref={workspace.ref}
      style={
        {
          "--terminal-gap": `${PANEL_GAP}px`,
          "--terminal-min-height": `${terminalMinimumHeight(summary.height)}px`,
          "--markets-width": `${markets}px`,
          "--ticket-width": `${ticket}px`,
        } as CSSProperties
      }
    >
      <div
        id={`${id}-markets`}
        ref={transitionPanels.ref}
        className="terminal-markets hidden min-h-0 min-w-0 overflow-hidden lg:flex [&>section]:h-full [&>section]:w-full"
      >
        <MarketExplorer
          activeMint={mint}
          collapsed={explorerCollapsed}
          onToggle={(event) => {
            const nextCollapsed = !explorerCollapsed;
            transitionPanels.run(
              () => setExplorerCollapsed(nextCollapsed),
              nextCollapsed ? "collapse" : "expand",
              event.detail === 0,
            );
          }}
        />
      </div>
      <PanelResizer
        label="Resize markets"
        controls={`${id}-markets`}
        value={markets}
        min={explorerCollapsed ? 48 : 200}
        max={explorerCollapsed ? 48 : marketsMax}
        onChange={(markets) => update({ markets })}
        onReset={() => update({ markets: DEFAULT_LAYOUT.markets })}
        className="hidden lg:block"
      />
      <div className="terminal-center flex min-h-0 min-w-0 flex-col">
        <Sheet open={sheetOpen} onOpenChange={setSheetOpen}>
          <div className="shrink-0" ref={summary.ref}>
            <AssetSummary token={token} price={price} marketCap={marketCap} />
          </div>
          <SheetContent side="bottom" className="terminal-sheet max-h-[90dvh] overflow-auto">
            <SheetHeader>
              <SheetTitle>Trade {token?.symbol}</SheetTitle>
              <SheetDescription>
                Choose an amount or use a preset. Live orders require wallet signing.
              </SheetDescription>
            </SheetHeader>
            <OrderTicket key={mint} token={token} price={price} />
          </SheetContent>
        </Sheet>
        <div ref={center.ref} className="flex min-h-0 flex-1 flex-col">
          <div
            id={`${id}-chart`}
            className="terminal-chart flex min-h-0 shrink-0 flex-col"
            style={{ "--panel-height": `${chart}px` } as CSSProperties}
          >
            <PriceChart
              mint={mint}
              symbol={token?.symbol ?? ""}
              interval={interval}
              intervalPending={isLaunchPending}
              onIntervalChange={selectInterval}
              series={series}
              supply={supply}
            />
          </div>
          <PanelResizer
            label="Resize chart and activity"
            controls={`${id}-chart ${id}-activity`}
            orientation="horizontal"
            value={chart}
            min={CHART_MIN_HEIGHT}
            max={chartMax}
            onChange={(height) => update({ chart: height / Math.max(1, centerSpace) })}
            onReset={() => update({ chart: DEFAULT_LAYOUT.chart })}
            className="terminal-splitter hidden w-full md:block"
          />
          <div
            id={`${id}-activity`}
            className="terminal-activity flex min-h-[300px] min-w-0 flex-1 flex-col md:min-h-0"
          >
            <ActivityPanel mint={mint} marketHolderCount={token?.holders} />
          </div>
        </div>
      </div>
      <PanelResizer
        label="Resize order rail"
        controls={`${id}-rail`}
        value={ticket}
        min={260}
        max={ticketMax}
        reverse
        onChange={(ticket) => update({ ticket })}
        onReset={() => update({ ticket: DEFAULT_LAYOUT.ticket })}
        className="hidden md:block"
      />
      <aside
        id={`${id}-rail`}
        ref={rail.ref}
        className="terminal-rail hidden min-h-0 min-w-0 flex-col md:flex"
      >
        <div
          id={`${id}-order`}
          className="terminal-rail-frame min-h-0 shrink-0 overflow-auto overscroll-contain border bg-card"
          style={{ height: `${order}px` }}
        >
          <OrderTicket key={mint} token={token} price={price} />
        </div>
        <PanelResizer
          label="Resize order and market details"
          controls={`${id}-order ${id}-context`}
          orientation="horizontal"
          value={order}
          min={230}
          max={orderMax}
          onChange={(height) => update({ order: height / Math.max(1, railSpace) })}
          onReset={() => update({ order: DEFAULT_LAYOUT.order })}
          className="terminal-splitter w-full"
        />
        <div
          id={`${id}-context`}
          className="terminal-rail-frame min-h-0 flex-1 overflow-auto overscroll-contain border bg-card"
        >
          <MarketContext token={token} />
        </div>
      </aside>
    </div>
  );
}
