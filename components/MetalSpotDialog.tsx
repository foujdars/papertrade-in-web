"use client";

import { useEffect, useRef, useState } from "react";
import { X } from "lucide-react";
import { AppDialog } from "./AppDialog";

import { METAL_SPOT, type MetalSpotSymbol } from "@/lib/metal-spot";

export function MetalSpotDialog({ symbol, onClose }: { symbol: MetalSpotSymbol; onClose: () => void }) {
  const host = useRef<HTMLDivElement>(null);
  const [failed, setFailed] = useState(false);
  const name = METAL_SPOT[symbol];

  useEffect(() => {
    const node = host.current;
    if (!node) return;
    const chart = document.createElement("div");
    chart.className = "tradingview-widget-container__widget";
    chart.style.height = "100%";
    const script = document.createElement("script");
    script.src = "https://s3.tradingview.com/external-embedding/embed-widget-advanced-chart.js";
    script.async = true;
    script.textContent = JSON.stringify({
      autosize: true, symbol: `OANDA:${symbol}`, interval: "60", timezone: "Asia/Kolkata",
      theme: node.closest('[data-theme="neon"]') ? "dark" : "light",
      locale: "en", allow_symbol_change: false, hide_volume: true,
    });
    script.onerror = () => setFailed(true);
    node.append(chart, script);
    return () => { node.replaceChildren(); };
  }, [symbol]);

  return <AppDialog className="spread-dialog metal-chart-dialog" label={`${symbol} spot chart`} containEscape onClose={onClose}>
    <header className="spread-dialog-heading">
      <h2>{symbol} · {name}</h2>
      <button className="spread-close" type="button" aria-label="Close spot chart" onClick={onClose}><X size={18}/></button>
    </header>
    {!failed && <div className="metal-chart-frame tradingview-widget-container" ref={host}/>}
    {failed && <p className="spread-message" role="status">The spot chart could not load.</p>}
    <a className="metal-chart-source" href={`https://www.tradingview.com/symbols/${symbol}/?exchange=OANDA`} target="_blank" rel="noopener noreferrer">
      OANDA spot reference on TradingView
    </a>
  </AppDialog>;
}
