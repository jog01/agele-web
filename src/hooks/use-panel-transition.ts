"use client";

import { useCallback, useEffect, useRef } from "react";
import { flushSync } from "react-dom";

// Animate snapshots, not grid widths: live charts only resize once per toggle.
export function usePanelTransition() {
  const current = useRef<ViewTransition | null>(null);

  useEffect(() => {
    const preference = window.matchMedia("(prefers-reduced-motion: reduce)");
    const stop = () => current.current?.skipTransition();
    const onPreferenceChange = () => {
      if (preference.matches) stop();
    };
    preference.addEventListener("change", onPreferenceChange);
    return () => {
      preference.removeEventListener("change", onPreferenceChange);
      stop();
      current.current = null;
      document.documentElement.classList.remove("terminal-layout-motion");
    };
  }, []);

  return useCallback((update: () => void, instant = false) => {
    current.current?.skipTransition();
    if (
      instant ||
      typeof document.startViewTransition !== "function" ||
      document.visibilityState !== "visible" ||
      window.matchMedia("(prefers-reduced-motion: reduce)").matches
    ) {
      update();
      return;
    }

    const root = document.documentElement;
    root.classList.add("terminal-layout-motion");
    let transition: ViewTransition;
    try {
      transition = document.startViewTransition(() => flushSync(update));
    } catch {
      root.classList.remove("terminal-layout-motion");
      update();
      return;
    }
    current.current = transition;
    const cleanUp = () => {
      if (current.current !== transition) return;
      current.current = null;
      root.classList.remove("terminal-layout-motion");
    };
    // Skipped/unsupported captures still apply the update and must not reject globally.
    void transition.ready.catch(() => {});
    void transition.finished.then(cleanUp, cleanUp);
  }, []);
}
