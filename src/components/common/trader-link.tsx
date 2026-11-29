import Link from "next/link";
import { VerifiedBadge } from "@/components/social/verified-badge";
import type { LeaderboardWindow } from "@/lib/api/client";
import { cn } from "@/lib/utils";

export function TraderLink({
  wallet,
  handle,
  verified,
  window,
  className,
}: {
  wallet: string;
  handle: string;
  verified?: boolean;
  window?: LeaderboardWindow;
  className?: string;
}) {
  return (
    <Link
      href={`/traders/${encodeURIComponent(wallet)}${window ? `?window=${window}` : ""}`}
      className={cn("font-medium hover:text-primary hover:underline focus-visible:underline", className)}
    >
      {verified ? (
        <span className="inline-flex max-w-full min-w-0 items-center gap-1 align-middle">
          <span className="truncate">{handle}</span> <VerifiedBadge verified={verified} />
        </span>
      ) : (
        handle
      )}
    </Link>
  );
}
