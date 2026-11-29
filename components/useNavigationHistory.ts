"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { ensureBackHandling, afterBackSettles, hasTransientBackLayer, pushNavigationState, TRANSIENT_BACK_EVENT } from "@/lib/back-layers";

type Entry<T> = { index: number; snapshot: T; from?: string };

export function useNavigationHistory<T>(restore: (snapshot: T) => void) {
  const restoreRef = useRef(restore);
  const [backLabel, setBackLabel] = useState("");
  const busy = useRef(false);
  const transaction = useRef(false);
  // When leaving through a popup, the underlying browser entry is read-only.
  // Keep its final scroll and selections so that Back can restore the exact opener.
  const openers = useRef(new Map<number, T>());
  useEffect(() => { restoreRef.current = restore; }, [restore]);
  useEffect(() => {
    ensureBackHandling();
    const pop = (event: PopStateEvent) => {
      if (hasTransientBackLayer() || event.defaultPrevented) return;
      busy.current = false;
      const entry = event.state?.papertradeNavigation as Entry<T> | undefined;
      if (!entry) return;
      event.stopImmediatePropagation();
      setBackLabel(entry.index > 0 ? entry.from ?? "previous screen" : "");
      restoreRef.current(openers.current.get(entry.index) ?? entry.snapshot);
    };
    window.addEventListener("popstate", pop);
    return () => window.removeEventListener("popstate", pop);
  }, []);
  const actions = useMemo(() => ({
    update(snapshot: T, root?: T) {
      afterBackSettles(() => {
        const state = window.history.state ?? {};
        const entry = state.papertradeNavigation as Entry<T> | undefined;
        const index = entry?.index ?? 0;
        if (root && index === 0 && !state.papertradeLayer) {
          window.history.replaceState({ ...state, papertradeNavigation: { index: 0, snapshot: root } }, "");
          pushNavigationState({ ...state, papertradeNavigation: { index: 1, snapshot, from: "Portfolio overview" } });
          setBackLabel("Portfolio overview");
        } else if (!state.papertradeLayer) {
          window.history.replaceState({ ...state, papertradeNavigation: { ...entry, index, snapshot } }, "");
          setBackLabel(index > 0 ? entry?.from ?? "previous screen" : "");
          openers.current.delete(index);
        }
      });
    },
    remember(snapshot: T, from = "previous screen") {
      // Opening a section and choosing its instrument are one interaction.
      if (transaction.current) return;
      transaction.current = true;
      queueMicrotask(() => { transaction.current = false; });
      afterBackSettles(() => {
        const state = window.history.state ?? {};
        const index = state.papertradeNavigation?.index ?? 0;
        openers.current.delete(index + 1);
        if (state.papertradeLayer) openers.current.set(index, snapshot);
        else window.history.replaceState({ ...state, papertradeNavigation: { ...state.papertradeNavigation, index, snapshot } }, "");
        pushNavigationState({ ...state, papertradeNavigation: { index: index + 1, snapshot, from } });
        setBackLabel(from);
      });
    },
    back() {
      if (hasTransientBackLayer()) {
        window.dispatchEvent(new Event(TRANSIENT_BACK_EVENT, { cancelable: true }));
        return true;
      }
      if (!(window.history.state?.papertradeNavigation?.index > 0)) return false;
      if (!busy.current) { busy.current = true; window.history.back(); }
      return true;
    },
  }), []);
  return useMemo(() => ({ ...actions, backLabel }), [actions, backLabel]);
}
