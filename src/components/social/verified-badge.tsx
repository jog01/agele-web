import { BadgeCheck } from "lucide-react";

export const VERIFIED_TRADER_LABEL = "Verified trader";

export function VerifiedBadge({ verified }: { verified?: boolean | null }) {
  if (verified !== true) return null;

  return (
    <BadgeCheck
      role="img"
      aria-label={VERIFIED_TRADER_LABEL}
      className="size-[1em] shrink-0 fill-primary text-primary [&>path:last-of-type]:fill-none [&>path:last-of-type]:stroke-primary-foreground"
    >
      <title>{VERIFIED_TRADER_LABEL}</title>
    </BadgeCheck>
  );
}
