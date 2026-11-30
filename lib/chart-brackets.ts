export type BracketLevel = "target" | "stopLoss";
type BracketLine = BracketLevel | "entry";
type LineCoordinates = Record<BracketLine, number | null>;

export function bracketPrice(raw: number, level: BracketLevel, tool: {
  side: "BUY" | "SELL"; entryPrice: number; referencePrice?: number; tickSize?: number;
}) {
  const tick = tool.tickSize ?? .01;
  const reference = tool.referencePrice ?? tool.entryPrice;
  if (!Number.isFinite(raw) || !(tick > 0) || !(reference > 0)) return null;
  const above = (tool.side === "BUY") === (level === "target");
  // Work in ticks so floating point error cannot put the limit on the trigger itself.
  const referenceTicks = Number((reference / tick).toFixed(8));
  const requested = Math.max(1, Math.round(raw / tick));
  const ticks = above ? Math.max(Math.floor(referenceTicks) + 1, requested) : Math.min(Math.ceil(referenceTicks) - 1, requested);
  return ticks > 0 ? Number((ticks * tick).toFixed(10)) : null;
}

// Keep the lines at their prices. Only the handles move apart when levels are close.
export function bracketLabelPositions(lines: LineCoordinates, paneHeight: number): LineCoordinates {
  const labels = { ...lines };
  const sorted = (Object.keys(lines) as BracketLine[]).filter(key => lines[key] !== null)
    .sort((a, b) => lines[a]! - lines[b]!);
  if (!sorted.length) return labels;
  const gap = Math.min(46, paneHeight / sorted.length);
  const minY = (i: number) => gap / 2 + i * gap;
  const maxY = (i: number) => paneHeight - gap / 2 - (sorted.length - 1 - i) * gap;
  const entry = sorted.indexOf("entry");
  const pivot = entry >= 0 ? entry : Math.floor(sorted.length / 2);
  const anchor = sorted[pivot];
  labels[anchor] = Math.min(maxY(pivot), Math.max(minY(pivot), lines[anchor]!));
  for (let i = pivot - 1; i >= 0; i--) {
    labels[sorted[i]] = Math.max(minY(i), Math.min(lines[sorted[i]]!, labels[sorted[i + 1]]! - gap));
  }
  for (let i = pivot + 1; i < sorted.length; i++) {
    labels[sorted[i]] = Math.min(maxY(i), Math.max(lines[sorted[i]]!, labels[sorted[i - 1]]! + gap));
  }
  return labels;
}
