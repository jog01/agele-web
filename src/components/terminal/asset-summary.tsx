"use client";

import { ExternalLink } from "lucide-react";
import { AssetAvatar } from "@/components/common/asset-avatar";
import { ChangeText } from "@/components/common/change-text";
import { CopyAddress } from "@/components/common/copy-address";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { SheetTrigger } from "@/components/ui/sheet";
import { Skeleton } from "@/components/ui/skeleton";
import type { Token } from "@/lib/api/client";
import { formatCompact, formatCompactUsd, formatPrice } from "@/lib/format";

function Stat({ label, value, note }: { label: string; value: string; note?: string }) {
  return (
    <div className="terminal-summary-stat min-w-0" title={note}>
      <dt className="text-muted-foreground text-xs">{label}</dt>
      <dd className="tabular mt-0.5 font-medium text-[13px]">{value}</dd>
    </div>
  );
}

export function AssetSummary({
  token,
  price,
  marketCap,
}: {
  token: Token | undefined;
  price: number | null;
  marketCap: number | undefined;
}) {
  if (!token)
    return (
      <div
        role="status"
        aria-label="Loading market summary"
        className="flex min-h-[135px] shrink-0 items-center gap-3 rounded-[8px] border bg-card px-3 xl:min-h-[66px]"
      >
        <span className="sr-only">Loading market summary</span>
        <Skeleton className="size-8 rounded-full motion-reduce:animate-none" />
        <Skeleton className="h-7 w-32 motion-reduce:animate-none" />
        <Skeleton className="ml-auto h-7 w-1/2 motion-reduce:animate-none" />
      </div>
    );
  return (
    <section
      aria-label={`${token.symbol} summary`}
      className="terminal-summary flex shrink-0 flex-col rounded-md border bg-card xl:flex-row"
    >
      <div className="terminal-summary-identity min-w-0 xl:flex-1">
        <div className="terminal-summary-avatar">
          <AssetAvatar imageUrl={token.imageUrl} className="size-8" />
        </div>
        <div className="terminal-summary-name flex min-w-0 items-baseline gap-x-2">
          <h1 className="min-w-0 truncate font-semibold text-base" title={token.symbol}>
            {token.symbol}
          </h1>
          <span className="min-w-0 truncate text-muted-foreground text-xs" title={token.name}>
            {token.name}
          </span>
          <Badge variant="secondary" className="hidden h-4 shrink-0 px-1 text-[9px] 2xl:inline-flex">
            Solana
          </Badge>
        </div>
        <div className="terminal-summary-address flex min-w-0 items-center">
          <CopyAddress address={token.mint} label="Copy contract address" />
          <a
            href={`https://solscan.io/token/${token.mint}`}
            target="_blank"
            rel="noreferrer"
            aria-label={`View ${token.symbol} on Solscan`}
            className="flex size-6 shrink-0 items-center justify-center rounded text-muted-foreground transition-colors hover:bg-surface-hover hover:text-foreground focus-visible:outline-2 focus-visible:outline-foreground pointer-coarse:size-11"
          >
            <ExternalLink className="size-3.5" aria-hidden />
          </a>
        </div>
        <div className="terminal-summary-price text-right">
          <span className="tabular whitespace-nowrap font-semibold text-lg leading-6 tracking-tight">
            {formatPrice(price)}
          </span>
          <span className="whitespace-nowrap text-xs">
            <ChangeText value={token.priceChange24hPct} />
            <span className="ml-1 text-muted-foreground">24h</span>
          </span>
        </div>
        <SheetTrigger asChild>
          <Button className="terminal-summary-trade h-11 px-5 md:hidden">Trade</Button>
        </SheetTrigger>
      </div>
      <dl className="grid grid-cols-4 divide-x divide-border/60 border-t border-border/60 xl:shrink-0 xl:border-t-0 xl:border-l">
        <Stat label="Market cap" value={formatCompactUsd(marketCap)} />
        <Stat label="24h volume" value={formatCompactUsd(token.volume24hUsd)} />
        <Stat label="Liquidity" value={formatCompactUsd(token.liquidityUsd)} />
        <Stat label="Holders" value={formatCompact(token.holders)} />
      </dl>
    </section>
  );
}
