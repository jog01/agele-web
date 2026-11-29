import createClient from "openapi-fetch";
import { env } from "@/env";
import { api, unwrap } from "./client";
import type { components, paths } from "./schema";
import { type SocialAuth, socialHeaders } from "./social";

export type NotificationPage = components["schemas"]["NotificationPage"];
export type Notification = components["schemas"]["Notification"];
export type AlertSettings = components["schemas"]["AlertSettings"];
export type NotificationUpdate = components["schemas"]["NotificationUpdate"];

const demoApi = createClient<paths>({
  baseUrl: env.NEXT_PUBLIC_API_URL,
  headers: { "X-Agele-Demo-Viewer": "1" },
});

export const notificationsApi = {
  async hasDemoSource(signal?: AbortSignal) {
    const pulse = unwrap(await api.GET("/v1/pulse", { params: { query: { limit: 1 } }, signal }));
    return pulse.source === "demo";
  },
  async list(auth: SocialAuth, cursor?: string, signal?: AbortSignal) {
    return unwrap(
      await api.GET("/v1/me/notifications", {
        params: { query: { limit: 25, cursor } },
        headers: await socialHeaders(auth),
        signal,
        cache: "no-store",
      }),
    );
  },
  async demoList(signal?: AbortSignal): Promise<NotificationPage | null> {
    const items: Notification[] = [];
    let cursor: string | undefined;
    do {
      const result = await demoApi.GET("/v1/me/notifications", {
        params: { query: { limit: 100, cursor } },
        signal,
        cache: "no-store",
      });
      if (result.response.status === 401) return null;
      const page = unwrap(result);
      if (page.source !== "demo") return null;
      items.push(...page.items);
      cursor = page.nextCursor ?? undefined;
    } while (cursor !== undefined);
    return { source: "demo", items, nextCursor: null };
  },
  async demoUnreadCount(signal?: AbortSignal) {
    const result = await demoApi.GET("/v1/me/notifications/unread-count", { signal, cache: "no-store" });
    return result.response.status === 401 ? null : unwrap(result);
  },
  async viewer(auth: SocialAuth, signal?: AbortSignal) {
    return unwrap(await api.GET("/v1/me", { headers: await socialHeaders(auth), signal }));
  },
  async settings(auth: SocialAuth, signal?: AbortSignal) {
    return unwrap(
      await api.GET("/v1/me/notifications/settings", {
        headers: await socialHeaders(auth),
        signal,
        cache: "no-store",
      }),
    );
  },
  async unreadCount(auth: SocialAuth, signal?: AbortSignal) {
    return unwrap(
      await api.GET("/v1/me/notifications/unread-count", {
        headers: await socialHeaders(auth),
        signal,
        cache: "no-store",
      }),
    );
  },
  async markRead(auth: SocialAuth, id: string | null) {
    const headers = await socialHeaders(auth);
    return unwrap(
      id === null
        ? await api.PUT("/v1/me/notifications/read-all", { headers })
        : await api.PUT("/v1/me/notifications/{id}/read", { headers, params: { path: { id } } }),
    );
  },
  async saveSettings(auth: SocialAuth, body: AlertSettings) {
    return unwrap(
      await api.PUT("/v1/me/notifications/settings", {
        headers: await socialHeaders(auth),
        body,
      }),
    );
  },
};
