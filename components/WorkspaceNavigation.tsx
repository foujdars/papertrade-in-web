"use client";

import { createContext, useCallback, useContext, useState, type Dispatch, type SetStateAction } from "react";

// Only store view selections here. Quotes, orders and wallet balances have their own stores.
export type WorkspaceFields = Record<string, unknown>;
export const WORKSPACE_SCROLL_RESTORED = "papertrade:scroll-restored";
export const WorkspaceNavigation = createContext<{
  fields: WorkspaceFields;
  setFields: Dispatch<SetStateAction<WorkspaceFields>>;
  remember: () => void;
  back: () => boolean;
} | null>(null);

export function useWorkspaceNavigation() {
  return useContext(WorkspaceNavigation);
}

/** Restore a workspace's selections when it is remounted from a history entry. */
export function useScreenField<T>(key: string, initial: T) {
  const navigation = useWorkspaceNavigation();
  const [local, setLocal] = useState(initial);
  const setFields = navigation?.setFields;
  const setValue = useCallback((value: SetStateAction<T>) => {
    if (!setFields) { setLocal(value); return; }
    setFields(fields => {
      const current = (key in fields ? fields[key] : initial) as T;
      const next = typeof value === "function" ? (value as (previous: T) => T)(current) : value;
      return Object.is(current, next) ? fields : { ...fields, [key]: next };
    });
  }, [key, initial, setFields]);
  const value = navigation ? (key in navigation.fields ? navigation.fields[key] as T : initial) : local;
  return [value, setValue] as const;
}

/** A sheet whose rows open other screens needs its own return destination. */
export function useWorkspacePanel(key: string) {
  const navigation = useWorkspaceNavigation();
  const [open, writeOpen] = useScreenField(key, false);
  function setOpen(next: boolean) {
    if (next === open) return;
    if (next) navigation?.remember();
    else if (navigation?.back()) return;
    writeOpen(next);
  }
  return { open, setOpen, leavePanel: () => writeOpen(false), managed: Boolean(navigation) };
}
