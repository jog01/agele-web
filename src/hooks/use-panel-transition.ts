"use client";

import { useCallback, useEffect, useRef } from "react";
import { flushSync } from "react-dom";

export type PanelTransitionDirection = "expand" | "collapse";

const PANEL_MOTION: Record<PanelTransitionDirection, { offsetX: number; duration: number }> = {
  expand: { offsetX: -16, duration: 200 },
  collapse: { offsetX: 12, duration: 160 },
};

const PANEL_EASING = "cubic-bezier(0.22, 1, 0.36, 1)";

// Animate only the sidebar on the compositor so live charts resize once per toggle
// without full-viewport View Transition snapshot stalls.
export function usePanelTransition<T extends HTMLElement = HTMLElement>() {
  const target = useRef<T | null>(null);
  const current = useRef<Animation | null>(null);

  useEffect(() => {
    const preference = window.matchMedia("(prefers-reduced-motion: reduce)");
    const stop = () => {
      current.current?.cancel();
      current.current = null;
    };
    const onPreferenceChange = () => {
      if (preference.matches) stop();
    };
    preference.addEventListener("change", onPreferenceChange);
    return () => {
      preference.removeEventListener("change", onPreferenceChange);
      stop();
    };
  }, []);

  const run = useCallback((update: () => void, direction: PanelTransitionDirection, instant = false) => {
    current.current?.cancel();
    current.current = null;
    const element = target.current;
    if (
      instant ||
      !element ||
      typeof element.animate !== "function" ||
      document.visibilityState !== "visible" ||
      window.matchMedia("(prefers-reduced-motion: reduce)").matches
    ) {
      update();
      return;
    }

    flushSync(update);
    const { offsetX, duration } = PANEL_MOTION[direction];
    let animation: Animation;
    try {
      animation = element.animate(
        [
          { transform: `translate3d(${offsetX}px, 0, 0)`, opacity: 0.72 },
          { transform: "translate3d(0, 0, 0)", opacity: 1 },
        ],
        { duration, easing: PANEL_EASING },
      );
    } catch {
      return;
    }
    current.current = animation;
    const cleanUp = () => {
      if (current.current !== animation) return;
      current.current = null;
    };
    void animation.finished.then(cleanUp, cleanUp);
  }, []);

  return { ref: target, run };
}
