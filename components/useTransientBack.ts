"use client";
import { useEffect, useRef, useState } from 'react';
import { Capacitor } from '@capacitor/core';
import { ensureBackHandling, registerBackLayer } from '@/lib/back-layers';
export { TRANSIENT_BACK_EVENT, hasTransientBackLayer } from '@/lib/back-layers';
/** Close exactly the topmost popup before any parent screen or chart. */
export function useTransientBack(open: boolean, onDismiss: () => void | boolean) {
  const dismiss = useRef(onDismiss);
  useEffect(() => { dismiss.current = onDismiss; }, [onDismiss]);
  useEffect(() => {
    ensureBackHandling();
    if (open) return registerBackLayer(() => dismiss.current(), Capacitor.isNativePlatform());
  }, [open]);
}

/** Tab visits inside a modal unwind before the modal's own close action. */
export function useDialogSteps<T extends string>(initial: T) {
  const [value, setValue] = useState(initial);
  const cleanups = useRef<Array<() => void>>([]);
  useEffect(() => () => { for (const release of cleanups.current.splice(0).reverse()) release(); }, []);
  function visit(next: T) {
    if (next === value) return;
    const release = registerBackLayer(() => {
      cleanups.current.pop()?.();
      setValue(value);
    }, Capacitor.isNativePlatform());
    cleanups.current.push(release);
    setValue(next);
  }
  return [value, visit] as const;
}
