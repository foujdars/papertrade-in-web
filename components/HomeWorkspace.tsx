"use client";
import type { HomeAttention } from '@/lib/home-attention';
import { Bell, AlertCircle, Eye, EyeOff, Clock3, Bitcoin, Landmark } from 'lucide-react';
import { isGlobalInstrumentKey } from '@/lib/global-markets';
import { compareMarketInstruments } from '@/lib/market-directory';
import { MarketDirectory } from './MarketDirectory';
import { MetalSpotDialog } from './MetalSpotDialog';
import { METAL_SPOT, isMetalSpotSymbol, type MetalSpotSymbol } from '@/lib/metal-spot';
import { IndiaPulse, IndiaFlows } from "./IndiaPulse";
import { HomeActivity, type HomeActivityData, type HomeTradeChart } from "./HomeActivity";
import { HomeDerivatives } from "./HomeDerivatives";
import { MarketMovers } from "./MarketMovers";
import { startVisiblePolling } from '@/lib/visible-polling';
import { EquityWatch } from "./EquityWatch";
import { BulkDeals } from "./BulkDeals";
import { SectorHeat } from "./SectorHeat";
import { DesktopPriceLine, DesktopPercentGauge } from "./DesktopMarketVisuals";
import { useDesktopBrowser } from './useDesktopBrowser';
import { formatUsd } from '@/lib/global-order-engine';
import { deferHomeReminder, homePreferenceKey, isHomeReminderHidden, normalizeHomePreferences, rememberHomeSearch, type HomePreferences } from '@/lib/home-preferences';
import { CandleLoader } from "./CandleLoader";
import { StockLogo } from "@/components/StockLogo";
import { rankCommodityRows } from "@/lib/commodity-discovery";

import {
  ArrowRight,
  ArrowUpRight,
  ArrowDownRight,
  BriefcaseBusiness,
  CandlestickChart,
  CheckCircle2,
  ChevronRight,
  Layers3,
  Search,
  TrendingUp,
  X,
} from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { usableHomeQuote, quoteChangeText, type HomeQuote } from "@/lib/home-quotes";
import { formatInr } from "@/lib/market";
import { FALLBACK_POPULAR, matchShelfInstrument, searchShelfRows, type PopularLists, type SearchShelfId } from "@/lib/search-shelf";
import { volumeLabel } from "@/lib/equity-watch";
import { useScreenField, useWorkspaceNavigation } from "./WorkspaceNavigation";
import { useTransientBack } from "./useTransientBack";
import type { BoardQuote, SearchBoard } from "@/lib/search-board";

const homeDate = new Intl.DateTimeFormat("en-IN", { weekday: "short", day: "numeric", month: "short", year: "numeric", timeZone: "Asia/Kolkata" });

export type HomeIndexQuote = {
  symbol: string;
  label: string;
  price: number | null;
  points: number | null;
  changePercent: number | null;
  live: boolean;
  asOf?: string;
};

export type HomeStockOption = {
  symbol: string;
  name: string;
  price: number;
  changePercent: number;
  categories: string[];
  instrumentKey?: string;
  assetType?: "EQUITY" | "INDEX" | "OPTION" | "FUTURE";
  underlyingSymbol?: string;
  expiry?: string;
  strikePrice?: number;
  optionType?: "CE" | "PE";
};

const metalSpotSearchOptions: HomeStockOption[] = Object.entries(METAL_SPOT).map(([symbol, name]) => ({
  symbol, name, price: 0, changePercent: 0, categories: ["GLOBAL", "METAL"], instrumentKey: `TVC|${symbol}`,
}));

export type HomeCardPreferences = {
  market: boolean;
  recent: boolean;
  portfolio: boolean;
};

export type HomeRiskSummary = {
  exposure: number;
  topSymbol: string;
  topConcentration: number;
  label: "Low" | "Moderate" | "High";
};

