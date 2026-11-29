"use client";

import { ArrowLeft, Bell } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { useRef, useState } from "react";
import { toast } from "sonner";
import { AssetAvatar } from "@/components/common/asset-avatar";
import { ThesisThreadBody } from "@/components/social/thesis-thread-sheet";
import { TraderAvatar } from "@/components/social/trader-avatar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from "@/components/ui/sheet";
import { Skeleton } from "@/components/ui/skeleton";
import { useNotifications } from "@/hooks/use-notifications";
import { useNow } from "@/hooks/use-now";
import type { Notification } from "@/lib/api/notifications";
import { shortAddress, timeAgo, utcTimestamp } from "@/lib/format";
import { positionUrl } from "@/lib/position-replay";
import { cn } from "@/lib/utils";

const GROUP_LABELS = ["Today", "This week", "Earlier"] as const;

export function notificationGroups(items: Notification[], now: number) {
  const today = new Date(now);
  today.setHours(0, 0, 0, 0);
  const week = new Date(today);
  week.setDate(today.getDate() - ((today.getDay() + 6) % 7));
  const groups: [Notification[], Notification[], Notification[]] = [[], [], []];
  for (const item of items) {
    const time = item.createdAt * 1000;
    groups[time >= today.getTime() ? 0 : time >= week.getTime() ? 1 : 2].push(item);
  }
  return groups;
}

export function notificationHref(item: Notification) {
  switch (item.kind) {
    case "follow":
      return item.target.wallet ? `/traders/${encodeURIComponent(item.target.wallet)}` : null;
    case "leaderboard":
      return `/leaderboard?window=${item.target.window}`;
    case "trader_trade": {
      const { wallet, mint, positionId } = item.target;
      if (!positionId) return null;
      const url = positionUrl(new URL("https://agele.invalid/feed"), { wallet, mint, positionId });
      return url.pathname + url.search;
    }
    default:
      return null;
  }
}

function notificationAction(item: Notification) {
  switch (item.kind) {
    case "trader_trade":
      return `${item.target.side === "buy" ? "Bought" : "Sold"} ${item.target.symbol}`;
    case "thesis_like":
      return `Liked your ${item.target.symbol} thesis`;
    case "thesis_comment":
      return `Commented on your ${item.target.symbol} thesis`;
    case "follow":
      return "Started following you";
    case "leaderboard":
      return `Your ${item.target.window} leaderboard rank is #${item.target.rank}`;
  }
}

type Thesis = { mint: string; thesisId: string; postId: string; symbol: string; imageUrl: string | null };

