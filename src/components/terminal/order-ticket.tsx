"use client";

import { Settings2, Wallet } from "lucide-react";
import { useId, useState } from "react";
import { useAuth } from "@/components/auth/auth-context";
import { AssetAvatar } from "@/components/common/asset-avatar";
import { ChangeText } from "@/components/common/change-text";
import { Button } from "@/components/ui/button";
import { Dialog, DialogTrigger } from "@/components/ui/dialog";
import { Separator } from "@/components/ui/separator";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { useMarketDataMode } from "@/hooks/use-market-data-source";
import { useSwap } from "@/hooks/use-swap";
import type { Token } from "@/lib/api/client";
import { DASH, formatAmount, formatCompactUsd } from "@/lib/format";
import { cn } from "@/lib/utils";
import { OrderPresetSettings, orderPresetSlots, useOrderPresets } from "./order-preset-settings";
import { OrderSkeleton } from "./panel-skeleton";
import { QuoteReviewDialog } from "./quote-review-dialog";

export type Side = "buy" | "sell";

export const SLIPPAGE_PCT = 0.5;

/** Client-side estimate for display only; the server quote (Jupiter order) is authoritative. */
export function estimate(side: Side, amount: number, price: number) {
  if (!Number.isFinite(amount) || !Number.isFinite(price) || !(amount > 0) || !(price > 0)) return null;
  const receive = side === "buy" ? amount / price : amount * price;
  if (!Number.isFinite(receive)) return null;
  return { receive, minReceive: receive * (1 - SLIPPAGE_PCT / 100) };
}

function Row({ label, value, tone }: { label: string; value: string; tone?: string }) {
  return (
    <div className="flex items-start justify-between gap-3 py-1">
      <span className="text-muted-foreground">{label}</span>
      <span className={cn("tabular min-w-0 break-words text-right font-mono text-xs", tone)}>{value}</span>
    </div>
  );
}

