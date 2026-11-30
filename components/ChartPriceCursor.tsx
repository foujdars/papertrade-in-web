"use client";

import { useImperativeHandle, useMemo, useState, type CSSProperties, type Ref } from "react";
import type { Anchor } from "lightweight-charts-drawing";
import type { Time } from "lightweight-charts";

export type PriceCursorPoint = {
  scope: string; anchor: Anchor; y: number; width: number; precision: number;
  guide?: { x: number; plotWidth: number; axisHeight: number; time: Time | null; color: string; background: string; style: CSSProperties["borderLeftStyle"] };
};
export type PriceCursorHandle = { move: (point: PriceCursorPoint | null) => void };

// Cursor motion only repaints the readout. The chart and its studies can keep their own update cadence.
export function ChartPriceCursor({ ref, scope, showAction, formatTime, onAdd }: {
  ref: Ref<PriceCursorHandle>; scope: string; showAction: boolean; formatTime: (time: Time) => string; onAdd: (anchor: Anchor) => void;
}) {
  const [cursor, move] = useState<PriceCursorPoint | null>(null);
  useImperativeHandle(ref, () => ({ move }), []);
  const guide = cursor?.guide;
  const time = guide?.time;
  const date = useMemo(() => time != null ? formatTime(time) : "", [time, formatTime]);
  if (!cursor || cursor.scope !== scope) return null;
  return <>
    {guide && <div className="chart-touch-guide" aria-hidden="true" style={{ "--cursor-x": `${guide.x}px`, "--plot-width": `${guide.plotWidth}px`, right: cursor.width } as CSSProperties}>
      <i style={{ bottom: guide.axisHeight, borderLeftColor: guide.color, borderLeftStyle: guide.style }}/>
      {date && <time style={{ height: guide.axisHeight - 1, background: guide.background }}>{date}</time>}
    </div>}
    {showAction && <div className="chart-price-plus" style={{ top: cursor.y, width: cursor.width + 18 }}>
      <button type="button" aria-label={`Add horizontal line at ${cursor.anchor.price.toFixed(cursor.precision)}`} title="Add horizontal line at this price"
        onPointerDown={event => { event.preventDefault(); event.stopPropagation(); }} onClick={event => { event.stopPropagation(); onAdd(cursor.anchor); }}>+</button>
      <span>{cursor.anchor.price.toLocaleString("en-IN", { minimumFractionDigits: cursor.precision, maximumFractionDigits: cursor.precision })}</span>
    </div>}
  </>;
}