function NotificationRow({
  item,
  isDemo,
  now,
  close,
  openThesis,
  markOpened,
}: {
  item: Notification;
  isDemo: boolean;
  now: number;
  close: () => void;
  openThesis: (thesis: Thesis) => void;
  markOpened: () => void;
}) {
  const thesis = item.kind === "thesis_like" || item.kind === "thesis_comment" ? item.target : null;
  const token = item.kind === "trader_trade" ? item.target : thesis;
  const unread = item.readAt === null;
  const actor = item.actors[0];
  const actorName =
    actor?.displayName || actor?.handle || (actor?.wallet ? shortAddress(actor.wallet) : null);
  const href = notificationHref(item);
  const readOnlyAction = !thesis && !href && unread;
  const rowClass =
    "grid w-full grid-cols-[6px_32px_minmax(0,1fr)_auto] items-start gap-2 rounded-md py-3.5 pr-1.5 text-left";
  const actionClass = "hover:bg-surface-hover focus-visible:outline-2 focus-visible:outline-ring";
  const content = (
    <>
      <span aria-hidden="true" className={cn("mt-3.5 size-1.5 rounded-full", unread && "bg-primary")} />
      <span aria-hidden="true">
        {actor ? (
          <TraderAvatar
            handle={actor.handle}
            displayName={actor.displayName}
            avatarUrl={actor.avatarUrl}
            isDemo={isDemo}
          />
        ) : (
          <Image src="/agele-mark.svg" alt="" width={32} height={32} />
        )}
      </span>
      <span className="flex min-w-0 flex-col gap-1 text-sm">
        {unread && <span className="sr-only">Unread:</span>}
        <span className="wrap-anywhere font-semibold">
          {actorName ?? "Agele"}
          {item.actorCount > 1 && ` + ${item.actorCount - 1}`}
        </span>
        <span className="wrap-anywhere">{notificationAction(item)}</span>
        <time
          className="text-muted-foreground text-xs"
          dateTime={new Date(item.createdAt * 1000).toISOString()}
          title={utcTimestamp(item.createdAt)}
        >
          {timeAgo(item.createdAt, now)} ago
        </time>
        {readOnlyAction && <span className="text-muted-foreground text-xs">Mark as read</span>}
      </span>
      <span className="flex min-h-8 items-center gap-2">
        {token && <AssetAvatar imageUrl={token.imageUrl} className="size-6" />}
      </span>
    </>
  );

  return (
    <li>
      {thesis ? (
        <button
          type="button"
          onClick={() => {
            openThesis({ ...thesis, postId: thesis.commentId });
            markOpened();
          }}
          className={cn(rowClass, actionClass)}
        >
          {content}
        </button>
      ) : href ? (
        <Link
          href={href}
          prefetch={false}
          onClick={markOpened}
          onAuxClick={(event) => {
            if (event.button === 1) markOpened();
          }}
          onNavigate={close}
          className={cn(rowClass, actionClass)}
        >
          {content}
        </Link>
      ) : readOnlyAction ? (
        <button type="button" onClick={markOpened} className={cn(rowClass, actionClass)}>
          {content}
        </button>
      ) : (
        <div className={rowClass}>{content}</div>
      )}
    </li>
  );
}

function NotificationSkeleton() {
  return (
    <div role="status" aria-label="Loading notifications" className="space-y-5 py-4">
      <Skeleton className="h-4 w-12" />
      {[1, 2, 3].map((row) => (
        <div key={row} aria-hidden="true" className="flex gap-2 border-border/60 border-b py-3 pl-3.5">
          <Skeleton className="size-8 shrink-0 rounded-full" />
          <div className="flex-1 space-y-2">
            <Skeleton className="h-3 w-24" />
            <Skeleton className="h-3 w-2/3" />
            <Skeleton className="h-2.5 w-12" />
          </div>
        </div>
      ))}
    </div>
  );
}

function NotificationSettings({ notifications }: { notifications: ReturnType<typeof useNotifications> }) {
  const { settings, saveSettings, soundArmed, enableSound } = notifications;
  const [soundError, setSoundError] = useState(false);
  if (settings.isPending) return <NotificationSkeleton />;
  if (!settings.data) {
    return (
      <div role="alert" className="space-y-3 py-8 text-center text-muted-foreground text-sm">
        <p>Couldn’t load notification settings.</p>
        <Button variant="outline" onClick={() => settings.refetch()}>
          Retry
        </Button>
      </div>
    );
  }
  const value = settings.data;
  return (
    <div className="divide-y divide-border/60">
      <label className="flex min-h-14 items-center justify-between gap-4 py-3 text-sm">
        Following activity
        <input
          type="checkbox"
          className="size-4 accent-primary"
          checked={value.traderActivity}
          disabled={saveSettings.isPending}
          onChange={(event) => saveSettings.mutate({ ...value, traderActivity: event.target.checked })}
        />
      </label>
      <label className="flex min-h-14 items-center justify-between gap-4 py-3 text-sm">
        Alert sound
        <input
          type="checkbox"
          className="size-4 accent-primary"
          checked={value.sound}
          disabled={saveSettings.isPending}
          onChange={(event) => {
            const sound = event.target.checked;
            if (sound) void enableSound().then((ready) => setSoundError(!ready));
            else setSoundError(false);
            saveSettings.mutate({ ...value, sound });
          }}
        />
      </label>
      {value.sound && !soundArmed && (
        <div className="space-y-2 py-3">
          <p className="text-muted-foreground text-xs">
            Your browser requires permission to play alerts in this tab.
          </p>
          <Button
            variant="outline"
            className="min-h-10 pointer-coarse:min-h-11"
            onClick={() => void enableSound().then((ready) => setSoundError(!ready))}
          >
            Enable sound here
          </Button>
        </div>
      )}
      {(saveSettings.isError || soundError) && (
        <p role="alert" className="py-3 text-negative text-sm">
          {saveSettings.isError
            ? "Couldn’t save notification settings. Try again."
            : "Sound isn’t available in this tab."}
        </p>
      )}
    </div>
  );
}