export function OrderTicket({
  token,
  price,
  initialSide = "buy",
}: {
  token: Token | undefined;
  price: number | null;
  initialSide?: Side;
}) {
  const auth = useAuth();
  const amountId = useId();
  const [side, setSide] = useState<Side>(initialSide);
  const { demoMode: DEMO_MODE } = useMarketDataMode();
  const [raw, setRaw] = useState("");
  const [reviewOpen, setReviewOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [presets, savePresets] = useOrderPresets();
  const [instantFor, setInstantFor] = useState<string | null>(null);
  const symbol = token?.symbol ?? "";
  const amount = Number(raw);
  const unit = side === "buy" ? "USDC" : symbol;
  const swap = useSwap(token, side, raw, price);
  const instantScope = swap.instantBuyAvailable ? `wallet:${auth.walletAddress}` : "preview";
  const instant = instantFor === instantScope;
  const instantPreset = side === "buy" && instant;
  const presetAction = swap.instantBuyAvailable ? "Buy" : "Preview";
  const status = !auth.configured && swap.status === swap.availabilityMessage ? "" : swap.status;
  const est = swap.validAmount && price ? estimate(side, amount, price) : null;
  if (!token) return <OrderSkeleton />;

  return (
    <section aria-label="Order ticket" className="terminal-order-ticket rounded-md bg-card p-2.5">
      <div className="mb-1.5 flex h-6 items-center justify-between">
        <h2 className="font-semibold text-xs tracking-tight">
          Trade{" "}
          <span className="inline-flex items-center gap-1.5 align-middle text-muted-foreground">
            <AssetAvatar imageUrl={token.imageUrl} className="size-4" />
            {symbol}
          </span>
          {DEMO_MODE && <span className="ml-1.5 font-normal text-[10px] text-muted-foreground">Demo</span>}
        </h2>
        <Dialog open={settingsOpen} onOpenChange={setSettingsOpen}>
          <DialogTrigger asChild>
            <Button
              variant="ghost"
              size="icon"
              className="size-6 pointer-coarse:size-11"
              aria-label="Trade settings"
            >
              <Settings2 className="size-3.5" />
            </Button>
          </DialogTrigger>
          {settingsOpen && (
            <OrderPresetSettings
              key={instantScope}
              presets={presets}
              instant={instant}
              live={swap.instantBuyAvailable}
              slippage={SLIPPAGE_PCT}
              onSave={(next, enabled) => {
                savePresets(next);
                setInstantFor(enabled ? instantScope : null);
                setSettingsOpen(false);
              }}
            />
          )}
        </Dialog>
      </div>
      <ToggleGroup
        type="single"
        value={side}
        disabled={swap.busy}
        onValueChange={(v) => {
          if (!v) return;
          setSide(v as Side);
          setRaw("");
        }}
        className="grid w-full grid-cols-2"
        aria-label="Order side"
      >
        <ToggleGroupItem
          value="buy"
          className="h-8 rounded text-xs data-[state=on]:bg-positive-subtle data-[state=on]:text-positive"
        >
          Buy
        </ToggleGroupItem>
        <ToggleGroupItem
          value="sell"
          className="h-8 rounded text-xs data-[state=on]:bg-negative-subtle data-[state=on]:text-negative"
        >
          Sell
        </ToggleGroupItem>
      </ToggleGroup>

      <label
        className="mt-2 mb-1 flex items-center justify-between text-muted-foreground text-[10px]"
        htmlFor={amountId}
      >
        {side === "buy" ? "You pay" : "You sell"}
        <span className="font-medium text-foreground">{unit}</span>
      </label>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          if (swap.pending) {
            void swap.confirm();
            return;
          }
          if (
            swap.validAmount &&
            (est || swap.quote) &&
            token &&
            !swap.busy &&
            (auth.authenticated || DEMO_MODE)
          )
            setReviewOpen(true);
        }}
      >
        <div className="relative rounded-md border border-border bg-input/50 p-2.5 focus-within:ring-2 focus-within:ring-ring/60">
          {side === "buy" && (
            <span
              className="pointer-events-none absolute top-3 left-2.5 text-2xl text-muted-foreground"
              aria-hidden
            >
              $
            </span>
          )}
          <input
            id={amountId}
            inputMode="decimal"
            autoComplete="off"
            placeholder="0.00"
            value={raw}
            disabled={swap.busy}
            onChange={(e) => setRaw(e.target.value)}
            aria-invalid={!!swap.validation}
            aria-describedby={`${amountId}-balance ${amountId}-validation`}
            className={cn(
              "tabular w-full bg-transparent font-mono text-[28px] leading-9 tracking-tight outline-none placeholder:text-muted-foreground/50",
              side === "buy" && "pl-5",
            )}
          />
          <div
            id={`${amountId}-balance`}
            className="mt-1 flex flex-wrap items-center gap-1 text-muted-foreground text-[10px]"
          >
            <Wallet className="size-3" aria-hidden />
            Balance {DASH}
            <span className="ml-auto">{auth.authenticated ? "Not available" : "Sign in to view"}</span>
          </div>
        </div>
        {instantPreset && (
          <p className="mt-2 font-medium text-[10px] text-primary">
            Instant buy{swap.instantBuyAvailable ? " on" : " preview"}
          </p>
        )}
        <div className={cn("grid grid-cols-4 gap-1.5", instantPreset ? "mt-1" : "mt-2")}>
          {orderPresetSlots.map((index) => {
            const p = presets[side][index];
            return (
              <Button
                key={`${side}-${index}`}
                type="button"
                variant="secondary"
                size="sm"
                disabled={side === "sell" || swap.busy || (instantPreset && swap.instantBuyBlocked)}
                aria-label={instantPreset ? `${presetAction} ${symbol} with $${p}` : undefined}
                onClick={async () => {
                  setRaw(p);
                  if (!instantPreset) return;
                  if (!swap.instantBuyAvailable || (await swap.instantBuy(p)) === "requote")
                    setReviewOpen(true);
                }}
                className={cn(
                  "tabular h-auto min-h-7 min-w-0 flex-wrap gap-x-1 gap-y-0 rounded px-1 text-[11px]",
                  side === "buy" && swap.inputAmount === p && "bg-accent text-primary ring-1 ring-primary/30",
                )}
              >
                {instantPreset && <span>{presetAction}</span>}
                <span className="max-w-full wrap-anywhere whitespace-normal">
                  {side === "buy" ? `$${p}` : `${p}%`}
                </span>
              </Button>
            );
          })}
        </div>

        <p id={`${amountId}-validation`} className="mt-1 text-warning text-xs">
          {swap.validation}
        </p>
        <Separator className="my-2" />
        <div className="text-[11px]">
          <Row
            label="Estimated receive"
            value={
              swap.receive
                ? `${swap.receive} ${side === "buy" ? symbol : "USDC"}`
                : swap.fallback && est
                  ? `${formatAmount(est.receive)} ${side === "buy" ? symbol : "USDC"}`
                  : DASH
            }
          />
          <Row
            label="Minimum receive"
            value={
              swap.minReceive
                ? `${swap.minReceive} ${side === "buy" ? symbol : "USDC"}`
                : swap.fallback && est
                  ? `${formatAmount(est.minReceive)} ${side === "buy" ? symbol : "USDC"}`
                  : DASH
            }
          />
          <Row label="Slippage" value={`${(swap.quote?.slippageBps ?? 50) / 100}%`} />
          <details className="mt-1 border-t border-border/60 pt-1">
            <summary className="cursor-pointer py-1 text-muted-foreground outline-none hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring">
              Fees &amp; price impact
            </summary>
            <Row label="Price impact" value={swap.reviewValues.priceImpact} />
            <Row label="Route fee" value={swap.reviewValues.routeFee} />
            <Row label="Platform fee" value={swap.reviewValues.platformFee} />
            <Row label="Network fee" value="Not quoted" />
          </details>
        </div>

        <Button
          type="submit"
          className={cn(
            "mt-2 h-9 w-full rounded-md font-semibold text-xs",
            side === "buy"
              ? "bg-positive text-positive-foreground hover:bg-positive/90"
              : "bg-negative text-negative-foreground hover:bg-negative/90",
          )}
          disabled={
            swap.busy ||
            (!swap.pending &&
              (auth.authenticated
                ? !swap.validAmount || (!est && !swap.quote) || !token
                : !auth.configured || !auth.ready))
          }
          onClick={(e) => {
            if (!auth.authenticated) {
              e.preventDefault();
              auth.login();
            }
          }}
        >
          {swap.pending
            ? "Check swap status"
            : auth.authenticated
              ? `Review ${side} ${symbol}`
              : "Sign in to trade"}
        </Button>
        {DEMO_MODE && (
          <Button
            type="submit"
            variant="ghost"
            className="mt-1 h-7 w-full text-[10px]"
            disabled={!swap.validAmount || (!est && !swap.quote) || !token || swap.busy}
          >
            Preview {side} {symbol}
          </Button>
        )}
      </form>
      {status && status !== swap.validation && (
        <p role="status" className="mt-2 text-center text-warning text-xs">
          {status}
          {swap.explorerUrl && (
            <>
              {" "}
              <a href={swap.explorerUrl} target="_blank" rel="noopener noreferrer" className="underline">
                View on Solscan
              </a>
            </>
          )}
        </p>
      )}

      {token && swap.validAmount && (est || swap.quote) && (
        <QuoteReviewDialog
          open={reviewOpen}
          onOpenChange={setReviewOpen}
          side={side}
          token={token}
          amount={swap.inputAmount ?? DASH}
          price={price ?? 0}
          receive={swap.receive ?? (swap.fallback && est ? formatAmount(est.receive) : DASH)}
          minReceive={swap.minReceive ?? (swap.fallback && est ? formatAmount(est.minReceive) : DASH)}
          swap={swap}
        />
      )}
    </section>
  );
}

