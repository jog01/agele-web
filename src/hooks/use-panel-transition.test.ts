// @vitest-environment jsdom
import { act, cleanup, renderHook } from "@testing-library/react";
import { useState } from "react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { usePanelTransition } from "./use-panel-transition";

let preference: MediaQueryList;
const originalTransition = Object.getOwnPropertyDescriptor(document, "startViewTransition");

beforeEach(() => {
  preference = Object.assign(new EventTarget(), { matches: false }) as MediaQueryList;
  vi.stubGlobal(
    "matchMedia",
    vi.fn(() => preference),
  );
  vi.spyOn(document, "visibilityState", "get").mockReturnValue("visible");
});

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  if (originalTransition) Object.defineProperty(document, "startViewTransition", originalTransition);
  else Reflect.deleteProperty(document, "startViewTransition");
});

function renderToggle() {
  return renderHook(() => {
    const [collapsed, setCollapsed] = useState(false);
    const transition = usePanelTransition();
    return {
      collapsed,
      toggle: (instant = false) => transition(() => setCollapsed((value) => !value), instant),
    };
  });
}

function capture() {
  let finish!: () => void;
  const transition = {
    ready: Promise.resolve(),
    finished: new Promise<void>((resolve) => {
      finish = resolve;
    }),
    skipTransition: vi.fn(),
  };
  return { transition, finish };
}

function installCapture(...captures: ReturnType<typeof capture>[]) {
  const start = vi.fn((update: () => void) => {
    update();
    return captures.shift()!.transition;
  });
  Object.defineProperty(document, "startViewTransition", { configurable: true, value: start });
  return start;
}

it("keeps the sidebar functional when snapshot transitions are unavailable", () => {
  Reflect.deleteProperty(document, "startViewTransition");
  const { result } = renderToggle();
  act(() => result.current.toggle());
  expect(result.current.collapsed).toBe(true);
  expect(document.documentElement.classList.contains("terminal-layout-motion")).toBe(false);
});

it.each(["reduced motion", "keyboard", "hidden tab"])("toggles immediately for %s", (reason) => {
  const start = installCapture();
  if (reason === "reduced motion") Object.assign(preference, { matches: true });
  if (reason === "hidden tab") vi.spyOn(document, "visibilityState", "get").mockReturnValue("hidden");
  const { result } = renderToggle();
  act(() => result.current.toggle(reason === "keyboard"));
  expect(result.current.collapsed).toBe(true);
  expect(start).not.toHaveBeenCalled();
});

it("cleans up only the latest capture after repeated toggles", async () => {
  const first = capture();
  const second = capture();
  installCapture(first, second);
  const { result } = renderToggle();
  act(() => result.current.toggle());
  expect(result.current.collapsed).toBe(true);
  act(() => result.current.toggle());
  expect(result.current.collapsed).toBe(false);
  expect(first.transition.skipTransition).toHaveBeenCalledOnce();
  await act(async () => first.finish());
  expect(document.documentElement.classList.contains("terminal-layout-motion")).toBe(true);
  await act(async () => second.finish());
  expect(document.documentElement.classList.contains("terminal-layout-motion")).toBe(false);
});

it("stops an active capture when reduced motion is enabled and when unmounted", () => {
  const active = capture();
  installCapture(active);
  const { result, unmount } = renderToggle();
  act(() => result.current.toggle());
  Object.assign(preference, { matches: true });
  act(() => preference.dispatchEvent(new Event("change")));
  expect(active.transition.skipTransition).toHaveBeenCalledOnce();
  unmount();
  expect(active.transition.skipTransition).toHaveBeenCalledTimes(2);
  expect(document.documentElement.classList.contains("terminal-layout-motion")).toBe(false);
});

it("does not let an unmounted panel's capture clean up a new panel's transition", async () => {
  const previous = capture();
  const next = capture();
  installCapture(previous, next);
  const oldPanel = renderToggle();
  act(() => oldPanel.result.current.toggle());
  oldPanel.unmount();
  const newPanel = renderToggle();
  act(() => newPanel.result.current.toggle());
  await act(async () => previous.finish());
  expect(document.documentElement.classList.contains("terminal-layout-motion")).toBe(true);
  await act(async () => next.finish());
  expect(document.documentElement.classList.contains("terminal-layout-motion")).toBe(false);
});

it("still applies the toggle if starting a transition throws", () => {
  Object.defineProperty(document, "startViewTransition", {
    configurable: true,
    value: () => {
      throw new DOMException("Capture unavailable", "NotSupportedError");
    },
  });
  const { result } = renderToggle();
  act(() => result.current.toggle());
  expect(result.current.collapsed).toBe(true);
  expect(document.documentElement.classList.contains("terminal-layout-motion")).toBe(false);
});
