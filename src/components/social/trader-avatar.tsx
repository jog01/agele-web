"use client";

import { UserRound } from "lucide-react";
import { useState } from "react";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { cn } from "@/lib/utils";

function traderInitials(name: string) {
  const clean = name.trim().replace(/^@/, "");
  const parts = clean.split(/[\s._-]+/).filter(Boolean);
  if (parts.length >= 2)
    return parts
      .slice(0, 2)
      .map((part) => Array.from(part)[0])
      .join("")
      .toUpperCase();
  return Array.from(clean).slice(0, 2).join("").toUpperCase();
}

function traderPhoto(avatarUrl?: string | null) {
  if (!avatarUrl) return null;
  try {
    const url = new URL(avatarUrl);
    if (
      (url.protocol !== "https:" && url.protocol !== "http:") ||
      url.username ||
      url.password ||
      url.hostname === "dicebear.com" ||
      url.hostname.endsWith(".dicebear.com")
    ) {
      return null;
    }
    return url.href;
  } catch {
    return null;
  }
}

export function TraderAvatar({
  handle,
  displayName,
  avatarUrl,
  isDemo = false,
  size = "default",
  className,
}: {
  handle?: string | null;
  displayName?: string | null;
  avatarUrl?: string | null;
  isDemo?: boolean;
  size?: "sm" | "default" | "lg";
  className?: string;
}) {
  const [failedSrc, setFailedSrc] = useState<string | null>(null);
  const src = traderPhoto(avatarUrl);
  const initials = isDemo ? "" : traderInitials(displayName?.trim() || handle || "");

  return (
    <Avatar aria-hidden size={size} className={cn("bg-secondary", className)}>
      {src && src !== failedSrc ? (
        // biome-ignore lint/performance/noImgElement: Trader photos load from provider URLs without the Next.js proxy.
        <img
          src={src}
          alt=""
          className="aspect-square size-full rounded-full object-cover"
          referrerPolicy="no-referrer"
          onError={() => setFailedSrc(src)}
        />
      ) : (
        <AvatarFallback className="bg-secondary font-semibold text-[11px] text-muted-foreground group-data-[size=lg]/avatar:text-sm group-data-[size=sm]/avatar:text-[10px]">
          {initials || <UserRound className="size-1/2" />}
        </AvatarFallback>
      )}
    </Avatar>
  );
}
