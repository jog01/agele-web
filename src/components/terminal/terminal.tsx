"use client";

import { type CSSProperties, useId, useState } from "react";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { useLiveCandles } from "@/hooks/use-live-candles";
import { usePanelTransition } from "@/hooks/use-panel-transition";
import { useTokenLaunchTime } from "@/hooks/use-pulse";
import type { Interval } from "@/lib/api/client";
import { useToken } from "@/lib/api/queries";
import { tokenSupply } from "@/lib/candles";
import { cn } from "@/lib/utils";
import { useTerminalStore } from "@/stores/terminal";
import { ActivityPanel } from "./activity-panel";
import { AssetSummary } from "./asset-summary";
import { MarketExplorer } from "./market-explorer";
import { MarketContext, OrderTicket, type Side } from "./order-ticket";
import { PanelResizer } from "./panel-resizer";
import { PriceChart } from "./price-chart";
import {
  clamp,
  DEFAULT_LAYOUT,
  panelWidths,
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
  const [sheetSide, setSheetSide] = useState<Side | null>(null);
  const [explorerCollapsed, setExplorerCollapsed] = useState(false);
  const transitionPanels = usePanelTransition();
  const id = useId();
  const { layout, update } = usePanelLayout();
  const workspace = usePanelSize();
  const center = usePanelSize();
  const rail = usePanelSize();
  const desktop = useDesktopTerminal();
  const { markets, marketsMax, ticket, ticketMax } = panelWidths(
    workspace.width || 1440,
    desktop,
    explorerCollapsed,
    layout,
  );
  const chartMax = Math.max(220, center.height - 166);
  const chart = clamp((center.height - 6) * layout.chart, 220, chartMax);
  const orderMax = Math.max(230, rail.height - 106);
  const order = clamp((rail.height - 6) * layout.order, 230, orderMax);

  if (isError) {
    return (
      <div className="flex h-full items-center justify-center p-6 text-muted-foreground">
        This market isn't supported or the API is unreachable.
      </div>
    );
  }

  return (
    <div
      className={cn(
        "terminal-workspace grid min-h-0 min-w-0 grid-cols-1 p-1 pb-24 md:h-full md:min-h-[480px] md:pb-1",
      )}
      ref={workspace.ref}
      style={{ "--markets-width": `${markets}px`, "--ticket-width": `${ticket}px` } as CSSProperties}
    >
      <div
        id={`${id}-markets`}
        className="terminal-markets hidden min-h-0 min-w-0 overflow-hidden lg:flex [&>section]:h-full [&>section]:w-full"
      >
        <MarketExplorer
          activeMint={mint}
          collapsed={explorerCollapsed}
          onToggle={(event) => transitionPanels(() => setExplorerCollapsed((v) => !v), event.detail === 0)}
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
      <div className="terminal-center flex min-h-0 min-w-0 flex-col gap-1">
        <AssetSummary token={token} price={price} marketCap={marketCap} />
        <div ref={center.ref} className="flex min-h-0 flex-1 flex-col">
          <div
            id={`${id}-chart`}
            className="terminal-chart flex h-[360px] min-h-0 shrink-0 flex-col"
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
            min={220}
            max={chartMax}
            onChange={(height) => update({ chart: height / Math.max(1, center.height - 6) })}
            onReset={() => update({ chart: DEFAULT_LAYOUT.chart })}
            className="hidden w-full md:block"
          />
          <div
            id={`${id}-activity`}
            className="terminal-activity mt-1 flex min-h-[300px] min-w-0 flex-1 flex-col md:mt-0 md:min-h-0"
          >
            <ActivityPanel mint={mint} />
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
          className="min-h-0 shrink-0 overflow-auto overscroll-contain rounded-md border bg-card"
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
          onChange={(height) => update({ order: height / Math.max(1, rail.height - 6) })}
          onReset={() => update({ order: DEFAULT_LAYOUT.order })}
          className="w-full"
        />
        <div
          id={`${id}-context`}
          className="min-h-0 flex-1 overflow-auto overscroll-contain rounded-md border bg-card"
        >
          <MarketContext token={token} />
        </div>
      </aside>
      <div className="fixed inset-x-0 bottom-[calc(56px+env(safe-area-inset-bottom))] z-20 grid grid-cols-2 gap-2 border-t bg-sidebar p-3 md:hidden">
        <Button
          className="h-11 bg-positive text-positive-foreground hover:bg-positive/90"
          onClick={() => setSheetSide("buy")}
        >
          Buy {token?.symbol}
        </Button>
        <Button variant="secondary" className="h-11" onClick={() => setSheetSide("sell")}>
          Sell {token?.symbol}
        </Button>
      </div>
      <Sheet open={sheetSide !== null} onOpenChange={(open) => !open && setSheetSide(null)}>
        <SheetContent side="bottom" className="max-h-[90dvh] overflow-auto">
          <SheetHeader>
            <SheetTitle>Trade {token?.symbol}</SheetTitle>
            <SheetDescription>
              Choose an amount or use a preset. Live orders require wallet signing.
            </SheetDescription>
          </SheetHeader>
          <div className="px-4 pb-4">
            <OrderTicket
              key={`${mint}-${sheetSide}`}
              token={token}
              price={price}
              initialSide={sheetSide ?? "buy"}
            />
          </div>
        </SheetContent>
      </Sheet>
    </div>
  );
}
