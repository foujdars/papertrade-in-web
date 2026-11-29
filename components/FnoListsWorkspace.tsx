"use client";
import { DesktopPriceLine, DesktopWatchlistFacts } from "./DesktopMarketVisuals";
import { useDesktopBrowser } from "./useDesktopBrowser";
import { CandleLoader } from "./CandleLoader";
import { useScreenField, useWorkspaceNavigation } from "./WorkspaceNavigation";
import { StockLogo } from "@/components/StockLogo";

import { Activity, Cable, Search, Star } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import type { FnoUnderlying } from "@/lib/fno";
import { formatInr } from "@/lib/market";
import type { NormalizedQuote } from "@/lib/upstox";

type FnoListTab = "indices" | "fno";

export function FnoListsWorkspace({
  quotes,
  starredSymbols,
  onQuoteKeysChange,
  onSelect,
  onFutureSelect,
  onStar,
  list,
}: {
  quotes: Record<string, NormalizedQuote>;
  starredSymbols: ReadonlySet<string>;
  onQuoteKeysChange: (keys: string[]) => void;
  onSelect: (underlying: FnoUnderlying) => void;
  onFutureSelect: (underlying: FnoUnderlying) => void;
  onStar: (underlying: FnoUnderlying) => void;
  onClose?: () => void;
  list?: FnoListTab;
}) {
  const desktop=useDesktopBrowser();
  const navigation = useWorkspaceNavigation();
  const [tab, setTab] = useScreenField<FnoListTab>("fno.listTab", "indices");
  const activeTab = list ?? tab;
  const [underlyings, setUnderlyings] = useState<FnoUnderlying[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [search, setSearch] = useScreenField("fno.search." + activeTab, "");

  useEffect(() => {
    const controller = new AbortController();
    void fetch("/api/upstox/fno-underlyings", { cache: "no-store", signal: controller.signal })
      .then(async (response) => {
        const payload = await response.json() as { ok?: boolean; underlyings?: FnoUnderlying[]; error?: { message?: string } };
        if (!response.ok || !payload.ok) throw new Error(payload.error?.message ?? "F&O instruments are unavailable.");
        setUnderlyings(payload.underlyings ?? []);
      })
      .catch((reason) => { if (!controller.signal.aborted) setError(reason instanceof Error ? reason.message : "F&O instruments are unavailable."); })
      .finally(() => { if (!controller.signal.aborted) setLoading(false); });
    return () => controller.abort();
  }, []);

  useEffect(() => {
    onQuoteKeysChange(underlyings.map((item) => item.instrumentKey));
    return () => onQuoteKeysChange([]);
  }, [onQuoteKeysChange, underlyings]);

  const filtered = useMemo(() => {
    const term = search.trim().toLowerCase();
    const type = activeTab === "indices" ? "INDEX" : "EQUITY";
    return underlyings.filter((item) => item.underlyingType === type
      && (!term || item.symbol.toLowerCase().includes(term) || item.name.toLowerCase().includes(term)));
  }, [search, activeTab, underlyings]);

  return (
    <section className="market-discovery-panel fno-lists-panel" aria-label="Indices and F&O lists">

      {!list && <nav className="trend-tabs fno-list-tabs" aria-label="F&O market lists">
        <button className={tab === "indices" ? "active" : ""} onClick={() => { if (tab !== "indices") navigation?.remember(); setTab("indices"); setSearch(""); }}>Indices</button>
        <button className={tab === "fno" ? "active" : ""} onClick={() => { if (tab !== "fno") navigation?.remember(); setTab("fno"); setSearch(""); }}>F&amp;O stocks</button>
      </nav>}
      <label className="market-search"><Search size={17} /><input aria-label={activeTab === "indices" ? "Search indices" : "Search F&O stocks"} value={search} onChange={(event) => setSearch(event.target.value)} placeholder={activeTab === "indices" ? "Search indices" : "Search F&O stocks"} /></label>
      <div className="market-discovery-list">
        {filtered.map((item) => {
          const quote = quotes[item.instrumentKey] ?? quotes[item.symbol];
          const changeAvailable = Boolean(quote && quote.changeAvailable !== false && quote.previousClose > 0);
          const starred = starredSymbols.has(item.symbol);
          return (
            <div key={item.instrumentKey} className={`trend-stock-row fno-symbol-row ${item.underlyingType === "INDEX" ? "index-row" : ""}`} role="button" tabIndex={0} onClick={() => onSelect(item)} onKeyDown={(event) => {
              if (event.target !== event.currentTarget) return;
              if (event.key === "Enter" || event.key === " ") {
                event.preventDefault();
                onSelect(item);
              }
            }} aria-label={`Open ${item.symbol} chart`}>
              {item.underlyingType === "EQUITY" && <StockLogo symbol={item.symbol} instrumentKey={item.instrumentKey} />}
              <span className="fno-symbol-identity"><b>{item.symbol}</b><small>{item.name} · {item.instrumentKey.startsWith("BSE_") ? "BSE" : "NSE"}</small>{item.futureContracts > 0 && <button type="button" className="fno-future-link" aria-label={`Trade ${item.symbol} futures`} onClick={(event) => { event.stopPropagation(); onFutureSelect(item); }}>Trade futures</button>}</span>
              {desktop&&list&&<><span className="desktop-watchlist-trend"><DesktopPriceLine instrumentKey={item.instrumentKey} label={item.symbol} reference={quote?.previousClose} referenceAt={quote?.updatedAt}/></span><DesktopWatchlistFacts quote={quote}/></>}
              <span className="fno-symbol-quote"><b>{quote ? formatInr(quote.lastPrice) : "—"}</b><small className={quote ? quote.changePercent >= 0 ? "positive" : "negative" : ""}>{changeAvailable ? `${quote.changePercent >= 0 ? "+" : ""}${quote.changePercent.toFixed(2)}%` : quote ? "—" : <CandleLoader compact label="Loading quote" />}</small></span>
              <button type="button" className={`watchlist-star ${starred ? "saved" : ""}`} onClick={(event) => { event.stopPropagation(); onStar(item); }} aria-label={`${starred ? "Manage" : "Add"} ${item.symbol} custom watchlists`}><Star size={16} fill={starred ? "currentColor" : "none"} /></button>
            </div>
          );
        })}
        {loading && !underlyings.length && <div className="positions-empty"><CandleLoader label="Loading active derivative symbols" /></div>}
        {!loading && error && <div className="positions-empty"><Cable size={30} /><b>F&amp;O list unavailable</b><span>{error}</span></div>}
        {!loading && !error && !filtered.length && <div className="positions-empty"><Activity size={30} /><b>No matching symbols</b><span>Try another symbol name.</span></div>}
      </div>
    </section>
  );
}
