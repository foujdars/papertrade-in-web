"use client";

import { useEffect, useState } from "react";
import { X } from "lucide-react";
import { AppDialog } from "./AppDialog";
import { DEFAULT_CHART_INDICATORS, MarketChart } from "./MarketChart";
import type { Candle, Instrument } from "@/lib/market";
import { startVisiblePolling } from "@/lib/visible-polling";

const intervals = { "5m": "5m", "15m": "15m", "1H": "1h", "4H": "4h", "1D": "1d" } as const;
const ignoreFeedStatus = () => {};

export function SilverOptionChart({ symbol, onClose }: { symbol: string; onClose: () => void }) {
  const [timeframe, setTimeframe] = useState<keyof typeof intervals>("15m");
  const [feed, setFeed] = useState<{ frame: string; candles?: Candle[]; error?: boolean }>();
  const active = feed?.frame === timeframe ? feed : undefined;
  useEffect(() => startVisiblePolling(async signal => {
    const params = new URLSearchParams({ symbol, interval: intervals[timeframe] });
    const response = await fetch(`/api/silver-options?${params}`, { signal, cache: "no-store" });
    const data = await response.json() as { ok?: boolean; candles?: Candle[] };
    if (!response.ok || !data.ok || !Array.isArray(data.candles)) throw new Error("Option candles unavailable.");
    if (!signal.aborted) setFeed({ frame: timeframe, candles: data.candles });
  }, 30_000, () => setFeed(previous => ({ frame: timeframe, candles: previous?.frame === timeframe ? previous.candles : undefined, error: true }))), [symbol, timeframe]);

  const instrument: Instrument = { symbol, name: symbol, instrumentKey: `BINANCE|${symbol}`, exchange: "GLOBAL", price: 0, change: 0, categories: ["GLOBAL", "METAL"], assetType: "OPTION" };
  return <AppDialog className="spread-dialog metal-chart-dialog" label={`${symbol} option chart`} containEscape onClose={onClose}>
    <header className="spread-dialog-heading"><h2>{symbol} · USDT</h2>
      <button className="spread-close" type="button" aria-label="Close option chart" onClick={onClose}><X size={18}/></button></header>
    <div className="metal-chart-timeframes" role="group" aria-label="Option chart interval">
      {(Object.keys(intervals) as (keyof typeof intervals)[]).map(frame => <button type="button" key={frame} aria-pressed={timeframe === frame} onClick={() => setTimeframe(frame)}>{frame}</button>)}
    </div>
    {active?.candles?.length ? <div className="metal-chart-frame">
      <MarketChart key={timeframe} instrument={instrument} timeframe={timeframe} activeTool="cursor" magnet={false} hiddenDrawings={false}
        candlesOnly indicators={DEFAULT_CHART_INDICATORS} externalCandles={active.candles} exchangeLabel="Binance" onFeedStatus={ignoreFeedStatus}/>
    </div> : <p className="spread-message" role="status">{active?.error ? "Binance option candles are unavailable." :
      active?.candles ? "Binance has no recorded trades for this contract and interval." : "Loading option candles…"}</p>}
    {active?.error && !!active.candles?.length && <p className="spread-message" role="status">Refresh failed. Showing the last available candles.</p>}
  </AppDialog>;
}