export function HomeWorkspace({
  indices, activity, balance, onAddCash,
  globalWallet,
  globalWalletError,
  globalAvailable,
  globalPositions,
  globalOpenOrders,
  globalOpenPnl,
  globalPnlComplete,
  todayPnl, indiaFundsInUse = 0, globalClosedCount = 0, onOpenGlobalPnl,
  holdingsCount,
  openPositionsCount,
  closedTradesCount,
  stockOptions,
  cards,
  riskSummary,

  onOpenWatchlist,
  onOpenHoldings,
  onOpenPositions,
  onOpenTradeHistory,
  onOpenPnl,
  onOpenStock, onOpenInstrument, onOpenTradeChart, onOpenFutures, onDesktopNavigate, preferenceOwner='guest', recentSymbols=[], onClearRecent,
  realisedToday: _realisedToday = 0, openChangeToday = 0, attention = [], onAttention, onOpenRealised: _onOpenRealised,
}: {
  preferenceOwner?:string;favouriteSymbols?:string[];recentSymbols?:string[];onClearRecent?:()=>void;
  onOpenInstrument?: (instrument: import('@/lib/market').Instrument) => void;
  onOpenFutures?: (market: "india" | "global") => void;
  onDesktopNavigate?: (section: 'fundamentals' | 'watchlist') => void;
  realisedToday?:number;openChangeToday?:number|null;
  attention?:HomeAttention[];onAttention?:(item:HomeAttention)=>void;
  onOpenRealised?:()=>void;
  firstName?: string;
  indices: HomeIndexQuote[];
  activity: HomeActivityData;
  balance: number;
  globalWallet: number | null;
  globalWalletError: string;
  globalAvailable: number | null;
  globalPositions: { symbol: string; side: string }[];
  globalOpenOrders: number;
  globalOpenPnl: number;
  globalPnlComplete: boolean;
  onAddCash: (currency: 'INR' | 'USD') => void;
  todayPnl: number;
  indiaFundsInUse?: number;
  globalClosedCount?: number;
  onOpenGlobalPnl?: () => void;
  holdingsCount: number;
  openPositionsCount: number;
  closedTradesCount: number;
  stockOptions: HomeStockOption[];
  cards: HomeCardPreferences;
  riskSummary: HomeRiskSummary;
  onOpenWatchlist: () => void;
  onOpenHoldings: () => void;
  onOpenPositions: () => void;
  onOpenTradeHistory: () => void;
  onOpenPnl: (market: "all" | "india") => void;
  onOpenStock: (symbol: string) => void;
  onOpenTradeChart: (trade: HomeTradeChart) => void;
}) {
  const navigation = useWorkspaceNavigation();
  const [activeMarket, setActiveMarket] = useScreenField<HomePreferences["market"]>("home.market", "all");
  const [search, setSearch] = useScreenField("home.search", "");
  const desktop = useDesktopBrowser();
  const [selectedTab, setDesktopTab] = useScreenField("home.tab", "overview");
  const desktopTab = selectedTab === 'derivatives' && !cards.market ? 'overview' : selectedTab;
  const desktopScroll = useRef<HTMLDivElement>(null);
  const desktopTabs = [{ id: 'overview', label: 'Explore' }, { id: 'breadth', label: 'Breadth & sectors' }, ...(cards.market ? [{ id: 'derivatives', label: 'F&O insights' }] : []), { id: 'flows', label: 'Flows & deals' }];
  const chooseDesktopTab = (tab: string) => { if (tab === desktopTab) return; navigation?.remember(); setDesktopTab(tab); setSectorTick(0); desktopScroll.current?.scrollTo({ top: 0 }); };
  const [metalSpot, setMetalSpot] = useState<MetalSpotSymbol>();
  const [preview, setPreview] = useScreenField<HomeStockOption | null>("home.preview", null);
  const [quotes, setQuotes] = useState<Record<string, HomeQuote | null>>({});
  const [loading, setLoading] = useState(false);
  const [retry, setRetry] = useState(0);
  const [preferences, setPreferences] = useState<HomePreferences>(() => normalizeHomePreferences(null));
  const [preferencesReady, setPreferencesReady] = useState(false);
  const [preferenceMessage, setPreferenceMessage] = useState('');
  const [searchFocused, setSearchFocused] = useScreenField("home.searchOpen", false);
  const [showHidden, setShowHidden] = useState(false);
  const [sectorWatch, setSectorWatch] = useState<string | null>(null);
  const [sectorTick, setSectorTick] = useState(0);
  const [now, setNow] = useState(() => Date.now());
  const [shelf, setShelf] = useScreenField<SearchShelfId>("home.shelf", "all");
  const [popular, setPopular] = useState<PopularLists>(FALLBACK_POPULAR);
  const [boards, setBoards] = useState<{ in: SearchBoard; crypto: SearchBoard } | null>(null);
  const [previewFailed,setPreviewFailed]=useState(false);
  const [listQuotes, setListQuotes] = useState<Record<string, { price: number; change: number|null; volume: number; quoteAt:string }>>({});
  const sheetInput = useRef<HTMLInputElement>(null);
  const sheetRef = useRef<HTMLDivElement>(null);
  const storageKey = homePreferenceKey(preferenceOwner);
  useEffect(() => {
    // Warm chart modules while Home is idle so the first chart click does not
    // wait for both libraries to download before candles can be drawn.
    const warm = () => { void Promise.all([import("lightweight-charts"), import("lightweight-charts-drawing")]).catch(() => {}); };
    if (typeof window.requestIdleCallback === "function") {
      const idle = window.requestIdleCallback(warm, { timeout: 2_000 });
      return () => window.cancelIdleCallback(idle);
    }
    const timer = window.setTimeout(warm, 1_500);
    return () => window.clearTimeout(timer);
  }, []);
  useEffect(() => {
    try {
      const saved = normalizeHomePreferences(JSON.parse(localStorage.getItem(storageKey) ?? 'null'));
      const initial = { ...saved, market: 'all' as const };
      setPreferences(initial);
      if (saved.market !== 'all') localStorage.setItem(storageKey, JSON.stringify(initial));
    }
    catch { setPreferenceMessage('Preferences could not be loaded on this device.'); }
    setPreferencesReady(true);
    const timer = window.setInterval(() => setNow(Date.now()), 30000);
    const refresh = () => setNow(Date.now());
    window.addEventListener('focus', refresh);
    document.addEventListener('visibilitychange', refresh);
    return () => { window.clearInterval(timer); window.removeEventListener('focus', refresh); document.removeEventListener('visibilitychange', refresh); };
  }, [storageKey]);
  useEffect(() => {
    if (!searchFocused) return;
    sheetInput.current?.focus();
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const controller = new AbortController();
    fetch("/api/market/search-popular", { signal: controller.signal, cache: "no-store" })
      .then(response => response.json())
      .then(body => {
        if (!body?.ok || !Array.isArray(body.in) || !Array.isArray(body.crypto)) return;
        setPopular({ in: body.in, crypto: body.crypto, sources: { in: String(body.sources?.in ?? "fallback"), crypto: String(body.sources?.crypto ?? "fallback") } });
      })
      .catch(() => undefined);
    return () => { document.body.style.overflow = previous; controller.abort(); };
  }, [searchFocused]);
  useEffect(()=>{
    if(!searchFocused)return;
    return startVisiblePolling(async signal=>{
      const response=await fetch('/api/market/search-movers',{signal,cache:'no-store'});
      const body=await response.json();
      if(signal.aborted)return;
      if(!response.ok||!body?.ok||!body.in||!body.crypto)return;
      setBoards({in:body.in,crypto:body.crypto});
    },15_000);
  },[searchFocused]);
  const updatePreferences = (next: HomePreferences) => {
    setPreferences(next);
    try { localStorage.setItem(storageKey, JSON.stringify(next)); }
    catch { setPreferenceMessage('Change applied for now, but this device could not save it.'); }
  };
  // Mask during initial storage read, preventing a flash of balances on reopen.
  const privateBalances = !preferencesReady || preferences.privateBalances;
  const chooseMarket = (market: HomePreferences['market']) => {
    if (market === activeMarket) return;
    navigation?.remember();
    setActiveMarket(market);
    setDesktopTab("overview");
    setSectorTick(0);
    desktopScroll.current?.scrollTo({ top: 0 });
    setSearch('');
    setSearchFocused(false);
  };
  const marketOptions = useMemo(() => activeMarket === "global" ? stockOptions.filter(stock => isGlobalInstrumentKey(stock.instrumentKey)).sort(compareMarketInstruments) : [], [activeMarket, stockOptions]);
  const openGlobalPnl = onOpenGlobalPnl ?? (() => onOpenPnl("all"));
  const visibleAttention = attention.filter(item => !isHomeReminderHidden(preferences, item, now));
  const hiddenAttention = attention.filter(item => isHomeReminderHidden(preferences, item, now));
  const chooseSearch = (stock: HomeStockOption, chart = false) => {
    updatePreferences(rememberHomeSearch(preferences, stock.symbol));
    if (isMetalSpotSymbol(stock.symbol) && stock.instrumentKey === `TVC|${stock.symbol}`) setMetalSpot(stock.symbol);
    else if (chart || isGlobalInstrumentKey(stock.instrumentKey)) onOpenStock(stock.symbol); else { navigation?.remember(); setSearchFocused(false); setPreview(stock); }
  };
  const deferReminder = (item: HomeAttention, reviewed: boolean) => {
    updatePreferences(deferHomeReminder(preferences, item, reviewed, Date.now()));
    setPreferenceMessage(reviewed ? 'Reviewed on Home. It returns if details change. Alerts and positions are unchanged.' : 'Hidden on Home for 1 hour. Alerts and positions are unchanged.');
  };
  const restoreReminder = (id: string) => {
    const reminders = { ...preferences.reminders }; delete reminders[id];
    updatePreferences({ ...preferences, reminders });
  };
  const shelfRows = useMemo(() => searchShelfRows({ shelf, instruments: [...stockOptions, ...metalSpotSearchOptions], recent: recentSymbols, popular, query: search }), [popular, recentSymbols, search, shelf, stockOptions]);
  const openSearch = () => {
    if (searchFocused) return;
    navigation?.remember();
    setShelf(activeMarket === "india" ? "in" : activeMarket === "global" ? "crypto" : "all");
    setSearchFocused(true);
  };
  const closeSearch = () => {
    if (navigation?.back()) return;
    setSearchFocused(false); setSearch("");
  };
  const closePreview = () => { if (!navigation?.back()) setPreview(null); };
  useTransientBack(!navigation && activeMarket !== "all", () => chooseMarket("all"));
  useTransientBack(!navigation && searchFocused, closeSearch);
  useTransientBack(!navigation && preview !== null, closePreview);
  const inrPrice = new Intl.NumberFormat("en-IN", { maximumFractionDigits: 2, minimumFractionDigits: 2 });
  const boardKey = shelf === "crypto" || (shelf === "all" && activeMarket === "global") ? "crypto" : "in";
  const boardShelf: SearchShelfId = boardKey === "in" ? "in" : boardKey;
  const listMoney = (value: number) => {
    if (!(value > 0)) return "—";
    if (boardKey === "in") return inrPrice.format(value);
    const digits = value >= 1 ? 2 : 4;
    return value.toLocaleString("en-US", { minimumFractionDigits: digits, maximumFractionDigits: digits });
  };
  const searchLine = (line: { key: string; symbol: string; name: string; price: number; change: number|null; volume: number; stock: HomeStockOption | null }) => <button key={line.key} type="button" className="home-pair-row" aria-label={`Open ${line.symbol} chart`} onClick={() => { if (line.stock) chooseSearch(line.stock, true); else onOpenStock(line.symbol); }}>
    {line.stock?.assetType === "INDEX" ? <TrendingUp size={28} aria-hidden="true" /> : <StockLogo symbol={line.stock?.symbol ?? line.symbol} instrumentKey={line.stock?.instrumentKey} categories={line.stock?.categories} size={28} />}
    <span className="home-pair-name"><b>{line.symbol}</b><small>{line.name}</small><small className="home-pair-vol">{line.volume > 0 ? `Vol ${volumeLabel(line.volume)}` : "—"}</small></span>
    <span className="home-pair-quote"><strong>{listMoney(line.price)}</strong><em className={line.price > 0 && line.change!=null ? (line.change < 0 ? "down" : "up") : ""}>{line.price>0?quoteChangeText(line.change):"—"}</em></span>
  </button>;
  const quoteLine = (quote: BoardQuote, seen: Set<string>) => {
    const stock = matchShelfInstrument(stockOptions, boardShelf, quote.symbol);
    const symbol = stock?.symbol ?? quote.symbol;
    if (seen.has(symbol)) return null;
    seen.add(symbol);
    return { key: `${boardKey}:${symbol}`, symbol, name: stock?.name ?? quote.name, price: quote.price, change: quote.change, volume: quote.volume, stock };
  };
  const quoteKeys = preview?.instrumentKey ?? '';
  useEffect(() => {
    if (!quoteKeys) { setLoading(false); return; }
    setLoading(true);setPreviewFailed(false);
    return startVisiblePolling(async signal=>{
      try {
        const response=await fetch(`/api/upstox/quotes?keys=${encodeURIComponent(quoteKeys)}`,{signal,cache:'no-store'});
        const payload=await response.json();
        if(signal.aborted)return;
        if(!response.ok||!payload.ok)throw new Error('Quote unavailable');
        const quote=usableHomeQuote(payload.quotes?.[quoteKeys]);
        if(!quote)throw new Error('Quote unavailable');
        setQuotes(current=>({...current,[quoteKeys]:quote}));setPreviewFailed(false);
      } finally {if(!signal.aborted)setLoading(false);}
    },10_000,()=>{setLoading(false);setPreviewFailed(true);});
  }, [quoteKeys, retry]);
  const previewQuote = preview?.instrumentKey ? quotes[preview.instrumentKey] : null;
  const searchQuoteKeys = useMemo(() => {
    if (!searchFocused) return "";
    const rows = search.trim() ? shelfRows.matches.slice(0, 20) : shelf === "mcx" ? [...shelfRows.popular, ...shelfRows.recent] : shelfRows.recent.slice(0, 6);
    return [...new Set(rows.map(stock => stock.instrumentKey).filter((key): key is string => Boolean(key) && !isGlobalInstrumentKey(key)))].join(",");
  }, [search, searchFocused, shelfRows, shelf]);
  useEffect(() => {
    if(!searchQuoteKeys)return;
    const keys=searchQuoteKeys.split(',');
    return startVisiblePolling(async signal=>{
      const response=await fetch(`/api/upstox/quotes?keys=${keys.map(encodeURIComponent).join(',')}`,{signal,cache:'no-store'});
      const body=await response.json();
      if(signal.aborted||!response.ok||!body?.ok||!body.quotes)return;
      setListQuotes(current=>{
        const next={...current};
        for(const key of keys){
          const raw=body.quotes[key],quote=usableHomeQuote(raw);
          if(!quote)continue;
          const quoteAt=typeof raw.lastTradeAt==='string'?raw.lastTradeAt:'';
          if(Date.parse(current[key]?.quoteAt??'')>Date.parse(quoteAt||'1970-01-01'))continue;
          next[key]={price:quote.lastPrice,change:quote.changePercent,volume:Number.isFinite(raw.volume)&&raw.volume>0?raw.volume:0,quoteAt};
        }
        return next;
      });
    },15_000);
  },[searchQuoteKeys]);
  const priced = (stock: HomeStockOption) => {
    const live = stock.instrumentKey ? listQuotes[stock.instrumentKey] : undefined;
    return { price: live?.price || stock.price, change: live ? live.change : Number.isFinite(stock.changePercent)?stock.changePercent:null, volume: live?.volume ?? 0 };
  };
  const seen = new Set<string>();
  const commodityRows = rankCommodityRows(shelfRows.popular, stock => priced(stock).volume);
  const topCommodities = commodityRows.slice(0, 6);
  const topCommoditySymbols = new Set(topCommodities.map(stock => stock.symbol));
  const recentLines = shelfRows.recent.filter(stock => shelf !== "mcx" || !topCommoditySymbols.has(stock.symbol)).slice(0, 5).map(stock => {
    seen.add(stock.symbol);
    return { key: stock.symbol, symbol: stock.symbol, name: stock.name, stock, ...priced(stock) };
  });
  const board = boards?.[boardKey];
  const gainerLines = (shelf === "mcx" ? [] : board?.gainers ?? []).map(quote => quoteLine(quote, seen)).filter((line): line is NonNullable<typeof line> => !!line).slice(0, 5);
  const loserLines = (shelf === "mcx" ? [] : board?.losers ?? []).map(quote => quoteLine(quote, seen)).filter((line): line is NonNullable<typeof line> => !!line).slice(0, 5);

  return (
    <section className="home-workspace home-hub home-studio home-desk" data-market={activeMarket} data-desktop-visuals={desktop?"true":undefined} data-desktop-tab={activeMarket === 'india' ? desktopTab : 'overview'} aria-label="PaperTrade home">
      <div className="home-dashboard-scroll" ref={desktopScroll}>
        <header className="home-desk-header">
          <div className="home-desk-heading">
            {preferencesReady && <span className="home-desk-date">{homeDate.format(now)} · IST</span>}
            <div className="home-futures-heading"><h1>{activeMarket === 'all' ? 'Portfolio overview' : activeMarket === 'india' ? 'Indian markets' : 'Crypto'}</h1>
              {activeMarket !== "all" && onOpenFutures && <button type="button" onClick={() => onOpenFutures(activeMarket)}>Trade futures<ChevronRight size={14}/></button>}</div>
          </div>
          <div className="home-desk-markets" role="group" aria-label="Home markets">
            <button type="button" aria-pressed={activeMarket === 'all'} onClick={() => chooseMarket('all')}>
              <BriefcaseBusiness size={17} aria-hidden="true" /> All markets
            </button>
            <button type="button" aria-pressed={activeMarket === 'india'} onClick={() => chooseMarket('india')}>
              <Landmark size={17} aria-hidden="true" /> Indian markets
            </button>
            <button type="button" aria-pressed={activeMarket === 'global'} onClick={() => chooseMarket('global')}>
              <Bitcoin size={17} aria-hidden="true" /> Crypto
            </button>
          </div>
          <div className="home-desk-search">
            <div className="home-global-search" onKeyDown={event => { if (event.key === "Escape") closeSearch(); }}>
              <Search size={18} />
              <input value={search} onFocus={openSearch} onChange={(event) => { openSearch(); setSearch(event.target.value); }} placeholder={activeMarket === 'all' ? 'Search across markets…' : activeMarket === 'global' ? 'Search crypto…' : 'Search stocks, indices or MCX…'} aria-label={activeMarket === 'all' ? 'Search across markets' : activeMarket === 'global' ? 'Search crypto' : 'Search Indian markets'} autoComplete="off" />
              {search && !searchFocused && <button onClick={() => setSearch("")} aria-label="Clear search"><X size={15} /></button>}
              <button type="button" className="home-search-watchlists" onClick={onOpenWatchlist} aria-label="Open your watchlists"><Layers3 size={19} aria-hidden="true" /></button>
              {searchFocused && typeof document !== "undefined" && createPortal(
                <>
                  <button type="button" className="home-search-backdrop" aria-label="Close search" onClick={closeSearch} />
                  <div ref={sheetRef} className="home-search-sheet" role="dialog" aria-modal="true" aria-label="Search markets" onKeyDown={event => { if (event.key === "Escape") closeSearch(); }}>
                    <header>
                      <label className="home-search-field">
                        <Search size={18} />
                        <input ref={sheetInput} value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search name or symbol" aria-label="Search all markets" autoComplete="off" />
                        {search && <button type="button" onClick={() => setSearch("")} aria-label="Clear search"><X size={15} /></button>}
                      </label>
                      <button type="button" aria-label="Close search" onClick={closeSearch}><X size={20} /></button>
                    </header>
                    <div className="home-search-tabs" role="tablist" aria-label="Market">
                      {([["all", "All"], ["in", "IN"], ["mcx", "MCX"], ["crypto", "Crypto"]] as const).map(([id, label]) => <button type="button" key={id} role="tab" aria-selected={shelf === id} onClick={() => setShelf(id)}>{label}</button>)}
                    </div>
                    <div className="home-search-sheet-list">
                      {search.trim() ? shelfRows.matches.length ? shelfRows.matches.map(stock => searchLine({ key: stock.symbol, symbol: stock.symbol, name: stock.name, stock, ...priced(stock) })) : <div className="home-search-empty" role="status">No matching instruments.</div> : <>
                        {shelf === "mcx" && <><div className="home-search-group"><b>{commodityRows.some(stock => priced(stock).volume > 0) ? "Most active · Volume" : "Popular commodities"}</b></div>{topCommodities.map(stock => searchLine({ key: stock.symbol, symbol: stock.symbol, name: stock.name, stock, ...priced(stock) }))}</>}
                        {!!recentLines.length && <div className="home-search-group"><b>Recently opened</b>{onClearRecent && <button type="button" onClick={onClearRecent}>Clear</button>}</div>}
                        {recentLines.map(searchLine)}
                        {shelf === "mcx" && commodityRows.length > 6 && <><div className="home-search-group"><b>More commodities</b></div>{commodityRows.slice(6).filter(stock => !seen.has(stock.symbol)).map(stock => searchLine({ key: stock.symbol, symbol: stock.symbol, name: stock.name, stock, ...priced(stock) }))}</>}
                        {!!gainerLines.length && <div className="home-search-group"><b>Gainers</b></div>}
                        {gainerLines.map(searchLine)}
                        {!!loserLines.length && <div className="home-search-group"><b>Losers</b></div>}
                        {loserLines.map(searchLine)}
                        {!recentLines.length && !gainerLines.length && !loserLines.length && !(shelf === "mcx" && shelfRows.popular.length) && <div className="home-search-empty">{boards ? "Search this market by name or symbol." : "Loading market lists"}</div>}
                      </>}
                    </div>
                  </div>
                </>,
                document.querySelector(".terminal-shell") ?? document.body,
              )}
            </div>
          </div>
        </header>

        {activeMarket === "all" && (cards.portfolio
          ? <HomeActivity data={activity} balance={balance} globalAvailable={globalAvailable} globalError={globalWalletError}
              privateBalances={privateBalances} preferencesReady={preferencesReady} onPrivacy={() => updatePreferences({ ...preferences, privateBalances: !privateBalances })}
              onAddCash={onAddCash} onOpenPnl={() => onOpenPnl("all")} onOpenChart={onOpenTradeChart}/>
          : <nav className="home-activity-shortcuts" aria-label="Portfolio shortcuts"><button onClick={() => onOpenPnl("all")}>View P&amp;L</button><button onClick={onOpenWatchlist}>Watchlists</button></nav>)}

        {activeMarket === 'india' && <nav className="desktop-explore-tabs" role="tablist" aria-label="Market overview sections" onKeyDown={event => {
          const buttons = [...event.currentTarget.querySelectorAll<HTMLButtonElement>('[role="tab"]')];
          const current = buttons.indexOf(event.target as HTMLButtonElement);
          if (current < 0 || !['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(event.key)) return;
          event.preventDefault();
          const next = event.key === 'Home' ? 0 : event.key === 'End' ? buttons.length - 1 : (current + (event.key === 'ArrowRight' ? 1 : -1) + buttons.length) % buttons.length;
          chooseDesktopTab(desktopTabs[next].id); buttons[next].focus();
        }}>{desktopTabs.map(tab => <button key={tab.id} type="button" role="tab" aria-selected={desktopTab === tab.id} tabIndex={desktopTab === tab.id ? 0 : -1} onClick={() => chooseDesktopTab(tab.id)}>{tab.label}</button>)}</nav>}

        {activeMarket === 'india' && desktopTab === 'overview' && cards.market && <section className="home-section home-pulse-section home-pulse-first">
          <div className="home-indices-heading"><h2>Indian indices</h2></div>
          <div className="home-index-grid" aria-label="Indian market indices">
            {indices.map((index) => {
              const points = index.points;
              const change = index.changePercent;
              const known = points !== null && change !== null;
              const up = (change ?? 0) >= 0;
              return (
                <button type="button" key={index.symbol} className="home-index-card" data-symbol={index.symbol} data-live={index.live ? "true" : "false"} data-tone={known && change !== 0 ? (up ? "up" : "down") : "flat"} onClick={() => onOpenStock(index.symbol)} aria-label={`Open ${index.label} chart`}>
                  <span className="home-index-name">{index.symbol === 'BANKNIFTY' ? 'Bank Nifty' : index.symbol === 'SENSEX' ? 'Sensex' : 'Nifty 50'}<small>{index.symbol === 'SENSEX' ? 'BSE' : 'NSE'}</small></span>
                  <b>{index.price === null ? "—" : index.price.toLocaleString("en-IN", { maximumFractionDigits: 2 })}</b>
                  <small className={`home-index-change ${known && change !== 0 ? (up ? "positive" : "negative") : ""}`}>
                    <em>{known && change !== 0 && (up ? <ArrowUpRight size={13} aria-hidden="true"/> : <ArrowDownRight size={13} aria-hidden="true"/>)}{known ? `${up ? "+" : ""}${change.toFixed(2)}%` : "—"}</em>
                    {known ? <em>{`${points >= 0 ? "+" : ""}${points.toFixed(2)}`}</em> : null}
                  </small>
                  {desktop && <DesktopPriceLine label={index.label} referenceAt={index.asOf} instrumentKey={index.symbol==='SENSEX'?'BSE_INDEX|SENSEX':index.symbol==='BANKNIFTY'?'NSE_INDEX|Nifty Bank':'NSE_INDEX|Nifty 50'} reference={index.price!==null&&points!==null?index.price-points:undefined}/>}
                </button>
              );
            })}
          </div>
        </section>}

        {(activeMarket === 'global' || (activeMarket === 'india' && desktopTab === 'overview')) && <div className="home-main-grid home-main-grid-clean">
          {activeMarket === 'india' && cards.portfolio && <section className="home-section home-portfolio-card">
            <header><span><BriefcaseBusiness size={17} /><b>Your paper portfolio</b></span><div className="home-portfolio-actions"><button className="home-balance-toggle" disabled={!preferencesReady} aria-label={privateBalances?'Show balances on Home':'Hide balances on Home'} title="Privacy on Home only" aria-pressed={privateBalances} onClick={() => updatePreferences({...preferences,privateBalances:!privateBalances})}>{privateBalances?<Eye size={16}/>:<EyeOff size={16}/>}{privateBalances?'Show':'Hide'}</button><button onClick={() => onOpenPnl("india")}>View P&amp;L <ChevronRight size={14} /></button></div></header>
            <div className="home-portfolio-row" aria-label="Portfolio snapshot">
              <button className="home-today-pnl" onClick={onOpenPositions} aria-label="Today's profit and loss — open positions"><small>Today P&L</small><strong className={privateBalances||openChangeToday===null?"":todayPnl >= 0 ? "positive" : "negative"}>{privateBalances?'••••':openChangeToday===null?"—":`${todayPnl>=0?"+":""}${formatInr(todayPnl)}`}</strong></button>
              <div className="home-funds-used" title="Capital committed to open Indian positions"><small>Funds in use</small><b>{privateBalances ? "••••" : formatInr(indiaFundsInUse)}</b></div>
              <button onClick={onOpenHoldings} aria-label="Holdings"><small>Holdings</small><b>{holdingsCount}</b></button>
              <button onClick={onOpenPositions} aria-label="Open positions"><small>Open</small><b>{openPositionsCount}</b></button>
              <button onClick={onOpenTradeHistory} aria-label="Closed trades"><small>Closed</small><b>{closedTradesCount}</b></button>
            </div>
            {desktop && !privateBalances && <div className="desktop-portfolio-visuals"><DesktopPercentGauge label="Largest holding" value={holdingsCount>0&&Number.isFinite(riskSummary.exposure)?riskSummary.topConcentration:null} detail={holdingsCount>0?`${riskSummary.topSymbol} · ${riskSummary.label} concentration`:'—'} inverse/></div>}
          </section>}

          {activeMarket === 'global' && <section className="home-section home-portfolio-card home-global-account">
            <header><span><Bitcoin size={17}/><b>USD wallet performance</b></span><div className="home-portfolio-actions"><button className="home-balance-toggle" disabled={!preferencesReady} aria-label={privateBalances?'Show balances on Home':'Hide balances on Home'} aria-pressed={privateBalances} onClick={() => updatePreferences({...preferences,privateBalances:!privateBalances})}>{privateBalances?<Eye size={16}/>:<EyeOff size={16}/>}{privateBalances?'Show':'Hide'}</button><button onClick={openGlobalPnl}>View P&amp;L <ChevronRight size={14}/></button></div></header>
            <div className="home-portfolio-row" aria-label="USD wallet snapshot">
              <button className="home-today-pnl" onClick={openGlobalPnl} aria-label="USD wallet open profit and loss"><small>Open P&amp;L</small><strong className={!privateBalances && globalOpenPnl < 0 ? 'negative' : 'positive'}>{privateBalances ? '••••' : globalPnlComplete ? formatUsd(globalOpenPnl) : 'Awaiting quotes'}</strong></button>
              <div className="home-funds-used" title="Funds committed to global positions and pending orders"><small>Funds in use</small><b>{privateBalances ? '••••' : globalWallet !== null && globalAvailable !== null ? formatUsd(globalWallet-globalAvailable) : '—'}</b></div>
              <button onClick={openGlobalPnl}><small>Open</small><b>{globalPositions.length}</b></button>
              <button onClick={openGlobalPnl}><small>Pending</small><b>{globalOpenOrders}</b></button>
              <button onClick={openGlobalPnl}><small>Closed</small><b>{globalClosedCount}</b></button>
            </div>
            {globalWalletError && <p className="home-global-wallet-error" role="alert">Dollar wallet unavailable: {globalWalletError}</p>}
            {!!globalPositions.length && <details className="home-global-position-details"><summary>Open positions · {globalPositions.length}</summary><div className="home-global-positions">{globalPositions.slice(0,4).map((position,index)=><button key={`${position.symbol}:${index}`} onClick={()=>onOpenStock(position.symbol)}><span><b>{position.symbol}</b><small>{position.side} · view chart</small></span><ChevronRight size={17}/></button>)}</div></details>}
            {!globalPositions.length && <p className="home-global-empty">No open positions</p>}
          </section>}

          {desktop && activeMarket === 'india' && <EquityWatch onOpen={onOpenStock} focusIndex={sectorWatch} focusTick={sectorTick} />}
          {activeMarket === 'india' && onDesktopNavigate && <section className="desktop-home-tools home-section" aria-label="Research and tools"><header><b>Research & tools</b></header><div>
            <button onClick={() => onDesktopNavigate('fundamentals')}><Search size={17}/><span><b>Stock analysis</b></span><ChevronRight size={16}/></button>
          </div></section>}
        </div>}
        {activeMarket === "india" && desktopTab === "overview" && <div className="home-market-pair">
          <MarketMovers onOpen={onOpenStock} inline={desktop} />
          {!desktop && <EquityWatch onOpen={onOpenStock} focusIndex={sectorWatch} focusTick={sectorTick} />}
        </div>}

        {activeMarket === 'india' && desktopTab === 'breadth' && <div className="home-breadth-section">
          <IndiaPulse showGauges={false}/>
          <SectorHeat onOpen={onOpenStock} onWatch={id => { setSectorWatch(id); setSectorTick(tick => tick + 1); }} />
          <EquityWatch onOpen={onOpenStock} focusIndex={sectorWatch} focusTick={sectorTick} showCard={false}/>
        </div>}
        {activeMarket === 'india' && desktopTab === 'derivatives' && <div className="home-market-data has-derivatives">
          <HomeDerivatives onOpenStock={onOpenStock} onOpenInstrument={onOpenInstrument}/>
        </div>}
        {activeMarket === 'global' && <MarketDirectory market="global" instruments={marketOptions} onOpen={onOpenStock}/>}
        {activeMarket === 'all' && preferencesReady && !!attention.length && <section className="home-section home-attention"><header><span><AlertCircle size={17}/><b>Needs attention</b></span><small>{visibleAttention.length} to review</small></header><div>
          {visibleAttention.slice(0,3).map(item => <div className="home-attention-entry" key={item.id}><button className="home-attention-open" onClick={()=>onAttention?.(item)}><span className={item.tone==='warning'?'home-attention-warning':'home-attention-info'}>{item.tone==='warning'?<AlertCircle size={18}/>:<Bell size={18}/>}</span><span><b>{item.title}</b><small>{item.detail}</small></span><ChevronRight size={17}/></button><div className="home-reminder-actions"><button onClick={()=>deferReminder(item,true)}><CheckCircle2 size={14}/> Reviewed</button><button onClick={()=>deferReminder(item,false)}><Clock3 size={14}/> Remind in 1 hour</button></div></div>)}
          {!visibleAttention.length && <p className="home-reminder-note">No new reminders to review.</p>}
          {!!hiddenAttention.length && <><button className="home-hidden-toggle" aria-expanded={showHidden} onClick={()=>setShowHidden(!showHidden)}>{showHidden?'Hide':'Show'} reviewed / later ({hiddenAttention.length})</button>{showHidden && hiddenAttention.map(item => <div className="home-hidden-reminder" key={item.id}><span><b>{item.title}</b><small>{preferences.reminders[item.id].reviewed?'Reviewed · returns if details change':`Remind at ${new Date(preferences.reminders[item.id].until).toLocaleTimeString('en-IN',{hour:'2-digit',minute:'2-digit'})}`}</small></span><button onClick={()=>restoreReminder(item.id)}>Restore</button></div>)}</>}
        </div></section>}
        {preferenceMessage && <p className="home-preference-message" role="status">{preferenceMessage}<button aria-label="Dismiss preference message" onClick={()=>setPreferenceMessage('')}><X size={14}/></button></p>}
        {activeMarket === 'india' && desktopTab === 'flows' && <IndiaFlows />}
        {activeMarket === 'india' && desktopTab === 'flows' && <BulkDeals onOpen={onOpenStock} />}
      </div>

      {metalSpot && <MetalSpotDialog key={metalSpot} symbol={metalSpot} onClose={() => setMetalSpot(undefined)}/>}
      {preview && <div className="home-stock-preview-backdrop" role="presentation" onClick={closePreview}>
        <section className="home-stock-preview" role="dialog" aria-modal="true" aria-label={`${preview.symbol} stock preview`} onClick={(event) => event.stopPropagation()}>
          <header><StockLogo symbol={preview.symbol} /><div><b>{preview.symbol}</b><small>{preview.name} · NSE</small></div><button onClick={closePreview} aria-label="Close preview"><X size={18} /></button></header>
          <div className="home-stock-preview-price"><span><small>LAST AVAILABLE</small><strong>{previewQuote ? formatInr(previewQuote.lastPrice) : loading ? <CandleLoader compact label="Loading quote" /> : "Quote unavailable"}</strong></span><b className={(previewQuote?.changePercent ?? 0) < 0 ? "negative" : "positive"}>{quoteChangeText(previewQuote?.changePercent)}</b></div>
          {!loading && (!previewQuote||previewFailed) && <button onClick={() => setRetry((n) => n + 1)}>Retry quote</button>}
          <div className="home-stock-preview-tags">{preview.categories.length ? preview.categories.map((category) => <span key={category}>{category}</span>) : <span>ALL NSE</span>}</div>
          <div className="home-stock-preview-actions"><button onClick={onOpenWatchlist}><Layers3 size={16} /> Watchlists</button><button onClick={() => onOpenStock(preview.symbol)}><CandlestickChart size={16} /> Open chart <ArrowRight size={15} /></button></div>
        </section>
      </div>}
    </section>
  );
}
