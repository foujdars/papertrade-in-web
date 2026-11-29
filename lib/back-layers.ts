/** One owner for transient Back handling; browser entries are cleaned in order. */
export const TRANSIENT_BACK_EVENT = 'papertrade:dismiss-layer';
type Layer = { token: string; dismiss: () => void | boolean; native: boolean; dismissed: boolean; disposed: boolean };
const layers: Layer[] = [];
const waiting: Array<() => void> = [];
let installed = false, draining = false, position = 0, restoreAfterDrain = false;
let lastPosition = 0;
const top = () => layers.findLast(layer => !layer.dismissed && !layer.disposed);
export const hasTransientBackLayer = () => Boolean(top()) || draining;
export function afterBackSettles(action: () => void) { if (draining) waiting.push(action); else action(); }
function flush() { for (const action of waiting.splice(0)) action(); }
function pushLayer(layer: Layer) {
  position = (window.history.state?.papertradeHistoryPosition ?? 0) + 1;
  lastPosition = position;
  window.history.pushState({ ...window.history.state, papertradeLayer: layer.token, papertradeHistoryPosition: position }, "");
}
function dismiss(event: Event) {
  const layer = top();
  if (!layer && !draining) return;
  event.preventDefault(); event.stopImmediatePropagation();
  if (!layer) return;
  layer.dismissed = true;
  if (layer.dismiss() === false) {
    // A paper order is still committing. Keep this dialog as the Back target.
    layer.dismissed = false;
    if (event.type === "popstate" && !layer.native) pushLayer(layer);
  }
}
function isClosedLayer(token?: string) {
  return Boolean(token) && !layers.some(layer => layer.token === token && !layer.disposed);
}
function drain() {
  if (draining || !isClosedLayer(window.history.state?.papertradeLayer)) return;
  draining = true;
  window.history.back();
}
export function ensureBackHandling() {
  if (installed) return;
  installed = true; position = window.history.state?.papertradeHistoryPosition ?? 0;
  lastPosition = position;
  window.addEventListener(TRANSIENT_BACK_EVENT, dismiss, true);
  window.addEventListener('keydown', event => { if (event.key === 'Escape' && !event.defaultPrevented) dismiss(event); }, true);
  window.addEventListener('popstate', event => {
    const next = event.state?.papertradeHistoryPosition ?? 0, backwards = next <= position;
    position = next;
    if (draining) {
      draining = false;
      if (isClosedLayer(event.state?.papertradeLayer)) { event.stopImmediatePropagation(); drain(); }
      else {
        if (!restoreAfterDrain) event.stopImmediatePropagation();
        restoreAfterDrain = false;
        flush();
      }
      return;
    }
    if (top()) { dismiss(event); return; }
    if (isClosedLayer(event.state?.papertradeLayer)) {
      if (backwards) { event.stopImmediatePropagation(); restoreAfterDrain = true; drain(); }
      else if (next < lastPosition) {
        event.stopImmediatePropagation();
        window.history.forward();
      } else {
        event.stopImmediatePropagation();
        drain();
      }
    }
  }, true);
}
/** A reload can leave a browser entry for a dialog that no longer exists. */
export function resumeAfterClosedLayer() {
  if (!isClosedLayer(window.history.state?.papertradeLayer)) return false;
  restoreAfterDrain = true;
  drain();
  return true;
}
/** Navigation entries must not inherit the popup they are leaving. */
export function pushNavigationState(state: Record<string, unknown>, url?: string | URL) {
  ensureBackHandling();
  const clean = { ...state }; delete clean.papertradeLayer;
  // Reuse the current popup entry when its action opens a screen. The entry
  // immediately below it is already the return destination.
  if (window.history.state?.papertradeLayer) {
    window.history.replaceState({ ...clean, papertradeHistoryPosition: position }, '', url);
    return;
  }
  position = (window.history.state?.papertradeHistoryPosition ?? 0) + 1;
  lastPosition = position;
  window.history.pushState({ ...clean, papertradeHistoryPosition: position }, '', url);
}
export function registerBackLayer(onDismiss: () => void | boolean, native: boolean) {
  ensureBackHandling();
  const layer: Layer = { token: crypto.randomUUID(), dismiss: onDismiss, native, dismissed: false, disposed: false };
  layers.push(layer);
  queueMicrotask(() => afterBackSettles(() => {
    if (native || layer.disposed || layer.dismissed) return;
    pushLayer(layer);
  }));
  return () => {
    layer.disposed = true;
    const index = layers.indexOf(layer); if (index >= 0) layers.splice(index, 1);
    if (!native) queueMicrotask(drain);
  };
}
