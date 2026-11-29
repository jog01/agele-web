// @vitest-environment jsdom
import { act, cleanup, renderHook } from "@testing-library/react";
import { useState } from "react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { usePanelTransition } from "./use-panel-transition";

let preference: MediaQueryList;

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
});

function createAnimation() {
  let finish!: () => void;
  const animation = {
    finished: new Promise<void>((resolve) => {
      finish = resolve;
    }),
    cancel: vi.fn(),
  } as unknown as Animation;
  return { animation, finish };
}

function renderToggle(element: HTMLElement | null = document.createElement("div")) {
  return renderHook(() => {
    const [collapsed, setCollapsed] = useState(false);
    const transition = usePanelTransition<HTMLDivElement>();
    transition.ref.current = element as HTMLDivElement | null;
    return {
      collapsed,
      toggle: (instant = false) => {
        const nextCollapsed = !collapsed;
        transition.run(() => setCollapsed(nextCollapsed), nextCollapsed ? "collapse" : "expand", instant);
      },
    };
  });
}

it("keeps the sidebar functional when element.animate is unavailable", () => {
  const element = document.createElement("div");
  Object.defineProperty(element, "animate", { configurable: true, value: undefined });
  const { result } = renderToggle(element);
  act(() => result.current.toggle());
  expect(result.current.collapsed).toBe(true);
});

it.each(["reduced motion", "keyboard", "hidden tab"])("toggles immediately for %s", (reason) => {
  const element = document.createElement("div");
  const animate = vi.fn(() => createAnimation().animation);
  element.animate = animate;
  if (reason === "reduced motion") Object.assign(preference, { matches: true });
  if (reason === "hidden tab") vi.spyOn(document, "visibilityState", "get").mockReturnValue("hidden");
  const { result } = renderToggle(element);
  act(() => result.current.toggle(reason === "keyboard"));
  expect(result.current.collapsed).toBe(true);
  expect(animate).not.toHaveBeenCalled();
});

it("animates collapse and expand on the compositor and cancels prior animations on rapid toggles", async () => {
  const first = createAnimation();
  const second = createAnimation();
  const animations = [first.animation, second.animation];
  const element = document.createElement("div");
  const animate = vi.fn(() => animations.shift()!);
  element.animate = animate;

  const { result } = renderToggle(element);
  act(() => result.current.toggle());
  expect(result.current.collapsed).toBe(true);
  expect(animate).toHaveBeenNthCalledWith(
    1,
    [
      { transform: "translate3d(12px, 0, 0)", opacity: 0.72 },
      { transform: "translate3d(0, 0, 0)", opacity: 1 },
    ],
    { duration: 160, easing: "cubic-bezier(0.22, 1, 0.36, 1)" },
  );

  act(() => result.current.toggle());
  expect(result.current.collapsed).toBe(false);
  expect(first.animation.cancel).toHaveBeenCalledOnce();
  expect(animate).toHaveBeenNthCalledWith(
    2,
    [
      { transform: "translate3d(-16px, 0, 0)", opacity: 0.72 },
      { transform: "translate3d(0, 0, 0)", opacity: 1 },
    ],
    { duration: 200, easing: "cubic-bezier(0.22, 1, 0.36, 1)" },
  );

  await act(async () => first.finish());
  await act(async () => second.finish());
  expect(second.animation.cancel).not.toHaveBeenCalled();
});

it("cancels an active animation when reduced motion is enabled and when unmounted", () => {
  const active = createAnimation();
  const element = document.createElement("div");
  element.animate = vi.fn(() => active.animation);

  const { result, unmount } = renderToggle(element);
  act(() => result.current.toggle());
  Object.assign(preference, { matches: true });
  act(() => preference.dispatchEvent(new Event("change")));
  expect(active.animation.cancel).toHaveBeenCalledOnce();
  unmount();
  expect(active.animation.cancel).toHaveBeenCalledOnce();
});

it("still applies the toggle if element.animate throws", () => {
  const element = document.createElement("div");
  element.animate = () => {
    throw new DOMException("Animation unsupported", "NotSupportedError");
  };
  const { result } = renderToggle(element);
  act(() => result.current.toggle());
  expect(result.current.collapsed).toBe(true);
});