export function PositionCard({ symbol }: { symbol: string }) {
  const auth = useAuth();
  return (
    <section aria-label="Your positions" className="rounded-lg border bg-card p-4">
      <h2 className="mb-4 font-semibold text-sm">Your positions</h2>
      <Tabs defaultValue="open">
        <TabsList className="grid w-full grid-cols-2">
          <TabsTrigger value="open">Open</TabsTrigger>
          <TabsTrigger value="closed">Closed</TabsTrigger>
        </TabsList>
        {["open", "closed"].map((tab) => (
          <TabsContent key={tab} value={tab}>
            <div className="flex min-h-20 flex-col items-center justify-center gap-1 px-2 py-3 text-center text-xs">
              <Wallet className="mb-1 size-4 text-muted-foreground" aria-hidden />
              <span className="font-medium">
                {auth.authenticated ? "Position data unavailable" : "Sign in to see your positions"}
              </span>
              <span className="text-muted-foreground">{symbol} quantity, cost and PnL appear here.</span>
            </div>
          </TabsContent>
        ))}
      </Tabs>
    </section>
  );
}

export function MarketContext({ token }: { token: Token | undefined }) {
  return (
    <section aria-label="About this market" className="terminal-market-context bg-card p-4 text-[11px]">
      <div className="mb-2 flex items-center justify-between">
        <h2 className="font-semibold text-[13px]">About {token?.symbol ?? "this market"}</h2>
        <span className="text-muted-foreground">Solana spot</span>
      </div>
      <p className="leading-relaxed text-muted-foreground">AMM pool liquidity, not order-book depth.</p>
      <details className="mt-3">
        <summary className="cursor-pointer py-2 text-muted-foreground outline-none hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring">
          Market details
        </summary>
        <div className="mt-3 grid grid-cols-4 divide-x rounded-md border py-3 text-center">
          {["5m", "1h", "4h", "24h"].map((range) => (
            <div key={range}>
              <div className="mb-1 text-muted-foreground">{range}</div>
              {range === "24h" ? (
                <ChangeText value={token?.priceChange24hPct} />
              ) : (
                <span title="Intraday change unavailable">{DASH}</span>
              )}
            </div>
          ))}
        </div>
        <div className="mt-3">
          <Row label="Pool liquidity" value={formatCompactUsd(token?.liquidityUsd)} />
          <Row label="Top 10 holders" value="Unavailable" />
          <Row label="Order-book depth" value="Unavailable" />
        </div>
        <p className="mt-1 text-muted-foreground leading-relaxed">
          AMM liquidity is not an order book. No depth ladder is available.
        </p>
        <div className="mt-3 space-y-3 border-t pt-3">
          {["Buys / sells", "Buyers / sellers"].map((label) => (
            <div key={label}>
              <div className="mb-1.5 flex justify-between">
                <span className="text-muted-foreground">{label}</span>
                <span className="tabular">
                  {DASH} / {DASH}
                </span>
              </div>
              <div className="h-1 rounded-full bg-secondary" aria-hidden />
            </div>
          ))}
        </div>
        <p className="mt-2 text-[10px] leading-relaxed text-muted-foreground">
          Intraday changes, concentration and flow ratios are unavailable. Prices can move before
          confirmation.
        </p>
      </details>
    </section>
  );
}