type Panel = "inbox" | "settings" | Thesis;

export function NotificationCenter() {
  const [open, setOpen] = useState(false);
  const [panel, setPanel] = useState<Panel>("inbox");
  const loginOnClose = useRef(false);
  const notifications = useNotifications(open);
  const { auth, enabled, demo, checkingDemo, demoReadIds, markDemoRead, list, count, markRead } =
    notifications;
  const now = useNow(30_000);
  const source = list.data?.pages[0]?.source;
  const serverItems = [
    ...new Map(list.data?.pages.flatMap((page) => page?.items.map((item) => [item.id, item]) ?? [])).values(),
  ];
  const items = demo
    ? serverItems.map((item) =>
        item.readAt === null && demoReadIds.has(item.id) ? { ...item, readAt: item.createdAt } : item,
      )
    : serverItems;
  const unread =
    demo && source === "demo"
      ? items.filter((item) => item.readAt === null).length
      : demo && demoReadIds.size > 0
        ? 0
        : (count.data?.unreadCount ?? 0);
  const hasUnread = unread > 0 || items.some((item) => item.readAt === null);

  function changeOpen(nextOpen: boolean) {
    setOpen(nextOpen);
    if (!nextOpen) setPanel("inbox");
  }

  function markOpened(id: string | null) {
    if (demo) {
      markDemoRead(id === null ? items.filter((item) => item.readAt === null).map((item) => item.id) : [id]);
    } else if (auth.authenticated) {
      void markRead
        .mutateAsync(id)
        .catch(() =>
          toast.error(
            id === null
              ? "Couldn’t mark all notifications as read."
              : "Couldn’t mark the notification as read.",
          ),
        );
    }
  }

  return (
    <Sheet open={open} onOpenChange={changeOpen}>
      <SheetTrigger asChild>
        <Button
          variant="ghost"
          size="icon"
          className="relative size-10 shrink-0 lg:min-h-10 pointer-coarse:size-11"
          aria-label={unread ? `Notifications, ${unread} unread` : "Notifications"}
        >
          <Bell className="size-4" aria-hidden="true" />
          {unread > 0 && (
            <span
              aria-hidden="true"
              className="absolute top-0.5 right-0.5 min-w-4 rounded-full bg-primary px-0.5 text-center font-semibold text-[9px] text-primary-foreground leading-4"
            >
              {unread > 99 ? "99+" : unread}
            </span>
          )}
        </Button>
      </SheetTrigger>
      <SheetContent
        className="gap-0 bg-sidebar sm:max-w-[432px]"
        onCloseAutoFocus={(event) => {
          if (!loginOnClose.current) return;
          loginOnClose.current = false;
          event.preventDefault();
          auth.login();
        }}
      >
        <SheetHeader className="flex-row items-center gap-3 border-border/60 border-b py-4 pr-16 pl-4 sm:pl-6">
          {panel !== "inbox" && (
            <Button
              variant="ghost"
              size="icon"
              className="-ml-2 size-10 pointer-coarse:size-11"
              aria-label="Back to notifications"
              onClick={() => setPanel("inbox")}
            >
              <ArrowLeft aria-hidden="true" />
            </Button>
          )}
          <SheetTitle className="text-lg">
            {panel === "inbox"
              ? "Notifications"
              : panel === "settings"
                ? "Notification settings"
                : `${panel.symbol} thesis`}
          </SheetTitle>
          {panel === "inbox" && source === "demo" && (
            <Badge variant="outline" className="text-muted-foreground">
              Demo
            </Badge>
          )}
          <SheetDescription className="sr-only">Activity and updates for your account.</SheetDescription>
        </SheetHeader>
        <div className="workspace-scrollbars min-h-0 flex-1 overflow-y-auto overscroll-contain px-4 sm:px-6">
          {typeof panel === "object" ? (
            <ThesisThreadBody thread={panel} focusPostId={panel.postId} embedded />
          ) : panel === "settings" && auth.authenticated ? (
            <NotificationSettings notifications={notifications} />
          ) : !auth.ready || checkingDemo || (enabled && (list.isPending || now === null)) ? (
            <NotificationSkeleton />
          ) : !enabled ? (
            <div className="space-y-3 py-8 text-center text-muted-foreground text-sm">
              <p>
                {auth.authenticated
                  ? "Notifications are unavailable for this account."
                  : auth.configured
                    ? "Sign in to see your notifications."
                    : "Notifications require sign-in, which isn’t configured here."}
              </p>
              {!auth.authenticated && auth.configured && (
                <Button
                  onClick={() => {
                    loginOnClose.current = true;
                    changeOpen(false);
                  }}
                >
                  Sign in
                </Button>
              )}
            </div>
          ) : !list.data || !source ? (
            <div role="alert" className="space-y-3 py-8 text-center text-muted-foreground text-sm">
              <p>Couldn’t load your notifications.</p>
              <Button variant="outline" onClick={() => list.refetch()}>
                Retry
              </Button>
            </div>
          ) : (
            <>
              {hasUnread && (
                <div className="flex justify-end pt-2">
                  <Button
                    variant="ghost"
                    className="min-h-10 text-xs pointer-coarse:min-h-11"
                    disabled={markRead.isPending}
                    onClick={() => markOpened(null)}
                  >
                    Mark all as read
                  </Button>
                </div>
              )}
              {items.length === 0 && !list.hasNextPage && (
                <div className="space-y-1 py-8 text-center text-sm">
                  <p className="font-medium">No notifications yet</p>
                  <p className="text-muted-foreground">New activity will appear here.</p>
                </div>
              )}
              {items.length > 0 && !hasUnread && (count.data?.unreadCount === 0 || !list.hasNextPage) && (
                <p className="py-3 text-muted-foreground text-sm">You’re all caught up.</p>
              )}
              {now !== null &&
                notificationGroups(items, now).map((group, index) =>
                  group.length > 0 ? (
                    <section key={GROUP_LABELS[index]} className="py-4">
                      <h3 className="px-1.5 pb-1 font-semibold text-xs">{GROUP_LABELS[index]}</h3>
                      <ul className="divide-y divide-border/60">
                        {group.map((item) => (
                          <NotificationRow
                            key={item.id}
                            item={item}
                            isDemo={source === "demo"}
                            now={now}
                            close={() => changeOpen(false)}
                            openThesis={setPanel}
                            markOpened={() => {
                              if (item.readAt === null) markOpened(item.id);
                            }}
                          />
                        ))}
                      </ul>
                    </section>
                  ) : null,
                )}
              {list.isError && (
                <p role="alert" className="pt-3 text-muted-foreground text-sm">
                  {list.isFetchNextPageError
                    ? "Couldn’t load more notifications."
                    : "Couldn’t refresh notifications."}
                </p>
              )}
              {(list.hasNextPage || list.isError) && (
                <Button
                  variant="outline"
                  className="my-4 min-h-10 w-full pointer-coarse:min-h-11"
                  disabled={list.isFetching}
                  onClick={() =>
                    list.isError && !list.isFetchNextPageError ? list.refetch() : list.fetchNextPage()
                  }
                >
                  {list.isFetchingNextPage ? "Loading…" : list.isError ? "Retry" : "Load more"}
                </Button>
              )}
            </>
          )}
        </div>
        {panel === "inbox" && (
          <footer className="space-y-3 border-border/60 border-t px-4 pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] text-muted-foreground text-xs sm:px-6">
            {auth.authenticated && enabled && (
              <Button
                variant="outline"
                className="min-h-10 w-full pointer-coarse:min-h-11"
                onClick={() => setPanel("settings")}
              >
                Notification settings
              </Button>
            )}
            <p>Alerts open context. They never place a trade.</p>
          </footer>
        )}
      </SheetContent>
    </Sheet>
  );
}
