"use client";
import { DesktopPriceLine, DesktopWatchlistFacts } from "./DesktopMarketVisuals";
import { useHeaderPanels } from "./useHeaderPanels";
import { useDesktopBrowser } from './useDesktopBrowser';
import { useDesktopChartBrowser } from './useDesktopChartBrowser';
import { ChartSymbolControls, ChartFavouriteButton } from './ChartSymbolControls';
import { researchExecutionError, type ResearchOrderDraft } from "@/lib/stock-discovery";
import dynamic from "next/dynamic";
const FundamentalWorkspace = dynamic(() => import("./FundamentalWorkspace").then(module => module.FundamentalWorkspace));
import { holdingPerformance } from "@/lib/holding-performance";
import { CandleLoader } from "./CandleLoader";
import { useExchangeSessions } from "./useNseSession";
import { TradeExecutionSummary } from "./TradeExecutionSummary";
import { TradeReviewDialog } from "./TradeReviewDialog";
import { StockLogo, StockLogoProvider } from "@/components/StockLogo";
import { TradeDeleteDialog } from "@/components/TradeDeleteDialog";
import { LongPressTradeRow } from "@/components/LongPressTradeRow";
import { TRANSIENT_BACK_EVENT, hasTransientBackLayer, useTransientBack } from "@/components/useTransientBack";
import { resumeAfterClosedLayer } from "@/lib/back-layers";
import { WORKSPACE_SCROLL_RESTORED, WorkspaceNavigation, type WorkspaceFields } from "./WorkspaceNavigation";
import { useNavigationHistory } from "@/components/useNavigationHistory";
import { prepareClosedTradeDeletion } from "@/lib/closed-trade-deletion";
import { readChartTimeframe, saveChartTimeframe } from "@/lib/chart-timeframe-preference";
import { ChartHistoryControls } from "./ChartHistoryControls";
import { candlesEqual, type ChartHistoryRequest } from "@/lib/chart-history";
import { ModernSelect } from "./ModernSelect";
import { startVisiblePolling } from "@/lib/visible-polling";

import {
  Activity, CalendarDays, Clock3, ChartNoAxesColumnIncreasing, ChartNoAxesCombined, BookOpenCheck, BriefcaseBusiness, Cable, CandlestickChart, Check, CheckCircle2, ChevronDown, ChevronRight, ArrowLeft, Cloud, Home, StepBack,
  Download, LineChart, LockKeyhole, Link2, Minus, Moon, Plus, ShieldCheck, Smartphone, Sun,
  LogOut, Mail, MessageCircle, Search, Send, Star, Target, Trash2, UserRound,
  TrendingDown, Bookmark, Percent, Trophy, WalletCards, X, Pencil,
} from "lucide-react";
import { Activity as RetainedView, Fragment, useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore, type CSSProperties, type PointerEvent as ReactPointerEvent } from "react";
import Image from "next/image";
import Link from "next/link";
import { App as CapacitorApp } from "@capacitor/app";
import { Capacitor } from "@capacitor/core";
import { MarketChart, type ChartAction, type ChartActionRequest, type ChartIndicators, type ChartTradeMarker, type DrawingTool, type FeedStatus } from "@/components/MarketChart";
import { DrawingToolLibrary } from "@/components/DrawingToolLibrary";
import { ChartDrawingToolbar } from "@/components/ChartDrawingToolbar";
import { ChartFunctionMenu } from "@/components/ChartFunctionMenu";
import { ChartStyleMenu } from "@/components/ChartStyleMenu";
import { CompareSymbolPicker } from "@/components/CompareSymbolPicker";
import { CHART_TIMEFRAMES, ChartTimeframeMenu, CompactSelectorButton, WatchlistSelector } from "@/components/CompactSelectors";
import { reconcileWatchlistOrder } from "@/lib/watchlist-order";
import type { TradingGroup } from "@/lib/trading-universes";
import { TradingWatchlist } from "@/components/TradingWatchlist";
import { TRADING_WATCHLIST_ID } from "@/lib/psbb-watchlist";
import { MarketsWorkspace, type ScannerGroup } from "@/components/MarketsWorkspace";
import { MarketSectionTabs } from "@/components/MarketSectionTabs";
import { WatchlistTabs } from "@/components/WatchlistTabs";
import { PushNotificationBridge } from "./PushNotificationBridge";
import { SessionOpenAlerts } from "./SessionOpenAlerts";
import { PaperTradeToneListener } from "./PaperTradeToneListener";
import { VolumeShockerAlerts } from "./VolumeShockerAlerts";
import { selectVolumeShockerWatch } from "@/lib/volume-shocker-alerts";
import { readNotificationPreferences } from "@/lib/notification-preferences";
import { playPaperTradeTone } from "@/lib/papertrade-tone";
import { NotificationCenter } from "@/components/NotificationCenter";
import { homeOpenChange, positionAttention, type HomeAlertSnapshot, type HomeAlertRequest, type HomeAttention } from '@/lib/home-attention';
import { homePreferenceKey } from '@/lib/home-preferences';
import { isGlobalPnlTrade, pnlHistoryReady, pnlReportingTrades, type OpenPnlMark } from "@/lib/pnl-reporting";
import { DEFAULT_PNL_SCOPE } from '@/lib/pnl-analytics';
import { HomeWorkspace } from "@/components/HomeWorkspace";
import type { HomeTradeChart } from "@/components/HomeActivity";
import { isGlobalReferenceKey } from '@/lib/global-reference';
import { comparisonRequest } from '@/lib/chart-compare';
import { GLOBAL_CHART_INSTRUMENTS, deltaOptionSymbolFromInstrumentKey, deltaSymbolFromInstrumentKey, deltaTradeInstrument, isGlobalInstrumentKey, type PerpQuote, type PerpSymbol } from '@/lib/global-markets';
import { GlobalOptionTicket } from './GlobalOptionTicket';
import { OptionDeskContext, type BuilderContext, type BasketOrder } from "./OptionDeskContext";
import { StrategyDialog } from "./OptionStrategyButton";
import { BINANCE_SILVER_ROOT } from "@/lib/spread-chain-client";
import { FuturesTradeDialog } from "./FuturesTradeDialog";
import { compareFutures, futuresRootKey, isListedFuture, type FuturesScope } from "@/lib/listed-futures";
import { ChainOrderDialog } from "./ChainOrderDialog";
import { fillDeltaBasket, fillIndianBasket, type DeltaBasketSnapshot, type IndianBook } from "@/lib/option-basket-orders";
import { optionPnl, freshOptionQuote, moveOptionChartLevel, closeOption } from '@/lib/global-option-orders';
import { positionPnl, freshPerpQuote, closePerp } from '@/lib/global-markets';
import { globalChartLevels, moveGlobalChartLevel } from '@/lib/global-chart-risk';
import { compareMarketInstruments, isSupportedMarketInstrument } from '@/lib/market-directory';
import { triggerValue } from '@/lib/global-order-engine';
import { formatUsd } from '@/lib/global-order-engine';
import { availablePerpCash } from '@/lib/global-markets';
import { addPaperCash } from '@/lib/paper-wallets';
import { useGlobalTrading } from './useGlobalTrading';
import { GlobalOrderTicket, type GlobalTicketTab } from './GlobalOrderTicket';
import { PriceActions } from "@/components/PriceActions";
import { PnlAnalytics, type PnlTab } from "@/components/PnlAnalytics";
import { PNL_SCOPE_KEY, readPnlScope, writePreference } from "@/lib/interface-preferences";
import { filterPnlTrades, pnlBounds, pnlDay, pnlOutcome, pnlSessions, summarisePnl, type PnlScope } from "@/lib/pnl-analytics";
import { globalClosedTrades, deleteGlobalPnlTrades } from "@/lib/global-pnl";
import { priceTaskError, type PriceRequest, type PriceTask } from "@/lib/price-actions";
import { OptionChainSheet } from "@/components/OptionChainSheet";
import { AppDialog } from "@/components/AppDialog";
import { DeltaOptionList } from "@/components/DeltaOptionList";
import { deltaChartOptionRoot, deltaOptionDirectory } from "@/lib/delta-option-list";
import { FnoChartWorkspace } from "@/components/FnoChartWorkspace";
import { FnoListsWorkspace } from "@/components/FnoListsWorkspace";
import { futureToInstrument, optionToInstrument, underlyingToInstrument, type FnoUnderlying } from "@/lib/fno";
import { defaultOptionSide, loadOptionChain, loadOptionExpiries, nearestAtmRow } from "@/lib/fno-client";
import { formatInr, formatSignedMarketMove, instruments, mergeInstrumentUniverse, type Candle, type Instrument } from "@/lib/market";
import { getNseMarketStatus, nseSquareOffMinute, type NseSession } from "@/lib/market-hours";
import { futuresExchange, isMcx, instrumentTradingSession } from "@/lib/mcx";
import { currencyLotLabel, currencyPrecision, isCurrencyFuture, isContractPricedFuture, sessionExchange } from "@/lib/indian-futures";
import {
  calculatePosition,
  getDeliveryHoldingQuantity,
  futureFillCashDelta,
  getProtectionExecutionPrice,
  getProtectionTrigger,
  paperOrderCapitalValue,
  readPaperOrders,
  readPaperProtections,
  repairRatnaveerSimulationTrade,
  writePaperOrders,
  writePaperProtections,
  validateDeliverySell,
  type PaperOrder,
  type PaperProtection,
} from "@/lib/paper-trading";
import { buildClosedTrades, getOrderCharges, type ClosedTradeOutcome } from "@/lib/trade-analytics";
import { calculateUpstoxTradingCharges } from "@/lib/trading-charges";
import { applyQuoteTick, isNormalizedQuoteFresh, mergeNormalizedQuote, type NormalizedQuote } from "@/lib/upstox";
import { openUpstoxLiveFeed } from "@/lib/upstox-live-feed";
import { exponentialBackoffMs } from "@/lib/reconnect-backoff";
import { useAuth } from "@/components/AuthProvider";
import { BrandMark } from "@/components/BrandMark";
import { usePersistentChartIndicators } from "@/lib/chart-indicator-preferences";
import { useChartPreference } from "@/lib/chart-view-preferences";
import { useToastNotice } from "./useToastNotice";
import { getNativeTradeAlert, type NativeTriggeredPriceAlert } from "@/lib/native-alert";
import { addPaperTradeNotification } from "@/lib/notification-center";
import { RiskSizingPlan } from "@/components/RiskSizingPlan";
import { BarReplayDialog, ChartReplayBar, useReplayController } from "@/components/BarReplay";
import {
  calculateRiskBasedQuantity,
} from "@/lib/trading-coach";

const watchlistTabs = ["NIFTY 50", "BANK NIFTY", "NIFTY 500", "ALL NSE"] as const;
const periods: readonly string[] = CHART_TIMEFRAMES;
const subscribeToNativePlatform = () => () => {};
const getAndroidPlatformSnapshot = () => Capacitor.getPlatform() === "android";
const getServerAndroidPlatformSnapshot = () => false;
const CUSTOM_WATCHLIST_STORAGE_KEY = "papertrade-custom-watchlists";
const LAST_CHART_STORAGE_KEY = "papertrade-last-chart";
const LAST_CASH_CHART_STORAGE_KEY = "papertrade-last-cash-chart";
const UI_PREFERENCES_STORAGE_KEY = "papertrade-ui-preferences-v2";
const HOME_EXPERIENCE_VERSION = 1;
const RATNAVEER_REPAIR_STORAGE_KEY = "papertrade-repair-ratnaveer-demo-v1";
const UPSTOX_AUTO_SQUARE_OFF_HOUR = 15;
const UPSTOX_AUTO_SQUARE_OFF_MINUTE = 0;
const UPSTOX_AUTO_SQUARE_OFF_MINUTES = UPSTOX_AUTO_SQUARE_OFF_HOUR * 60 + UPSTOX_AUTO_SQUARE_OFF_MINUTE;
const UPSTOX_AUTO_SQUARE_OFF_POLICY = "UPSTOX_15_00_2026_02";
const LIVE_INDEX_TICKERS = [
  { label: "NIFTY 50", symbol: "NIFTY", name: "Nifty 50", instrumentKey: "NSE_INDEX|Nifty 50" },
  { label: "BANK NIFTY", symbol: "BANKNIFTY", name: "Nifty Bank", instrumentKey: "NSE_INDEX|Nifty Bank" },
  { label: "SENSEX", symbol: "SENSEX", name: "BSE Sensex", instrumentKey: "BSE_INDEX|SENSEX" },
] as const;
const SEARCHABLE_INDEX_TICKERS = [
  ...LIVE_INDEX_TICKERS,
  { label: "NIFTY NEXT 50", symbol: "NIFTYNXT50", name: "Nifty Next 50", instrumentKey: "NSE_INDEX|Nifty Next 50" },
  { label: "NIFTY 100", symbol: "NIFTY100", name: "Nifty 100", instrumentKey: "NSE_INDEX|Nifty 100" },
  { label: "NIFTY 200", symbol: "NIFTY200", name: "Nifty 200", instrumentKey: "NSE_INDEX|Nifty 200" },
  { label: "NIFTY 500", symbol: "NIFTY500", name: "Nifty 500", instrumentKey: "NSE_INDEX|Nifty 500" },
  { label: "FIN NIFTY", symbol: "FINNIFTY", name: "Nifty Fin Service", instrumentKey: "NSE_INDEX|Nifty Fin Service" },
  { label: "MIDCAP NIFTY", symbol: "MIDCPNIFTY", name: "Nifty Midcap Select", instrumentKey: "NSE_INDEX|NIFTY MID SELECT" },
  { label: "NIFTY IT", symbol: "NIFTYIT", name: "Nifty IT", instrumentKey: "NSE_INDEX|Nifty IT" },
  { label: "NIFTY AUTO", symbol: "NIFTYAUTO", name: "Nifty Auto", instrumentKey: "NSE_INDEX|Nifty Auto" },
  { label: "NIFTY FMCG", symbol: "NIFTYFMCG", name: "Nifty FMCG", instrumentKey: "NSE_INDEX|Nifty FMCG" },
  { label: "NIFTY METAL", symbol: "NIFTYMETAL", name: "Nifty Metal", instrumentKey: "NSE_INDEX|Nifty Metal" },
  { label: "NIFTY PHARMA", symbol: "NIFTYPHARMA", name: "Nifty Pharma", instrumentKey: "NSE_INDEX|Nifty Pharma" },
  { label: "NIFTY REALTY", symbol: "NIFTYREALTY", name: "Nifty Realty", instrumentKey: "NSE_INDEX|Nifty Realty" },
  { label: "NIFTY PSU BANK", symbol: "NIFTYPSUBANK", name: "Nifty PSU Bank", instrumentKey: "NSE_INDEX|Nifty PSU Bank" },
  { label: "NIFTY PRIVATE BANK", symbol: "NIFTYPVTBANK", name: "Nifty Private Bank", instrumentKey: "NSE_INDEX|Nifty Private Bank" },
] as const;
const DEFAULT_RISK_AMOUNT = 2_000;
function prepareProtectionAlerts() {
  if (typeof window === "undefined") return;
  if (Capacitor.getPlatform() === "android") {
    void getNativeTradeAlert().requestPermission().catch(() => undefined);
    return;
  }
  if ("Notification" in window && Notification.permission === "default") {
    void Notification.requestPermission().catch(() => undefined);
  }
}

function showProtectionAlert(order: PaperOrder, nativeAlreadyNotified = false) {
  if (typeof window === "undefined") return;
  const reason = `${order.exitReason === "TARGET" ? "🎯" : "🛡️"} ${order.symbol}: ${order.exitReason === "TARGET" ? "target reached" : "stop-loss reached"}`;
  const body = `Paper position closed: ${order.quantity} unit${order.quantity === 1 ? "" : "s"} at ${formatInr(order.price)}. ${order.exitReason === "TARGET" ? "Time to review what worked 🙂" : "Your planned exit was followed. Open P&L to review the trade."}`;
  addPaperTradeNotification({ id: `trade-${order.id}`, kind: "trade", title: reason, body, symbol: order.symbol, instrumentKey: order.instrumentKey });
  const preferences = readNotificationPreferences();
  if (!preferences.trades || preferences.pausedUntil > Date.now() || nativeAlreadyNotified || document.visibilityState === "visible") {
    if (document.visibilityState === "visible" && preferences.trades && preferences.pausedUntil <= Date.now() && !nativeAlreadyNotified) void playPaperTradeTone();
    return;
  }
  if (Capacitor.getPlatform() === "android" && !nativeAlreadyNotified) {
    void getNativeTradeAlert().show({ title: reason, body, kind: "trade", notificationId: `trade-${order.id}`, url: "/?screen=pnl" }).catch(() => undefined);
  } else if ("Notification" in window && Notification.permission === "granted") {
    const hour = Number(new Intl.DateTimeFormat("en-GB", { timeZone: "Asia/Kolkata", hour: "2-digit", hourCycle: "h23" }).format(new Date()));
    new Notification(reason, { body: preferences.hideAmounts ? "Your paper-trade exit is ready to review. Tap to open P&L." : body, icon: "/papertrade-icon-192.png?v=1.22", tag: `papertrade-${order.id}`, silent: hour >= 21 || hour < 8 });
  }
}


type CustomWatchlist = {
  id: string;
  name: string;
  symbols: string[];
};

type NavigationSection = "home" | "trade" | "fno" | "watchlist" | "holdings" | "orders" | "markets" | "pnl" | "fundamentals";
type HomeCardId = "market" | "recent" | "portfolio";
type HomeCardPreferences = Record<HomeCardId, boolean>;
type UiDensity = "comfortable" | "compact";
type PnlHistoryFilter = ClosedTradeOutcome | "breakeven";
const DEFAULT_HOME_CARDS: HomeCardPreferences = { market: true, recent: true, portfolio: true };

const scrollPanels = [
  ".home-dashboard-scroll", ".home-search-sheet-list", ".home-side-sheet", ".watchlist-panel",
  ".trading-watchlist", ".instrument-list", ".market-discovery-panel", ".market-discovery-list",
  ".fundamental-workspace", ".fa-table-scroll", ".pnl-modal", ".pnl-trade-list", ".positions-list",
  ".holdings-modal", ".orders-modal", ".option-sheet-list", ".chain-grid-scroll", ".futures-contracts",
] as const;
const scrollSelector = scrollPanels.join(",");

type FnoWorkspaceSnapshot = {
  option: Instrument;
  spot: Instrument;
  underlying: FnoUnderlying | null;
  future: Instrument | null;
  topMode: "SPOT" | "FUTURE";
  timeframe: string;
};

function derivativeInstrumentFromOrder(order: PaperOrder): Instrument | null {
  if (!order.instrumentKey || (order.assetType !== "OPTION" && order.assetType !== "FUTURE")) return null;
  return {
    symbol: order.symbol,
    name: order.instrumentName || order.symbol,
    exchange: futuresExchange(order),
    price: order.price,
    change: 0,
    instrumentKey: order.instrumentKey,
    categories: [],
    assetType: order.assetType,
    optionType: order.optionType,
    strikePrice: order.strikePrice,
    expiry: order.expiry,
    lotSize: order.lotSize,
    underlyingKey: order.underlyingKey,
    underlyingSymbol: order.underlyingSymbol,
  };
}

function instrumentFromPaperOrder(order: PaperOrder, universe: Instrument[]): Instrument {
  return universe.find((item) => order.instrumentKey ? item.instrumentKey === order.instrumentKey : item.symbol === order.symbol) ?? {
    symbol: order.symbol,
    name: order.instrumentName || order.symbol,
    exchange: futuresExchange(order),
    price: order.price,
    change: 0,
    instrumentKey: order.instrumentKey || order.symbol,
    categories: [],
    assetType: order.assetType ?? "EQUITY",
    optionType: order.optionType,
    strikePrice: order.strikePrice,
    expiry: order.expiry,
    lotSize: order.lotSize,
    underlyingKey: order.underlyingKey,
    underlyingSymbol: order.underlyingSymbol,
  };
}

function calculateInstrumentCharges(instrument: Pick<Instrument, "assetType"> & Partial<Pick<Instrument, "instrumentKey" | "underlyingSymbol">>, input: { side: "BUY" | "SELL"; product: "INTRADAY" | "DELIVERY"; quantity: number; price: number }) {
  return calculateUpstoxTradingCharges(instrument.assetType, input, instrument.instrumentKey, instrument.underlyingSymbol);
}

function getPaperOrderTimestamp(order: PaperOrder) {
  const idTimestamp = Number(order.id);
  return order.createdAt ?? (Number.isFinite(idTimestamp) && idTimestamp > 1_000_000_000_000 ? idTimestamp : 0);
}

function orderTradeMarker(order: PaperOrder, role: "ENTRY" | "EXIT"): ChartTradeMarker {
  return {
    id: `${order.id}-${role}`,
    time: getPaperOrderTimestamp(order),
    price: order.price,
    side: order.side,
    role,
    quantity: order.quantity,
  };
}

function paperOrderStatusLabel(order: PaperOrder) {
  if (order.exitReason === "TARGET") return "Target hit";
  if (order.exitReason === "STOP_LOSS") return "SL hit";
  if (order.exitReason === "EXPIRY") return "Paper expiry";
  if (order.autoSquareOff || order.exitReason === "AUTO_SQUARE_OFF") return "Auto exit";
  return "Complete";
}

function indiaDateKey(value: Date | number) {
  const date = typeof value === "number" ? new Date(value) : value;
  const parts = new Intl.DateTimeFormat("en", {
    timeZone: "Asia/Kolkata",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(date);
  const record = Object.fromEntries(parts.map((part) => [part.type, part.value]));
  return `${record.year}-${record.month}-${record.day}`;
}

function squareOffTimestamp(sessionDate: string, minute = UPSTOX_AUTO_SQUARE_OFF_MINUTES) {
  return Date.parse(`${sessionDate}T00:00:00+05:30`) + minute * 60_000;
}

function squareOffTimeLabel(timestamp: number) {
  return new Date(timestamp).toLocaleTimeString("en-IN", {
    timeZone: "Asia/Kolkata",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
  });
}

async function fetchSquareOffPrice(instrumentKey: string, sessionDate: string, minute = UPSTOX_AUTO_SQUARE_OFF_MINUTES) {
  const response = await fetch(`/api/upstox/candles?instrumentKey=${encodeURIComponent(instrumentKey)}&timeframe=1m&scope=combined`, { cache: "no-store" });
  const payload = await response.json() as { ok?: boolean; candles?: Candle[] };
  if (!response.ok || !payload.ok || !payload.candles?.length) return undefined;
  const sessionStart = Date.parse(`${sessionDate}T00:00:00+05:30`) / 1_000;
  const squareOffEnd = squareOffTimestamp(sessionDate, minute) / 1_000 + 59;
  const candle = payload.candles
    .filter((item) => Number(item.time) >= sessionStart && Number(item.time) <= squareOffEnd)
    .sort((a, b) => Number(a.time) - Number(b.time))
    .at(-1);
  return candle && Number.isFinite(candle.close) && candle.close > 0 ? candle.close : undefined;
}

function instrumentVenueLabel(instrument: Pick<Instrument, "exchange" | "instrumentKey">) {
  if (instrument.instrumentKey.startsWith("DELTA|")) return "DELTA";
  if (isGlobalReferenceKey(instrument.instrumentKey)) return "USD";
  if (instrument.instrumentKey.startsWith("TVC|")) return "GLOBAL";
  return instrument.exchange;
}

function quoteFromPerp(symbol: PerpSymbol, quote: PerpQuote): NormalizedQuote {
  const previousClose = quote.change > -100 ? quote.last / (1 + quote.change / 100) : quote.last;
  const updatedAt = new Date(quote.at).toISOString();
  return {
    instrumentKey: `DELTA|${symbol}`,
    symbol,
    lastPrice: quote.last,
    netChange: quote.last - previousClose,
    changePercent: quote.change,
    open: previousClose,
    high: Math.max(previousClose, quote.last),
    low: Math.min(previousClose, quote.last),
    previousClose,
    lastTradeAt: updatedAt,
    updatedAt,
  };
}
function Brand({ onClick }: { onClick: () => void }) {
  return (
    <button className="brand" onClick={onClick} aria-label="Open PaperTrade home">
      <span className="brand-mark"><BrandMark size={34} /></span>
      <span>PaperTrade <b>IN</b></span>
    </button>
  );
}

function ApiSettings({ onClose }: { onClose: () => void }) {
  const [broker, setBroker] = useState("Upstox");
  const [configured, setConfigured] = useState<boolean | null>(null);

  useEffect(() => {
    const controller = new AbortController();
    fetch("/api/upstox/status", { cache: "no-store", signal: controller.signal })
      .then((response) => response.json())
      .then((payload: { configured?: boolean }) => setConfigured(Boolean(payload.configured)))
      .catch(() => {
        if (!controller.signal.aborted) setConfigured(false);
      });
    return () => controller.abort();
  }, []);

  return (
    <div className="modal-backdrop" role="presentation" onMouseDown={onClose}>
      <section className="modal" role="dialog" aria-modal="true" aria-labelledby="api-title" onMouseDown={(event) => event.stopPropagation()}>
        <div className="modal-head">
          <div><span className="eyebrow">Market data connection</span><h2 id="api-title">Broker API settings</h2></div>
          <button className="icon-button" onClick={onClose} aria-label="Close settings"><X size={20} /></button>
        </div>
        <div className="security-note"><LockKeyhole size={17} /> Broker tokens are read only by secure server routes. They are never sent to the browser.</div>
        <div className="connection-settings">
          <label>Broker
            <ModernSelect hideLabel label="Broker" value={broker} choices={["Upstox","Dhan","Zerodha Kite","Angel One","Fyers"].map(value=>({value,label:value}))} onChange={setBroker}/>
          </label>
          {broker === "Upstox" ? (
            <div className={`connection-state ${configured ? "connected" : configured === false ? "missing" : "checking"}`}>
              <span />
              <div>
                <b>{configured === null ? "Checking Vercel…" : configured ? "Upstox token configured" : "Upstox token not found"}</b>
                <small>
                  {configured
                    ? "Charts and quotes will use authenticated Upstox market data when available."
                    : "Add UPSTOX_ACCESS_TOKEN in Vercel Production environment variables, then redeploy."}
                </small>
              </div>
            </div>
          ) : (
            <p className="field-help">This broker adapter is not implemented yet. Upstox is the active market-data provider.</p>
          )}
          <p className="field-help">Paper orders remain local simulations and never reach Upstox or an exchange.</p>
          <button className="primary-button" type="button" onClick={onClose}>Done</button>
        </div>
      </section>
    </div>
  );
}

export function TradingDashboard({ initialOptionBuilder }: { initialOptionBuilder?: BuilderContext } = {}) {
  const [entryBuilder, setEntryBuilder] = useState(initialOptionBuilder);
  const [chainOrder, setChainOrder] = useState<BasketOrder | null>(null);
  const desktopBrowser = useDesktopBrowser();
  const desktopChartBrowser = useDesktopChartBrowser();
  const { configured: authConfigured, user, syncStatus, signOut, deleteAccount } = useAuth();
  const placingBasket = useRef(false);
  const walletOwner = user?.id ?? "guest";
  const activeWalletOwner = useRef(walletOwner);
  useEffect(() => { activeWalletOwner.current = walletOwner; }, [walletOwner]);
  const userPreferenceKey = `${UI_PREFERENCES_STORAGE_KEY}:${user?.id ?? "guest"}`;
  const [selected, setSelected] = useState<Instrument>(instruments[0]);
  const [fundamentalsOpen, setFundamentalsOpen] = useState(false);
  const [analysisVisited, setAnalysisVisited] = useState(false);
  const globalTrading = useGlobalTrading(user?.id ?? "guest", deltaSymbolFromInstrumentKey(selected.instrumentKey), deltaOptionSymbolFromInstrumentKey(selected.instrumentKey));
  const [globalTicketTab, setGlobalTicketTab] = useState<GlobalTicketTab>("Order");
  const [stockUniverse, setStockUniverse] = useState<Instrument[]>(instruments);
  const [commodityInstruments, setCommodityInstruments] = useState<Instrument[]>([]);
  const [globalInstruments, setGlobalInstruments] = useState<Instrument[]>(GLOBAL_CHART_INSTRUMENTS);
  const [derivativeInstruments, setDerivativeInstruments] = useState<Instrument[]>([]);
  const [spotInstrument, setSpotInstrument] = useState<Instrument | null>(null);
  const [fnoUnderlying, setFnoUnderlying] = useState<FnoUnderlying | null>(null);
  const [fnoUnderlyings, setFnoUnderlyings] = useState<FnoUnderlying[]>([]);
  const [segmentFutures, setSegmentFutures] = useState<Instrument[]>([]);
  const [fnoFutureInstrument, setFnoFutureInstrument] = useState<Instrument | null>(null);
  const [fnoTopMode, setFnoTopMode] = useState<"SPOT" | "FUTURE">("SPOT");
  const [fnoSwitchingOption, setFnoSwitchingOption] = useState(false);
  const [watchlistLoading, setWatchlistLoading] = useState(true);
  const [watchlistLimit, setWatchlistLimit] = useState(60);
  const [watchlist, setWatchlist] = useState<string>("NIFTY 50");
  const [watchlistOrder, setWatchlistOrder] = useState<string[]>([]);
  const [customWatchlists, setCustomWatchlists] = useState<CustomWatchlist[]>([]);
  const [watchlistPickerOpen, setWatchlistPickerOpen] = useState(false);
  const watchlistPickerWasOpen = useRef(false);
  useEffect(() => {
    if (watchlistPickerOpen) { watchlistPickerWasOpen.current = true; return; }
    if (!watchlistPickerWasOpen.current) return;
    watchlistPickerWasOpen.current = false;
    // Mobile keyboards restore the viewport asynchronously after closing a list.
    // Re-measure the chart after layout and keyboard transitions have settled.
    const timers = [0, 200, 450].map(delay => window.setTimeout(() => window.dispatchEvent(new Event("resize")), delay));
    document.querySelector<HTMLButtonElement>(".chart-floating-favourite")?.focus({ preventScroll: true });
    return () => timers.forEach(timer => window.clearTimeout(timer));
  }, [watchlistPickerOpen]);
  const [watchlistTarget, setWatchlistTarget] = useState<Instrument | null>(null);
  const [newWatchlistName, setNewWatchlistName] = useState("");
  const [search, setSearch] = useState("");
  const [timeframe, setTimeframe] = useState("5m");
  const [chartHistory, setChartHistory] = useState<ChartHistoryRequest>();
  const pendingTradingHistory = useRef<ChartHistoryRequest | undefined>(undefined);
  useEffect(() => {
    setChartHistory(pendingTradingHistory.current);
    pendingTradingHistory.current = undefined;
  }, [selected.instrumentKey]);
  const [chartPreferencesReady, setChartPreferencesReady] = useState(false);
  const chooseTimeframe = (period: string) => {
    if (!periods.includes(period)) return;
    setChartHistory(current => current?.years ? undefined : current);
    saveChartTimeframe(localStorage, user?.id ?? "guest", period);
    setTimeframe(period);
  };
  const pnlReviewTimeframe = timeframe;
  const [activeTool, setActiveTool] = useState<DrawingTool>("cursor");
  const [showDrawingLibrary, setShowDrawingLibrary] = useState(false);
  const [showChartFunctions, setShowChartFunctions] = useState(false);
  const [showTimeframeMenu, setShowTimeframeMenu] = useState(false);
  const [showChartStyleMenu, setShowChartStyleMenu] = useState(false);
  const [showComparePicker, setShowComparePicker] = useState(false);
  const [showWatchlistSelector, setShowWatchlistSelector] = useState(false);
  const [chartAction, setChartAction] = useState<ChartActionRequest>();
  const [drawingsLocked, setDrawingsLocked] = useState(false);
  const [undoSignal, setUndoSignal] = useState(0);
  const [redoSignal, setRedoSignal] = useState(0);
  const [toolSignal, setToolSignal] = useState(0);
  const [magnet, setMagnet] = useChartPreference("magnet");
  const [hiddenDrawings, setHiddenDrawings] = useChartPreference("hidden");
  const [chartStyle] = useChartPreference("chartStyle");
  const [comparedSymbols] = useChartPreference("comparedSymbols");
  const [priceActionsHost, setPriceActionsHost] = useState<HTMLDivElement | null>(null);
  const [chartIndicatorHost, setChartIndicatorHost] = useState<HTMLDivElement | null>(null);
  const [homeAlerts,setHomeAlerts]=useState<HomeAlertSnapshot>({ownerId:"",items:[]});
  const [homeAlertRequest,setHomeAlertRequest]=useState<HomeAlertRequest|null>(null);
  const [priceTasks, setPriceTasks] = useState<PriceTask[]>([]);
  const [fnoPriceActionsHost, setFnoPriceActionsHost] = useState<HTMLDivElement | null>(null);
  const [clearSignal, setClearSignal] = useState(0);
  const [side, setSide] = useState<"BUY" | "SELL">("BUY");
  const [theme, setTheme] = useState<"light" | "neon">("light");
  const isAndroidApp = useSyncExternalStore(subscribeToNativePlatform, getAndroidPlatformSnapshot, getServerAndroidPlatformSnapshot);
  const [quantityInput, setQuantityInput] = useState("1");
  const parsedQuantity = Number.parseInt(quantityInput, 10);
  const quantity = Number.isFinite(parsedQuantity) && parsedQuantity > 0 ? parsedQuantity : 1;
  const [targetPrice, setTargetPrice] = useState("");
  const [stopLossPrice, setStopLossPrice] = useState("");
  const [riskSizingOpen, setRiskSizingOpen] = useState(false);
  const [maxRiskInput, setMaxRiskInput] = useState("2000");
  const [tradeStrategy, setTradeStrategy] = useState("Breakout");
  const [tradeThesis, setTradeThesis] = useState("");
  const [researchDraft, setResearchDraft] = useState<ResearchOrderDraft | null>(null);
  const [tradeConfidence, setTradeConfidence] = useState(3);
  const [orderType, setOrderType] = useState("Market");
  const [priceRequest, setPriceRequest] = useState<PriceRequest | null>(null);
  const [product, setProduct] = useState<"INTRADAY" | "DELIVERY">("INTRADAY");
  const [indicators, setIndicators] = usePersistentChartIndicators(user?.id);
  const [exitQuantity, setExitQuantity] = useState("1");
  const [orders, setOrders] = useState<PaperOrder[]>([]);
  const sessionCodes = useMemo(() => Array.from(new Set(["NSE","NFO","BFO","MCX",
    sessionExchange(selected), ...orders.map(sessionExchange), ...priceTasks.filter(task=>task.status === "pending").map(task=>sessionExchange(task.instrument)),
  ])).sort().join(","), [selected.instrumentKey, orders, priceTasks]);
  const sessions = useExchangeSessions(sessionCodes);
  const exchangeSession = sessions.NSE ?? null;
  function calendarFor(instrument: Pick<Instrument,"instrumentKey" | "categories" | "underlyingSymbol" | "expiry">) {
    return instrumentTradingSession(instrument, sessions[sessionExchange(instrument)] ?? null);
  }
  function instrumentSession(instrument: Pick<Instrument,"instrumentKey" | "categories" | "underlyingSymbol" | "expiry">, at = new Date()) {
    const status = getNseMarketStatus(at, calendarFor(instrument));
    return {...status,message:status.message.replace("NSE",futuresExchange(instrument))};
  }
  function instrumentCutoff(instrument: Instrument, at = new Date()) { return nseSquareOffMinute(at,calendarFor(instrument)); }
  const [protections, setProtections] = useState<PaperProtection[]>([]);
  const [paperDataReady, setPaperDataReady] = useState(false);
  const [nativeProtectionTriggers, setNativeProtectionTriggers] = useState<NativeTriggeredPriceAlert[]>([]);
  const [balance, setBalance] = useState(1000000);
  const [showApi, setShowApi] = useState(false);
  const [homeOpen, setHomeOpen] = useState(true);
  const [fields, setFields] = useState<WorkspaceFields>({});
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [ordersOpen, setOrdersOpen] = useState(false);
  const [holdingsOpen, setHoldingsOpen] = useState(false);
  const [orderSheetOpen, setOrderSheetOpen] = useState(false);
  const [desktopOrderPanelOpen, setDesktopOrderPanelOpen] = useState(true);
  const [desktopTicketOpen, setDesktopTicketOpen] = useState(false);
  const [desktopChartWatchlistOpen, setDesktopChartWatchlistOpen] = useState(false);
  const [desktopDrawingCollapsed, setDesktopDrawingCollapsed] = useState(false);
  const [positionsOpen, setPositionsOpen] = useState(false);
  const [marketsOpen, setMarketsOpen] = useState(false);
  const [marketsInitialGroup, setMarketsInitialGroup] = useState<ScannerGroup>("TRADING");
  const [optionChainOpen, setOptionChainOpen] = useState(false);
  const [deltaOptionListOpen, setDeltaOptionListOpen] = useState(false);
  const [futuresScope, setFuturesScope] = useState<FuturesScope | null>(null);
  const [futuresRefresh, setFuturesRefresh] = useState(0);
  const [futuresFeed, setFuturesFeed] = useState<Record<"india" | "global" | "mcx", string | null>>({ india: null, global: null, mcx: null });
  const [openingUnderlyingKey, setOpeningUnderlyingKey] = useState("");
  const [optionSplitPercent, setOptionSplitPercent] = useState(50);
  const [fnoTradeDockOpen, setFnoTradeDockOpen] = useState(false);
  const [workspaceMode, setWorkspaceMode] = useState<"trade" | "fno">("trade");
  const [fnoListOpen, setFnoListOpen] = useState(false);
  const [fnoListQuoteKeys, setFnoListQuoteKeys] = useState<string[]>([]);
  const [marketScannerQuoteKeys, setMarketScannerQuoteKeys] = useState<string[]>([]);
  const [tradeToolbarCollapsed, setTradeToolbarCollapsed] = useState(false);
  const [pnlOpen, setPnlOpen] = useState(false);
  const [pnlTradeMenuId, setPnlTradeMenuId] = useState<string | null>(null);
  const [tradeSelection, setTradeSelection] = useState<{ scope: string; ids: string[] } | null>(null);
  const [pendingDeleteIds, setPendingDeleteIds] = useState<string[] | null>(null);
  const [selectedPnlDateKey, setSelectedPnlDateKey] = useState<string | null>(null);
  const [pnlHistoryFilter, setPnlHistoryFilter] = useState<PnlHistoryFilter>("all");
  const [pnlHistoryOnly, setPnlHistoryOnly] = useState(false);
  const [pnlTab, setPnlTab] = useState<PnlTab>("overview");
  const [pnlScope, setPnlScope] = useState<PnlScope>(readPnlScope);
  const [pnlDrill, setPnlDrill] = useState<{ ids: string[]; label: string } | null>(null);
  const [fundsOpen, setFundsOpen] = useState(false);
  const [fundsCurrency, setFundsCurrency] = useState<"INR" | "USD">("INR");
  const [downloadOpen, setDownloadOpen] = useState(false);
  const [feedbackOpen, setFeedbackOpen] = useState(false);
  const { notificationsOpen, accountOpen, setNotificationsOpen, setAccountOpen } = useHeaderPanels();
  const [replayInstrument, setReplayInstrument] = useState<Instrument | null>(null);
  const [replayReviewTimeframe, setReplayReviewTimeframe] = useState<string | null>(null);
  const [homeCards, setHomeCards] = useState<HomeCardPreferences>(DEFAULT_HOME_CARDS);
  const [uiDensity, setUiDensity] = useState<UiDensity>("comfortable");
  const [motionEnabled, setMotionEnabled] = useState(true);
  const [recentStocks, setRecentStocks] = useState<string[]>([]);
  const [recentScanners, setRecentScanners] = useState<string[]>([]);
  const [uiPreferencesReady, setUiPreferencesReady] = useState(false);
  const [accountDeleteArmed, setAccountDeleteArmed] = useState(false);
  const [accountDeleteWorking, setAccountDeleteWorking] = useState(false);
  const [accountDeleteError, setAccountDeleteError] = useState("");
  const [fundsInput, setFundsInput] = useState("100000");
  const [showTradeSymbols, setShowTradeSymbols] = useState(false);
  const [tradeSymbolSearch, setTradeSymbolSearch] = useState("");
  const [toast, setToast] = useToastNotice();
  const [clock, setClock] = useState<Date | null>(null);
  const [feedStatus, setFeedStatus] = useState<FeedStatus>({
    mode: "loading",
    message: "Connecting to Upstox…",
  });
  const [marketQuotes, setMarketQuotes] = useState<Record<string, NormalizedQuote>>({});
  const [marketQuoteUpdatedAt, setMarketQuoteUpdatedAt] = useState<Record<string, number>>({});
  const [globalCandles, setGlobalCandles] = useState<Candle[] | undefined>();
  const globalCandleScopeRef = useRef("");
  const activeNavigationSection: NavigationSection = fundamentalsOpen
    ? "fundamentals"

    : homeOpen
    ? "home"
    : sidebarOpen
    ? "watchlist"
    : holdingsOpen
      ? "holdings"
      : ordersOpen
        ? "orders"
        : marketsOpen
          ? "markets"
          : pnlOpen
            ? "pnl"
            : workspaceMode;
  const marketNavigationActive = activeNavigationSection === "markets" || activeNavigationSection === "watchlist";
  const navigationSnapshot = useCallback(() => {
    const scroll = Object.fromEntries(scrollPanels.flatMap(selector => {
      const panel = document.querySelector(selector);
      return panel?.getClientRects().length ? [[selector, panel.scrollTop]] : [];
    })) as Record<string, number>;
    return { owner: user?.id ?? "guest", fields, notificationsOpen, accountOpen, positionsOpen, optionChainOpen, deltaOptionListOpen, futuresScope, watchlistLimit, section: activeNavigationSection, group: marketsInitialGroup, scroll, instrument: selected, timeframe, chartHistory, workspaceMode, spotInstrument, fnoUnderlying, fnoFutureInstrument, fnoTopMode, fnoListOpen, watchlist, search, pnlTab, pnlScope, pnlDrill, pnlHistoryFilter, pnlHistoryOnly, selectedPnlDateKey };
  }, [user?.id, fields, notificationsOpen, accountOpen, positionsOpen, optionChainOpen, deltaOptionListOpen, futuresScope, watchlistLimit, activeNavigationSection, marketsInitialGroup, selected, timeframe, chartHistory, workspaceMode, spotInstrument, fnoUnderlying, fnoFutureInstrument, fnoTopMode, fnoListOpen, watchlist, search, pnlTab, pnlScope, pnlDrill, pnlHistoryFilter, pnlHistoryOnly, selectedPnlDateKey]);
  const pendingFno = useRef<AbortController | null>(null);
  function cancelPendingFno() {
    if (!pendingFno.current) return;
    pendingFno.current.abort();
    pendingFno.current = null;
    setOpeningUnderlyingKey("");
    setFnoSwitchingOption(false);
  }
  const scrollRestoreFrame = useRef(0);
  const restoreNavigation = (saved: ReturnType<typeof navigationSnapshot>) => {
    if ((saved.owner ?? "guest") !== (user?.id ?? "guest")) return;
    cancelPendingFno();
    pendingChartRestoreRef.current = null;
    openNavigationSection(saved.section, false);
    setFields(saved.fields ?? {});
    setNotificationsOpen(Boolean(saved.notificationsOpen));
    setAccountOpen(Boolean(saved.accountOpen));
    setPositionsOpen(Boolean(saved.positionsOpen));
    setOptionChainOpen(Boolean(saved.optionChainOpen));
    setDeltaOptionListOpen(Boolean(saved.deltaOptionListOpen));
    setFuturesScope(saved.futuresScope ?? null);
    setWatchlistLimit(saved.watchlistLimit ?? 60);
    setMarketsInitialGroup(saved.group);
    pendingTradingHistory.current = selected.instrumentKey !== saved.instrument.instrumentKey ? saved.chartHistory : undefined;
    setChartHistory(saved.chartHistory);
    setSelected(saved.instrument); setTimeframe(saved.timeframe);
    setWorkspaceMode(saved.workspaceMode); setSpotInstrument(saved.spotInstrument);
    setFnoUnderlying(saved.fnoUnderlying); setFnoFutureInstrument(saved.fnoFutureInstrument);
    setFnoTopMode(saved.fnoTopMode); setFnoListOpen(saved.fnoListOpen);
    setWatchlist(saved.watchlist); setSearch(saved.search);
    setPnlTab(saved.pnlTab); setPnlScope(saved.pnlScope); setPnlDrill(saved.pnlDrill);
    setPnlHistoryFilter(saved.pnlHistoryFilter); setPnlHistoryOnly(saved.pnlHistoryOnly); setSelectedPnlDateKey(saved.selectedPnlDateKey);
    cancelAnimationFrame(scrollRestoreFrame.current);
    const pending = Object.entries(saved.scroll ?? {});
    const deadline = performance.now() + 650;
    const restoreScroll = () => {
      for (let index = pending.length - 1; index >= 0; index--) {
        const [selector, offset] = pending[index];
        const panel = document.querySelector(selector);
        if (!panel) continue;
        panel.scrollTop = offset;
        if (Math.abs(panel.scrollTop - offset) < 1) {
          panel.dispatchEvent(new Event(WORKSPACE_SCROLL_RESTORED));
          pending.splice(index, 1);
        }
      }
      if (pending.length && performance.now() < deadline) scrollRestoreFrame.current = requestAnimationFrame(restoreScroll);
    };
    scrollRestoreFrame.current = requestAnimationFrame(restoreScroll);
  };
  const navigationHistory = useNavigationHistory(restoreNavigation);
  const navigationHistoryRef = useRef(navigationHistory);
  function screenName() {
    if (notificationsOpen) return "Notifications";
    if (accountOpen) return "Your profile";
    if (futuresScope) return futuresScope.label ? futuresScope.label + " futures" : "Trade futures";
    if (positionsOpen) return "Open positions";
    if (optionChainOpen || deltaOptionListOpen) return (selected.underlyingSymbol || selected.symbol) + " option chain";
    if (fields["alerts.open"]) return "Alerts";
    switch (activeNavigationSection) {
      case "home":
        if (fields["home.searchOpen"]) return "Market search";
        if (fields["home.deals.open"]) return "Bulk & block deals";
        if (fields["home.equity.open"]) return "Equity market watch";
        if (fields["home.movers.open"]) return "Market movers";
        if (fields["home.market"] === "india") {
          if (fields["home.tab"] === "breadth") return "Breadth & sectors";
          if (fields["home.tab"] === "flows") return "Flows & deals";
          if (fields["home.tab"] === "derivatives") return "F&O insights";
          return "Indian markets";
        }
        if (fields["home.market"] === "global") {
          if (fields["home.directory"] === "commodities") return "Gold & silver";
          if (fields["home.directory"] === "options") return "Crypto options";
          return "Crypto";
        }
        return "Portfolio overview";
      case "trade": return selected.symbol + " chart";
      case "fno": return fnoListOpen ? "F&O lists" : selected.symbol + " chart";
      case "watchlist": return "Watchlist";
      case "markets": return marketsInitialGroup === "INVESTMENT" ? "Investment scanners" : "Trading scanners";
      case "holdings": return "Holdings";
      case "orders": return "Orders";
      case "pnl": return pnlHistoryOnly || pnlTab === "trades" ? "Trade history" : pnlTab === "insights" ? "P&L insights" : "P&L";
      case "fundamentals": return fields["analysis.view"] === "peers" ? "Peer comparison" : fields["analysis.view"] === "rank" ? "Top stocks" : "Fundamental analysis";
    }
  }
  const currentScreenName = screenName();
  const backTitle = "Back to " + navigationHistory.backLabel;
  useEffect(() => { document.title = currentScreenName + " · PaperTrade IN"; }, [currentScreenName]);
  function rememberLocation() {
    cancelAnimationFrame(scrollRestoreFrame.current);
    cancelPendingFno();
    navigationHistory.remember(navigationSnapshot(), currentScreenName);
  }
  const initializedHistory = useRef(false);
  useEffect(() => {
    if (!chartPreferencesReady || !uiPreferencesReady) return;
    if (!initializedHistory.current) {
      initializedHistory.current = true;
      if (resumeAfterClosedLayer()) return;
      const saved = window.history.state?.papertradeNavigation?.snapshot;
      if (saved?.owner === (user?.id ?? "guest")) {
        restoreNavigation(saved);
        return;
      }
    }
    const snapshot = navigationSnapshot();
    navigationHistory.update(snapshot, activeNavigationSection !== 'home' ? { ...snapshot, section: 'home' } : undefined);
  }, [chartPreferencesReady, uiPreferencesReady, activeNavigationSection, navigationSnapshot, navigationHistory]);
  useEffect(() => {
    if (!chartPreferencesReady || !uiPreferencesReady) return;
    let timer: number | undefined;
    const saveScroll = (event: Event) => {
      if (!(event.target instanceof Element) || !event.target.matches(scrollSelector)) return;
      window.clearTimeout(timer);
      timer = window.setTimeout(() => navigationHistory.update(navigationSnapshot()), 120);
    };
    document.addEventListener("scroll", saveScroll, true);
    return () => { window.clearTimeout(timer); document.removeEventListener("scroll", saveScroll, true); };
  }, [chartPreferencesReady, uiPreferencesReady, navigationSnapshot, navigationHistory]);
  useTransientBack(sidebarOpen && Boolean(search), () => { setSearch(''); setWatchlistLimit(60); });
  useTransientBack(watchlistPickerOpen, () => setWatchlistPickerOpen(false));
  const replayOnChart = Boolean(replayInstrument && activeNavigationSection === "trade" && selected.instrumentKey === replayInstrument.instrumentKey && selected.assetType !== "OPTION");
  const chartReplay = useReplayController(replayOnChart ? selected : null, replayReviewTimeframe ?? timeframe);
  const exitChartReplay = () => { setReplayInstrument(null); setReplayReviewTimeframe(null); };
  useTransientBack(replayOnChart, exitChartReplay);
  const tradeSymbolPickerRef = useRef<HTMLDivElement>(null);
  const desktopTradeSymbolPickerRef = useRef<HTMLDivElement>(null);
  const pnlTradeListRef = useRef<HTMLDivElement>(null);
  const pnlModalRef = useRef<HTMLElement>(null);
  const pendingChartRestoreRef = useRef<{ symbol: string; timeframe: string } | null>({ symbol: "__PENDING__", timeframe: "5m" });
  const autoSquareOffInFlightRef = useRef(false);
  const autoSquareOffRetryAtRef = useRef(0);
  const futureExpiryInFlightRef = useRef(false);
  const futureExpiryRetryAtRef = useRef(0);
  const autoSquareOffRepairInFlightRef = useRef(false);
  const lastFnoWorkspaceRef = useRef<FnoWorkspaceSnapshot | null>(null);
  const instrumentUniverseLoadRef = useRef({ loaded: false, lastRefreshAt: 0, lastForcedAt: 0 });
  const activeNavigationSectionRef = useRef<NavigationSection>(activeNavigationSection);


  const closeFnoWorkspace = useCallback(() => {
    let saved: { instrument?: Instrument; timeframe?: string; fnoUnderlying?: FnoUnderlying } = {};
    try { saved = JSON.parse(localStorage.getItem(LAST_CASH_CHART_STORAGE_KEY) ?? "{}"); } catch { /* Ignore malformed preference. */ }
    const fallback = saved.instrument?.instrumentKey && saved.instrument.assetType !== "OPTION" && saved.instrument.assetType !== "FUTURE"
      ? saved.instrument
      : instruments[0];
    const restoredTimeframe = timeframe;
    setSelected(fallback);
    setSpotInstrument(null);
    const restoredUnderlying = saved.fnoUnderlying?.instrumentKey === fallback.instrumentKey ? saved.fnoUnderlying : null;
    const restoredFuture = restoredUnderlying?.futures?.[0];
    setFnoUnderlying(restoredUnderlying);
    setFnoFutureInstrument(restoredFuture ? futureToInstrument(restoredFuture, restoredUnderlying) : null);
    setFnoTopMode("SPOT");
    setWorkspaceMode("trade");
    setFnoListOpen(false);
    setFnoTradeDockOpen(false);
    setOptionChainOpen(false);
    setOrderSheetOpen(false);
    const url = new URL(window.location.href);
    url.searchParams.set("symbol", fallback.symbol);
    url.searchParams.set("timeframe", restoredTimeframe);
    window.history.replaceState(window.history.state, "", url);
  }, [timeframe]);

  useEffect(() => {
    activeNavigationSectionRef.current = activeNavigationSection;
  }, [activeNavigationSection]);
  useEffect(() => () => { pendingFno.current?.abort(); cancelAnimationFrame(scrollRestoreFrame.current); }, []);

  useEffect(() => {
    if (selected.assetType !== "OPTION" || !spotInstrument) return;
    lastFnoWorkspaceRef.current = { option: selected, spot: spotInstrument, underlying: fnoUnderlying, future: fnoFutureInstrument, topMode: fnoTopMode, timeframe };
  }, [fnoFutureInstrument, fnoTopMode, fnoUnderlying, selected, spotInstrument, timeframe]);

  useEffect(() => {
    const restore = window.setTimeout(() => {
      try {
        const storedOrders = readPaperOrders();
        let restoredOrders = storedOrders;
        let restoredBalance = Number(localStorage.getItem("papertrade-balance") ?? "1000000");
        if (localStorage.getItem(RATNAVEER_REPAIR_STORAGE_KEY) !== "done") {
          const repair = repairRatnaveerSimulationTrade(storedOrders);
          if (repair.removedOrders.length) {
            restoredOrders = repair.orders;
            restoredBalance += repair.balanceAdjustment;
            writePaperOrders(restoredOrders);
            localStorage.setItem("papertrade-balance", String(restoredBalance));
            setToast("Removed the corrupted RATNAVEER simulated stop-loss trade and repaired cash");
          }
          localStorage.setItem(RATNAVEER_REPAIR_STORAGE_KEY, "done");
        }
        setOrders(restoredOrders);
        setDerivativeInstruments([...new Map(restoredOrders.flatMap((order) => {
          const instrument = derivativeInstrumentFromOrder(order);
          return instrument ? [[instrument.instrumentKey, instrument] as const] : [];
        })).values()]);
        setProtections(readPaperProtections());
        setBalance(restoredBalance);
        setTheme(localStorage.getItem("papertrade-theme") === "neon" ? "neon" : "light");
        const savedWatchlists = JSON.parse(localStorage.getItem(CUSTOM_WATCHLIST_STORAGE_KEY) ?? "[]") as CustomWatchlist[];
        if (Array.isArray(savedWatchlists)) {
          setCustomWatchlists(savedWatchlists.slice(0, 5).filter((list) => list?.id && list?.name && Array.isArray(list.symbols)));
        }
      } catch { /* Ignore malformed local demo data. */ }
      setPaperDataReady(true);
    }, 0);
    return () => window.clearTimeout(restore);
  }, []);

  useEffect(() => {
    // Switching accounts must pause writes before the new user's preferences load.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setUiPreferencesReady(false);
    setFields({});
    const restore = window.setTimeout(() => {
      try {
        const saved = JSON.parse(localStorage.getItem(userPreferenceKey) ?? "{}") as {
          activeSection?: NavigationSection;
          watchlist?: string;
          watchlistOrder?: string[];
          timeframe?: string;
          marketGroup?: ScannerGroup;
          homeCards?: Partial<HomeCardPreferences>;
          recentStocks?: string[];
          recentScanners?: string[];
          density?: UiDensity;
          motionEnabled?: boolean;
          homeExperienceVersion?: number;
        };
        if (saved.watchlist) setWatchlist(saved.watchlist === TRADING_WATCHLIST_ID ? "NIFTY 50" : saved.watchlist);
        setWatchlistOrder(Array.isArray(saved.watchlistOrder) ? saved.watchlistOrder.filter(id => typeof id === "string") : []);
        if (saved.marketGroup === "TRADING" || saved.marketGroup === "INVESTMENT") setMarketsInitialGroup(saved.marketGroup);
        setHomeCards({ ...DEFAULT_HOME_CARDS, ...(saved.homeCards ?? {}) });
        setRecentStocks(Array.isArray(saved.recentStocks) ? saved.recentStocks.slice(0, 6) : []);
        setRecentScanners(Array.isArray(saved.recentScanners) ? saved.recentScanners.slice(0, 4) : []);
        setUiDensity(saved.density === "compact" ? "compact" : "comfortable");
        setMotionEnabled(saved.motionEnabled !== false);
        // Normal launches begin at Home. The startup URL handler below still
        // honours explicit notification deep links.
        setHomeOpen(true);
        setSidebarOpen(false);
        setHoldingsOpen(false);
        setOrdersOpen(false);
        setMarketsOpen(false);
        setPnlOpen(false);
        setWorkspaceMode("trade");
        setFnoListOpen(false);
      } catch { /* Ignore malformed per-user interface preferences. */ }
      setUiPreferencesReady(true);
    }, 0);
    return () => window.clearTimeout(restore);
  }, [userPreferenceKey]);

  useEffect(() => {
    if (!uiPreferencesReady || !chartPreferencesReady) return;
    localStorage.setItem(userPreferenceKey, JSON.stringify({
      activeSection: activeNavigationSection,
      watchlist,
      watchlistOrder,
      timeframe,
      marketGroup: marketsInitialGroup,
      homeCards,
      recentStocks,
      recentScanners,
      density: uiDensity,
      motionEnabled,
      homeExperienceVersion: HOME_EXPERIENCE_VERSION,
    }));
  }, [activeNavigationSection, chartPreferencesReady, homeCards, marketsInitialGroup, motionEnabled, recentScanners, recentStocks, timeframe, uiDensity, uiPreferencesReady, userPreferenceKey, watchlist, watchlistOrder]);

  useEffect(() => {
    const initial = window.setTimeout(() => setClock(new Date()), 0);
    const interval = window.setInterval(() => setClock(new Date()), 1_000);
    return () => {
      window.clearTimeout(initial);
      window.clearInterval(interval);
    };
  }, []);

  useEffect(() => {
    const applyRequestedChart = window.setTimeout(() => {
      const params = new URLSearchParams(window.location.search);
      let savedChart: { symbol?: string; timeframe?: string; instrument?: Instrument; spotInstrument?: Instrument; fnoUnderlying?: FnoUnderlying; workspaceMode?: "trade" | "fno"; fnoTopMode?: "SPOT" | "FUTURE" } = {};
      try {
        const parsed = JSON.parse(localStorage.getItem(LAST_CHART_STORAGE_KEY) ?? "{}") as unknown;
        if (parsed && typeof parsed === "object") savedChart = parsed as typeof savedChart;
      } catch {
        localStorage.removeItem(LAST_CHART_STORAGE_KEY);
      }
      const querySymbol = params.get("symbol") ?? params.get("sym");
      const normalizedQuerySymbol = typeof querySymbol === "string" && /^[A-Z0-9&.-]{1,40}$/i.test(querySymbol.trim())
        ? querySymbol.trim().toUpperCase()
        : undefined;
      if (savedChart.instrument?.instrumentKey && !isSupportedMarketInstrument(savedChart.instrument)) {
        savedChart = { timeframe: savedChart.timeframe };
      }
      const savedSymbol = typeof savedChart.symbol === "string" ? savedChart.symbol.toUpperCase() : undefined;
      const queryTimeframe = params.get("timeframe");
      const requestedSymbol = normalizedQuerySymbol ?? savedSymbol;
      const requestedTimeframe = readChartTimeframe(localStorage, user?.id ?? "guest", queryTimeframe, savedChart.timeframe);

      // Convert old ?sym= links to the supported URL and remove malformed
      // startup parameters without reloading the page.
      if (params.has("sym") || (params.has("symbol") && !normalizedQuerySymbol)) {
        const cleanUrl = new URL(window.location.href);
        cleanUrl.searchParams.delete("sym");
        if (normalizedQuerySymbol) cleanUrl.searchParams.set("symbol", normalizedQuerySymbol);
        else cleanUrl.searchParams.delete("symbol");
        window.history.replaceState(window.history.state, "", cleanUrl);
      }
      pendingChartRestoreRef.current = requestedSymbol
        ? { symbol: requestedSymbol, timeframe: periods.includes(requestedTimeframe ?? "") ? requestedTimeframe! : "5m" }
        : null;
      if (requestedTimeframe && periods.includes(requestedTimeframe)) {
        setTimeframe(requestedTimeframe);
      }
      if (savedChart.instrument?.instrumentKey && savedChart.instrument.assetType === "OPTION" && !isGlobalInstrumentKey(savedChart.instrument.instrumentKey)) {
        setSelected(savedChart.instrument);
        setWorkspaceMode(savedChart.workspaceMode === "trade" ? "trade" : "fno");
        setDerivativeInstruments((current) => current.some((item) => item.instrumentKey === savedChart.instrument!.instrumentKey) ? current : [savedChart.instrument!, ...current]);
        setSpotInstrument(savedChart.spotInstrument?.instrumentKey ? savedChart.spotInstrument : null);
      } else if (savedChart.instrument?.instrumentKey) {
        setSelected(savedChart.instrument);
        setWorkspaceMode("trade");
        setSpotInstrument(null);
      }
      if (savedChart.fnoUnderlying?.instrumentKey) {
        setFnoUnderlying(savedChart.fnoUnderlying);
        const savedFuture = savedChart.fnoUnderlying.futures?.[0];
        setFnoFutureInstrument(savedFuture ? futureToInstrument(savedFuture, savedChart.fnoUnderlying) : null);
      }
      if (savedChart.fnoTopMode) setFnoTopMode(savedChart.fnoTopMode);
      const requestedScreen = params.get("screen");
      if (requestedScreen === "pnl" || requestedScreen === "fundamentals" || requestedScreen === "trade" || normalizedQuerySymbol) {
        openNavigationSection(requestedScreen === "pnl" || requestedScreen === "fundamentals" ? requestedScreen : "trade", false);
        const cleanUrl = new URL(window.location.href);
        cleanUrl.searchParams.delete("screen");
        window.history.replaceState(window.history.state, "", cleanUrl);
      }
      const savedInstrumentSymbol = typeof savedChart.instrument?.symbol === "string" ? savedChart.instrument.symbol.toUpperCase() : "";
      if (requestedSymbol && savedInstrumentSymbol !== requestedSymbol) {
        const fallbackInstrument = [...instruments, ...GLOBAL_CHART_INSTRUMENTS].find((item) => item.symbol === requestedSymbol);
        if (fallbackInstrument) {
          setSelected(fallbackInstrument);
        }
      }
      setChartPreferencesReady(true);
    }, 0);
    return () => window.clearTimeout(applyRequestedChart);
  }, []);

  useEffect(() => {
    if (!chartPreferencesReady) return;
    const pending = pendingChartRestoreRef.current;
    if (pending && selected.symbol !== pending.symbol) return;
    pendingChartRestoreRef.current = null;
    localStorage.setItem(LAST_CHART_STORAGE_KEY, JSON.stringify({ symbol: selected.symbol, timeframe, instrument: selected, spotInstrument, fnoUnderlying, workspaceMode, fnoTopMode }));
  }, [chartPreferencesReady, fnoTopMode, fnoUnderlying, selected, spotInstrument, timeframe, workspaceMode]);

  useEffect(() => {
    if (!chartPreferencesReady) return;
    if (selected.assetType === "OPTION" || selected.assetType === "FUTURE") return;
    const selectedUnderlying = fnoUnderlying?.instrumentKey === selected.instrumentKey ? fnoUnderlying : undefined;
    localStorage.setItem(LAST_CASH_CHART_STORAGE_KEY, JSON.stringify({ instrument: selected, timeframe, fnoUnderlying: selectedUnderlying }));
  }, [chartPreferencesReady, fnoUnderlying, selected, timeframe]);

  useEffect(() => {
    if (!isAndroidApp) return;
    let nativeListener: { remove: () => Promise<void> } | undefined;
    let disposed = false;

    void CapacitorApp.addListener("backButton", () => {
      if (!window.dispatchEvent(new Event(TRANSIENT_BACK_EVENT, { cancelable: true }))) return;
      if (navigationHistoryRef.current.back()) return;
      if (activeNavigationSectionRef.current !== "home") {
        openNavigationSection("home", false);
        return;
      }
      void CapacitorApp.exitApp();
    }).then((listener) => {
      if (disposed) void listener.remove();
      else nativeListener = listener;
    });

    return () => {
      disposed = true;
      if (nativeListener) void nativeListener.remove();
    };
  }, [isAndroidApp]);

  useEffect(() => {
    if (!chartPreferencesReady) return;
    if (workspaceMode !== "trade" || selected.assetType === "OPTION" || selected.assetType === "FUTURE") return;
    const currentState = window.history.state ?? {};
    const url = new URL(window.location.href);
    url.searchParams.set("symbol", selected.symbol);
    url.searchParams.set("timeframe", timeframe);
    window.history.replaceState({ ...currentState, papertradeChart: { instrument: selected, timeframe } }, "", url);
  }, [chartPreferencesReady, selected, timeframe, workspaceMode]);

  useEffect(() => {
    if (!showTradeSymbols) return;
    const closeSymbolSearch = (event: PointerEvent) => {
      if (!tradeSymbolPickerRef.current?.contains(event.target as Node) && !desktopTradeSymbolPickerRef.current?.contains(event.target as Node)) {
        setShowTradeSymbols(false);
        setTradeSymbolSearch("");
      }
    };
    const closeWithEscape = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setShowTradeSymbols(false);
        setTradeSymbolSearch("");
      }
    };
    document.addEventListener("pointerdown", closeSymbolSearch);
    document.addEventListener("keydown", closeWithEscape);
    return () => {
      document.removeEventListener("pointerdown", closeSymbolSearch);
      document.removeEventListener("keydown", closeWithEscape);
    };
  }, [showTradeSymbols]);

  useEffect(() => {
    const controller = new AbortController();
    const load = async () => {
      try {
        const response = await fetch("/api/upstox/commodities", { cache: "no-store", signal: controller.signal });
        const body = await response.json();
        if (!response.ok || !body.ok || !Array.isArray(body.instruments)) throw new Error("MCX futures catalogue unavailable.");
        setCommodityInstruments(body.instruments);
        setFuturesFeed(old => ({ ...old, mcx: "" }));
      } catch { if (!controller.signal.aborted) setFuturesFeed(old => ({ ...old, mcx: "MCX futures listings are unavailable." })); }
    };
    void load();
    const timer = window.setInterval(() => void load(), 30 * 60_000);
    return () => { controller.abort(); window.clearInterval(timer); };
  }, [futuresRefresh]);

  const loadInstrumentUniverse = useCallback(async ({ force = false, signal }: { force?: boolean; signal?: AbortSignal } = {}) => {
    try {
      const endpoint = force ? "/api/upstox/instruments?refresh=1" : "/api/upstox/instruments";
      const response = await fetch(endpoint, { cache: "no-store", signal });
      const payload = await response.json() as { ok?: boolean; instruments?: Instrument[] };
      if (!response.ok || !payload.ok || !payload.instruments?.length) return;
      const merged = mergeInstrumentUniverse(payload.instruments);
      const isInitialLoad = !instrumentUniverseLoadRef.current.loaded;
      let requestedSymbol = "";
      if (isInitialLoad) {
        try {
          const parsed = JSON.parse(localStorage.getItem(LAST_CHART_STORAGE_KEY) ?? "{}") as { symbol?: unknown };
          requestedSymbol = typeof parsed.symbol === "string" ? parsed.symbol.toUpperCase() : "";
        } catch { /* Ignore malformed preference. */ }
        const searchParams = new URLSearchParams(window.location.search);
        const querySymbol = searchParams.get("symbol") ?? searchParams.get("sym");
        if (querySymbol && /^[A-Z0-9&.-]{1,40}$/i.test(querySymbol.trim())) requestedSymbol = querySymbol.trim().toUpperCase();
      }
      instrumentUniverseLoadRef.current.loaded = true;
      instrumentUniverseLoadRef.current.lastRefreshAt = Date.now();
      setStockUniverse(merged);
      setSelected((current) => isGlobalReferenceKey(current.instrumentKey) && (!requestedSymbol || requestedSymbol === current.symbol)
        ? current
        : [...merged, ...globalInstruments].find((item) => item.symbol === (requestedSymbol || current.symbol)) ?? current);
    } catch {
      // Keep the built-in liquid-stock list available while the current master is unavailable.
    }
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    const refreshIfStale = () => {
      if (document.visibilityState === "hidden") return;
      if (Date.now() - instrumentUniverseLoadRef.current.lastRefreshAt < 30 * 60 * 1_000) return;
      void loadInstrumentUniverse({ signal: controller.signal });
    };
    void loadInstrumentUniverse({ signal: controller.signal }).finally(() => {
      if (!controller.signal.aborted) setWatchlistLoading(false);
    });
    document.addEventListener("visibilitychange", refreshIfStale);
    window.addEventListener("online", refreshIfStale);
    return () => {
      controller.abort();
      document.removeEventListener("visibilitychange", refreshIfStale);
      window.removeEventListener("online", refreshIfStale);
    };
  }, [loadInstrumentUniverse]);

  useEffect(() => {
    const controller = new AbortController();
    void fetch("/api/global-markets?mode=catalog", { signal: controller.signal })
      .then(async response => {
        const payload = await response.json() as { ok?: boolean; instruments?: Instrument[] };
        if (!response.ok || !payload.ok || !Array.isArray(payload.instruments)) throw new Error("Delta futures catalogue unavailable.");
        setFuturesFeed(old => ({ ...old, global: "" }));
        const merged = [...new Map([...GLOBAL_CHART_INSTRUMENTS, ...payload.instruments.filter(isSupportedMarketInstrument)].map(item => [item.instrumentKey, item])).values()];
        setGlobalInstruments(merged);
        const pending = pendingChartRestoreRef.current;
        if (pending) {
          const target = merged.find(item => item.symbol === pending.symbol);
          if (target) { setSelected(target); setSpotInstrument(null); setFnoUnderlying(null); setWorkspaceMode("trade"); }
        }
      })
      .catch(() => { if (!controller.signal.aborted) setFuturesFeed(old => ({ ...old, global: "Delta futures listings are unavailable." })); });
    return () => controller.abort();
  }, [futuresRefresh]);

  useEffect(() => {
    const controller = new AbortController();
    void fetch("/api/upstox/fno-underlyings", { cache: "no-store", signal: controller.signal })
      .then(async (response) => {
        const payload = await response.json() as { ok?: boolean; underlyings?: FnoUnderlying[]; segmentFutures?: Instrument[]; unavailableExchanges?: string[] };
        if (!response.ok || !payload.ok) throw new Error("Indian futures catalogue unavailable.");
        setFnoUnderlyings(payload.underlyings ?? []);
        setSegmentFutures(payload.segmentFutures ?? []);
        setFuturesFeed(old => ({ ...old, india: payload.unavailableExchanges?.length ? payload.unavailableExchanges.join(", ") + " futures listings are unavailable." : "" }));
      })
      .catch(() => { if (!controller.signal.aborted) setFuturesFeed(old => ({ ...old, india: "NSE and BSE futures listings are unavailable." })); });
    return () => controller.abort();
  }, [futuresRefresh]);

  const futureTradingDate = indiaDateKey(clock ?? new Date());
  const indianFutures = useMemo(() => [...segmentFutures.filter(item => item.expiry && item.expiry >= futureTradingDate), ...fnoUnderlyings.flatMap(underlying => (underlying.futures ?? [])
    .filter(contract => contract.lotSizeVerified && contract.expiry >= futureTradingDate && Number.isSafeInteger(contract.lotSize) && contract.lotSize > 0)
    .map(contract => futureToInstrument(contract, underlying)))], [fnoUnderlyings, segmentFutures, futureTradingDate]);
  const listedFutures = useMemo(() => {
    const now = Date.now();
    return [...indianFutures, ...commodityInstruments, ...globalInstruments].filter(item => isListedFuture(item, futureTradingDate, now)).sort(compareFutures);
  }, [indianFutures, commodityInstruments, globalInstruments, futureTradingDate]);
  const chartFuturesRoot = futuresRootKey(selected);
  const pickerFeeds = futuresScope?.market === "global" ? [futuresFeed.global] : [futuresFeed.india, futuresFeed.mcx];
  const hasChartFutures = Boolean(chartFuturesRoot && listedFutures.some(item => futuresRootKey(item) === chartFuturesRoot));

  const filtered = useMemo(() => {
    const term = search.trim().toLowerCase();
    const customList = customWatchlists.find((list) => `custom:${list.id}` === watchlist);
    const standardList = watchlistTabs.find((tab) => tab === watchlist);
    const universe = customList
      ? [...new Map([...stockUniverse, ...commodityInstruments, ...derivativeInstruments, ...indianFutures, ...globalInstruments].map((item) => [item.instrumentKey, item])).values()]
      : term
        ? [...stockUniverse, ...commodityInstruments, ...indianFutures, ...globalInstruments]
        : stockUniverse;
    return universe.filter((item) => {
      const matchesList = Boolean(term)
        || customList?.symbols.includes(item.symbol)
        || standardList === "ALL NSE"
        || (standardList !== undefined && item.categories.includes(standardList));
      return matchesList && (!term || item.symbol.toLowerCase().includes(term) || item.name.toLowerCase().includes(term));
    });
  }, [customWatchlists, derivativeInstruments, globalInstruments, search, indianFutures, commodityInstruments, stockUniverse, watchlist]);
  useEffect(() => {
    const term = search.trim();
    if (term.length < 2 || filtered.length || watchlistLoading) return;
    if (Date.now() - instrumentUniverseLoadRef.current.lastForcedAt < 10 * 60 * 1_000) return;
    const controller = new AbortController();
    const timer = window.setTimeout(() => {
      instrumentUniverseLoadRef.current.lastForcedAt = Date.now();
      void loadInstrumentUniverse({ force: true, signal: controller.signal });
    }, 650);
    return () => {
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [filtered.length, loadInstrumentUniverse, search, watchlistLoading]);
  const tradeSymbolMatches = useMemo(() => {
    const term = tradeSymbolSearch.trim().toLowerCase();
    return [...stockUniverse, ...commodityInstruments, ...indianFutures, ...globalInstruments]
      .filter((item) => !term || item.symbol.toLowerCase().includes(term) || item.name.toLowerCase().includes(term))
      .sort((a, b) => (term ? Number(isGlobalInstrumentKey(b.instrumentKey)) - Number(isGlobalInstrumentKey(a.instrumentKey)) : 0) || compareMarketInstruments(a, b))
      .slice(0, 120);
  }, [globalInstruments, indianFutures, commodityInstruments, stockUniverse, tradeSymbolSearch]);
  const positionSymbols = useMemo(() => [...new Set(orders.map((order) => order.symbol))].filter((symbol) => {
    const lastFill = orders.find((order) => order.symbol === symbol);
    return calculatePosition(orders, symbol, lastFill?.price ?? 0, "INTRADAY").quantity > 0 || calculatePosition(orders, symbol, lastFill?.price ?? 0, "DELIVERY").quantity > 0;
  }), [orders]);
  const visibleInstruments = filtered.slice(0, watchlistLimit);
  const tradingUniverse = useMemo(() => {
    const byKey = new Map<string, Instrument>();
    for (const item of [...stockUniverse, ...commodityInstruments, ...derivativeInstruments, ...indianFutures, ...globalInstruments]) byKey.set(item.instrumentKey, item);
    return [...byKey.values()];
  }, [derivativeInstruments, globalInstruments, indianFutures, commodityInstruments, stockUniverse]);
  const volumeShockerWatch = useMemo(() => selectVolumeShockerWatch({ watchlist, customWatchlists, instruments: stockUniverse }), [customWatchlists, stockUniverse, watchlist]);

  useEffect(() => {
    if (!Capacitor.isNativePlatform()) return;
    let disposed = false;
    let listener: { remove: () => Promise<void> } | undefined;
    // WebViews do not consistently emit browser focus after an app resumes.
    // Reuse the bounded/coalesced refresh path for every visible market panel.
    void CapacitorApp.addListener("appStateChange", ({ isActive }) => {
      if (!disposed && isActive) window.dispatchEvent(new Event("focus"));
    }).then(handle => {
      if (disposed) void handle.remove();
      else listener = handle;
    }).catch(() => undefined);
    return () => { disposed = true; if (listener) void listener.remove(); };
  }, []);

  useEffect(() => {
    if (!paperDataReady || !isAndroidApp) return;
    const alerts = protections.flatMap((protection) => {
      const instrument = tradingUniverse.find((item) => item.symbol === protection.symbol);
      if (!instrument?.instrumentKey) return [];
      return [{
        id: protection.id,
        symbol: protection.symbol,
        instrumentKey: instrument.instrumentKey,
        product: protection.product,
        side: protection.side,
        targetPrice: protection.targetPrice,
        stopLossPrice: protection.stopLossPrice,
      }];
    });
    void getNativeTradeAlert().setPriceAlerts({ alerts }).catch(() => undefined);
  }, [isAndroidApp, paperDataReady, protections, tradingUniverse]);

  useEffect(() => {
    if (!paperDataReady || !isAndroidApp) return;
    let disposed = false;
    let listener: { remove: () => Promise<void> } | undefined;
    const consume = async () => {
      const result = await getNativeTradeAlert().consumeTriggeredPriceAlerts().catch(() => undefined);
      const alerts = result?.alerts?.filter((item) => item
        && item.id
        && (item.trigger === "TARGET" || item.trigger === "STOP_LOSS")
        && Number.isFinite(item.triggeredPrice)
        && Number.isFinite(item.triggeredAt)) ?? [];
      if (!disposed && alerts.length) {
        setNativeProtectionTriggers((current) => [...new Map([...current, ...alerts].map((item) => [item.id, item])).values()]);
      }
    };
    void consume();
    void CapacitorApp.addListener("appStateChange", ({ isActive }) => { if (isActive) void consume(); }).then((handle) => {
      if (disposed) void handle.remove();
      else listener = handle;
    });
    return () => {
      disposed = true;
      if (listener) void listener.remove();
    };
  }, [isAndroidApp, paperDataReady]);

  const applyRealtimeQuote = useCallback((instrument: Instrument, price: number, timestampMs: number, previousClose?: number, updatedAtMs?: number) => {
    if (!Number.isFinite(price) || price <= 0 || !Number.isFinite(timestampMs)) return;
    const receivedAt = Date.now();
    setMarketQuotes((current) => {
      const previous = current[instrument.instrumentKey] ?? current[instrument.symbol];
      const next = applyQuoteTick(previous, instrument.instrumentKey, instrument.symbol, { price, timestampMs, previousClose, updatedAtMs });
      if (!next || next === previous) return current;
      return { ...current, [instrument.instrumentKey]: next, [instrument.symbol]: next };
    });
    setMarketQuoteUpdatedAt((current) => ({
      ...current,
      [instrument.instrumentKey]: receivedAt,
      [instrument.symbol]: receivedAt,
    }));
  }, []);
  const handleChartPrice = useCallback((price: number, timestampMs: number, previousClose?: number, updatedAtMs?: number) => {
    applyRealtimeQuote(selected, price, timestampMs, previousClose, updatedAtMs);
  }, [applyRealtimeQuote, selected]);
  const protectionFeedInstruments = useMemo(() => [...new Map(protections.flatMap((protection) => {
    const instrument = tradingUniverse.find((item) => item.symbol === protection.symbol);
    return instrument ? [[instrument.instrumentKey, instrument] as const] : [];
  })).values()], [protections, tradingUniverse]);
  const fnoTopInstrument = fnoTopMode === "FUTURE" && fnoFutureInstrument ? fnoFutureInstrument : spotInstrument;
  const quoteKeys = useMemo(
    () => [...new Set([
      selected.instrumentKey,
      fnoTopInstrument?.instrumentKey,
      ...LIVE_INDEX_TICKERS.map((item) => item.instrumentKey),
      ...(homeOpen ? [] : fnoListQuoteKeys),
      ...(homeOpen ? [] : marketScannerQuoteKeys),
      ...positionSymbols.map((symbol) => tradingUniverse.find((item) => item.symbol === symbol)?.instrumentKey).filter((value): value is string => Boolean(value)),
      ...(homeOpen ? [] : visibleInstruments.map((item) => item.instrumentKey)),
    ].filter((value): value is string => Boolean(value) && !isGlobalInstrumentKey(value)))].slice(0, 500).join(","),
    [homeOpen, fnoListQuoteKeys, fnoTopInstrument?.instrumentKey, marketScannerQuoteKeys, positionSymbols, selected.instrumentKey, tradingUniverse, visibleInstruments],
  );
  const watchlistCounts = useMemo(() => ({
    "NIFTY 50": stockUniverse.filter((item) => item.categories.includes("NIFTY 50")).length,
    "BANK NIFTY": stockUniverse.filter((item) => item.categories.includes("BANK NIFTY")).length,
    "NIFTY 500": stockUniverse.filter((item) => item.categories.includes("NIFTY 500")).length,
    "ALL NSE": stockUniverse.length,
    "Indices": fnoUnderlyings.filter(item => item.underlyingType === "INDEX").length,
    "F&O": fnoUnderlyings.filter(item => item.underlyingType === "EQUITY").length,
  }), [stockUniverse, fnoUnderlyings]);

  const derivativeList = watchlist === "Indices" ? "indices" : watchlist === "F&O" ? "fno" : null;
  const activeCustomList = useMemo(() => customWatchlists.find((list) => `custom:${list.id}` === watchlist) ?? null, [customWatchlists, watchlist]);
  const customWatchlistSymbols = useMemo(() => new Set(customWatchlists.flatMap((list) => list.symbols)), [customWatchlists]);
  const activeWatchlistName = activeCustomList?.name ?? (watchlist === "F&O" ? "F&O stocks" : watchlist);
  const activeWatchlistCount = activeCustomList?.symbols.length ?? watchlistCounts[watchlist as keyof typeof watchlistCounts] ?? 0;
  const watchlistChoices = useMemo(() => {
    const choices = [
      ...customWatchlists.map(list => ({ id: `custom:${list.id}`, name: list.name, count: list.symbols.length, custom: true })),
      { id: "Indices", name: "Indices", count: watchlistCounts.Indices },
      { id: "F&O", name: "F&O stocks", count: watchlistCounts["F&O"] },
      ...watchlistTabs.map(tab => ({ id: tab, name: tab, count: watchlistCounts[tab] })),
    ];
    return reconcileWatchlistOrder(watchlistOrder, choices.map(choice => choice.id)).map(id => choices.find(choice => choice.id === id)!);
  }, [customWatchlists, watchlistCounts, watchlistOrder]);
  const activeFnoUnderlying = useMemo<FnoUnderlying | null>(() => {
    if (selected.assetType !== "OPTION" || !spotInstrument) return null;
    if (fnoUnderlying?.instrumentKey === spotInstrument.instrumentKey) return fnoUnderlying;
    return {
      symbol: spotInstrument.symbol,
      name: spotInstrument.name,
      instrumentKey: spotInstrument.instrumentKey,
      underlyingType: spotInstrument.assetType === "INDEX" ? "INDEX" : "EQUITY",
      optionContracts: 0,
      futureContracts: 0,
    };
  }, [fnoUnderlying, selected.assetType, spotInstrument]);
  const selectedFnoUnderlying = useMemo<FnoUnderlying | null>(() => {
    if (selected.assetType === "OPTION" || selected.assetType === "FUTURE") return null;
    const listed = fnoUnderlyings.find((item) => item.instrumentKey === selected.instrumentKey);
    if (listed) return listed;
    if (fnoUnderlying?.instrumentKey === selected.instrumentKey) return fnoUnderlying;
    return fnoUnderlyings.find((item) => item.symbol === selected.symbol) ?? null;
  }, [fnoUnderlying, fnoUnderlyings, selected.assetType, selected.instrumentKey, selected.symbol]);

  const deltaQuoteSymbols = useMemo(
    () => [...new Set([
      deltaSymbolFromInstrumentKey(selected.instrumentKey) ?? deltaOptionSymbolFromInstrumentKey(selected.instrumentKey) ?? (selected.instrumentKey.startsWith("DELTA|") ? selected.symbol : null),
      deltaSymbolFromInstrumentKey(fnoTopInstrument?.instrumentKey),
      ...visibleInstruments.filter(item => deltaSymbolFromInstrumentKey(item.instrumentKey) || deltaOptionSymbolFromInstrumentKey(item.instrumentKey)).slice(0, 8).map((item) => deltaSymbolFromInstrumentKey(item.instrumentKey) ?? deltaOptionSymbolFromInstrumentKey(item.instrumentKey)),
      ...positionSymbols.map((symbol) => deltaSymbolFromInstrumentKey(tradingUniverse.find((item) => item.symbol === symbol)?.instrumentKey)),
    ].filter((value): value is PerpSymbol => Boolean(value)))].sort().join(","),
    [fnoTopInstrument?.instrumentKey, positionSymbols, selected.instrumentKey, tradingUniverse, visibleInstruments],
  );

  useEffect(() => {
    if (!deltaQuoteSymbols.length) return;
    async function loadDeltaQuotes(signal: AbortSignal) {
      try {
        const entries = await Promise.all(deltaQuoteSymbols.split(",").map(async (symbol) => {
          const response = await fetch(`/api/global-markets?symbol=${symbol}`, { cache: "no-store", signal });
          const payload = await response.json() as { ok?: boolean; quote?: PerpQuote };
          if (!response.ok || !payload.ok || !payload.quote) return null;
          return [symbol, quoteFromPerp(symbol, payload.quote)] as const;
        }));
        if (signal.aborted) return;
        const receivedAt = Date.now();
        setMarketQuotes((current) => {
          const next = { ...current };
          for (const entry of entries) {
            if (!entry) continue;
            const [symbol, quote] = entry;
            const merged = mergeNormalizedQuote(current[quote.instrumentKey] ?? current[symbol], quote);
            next[quote.instrumentKey] = merged;
            next[symbol] = merged;
          }
          return next;
        });
        setMarketQuoteUpdatedAt((current) => {
          const next = { ...current };
          for (const entry of entries) {
            if (!entry) continue;
            const [symbol, quote] = entry;
            next[quote.instrumentKey] = receivedAt;
            next[symbol] = receivedAt;
          }
          return next;
        });
      } catch {
        // Keep the last verified quote visible while Delta is temporarily unavailable.
      }
    }

    return startVisiblePolling(loadDeltaQuotes, 5_000);
  }, [deltaQuoteSymbols]);

  useEffect(() => {
    if (!quoteKeys) return;
    let retryAt = 0;

    async function loadWatchlistQuotes(signal: AbortSignal) {
      if (Date.now() < retryAt) return;
      try {
        const response = await fetch("/api/upstox/quotes", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ keys: quoteKeys.split(",") }),
          cache: "no-store",
          signal,
        });
        const payload = await response.json() as {
          ok?: boolean;
          quotes?: Record<string, NormalizedQuote>;
          error?: { code?: string; retryAfterSeconds?: number };
        };
        if (signal.aborted) return;
        if (response.ok && payload.ok && payload.quotes) {
          setMarketQuotes((current) => {
            const next = { ...current };
            for (const [key, quote] of Object.entries(payload.quotes ?? {})) {
              next[key] = mergeNormalizedQuote(current[key], quote);
            }
            return next;
          });
          const receivedAt = Date.now();
          setMarketQuoteUpdatedAt((current) => ({
            ...current,
            ...Object.fromEntries(Object.keys(payload.quotes ?? {}).map((key) => [key, receivedAt])),
          }));
          retryAt = 0;
        } else if (payload.error?.code === "RATE_LIMITED") {
          retryAt = Date.now() + Math.max(30, payload.error.retryAfterSeconds ?? 30) * 1_000;
          setToast("Upstox rate limit reached. Live trading is paused; retrying automatically.");
        }
      } catch {
        // Retry transport failures at the next poll or immediately on resume.
        // Explicit broker rate limits above still retain their retry deadline.
      }
    }

    return startVisiblePolling(loadWatchlistQuotes, 5_000);
  }, [homeOpen, quoteKeys]);

  useEffect(() => {
    if (!protectionFeedInstruments.length) return;
    const controller = new AbortController();
    const instrumentsByKey = new Map(protectionFeedInstruments.map((instrument) => [instrument.instrumentKey, instrument]));
    let closeFeed: (() => void) | undefined;
    let reconnectTimer = 0;
    let retryCount = 0;
    let connecting = false;

    const scheduleReconnect = () => {
      if (controller.signal.aborted) return;
      window.clearTimeout(reconnectTimer);
      retryCount += 1;
      reconnectTimer = window.setTimeout(() => void connect(), exponentialBackoffMs(retryCount));
    };
    async function connect() {
      if (controller.signal.aborted || connecting) return;
      connecting = true;
      try {
        closeFeed?.();
        closeFeed = undefined;
        closeFeed = await openUpstoxLiveFeed({
          instrumentKeys: [...instrumentsByKey.keys()],
          signal: controller.signal,
          onTick: ({ instrumentKey, price, timestampMs, previousClose, updatedAtMs }) => {
            const instrument = instrumentsByKey.get(instrumentKey);
            if (instrument) applyRealtimeQuote(instrument, price, timestampMs, previousClose, updatedAtMs);
          },
          onDisconnect: scheduleReconnect,
        });
        if (controller.signal.aborted) {
          closeFeed();
          return;
        }
        retryCount = 0;
      } catch {
        if (!controller.signal.aborted) scheduleReconnect();
      } finally {
        connecting = false;
      }
    }
    void connect();
    return () => {
      controller.abort();
      closeFeed?.();
      window.clearTimeout(reconnectTimer);
    };
  }, [applyRealtimeQuote, protectionFeedInstruments]);

  useEffect(() => {
    if (!clock || !orders.length || autoSquareOffInFlightRef.current || Date.now() < autoSquareOffRetryAtRef.current) return;
    const currentIndiaDate = indiaDateKey(clock);
    const symbols = [...new Set(orders.map((order) => order.symbol))];
    const pending = symbols.flatMap((symbol) => {
      const symbolOrders = orders.filter((order) => order.symbol === symbol && (order.product ?? "INTRADAY") === "INTRADAY").sort((a, b) => getPaperOrderTimestamp(b) - getPaperOrderTimestamp(a));
      const latestOrder = symbolOrders[0];
      if (!latestOrder) return [];
      const position = calculatePosition(orders, symbol, latestOrder.price, "INTRADAY");
      if (!position.quantity || position.side === "FLAT") return [];
      const orderIndiaDate = indiaDateKey(getPaperOrderTimestamp(latestOrder));
      const carriedOver = orderIndiaDate < currentIndiaDate;
      const instrument = tradingUniverse.find((item) => item.symbol === symbol);
      if (!instrument) return [];
      const marketClock = instrumentSession(instrument, clock);
      const cutoffMinute = instrumentCutoff(instrument, clock);
      const afterSquareOff = marketClock.isTradingDay && marketClock.minutesFromMidnight >= cutoffMinute;
      if (!carriedOver && !afterSquareOff) return [];
      const quote = instrument ? marketQuotes[instrument.instrumentKey] ?? marketQuotes[symbol] : marketQuotes[symbol];
      return [{ symbol, position, instrument, quote, sessionDate: carriedOver ? orderIndiaDate : currentIndiaDate, cutoffMinute: carriedOver ? UPSTOX_AUTO_SQUARE_OFF_MINUTES : cutoffMinute }];
    });
    if (!pending.length) return;
    autoSquareOffInFlightRef.current = true;
    void Promise.all(pending.map(async (item) => {
      let cutoffMinute = item.cutoffMinute;
      if (item.sessionDate !== currentIndiaDate) {
        const historical = await fetch(`/api/market/session?date=${item.sessionDate}&exchange=${sessionExchange(item.instrument)}`, { cache: "no-store" })
          .then(response => response.json()).catch(() => null) as { session?: NseSession } | null;
        if (!historical?.session?.sessions.length) return { ...item, resolvedPrice: undefined };
        cutoffMinute = nseSquareOffMinute(new Date(`${item.sessionDate}T00:00:00+05:30`), instrumentTradingSession(item.instrument,historical.session));
      }
      return { ...item, cutoffMinute, resolvedPrice: await fetchSquareOffPrice(item.instrument.instrumentKey, item.sessionDate, cutoffMinute).catch(() => undefined) };
    })).then((resolved) => {
      const automaticOrders: PaperOrder[] = [];
      let nextBalance = balance;
      resolved.forEach((item, index) => {
        const squareOffPrice = item.resolvedPrice;
        if (!squareOffPrice || !Number.isFinite(squareOffPrice) || squareOffPrice <= 0) return;
        const closingSide = item.position.side === "LONG" ? "SELL" : "BUY";
        const charges = calculateInstrumentCharges(item.instrument, { side: closingSide, product: "INTRADAY", quantity: item.position.quantity, price: squareOffPrice });
        const exitTimestamp = squareOffTimestamp(item.sessionDate, item.cutoffMinute);
        const automaticOrder: PaperOrder = {
          id: `${exitTimestamp + index}`,
          symbol: item.symbol,
          side: closingSide,
          quantity: item.position.quantity,
          price: squareOffPrice,
          status: "COMPLETE",
          time: squareOffTimeLabel(exitTimestamp),
          product: "INTRADAY",
          createdAt: exitTimestamp,
          charges,
          autoSquareOff: true,
          squareOffPolicy: isMcx(item.instrument) ? "MCX_SESSION_30_MIN_V1" : "NSE_SESSION_30_MIN_V1",
          exitReason: "AUTO_SQUARE_OFF",
          priceSource: item.resolvedPrice ? "UPSTOX_CANDLE" : "UPSTOX_QUOTE",
          instrumentKey: item.instrument.instrumentKey,
          instrumentName: item.instrument.name,
          assetType: item.instrument.assetType,
          expiry: item.instrument.expiry,
          lotSize: item.instrument.lotSize,
          underlyingKey: item.instrument.underlyingKey,
          underlyingSymbol: item.instrument.underlyingSymbol,
        };
        if (item.instrument.assetType === "FUTURE") {
          automaticOrder.cashDelta = futureFillCashDelta([...automaticOrders, ...orders], automaticOrder).cashDelta;
          nextBalance += automaticOrder.cashDelta;
        } else {
          const releasedMargin = squareOffPrice * item.position.quantity * 0.2;
          nextBalance = closingSide === "SELL" ? nextBalance + releasedMargin - charges.total : nextBalance - releasedMargin - charges.total;
        }
        automaticOrders.push(automaticOrder);
      });
      if (!automaticOrders.length) {
        autoSquareOffRetryAtRef.current = Date.now() + 60_000;
        return;
      }
      const nextOrders = [...automaticOrders, ...orders];
      setOrders(nextOrders);
      setBalance(nextBalance);
      writePaperOrders(nextOrders);
      localStorage.setItem("papertrade-balance", String(nextBalance));
      setProtections((current) => {
        const automaticallyClosed = new Set(automaticOrders.map((order) => `${order.symbol}:INTRADAY`));
        const remaining = current.filter((item) => !automaticallyClosed.has(`${item.symbol}:${item.product}`));
        writePaperProtections(remaining);
        return remaining;
      });
      setToast(`${automaticOrders.length} intraday position${automaticOrders.length > 1 ? "s" : ""} auto squared off for the exchange session`);
    }).finally(() => {
      autoSquareOffInFlightRef.current = false;
    });
  }, [balance, clock, sessions, marketQuotes, orders, tradingUniverse]);

  useEffect(() => {
    if (!clock || !orders.length || futureExpiryInFlightRef.current || autoSquareOffInFlightRef.current || Date.now() < futureExpiryRetryAtRef.current) return;
    const today = indiaDateKey(clock);
    const canSettle = (order: PaperOrder) => order.assetType === "FUTURE" && order.product === "DELIVERY" && order.expiry && (order.underlyingKey || isContractPricedFuture(order.instrumentKey));
    const candidates = [...new Set(orders.filter(canSettle).map((order) => order.symbol))]
      .flatMap((symbol) => {
        const contract = orders.find((order) => order.symbol === symbol && canSettle(order));
        if (!contract?.expiry || contract.expiry > today) return [];
        const session = calendarFor({ ...contract, instrumentKey:contract.instrumentKey!, categories:[] });
        const end = session?.date === contract.expiry ? session.sessions.at(-1)?.end : undefined;
        if (contract.expiry === today && (!end || clock.getTime() < end)) return [];
        const position = calculatePosition(orders, symbol, contract.price, "DELIVERY");
        return position.quantity > 0 ? [{ contract, end }] : [];
      });
    if (!candidates.length) return;
    futureExpiryInFlightRef.current = true;
    void Promise.all(candidates.map(async ({ contract, end }) => {
      try {
        if (!end) {
          const calendar = await fetch(`/api/market/session?date=${contract.expiry}&exchange=${sessionExchange(contract)}`, { cache: "no-store" });
          const {session} = await calendar.json() as { session?: NseSession };
          if (session?.date === contract.expiry) end = instrumentTradingSession({...contract, instrumentKey:contract.instrumentKey!, categories:[]}, session ?? null)?.sessions.at(-1)?.end;
        }
        if (!end) return { contract, price: undefined, end };
        const response = await fetch(`/api/upstox/candles?instrumentKey=${encodeURIComponent(isContractPricedFuture(contract.instrumentKey) ? contract.instrumentKey! : contract.underlyingKey!)}&timeframe=1D&scope=combined`, { cache: "no-store" });
        const payload = await response.json() as { ok?: boolean; candles?: Candle[] };
        const candle = response.ok && payload.ok ? payload.candles?.find((item) => indiaDateKey(item.time * 1000) === contract.expiry) : undefined;
        return { contract, price: candle?.close, end };
      } catch { return { contract, price: undefined, end }; }
    })).then((resolved) => {
      let nextOrders = readPaperOrders();
      const storedBalance = localStorage.getItem("papertrade-balance");
      const parsedBalance = Number(storedBalance);
      let nextBalance = storedBalance !== null && Number.isFinite(parsedBalance) ? parsedBalance : balance;
      const settled: PaperOrder[] = [];
      for (const { contract, price, end } of resolved) {
        if (!price || !Number.isFinite(price) || price <= 0 || !contract.expiry || !end) continue;
        const position = calculatePosition(nextOrders, contract.symbol, price, "DELIVERY");
        if (!position.quantity) continue;
        const side = position.side === "LONG" ? "SELL" : "BUY";
        const at = end;
        const charges = calculateUpstoxTradingCharges("FUTURE", { side, product: "DELIVERY", quantity: position.quantity, price }, contract.instrumentKey, contract.underlyingSymbol);
        const fill: PaperOrder = { ...contract, id: `future-expiry:${contract.instrumentKey}:${contract.expiry}`, side, quantity: position.quantity, price, time: squareOffTimeLabel(at), createdAt: at, charges, exitReason: "EXPIRY", priceSource: "UPSTOX_CANDLE" };
        fill.cashDelta = futureFillCashDelta(nextOrders, fill).cashDelta;
        nextBalance += fill.cashDelta;
        nextOrders = [fill, ...nextOrders];
        settled.push(fill);
      }
      if (!settled.length) { futureExpiryRetryAtRef.current = Date.now() + 60_000; return; }
      writePaperOrders(nextOrders);
      localStorage.setItem("papertrade-balance", String(nextBalance));
      setOrders(nextOrders);
      setBalance(nextBalance);
      setProtections((current) => {
        const symbols = new Set(settled.map((item) => item.symbol));
        const remaining = current.filter((item) => !(item.product === "DELIVERY" && symbols.has(item.symbol)));
        writePaperProtections(remaining);
        return remaining;
      });
      setToast(`${settled.length} future${settled.length === 1 ? "" : "s"} paper-settled at the expiry-day close. No physical delivery.`);
    }).finally(() => { futureExpiryInFlightRef.current = false; });
  }, [balance, clock, sessions, orders]);

  useEffect(() => {
    if (!orders.length || autoSquareOffRepairInFlightRef.current) return;
    const candidates = orders
      .filter((order) => order.autoSquareOff && order.exitReason === "AUTO_SQUARE_OFF" && order.squareOffPolicy !== UPSTOX_AUTO_SQUARE_OFF_POLICY && order.squareOffPolicy !== "NSE_SESSION_30_MIN_V1")
      .map((order) => ({ order, instrument: tradingUniverse.find((item) => item.symbol === order.symbol) }))
      .filter((item): item is { order: PaperOrder; instrument: Instrument } => Boolean(item.instrument));
    if (!candidates.length) return;
    autoSquareOffRepairInFlightRef.current = true;
    void Promise.all(candidates.map(async ({ order, instrument }) => {
      const sessionDate = indiaDateKey(getPaperOrderTimestamp(order));
      const price = await fetchSquareOffPrice(instrument.instrumentKey, sessionDate).catch(() => undefined);
      return { order, sessionDate, price };
    })).then((results) => {
      const replacements = new Map<string, PaperOrder>();
      let balanceAdjustment = 0;
      for (const { order, sessionDate, price } of results) {
        if (!price || !Number.isFinite(price) || price <= 0) continue;
        const correctedTimestamp = squareOffTimestamp(sessionDate);
        const correctedCharges = calculateUpstoxTradingCharges(order.assetType, {
          side: order.side,
          product: "INTRADAY",
          quantity: order.quantity,
          price,
        });
        const correctedTime = squareOffTimeLabel(correctedTimestamp);
        const priceChanged = Math.abs(price - order.price) > 0.0001;
        const timeChanged = order.createdAt !== correctedTimestamp || order.time !== correctedTime;
        if (!priceChanged && !timeChanged) {
          replacements.set(order.id, { ...order, squareOffPolicy: UPSTOX_AUTO_SQUARE_OFF_POLICY });
          continue;
        }
        const oldCharges = getOrderCharges(order);
        const oldCashEffect = (order.side === "SELL" ? 1 : -1) * order.price * order.quantity * 0.2 - oldCharges.total;
        const newCashEffect = (order.side === "SELL" ? 1 : -1) * price * order.quantity * 0.2 - correctedCharges.total;
        balanceAdjustment += newCashEffect - oldCashEffect;
        replacements.set(order.id, { ...order, price, time: correctedTime, createdAt: correctedTimestamp, charges: correctedCharges, squareOffPolicy: UPSTOX_AUTO_SQUARE_OFF_POLICY });
      }
      if (!replacements.size) return;
      const repairedOrders = orders.map((order) => replacements.get(order.id) ?? order);
      writePaperOrders(repairedOrders);
      setOrders(repairedOrders);
      setBalance((current) => {
        const correctedBalance = current + balanceAdjustment;
        localStorage.setItem("papertrade-balance", String(correctedBalance));
        return correctedBalance;
      });
      setToast(`${replacements.size} auto square-off record${replacements.size > 1 ? "s" : ""} corrected from Upstox 3:00 PM candles`);
    }).finally(() => {
      autoSquareOffRepairInFlightRef.current = false;
    });
  }, [orders, tradingUniverse]);

  useEffect(() => {
    if (!clock || !orders.length || !protections.length) return;
    const nativeTriggersById = new Map(nativeProtectionTriggers.map((item) => [item.id, item]));
    const triggeredOrders: PaperOrder[] = [];
    const clearedProtectionIds = new Set<string>();
    const nativeTriggeredOrderIds = new Set<string>();
    const consumedNativeTriggerIds = new Set<string>();
    let nextBalance = balance;

    protections.forEach((protection, index) => {
      const nativeTrigger = nativeTriggersById.get(protection.id);
      if (nativeTrigger) consumedNativeTriggerIds.add(protection.id);
      const instrument = tradingUniverse.find((item) => item.symbol === protection.symbol);
      if (!instrument && !nativeTrigger) return;
      if (instrument && !nativeTrigger && (!instrumentSession(instrument, clock).isOpen || (protection.product === "INTRADAY" && getNseMarketStatus(clock).minutesFromMidnight >= instrumentCutoff(instrument, clock)))) return;
      const quote = instrument ? marketQuotes[instrument.instrumentKey] ?? marketQuotes[protection.symbol] : marketQuotes[protection.symbol];
      const quoteKey = instrument && marketQuotes[instrument.instrumentKey] ? instrument.instrumentKey : protection.symbol;
      const quoteIsFresh = Boolean(nativeTrigger || isNormalizedQuoteFresh(quote, marketQuoteUpdatedAt[quoteKey], clock.getTime()));
      const price = nativeTrigger?.triggeredPrice ?? quote?.lastPrice;
      const latestFill = orders.find((order) => order.symbol === protection.symbol && (order.product ?? "INTRADAY") === protection.product);
      const position = calculatePosition(orders, protection.symbol, price ?? latestFill?.price ?? Number.NaN, protection.product);
      if (!position.quantity || position.side === "FLAT" || position.side !== protection.side) {
        clearedProtectionIds.add(protection.id);
        return;
      }
      if (!quoteIsFresh || !price || !Number.isFinite(price)) return;
      const trigger = nativeTrigger?.trigger ?? getProtectionTrigger(protection, price);
      if (!trigger) return;
      const executionPrice = getProtectionExecutionPrice(protection, price, trigger);
      const closingSide = position.side === "LONG" ? "SELL" : "BUY";
      const charges = calculateInstrumentCharges(instrument ?? { assetType: "EQUITY" }, { side: closingSide, product: protection.product, quantity: position.quantity, price: executionPrice });
      const triggeredAt = nativeTrigger?.triggeredAt ?? clock.getTime();
      const triggeredDate = new Date(triggeredAt);
      const order: PaperOrder = {
        id: `${triggeredAt + 10_000 + index}`,
        symbol: protection.symbol,
        side: closingSide,
        quantity: position.quantity,
        price: executionPrice,
        status: "COMPLETE",
        time: triggeredDate.toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit", second: "2-digit", timeZone: "Asia/Kolkata" }),
        product: protection.product,
        createdAt: triggeredAt,
        charges,
        exitReason: trigger,
        priceSource: "UPSTOX_QUOTE",
        instrumentKey: instrument?.instrumentKey,
        instrumentName: instrument?.name,
        assetType: instrument?.assetType ?? "EQUITY",
        optionType: instrument?.optionType,
        strikePrice: instrument?.strikePrice,
        expiry: instrument?.expiry,
        lotSize: instrument?.lotSize,
        underlyingKey: instrument?.underlyingKey,
        underlyingSymbol: instrument?.underlyingSymbol,
      };
      if (instrument?.assetType === "FUTURE") order.cashDelta = futureFillCashDelta([...triggeredOrders, ...orders], order).cashDelta;
      triggeredOrders.push(order);
      if (nativeTrigger) nativeTriggeredOrderIds.add(order.id);
      clearedProtectionIds.add(protection.id);
      if (order.cashDelta !== undefined) nextBalance += order.cashDelta;
      else {
        const releasedCapital = paperOrderCapitalValue(instrument?.assetType ?? "EQUITY", protection.product, position.quantity, executionPrice);
        nextBalance = closingSide === "SELL" ? nextBalance + releasedCapital - charges.total : nextBalance - releasedCapital - charges.total;
      }
    });

    if (consumedNativeTriggerIds.size) {
      // Native trigger reconciliation must be atomic with the protective exit below.
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setNativeProtectionTriggers((current) => current.filter((item) => !consumedNativeTriggerIds.has(item.id)));
    }
    if (!triggeredOrders.length && !clearedProtectionIds.size) return;
    const remainingProtections = protections.filter((item) => !clearedProtectionIds.has(item.id));
    // Protective exits are synchronized with the latest live quote.
    setProtections(remainingProtections);
    writePaperProtections(remainingProtections);
    if (!triggeredOrders.length) return;
    const nextOrders = [...triggeredOrders, ...orders];
    setOrders(nextOrders);
    setBalance(nextBalance);
    writePaperOrders(nextOrders);
    localStorage.setItem("papertrade-balance", String(nextBalance));
    const reasons = triggeredOrders.map((order) => order.exitReason === "TARGET" ? "target" : "stop loss");
    triggeredOrders.forEach((order) => showProtectionAlert(order, nativeTriggeredOrderIds.has(order.id)));
    const alertSummary = triggeredOrders.length === 1
      ? `${triggeredOrders[0].symbol} exited: ${triggeredOrders[0].exitReason === "TARGET" ? "target reached" : "stop-loss reached"} at ${formatInr(triggeredOrders[0].price)}`
      : `${triggeredOrders.length} positions exited by ${[...new Set(reasons)].join(" / ")}`;
    setToast(alertSummary);
  }, [balance, clock, sessions, marketQuoteUpdatedAt, marketQuotes, nativeProtectionTriggers, orders, protections, selected.symbol, tradingUniverse]);
  const handleFeedStatus = useCallback((status: FeedStatus) => setFeedStatus(status), []);
  const referenceKey = isGlobalReferenceKey(selected.instrumentKey) ? selected.instrumentKey : null;
  const referenceScope = referenceKey ? `${referenceKey}:${timeframe}` : "";
  const [referenceSeries, setReferenceSeries] = useState<{ scope: string; source: string; candles: Candle[] }>();
  const activeReference = referenceSeries?.scope === referenceScope ? referenceSeries : undefined;
  const lastReferenceBar = activeReference?.candles.at(-1);
  useEffect(() => {
    if (!referenceKey) return;
    setFeedStatus({ mode: "loading", message: "Loading reference candles…" });
    return startVisiblePolling(async (signal) => {
      try {
        const response = await fetch(comparisonRequest(referenceKey, timeframe), { cache: "no-store", signal });
        const payload = await response.json() as { candles?: Candle[]; source?: string; error?: string };
        if (!response.ok || !payload.candles?.length || !payload.source) throw new Error(payload.error || "Reference candles are unavailable.");
        if (signal.aborted) return;
        const { candles, source } = payload;
        setReferenceSeries(previous => previous?.scope === referenceScope && previous.source === source &&
          previous.candles.length === candles.length && previous.candles.every((c, i) => candlesEqual(c, candles[i]))
          ? previous : { scope: referenceScope, candles, source });
        setFeedStatus({ mode: "live", message: source });
      } catch (error) {
        if (signal.aborted) return;
        setFeedStatus({ mode: "error", message: error instanceof Error ? error.message : "Reference candles are unavailable." });
      }
    }, 60_000);
  }, [referenceKey, referenceScope, timeframe]);
  const selectedDeltaSymbol = deltaSymbolFromInstrumentKey(selected.instrumentKey);
  const selectedDeltaOption = deltaOptionSymbolFromInstrumentKey(selected.instrumentKey);
  const deltaOptionRoots = useMemo(() => deltaOptionDirectory(globalInstruments), [globalInstruments]);
  const selectedDeltaOptionRoot = deltaChartOptionRoot(selected);
  const selectedDeltaOptions = selectedDeltaOptionRoot ? deltaOptionRoots.get(selectedDeltaOptionRoot) : undefined;
  const selectedDeltaDatedFuture = selected.instrumentKey.startsWith("DELTA|") && !selectedDeltaSymbol && !selectedDeltaOption;
  const selectedDeltaChartSymbol = selectedDeltaSymbol ?? selectedDeltaOption ?? (selectedDeltaDatedFuture ? selected.symbol : null);
  useEffect(() => {
    if (!selectedDeltaChartSymbol) {
      setGlobalCandles(undefined);
      return;
    }
    const controller = new AbortController();
    let retryTimer = 0;
    let running = false;
    setGlobalCandles([]);
    setFeedStatus({ mode: "loading", message: "Connecting to Delta..." });
    async function loadGlobalCandles() {
      if (running || document.hidden || controller.signal.aborted) return;
      running = true;
      try {
        const params = new URLSearchParams({ mode: "candles", symbol: selectedDeltaChartSymbol!, timeframe });
        const response = await fetch(`/api/global-markets?${params}`, { cache: "no-store", signal: controller.signal });
        const payload = await response.json() as { ok?: boolean; candles?: Candle[]; fetchedAt?: number; error?: string };
        if (!response.ok || !payload.ok || !payload.candles?.length) throw new Error(payload.error || "Delta candles are unavailable.");
        if (controller.signal.aborted) return;
        const nextCandles = payload.candles;
        globalCandleScopeRef.current = `${selectedDeltaChartSymbol}:${timeframe}`;
        setGlobalCandles(previous => previous?.length === nextCandles.length && previous.every((c, i) => candlesEqual(c, nextCandles[i])) ? previous : nextCandles);
        const lastCandle = nextCandles[nextCandles.length - 1];
        if (selectedDeltaSymbol && lastCandle) globalTrading.noteCandle(selectedDeltaSymbol, { time: lastCandle.time, high: lastCandle.high, low: lastCandle.low, frame: timeframe });
        setFeedStatus({ mode: "live", message: "Delta Exchange India candles", updatedAt: payload.fetchedAt ? new Date(payload.fetchedAt).toISOString() : undefined });
      } catch (error) {
        if (controller.signal.aborted) return;
        setFeedStatus({ mode: "error", message: `${error instanceof Error ? error.message : "Delta candles are unavailable."} Chart paused` });
      } finally {
        running = false;
        if (!controller.signal.aborted) retryTimer = window.setTimeout(() => void loadGlobalCandles(), 15_000);
      }
    }
    void loadGlobalCandles();
    const resume = () => { if (!document.hidden) { window.clearTimeout(retryTimer); void loadGlobalCandles(); } };
    document.addEventListener("visibilitychange", resume);
    return () => {
      controller.abort();
      window.clearTimeout(retryTimer);
      document.removeEventListener("visibilitychange", resume);
    };
  }, [selectedDeltaChartSymbol, selectedDeltaSymbol, timeframe, globalTrading.noteCandle]);
  const selectedQuote = referenceKey ? undefined : marketQuotes[selected.instrumentKey] ?? marketQuotes[selected.symbol];
  const selectedQuoteKey = marketQuotes[selected.instrumentKey] ? selected.instrumentKey : selected.symbol;
  const selectedVenueLabel = instrumentVenueLabel(selected);
  const selectedIsWatchOnly = Boolean(referenceKey) || selected.instrumentKey.startsWith("TVC|") || selectedDeltaDatedFuture;
  const selectedQuoteIsFresh = Boolean(clock && isNormalizedQuoteFresh(selectedQuote, marketQuoteUpdatedAt[selectedQuoteKey], clock.getTime()));
  const verifiedLivePrice = selectedQuoteIsFresh ? selectedQuote?.lastPrice : undefined;
  const visibleLivePrice = verifiedLivePrice ?? 0;
  const selectedChangeAvailable = selectedQuoteIsFresh && selectedQuote?.changeAvailable !== false && (selectedQuote?.previousClose ?? 0) > 0;
  const selectedChange = selectedQuoteIsFresh ? selectedQuote?.changePercent ?? 0 : 0;
  const selectedNetChange = selectedQuoteIsFresh ? selectedQuote?.netChange ?? 0 : 0;
  const selectedDayLow = selectedQuoteIsFresh ? selectedQuote?.low ?? 0 : 0;
  const selectedDayHigh = selectedQuoteIsFresh ? selectedQuote?.high ?? 0 : 0;
  const selectedDayRangeProgress = verifiedLivePrice && selectedDayHigh > selectedDayLow
    ? Math.min(100, Math.max(0, (verifiedLivePrice - selectedDayLow) / (selectedDayHigh - selectedDayLow) * 100))
    : 50;
  const topQuote = fnoTopInstrument ? marketQuotes[fnoTopInstrument.instrumentKey] ?? marketQuotes[fnoTopInstrument.symbol] : undefined;
  const topQuoteKey = fnoTopInstrument && marketQuotes[fnoTopInstrument.instrumentKey] ? fnoTopInstrument.instrumentKey : fnoTopInstrument?.symbol ?? "";
  const topQuoteIsFresh = Boolean(clock && isNormalizedQuoteFresh(topQuote, marketQuoteUpdatedAt[topQuoteKey], clock.getTime()));
  const verifiedTopPrice = topQuoteIsFresh ? topQuote?.lastPrice ?? 0 : fnoTopInstrument?.price ?? 0;
  const verifiedTopChange = topQuoteIsFresh ? topQuote?.changePercent ?? 0 : 0;
  const orderEstimatePrice = verifiedLivePrice ?? selectedQuote?.lastPrice ?? selected.price;
  const orderValue = orderEstimatePrice * quantity;
  const quantityStep = selected.assetType === "OPTION" || selected.assetType === "FUTURE" ? Math.max(1, selected.lotSize ?? 1) : 1;
  const orderLots = selected.assetType === "OPTION" || selected.assetType === "FUTURE" ? quantity / quantityStep : 0;
  const margin = orderValue * 0.2;
  const isCashDeliveryOrder = product === "DELIVERY" && selected.assetType !== "OPTION" && selected.assetType !== "FUTURE";
  const estimatedFundsRequired = paperOrderCapitalValue(selected.assetType, product, quantity, orderEstimatePrice);
  const deliveryHoldingQuantity = getDeliveryHoldingQuantity(orders, selected.symbol);
  const deliverySellError = isCashDeliveryOrder && side === "SELL"
    ? validateDeliverySell(orders, selected.symbol, quantity)
    : null;
  const estimatedOrderCharges = calculateInstrumentCharges(selected, { side, product, quantity, price: orderEstimatePrice });
  const selectedPositions = useMemo(
    () => ({
      intraday: calculatePosition(orders, selected.symbol, verifiedLivePrice ?? Number.NaN, "INTRADAY"),
      delivery: calculatePosition(orders, selected.symbol, verifiedLivePrice ?? Number.NaN, "DELIVERY"),
    }),
    [orders, selected.symbol, verifiedLivePrice],
  );
  const preferredPosition = product === "DELIVERY" ? selectedPositions.delivery : selectedPositions.intraday;
  const alternatePosition = product === "DELIVERY" ? selectedPositions.intraday : selectedPositions.delivery;
  const selectedPosition = preferredPosition.quantity > 0 ? preferredPosition : alternatePosition;
  const positionProduct: "INTRADAY" | "DELIVERY" = selectedPosition === selectedPositions.delivery ? "DELIVERY" : "INTRADAY";
  const selectedProtection = protections.find((item) => item.symbol === selected.symbol && item.product === positionProduct);
  const riskToolSide: "BUY" | "SELL" = selectedPosition.quantity > 0 && selectedPosition.side !== "FLAT"
    ? selectedPosition.side === "LONG" ? "BUY" : "SELL"
    : side;
  const riskEntryPrice = selectedPosition.quantity > 0 ? selectedPosition.averagePrice : visibleLivePrice;
  const riskDisplayQuantity = selectedPosition.quantity > 0 ? selectedPosition.quantity : quantity;
  const requestedTargetPrice = Number(targetPrice);
  const requestedStopLossPrice = Number(stopLossPrice);
  const chartTargetPrice = Number.isFinite(requestedTargetPrice) && requestedTargetPrice > 0
    ? requestedTargetPrice
    : 0;
  const chartStopLossPrice = Number.isFinite(requestedStopLossPrice) && requestedStopLossPrice > 0
    ? requestedStopLossPrice
    : 0;
  const activeRiskToolEnabled = selectedPosition.quantity > 0;

  useEffect(() => {
    const restoreProtection = window.setTimeout(() => {
      if (researchDraft?.instrument.instrumentKey === selected.instrumentKey) {
        setTargetPrice(researchDraft.target.toFixed(2));
        setStopLossPrice(researchDraft.stop.toFixed(2));
      } else if (selectedProtection) {
        setTargetPrice(selectedProtection.targetPrice?.toFixed(2) ?? "");
        setStopLossPrice(selectedProtection.stopLossPrice?.toFixed(2) ?? "");
      } else {
        setTargetPrice("");
        setStopLossPrice("");
      }
    }, 0);
    return () => window.clearTimeout(restoreProtection);
  }, [selected.instrumentKey, selectedProtection, researchDraft]);
  const openPositions = useMemo(() => positionSymbols.flatMap((symbol) => {
    const instrument = tradingUniverse.find((item) => item.symbol === symbol);
    const quote = instrument ? marketQuotes[instrument.instrumentKey] ?? marketQuotes[symbol] : marketQuotes[symbol];
    const quoteKey = instrument && marketQuotes[instrument.instrumentKey] ? instrument.instrumentKey : symbol;
    const quoteIsFresh = Boolean(clock && isNormalizedQuoteFresh(quote, marketQuoteUpdatedAt[quoteKey], clock.getTime()));
    const positionLivePrice = symbol === selected.symbol
      ? verifiedLivePrice ?? Number.NaN
      : quoteIsFresh ? quote?.lastPrice ?? Number.NaN : Number.NaN;
    return (["INTRADAY", "DELIVERY"] as const).map((positionProductName) => ({
      ...calculatePosition(orders, symbol, positionLivePrice, positionProductName),
      name: instrument?.name ?? symbol,
      product: positionProductName,
      quoteAvailable: Number.isFinite(positionLivePrice) && positionLivePrice > 0,
    })).filter((position) => position.quantity > 0);
  }), [clock, marketQuoteUpdatedAt, marketQuotes, orders, positionSymbols, selected.symbol, tradingUniverse, verifiedLivePrice]);
  const totalOpenPnl = openPositions.reduce((total, position) => total + position.unrealizedPnl, 0);
  const holdings = useMemo(() => openPositions.filter((position) => {
    const assetType = tradingUniverse.find((item) => item.symbol === position.symbol)?.assetType;
    return position.product === "DELIVERY" && position.side === "LONG" && assetType !== "OPTION" && assetType !== "FUTURE";
  }), [openPositions, tradingUniverse]);
  const holdingsSummary = useMemo(() => holdings.reduce((summary, holding) => {
    const instrument = tradingUniverse.find((item) => item.symbol === holding.symbol);
    const quote = instrument ? marketQuotes[instrument.instrumentKey] ?? marketQuotes[holding.symbol] : marketQuotes[holding.symbol];
    const exitCharges = calculateInstrumentCharges(instrument ?? { assetType: "EQUITY" }, {
      side: "SELL",
      product: "DELIVERY",
      quantity: holding.quantity,
      price: holding.livePrice,
    }).total;
    return {
      invested: summary.invested + holding.averagePrice * holding.quantity,
      current: summary.current + holding.marketValue,
      pnl: summary.pnl + holding.unrealizedPnl,
      dayPnl: summary.dayPnl + holdingPerformance(orders, holding.symbol, holding.livePrice, quote ? quote.lastPrice - quote.netChange : null, clock?.getTime() ?? Date.now()).dayPnl,
      exitCharges: summary.exitCharges + exitCharges,
    };
  }, { invested: 0, current: 0, pnl: 0, dayPnl: 0, exitCharges: 0 }), [holdings, marketQuotes, tradingUniverse, orders, clock]);
  const holdingsDayBase = holdingsSummary.current - holdingsSummary.dayPnl;
  const holdingsDayReturnPercent = holdingsDayBase > 0 ? holdingsSummary.dayPnl / holdingsDayBase * 100 : 0;
  const holdingsTotalReturnPercent = holdingsSummary.invested > 0 ? holdingsSummary.pnl / holdingsSummary.invested * 100 : 0;
  const marketStatus = useMemo(
    () => clock ? getNseMarketStatus(clock, exchangeSession) : { isOpen: false, message: "Checking NSE session…" },
    [clock, exchangeSession],
  );
  const selectedSessionStatus = clock ? instrumentSession(selected, clock) : { isOpen: false, message: "Checking exchange session…" };
  const intradayOrdersAllowed = Boolean(clock && selectedSessionStatus.isOpen && getNseMarketStatus(clock).minutesFromMidnight < instrumentCutoff(selected, clock));
  const marketOrdersAllowed = Boolean(clock && selectedSessionStatus.isOpen);
  const selectedMarketOrdersAllowed = selectedIsWatchOnly ? false : selectedDeltaChartSymbol ? selectedQuoteIsFresh : marketOrdersAllowed;
  const selectedOrderTicketAvailable = !selectedIsWatchOnly && selected.assetType !== "INDEX" && (selectedDeltaChartSymbol ? selectedQuoteIsFresh : true);
  const afterHoursDeliveryEstimate = orderEstimatePrice;
  const afterHoursDeliveryCanQueue = !selectedIsWatchOnly && !selectedDeltaChartSymbol && !marketOrdersAllowed && product === "DELIVERY" && (selected.assetType === "EQUITY" || !selected.assetType) && Number.isFinite(afterHoursDeliveryEstimate) && afterHoursDeliveryEstimate > 0;
  const priceDecimals = currencyPrecision(selected.instrumentKey);
  const orderButtonPriceLabel = verifiedLivePrice?.toFixed(priceDecimals) ?? (afterHoursDeliveryEstimate > 0 ? `${afterHoursDeliveryEstimate.toFixed(2)} est.` : "—");
  const selectedGlobalPosition = globalTrading.account?.positions.find(p => p.symbol === selectedDeltaSymbol);
  const selectedGlobalQuote = selectedDeltaSymbol ? globalTrading.snapshots[selectedDeltaSymbol]?.quote : undefined;
  const selectedOptionPosition = globalTrading.account?.optionPositions?.find(p => p.symbol === selectedDeltaOption);
  const selectedOptionQuote = selectedDeltaOption ? globalTrading.optionSnapshots[selectedDeltaOption]?.quote : undefined;
  const globalOpenPnl = (globalTrading.account?.positions.reduce((sum, p) => sum + (globalTrading.snapshots[p.symbol]?.quote ? positionPnl(p, globalTrading.snapshots[p.symbol]!.quote.mark) : 0), 0) ?? 0)
    + (globalTrading.account?.optionPositions?.reduce((sum, p) => sum + (globalTrading.optionSnapshots[p.symbol]?.quote ? optionPnl(p, globalTrading.optionSnapshots[p.symbol].quote.mark) : 0), 0) ?? 0);
  const chartPnl = selectedDeltaSymbol ? selectedGlobalPosition && selectedGlobalQuote ? positionPnl(selectedGlobalPosition, selectedGlobalQuote.mark) : 0 : selectedDeltaOption ? selectedOptionPosition && selectedOptionQuote ? optionPnl(selectedOptionPosition, selectedOptionQuote.mark) : 0 : selectedPosition.unrealizedPnl;
  const chartPnlVisible = selectedDeltaSymbol ? !!selectedGlobalPosition && freshPerpQuote(selectedGlobalQuote, globalTrading.clock) : selectedDeltaOption ? !!selectedOptionPosition && !!selectedOptionQuote : selectedPosition.quantity > 0 && selectedQuoteIsFresh;
  const chartPnlText = selectedDeltaSymbol || selectedDeltaOption ? formatUsd(chartPnl) : `${chartPnl >= 0 ? "+" : ""}${formatInr(chartPnl)}`;
  function openChartPositions() {
    if (selectedDeltaSymbol || selectedDeltaOption) { setGlobalTicketTab("Positions"); setOrderSheetOpen(true); setDesktopOrderPanelOpen(true); }
    else openPositionsPage();
  }
  const intradayStatusMessage = selectedSessionStatus.isOpen && !intradayOrdersAllowed
    ? "Intraday entry is closed for this session’s auto square-off window"
    : selectedSessionStatus.message;
  const todayOrders = useMemo(() => {
    if (!clock) return [];
    const start = new Date(clock);
    start.setHours(0, 0, 0, 0);
    return orders.filter((order) => getPaperOrderTimestamp(order) >= start.getTime());
  }, [clock, orders]);
  const closedTrades = useMemo(() => buildClosedTrades(orders), [orders]);
  const maxRiskAmount = Number(maxRiskInput);
  const suggestedRiskQuantity = chartStopLossPrice > 0 ? calculateRiskBasedQuantity(visibleLivePrice, chartStopLossPrice, maxRiskAmount, quantityStep) : 0;
  const plannedRisk = chartStopLossPrice > 0 ? Math.abs(visibleLivePrice - chartStopLossPrice) * quantity : Number.NaN;
  const plannedReward = chartTargetPrice > 0 ? Math.abs(chartTargetPrice - visibleLivePrice) * quantity : Number.NaN;
  const rewardRiskRatio = plannedRisk > 0 ? plannedReward / plannedRisk : 0;
  const homeStockOptions = useMemo(() => [...SEARCHABLE_INDEX_TICKERS.map((instrument) => {
    const quote = marketQuotes[instrument.instrumentKey] ?? marketQuotes[instrument.symbol];
    return { symbol: instrument.symbol, name: instrument.name, price: quote?.lastPrice ?? 0, changePercent: quote?.changePercent ?? 0, categories: ["INDEX"], instrumentKey: instrument.instrumentKey, assetType: "INDEX" as const };
  }), ...stockUniverse.filter((instrument) => instrument.assetType !== "INDEX" && instrument.assetType !== "OPTION" && instrument.assetType !== "FUTURE").map((instrument) => {
    const quote = marketQuotes[instrument.instrumentKey] ?? marketQuotes[instrument.symbol];
    return {
      symbol: instrument.symbol,
      name: instrument.name,
      price: quote?.lastPrice ?? instrument.price,
      changePercent: quote?.changePercent ?? instrument.change,
      categories: instrument.categories,
      instrumentKey: instrument.instrumentKey,
      assetType: "EQUITY" as const,
    };
  }), ...[...indianFutures, ...commodityInstruments].map(instrument => ({ symbol: instrument.symbol, name: instrument.name, price: marketQuotes[instrument.instrumentKey]?.lastPrice ?? 0, changePercent: marketQuotes[instrument.instrumentKey]?.changePercent ?? 0, categories: instrument.categories, instrumentKey: instrument.instrumentKey, assetType: instrument.assetType })), ...globalInstruments.map((instrument) => {
    const quote = marketQuotes[instrument.instrumentKey] ?? marketQuotes[instrument.symbol];
    return {
      symbol: instrument.symbol,
      name: instrument.name,
      price: quote?.lastPrice ?? instrument.price,
      changePercent: quote?.changePercent ?? instrument.change,
      categories: instrument.categories,
      instrumentKey: instrument.instrumentKey,
      assetType: instrument.assetType,
      underlyingSymbol: instrument.underlyingSymbol,
      expiry: instrument.expiry,
      strikePrice: instrument.strikePrice,
      optionType: instrument.optionType,
    };
  })], [indianFutures, commodityInstruments, globalInstruments, marketQuotes, stockUniverse]);
  const homeRiskSummary = useMemo(() => {
    const topHolding = holdings.reduce((largest, holding) => holding.marketValue > largest.marketValue ? holding : largest, { symbol: "—", marketValue: 0 });
    const topConcentration = holdingsSummary.current > 0 ? topHolding.marketValue / holdingsSummary.current * 100 : 0;
    return {
      exposure: holdings.every(p=>p.quoteAvailable) ? holdingsSummary.current : Number.NaN,
      topSymbol: topHolding.symbol,
      topConcentration,
      label: (topConcentration >= 40 ? "High" : topConcentration >= 25 ? "Moderate" : "Low") as "Low" | "Moderate" | "High",
    };
  }, [holdings, holdingsSummary.current]);
  const todayClosedPnl = useMemo(() => {
    if (!clock) return 0;
    const todayKey = indiaDateKey(clock);
    return closedTrades.filter((trade) => trade.closedAt > 0 && indiaDateKey(trade.closedAt) === todayKey).reduce((sum, trade) => sum + trade.netPnl, 0);
  }, [clock, closedTrades]);
  const homeOpenDayChange=useMemo(()=>homeOpenChange(orders,openPositions.map(p=>{
    const instrument=tradingUniverse.find(i=>i.symbol===p.symbol),quote=marketQuotes[instrument?.instrumentKey??p.symbol]??marketQuotes[p.symbol];
    return {symbol:p.symbol,product:p.product,price:p.quoteAvailable?p.livePrice:Number.NaN,previousClose:quote?.previousClose??null};
  }),clock?.getTime()??0),[orders,openPositions,tradingUniverse,marketQuotes,clock]);

  // Scheduled portfolio reviews are delivered by the server, never on app resume.
  const pnlToday = pnlDay(clock?.getTime() ?? Date.now());
  const pnlNow = Date.parse(`${pnlToday}T12:00:00+05:30`);
  const showPnlHistory = pnlOpen && (pnlHistoryOnly || pnlTab === "trades") &&
    pnlHistoryReady(pnlScope.asset, paperDataReady, Boolean(globalTrading.account)) && pnlBounds(pnlScope, pnlNow).valid;
  const pnlOpenMarks = useMemo<OpenPnlMark[]>(() => {
    if (!pnlOpen && !homeOpen) return [];
    const marks = openPositions.map((pos): OpenPnlMark => {
      const instrument = tradingUniverse.find(item => item.symbol === pos.symbol);
      const order = orders.find(item => item.symbol === pos.symbol && (item.product ?? "INTRADAY") === pos.product);
      const type = instrument?.assetType ?? order?.assetType, key = instrument?.instrumentKey ?? order?.instrumentKey ?? "";
      const asset = type === "OPTION" || type === "FUTURE" || /^(NSE|BSE|MCX)_FO\|/.test(key) ? "fno"
        : type === "EQUITY" || /^(NSE|BSE)_EQ\|/.test(key) ? "stocks" : "unknown";
      return {symbol: pos.symbol, asset, product: pos.product, value: pos.quoteAvailable ? pos.unrealizedPnl : null};
    });
    for (const pos of globalTrading.account?.positions ?? []) {
      const quote = globalTrading.snapshots[pos.symbol]?.quote;
      marks.push({symbol: pos.symbol, asset: "global", product: pnlDay(pos.openedAt) === pnlToday ? "INTRADAY" : "DELIVERY", value: freshPerpQuote(quote, globalTrading.clock) ? positionPnl(pos, quote.mark) : null});
    }
    for (const pos of globalTrading.account?.optionPositions ?? []) {
      const quote = globalTrading.optionSnapshots[pos.symbol]?.quote;
      marks.push({symbol: pos.symbol, asset: "global", product: pnlDay(pos.openedAt) === pnlToday ? "INTRADAY" : "DELIVERY", value: freshOptionQuote(quote, globalTrading.clock) ? optionPnl(pos, quote.mark) : null});
    }
    return marks;
  }, [pnlOpen, homeOpen, openPositions, orders, tradingUniverse, globalTrading.account, globalTrading.snapshots, globalTrading.optionSnapshots, globalTrading.clock, pnlToday]);
  const globalPnlTrades = useMemo(() => globalClosedTrades(globalTrading.account), [globalTrading.account]);
  const pnlCalendarTrades = useMemo(() => filterPnlTrades([...closedTrades, ...globalPnlTrades], orders, { ...pnlScope, day: null }, pnlNow).sort((a, b) => b.closedAt - a.closedAt || a.id.localeCompare(b.id)), [closedTrades, globalPnlTrades, orders, pnlNow, pnlScope]);
  const pnlScopedTrades = useMemo(() => selectedPnlDateKey ? pnlCalendarTrades.filter(trade => pnlDay(trade.closedAt) === selectedPnlDateKey) : pnlCalendarTrades, [pnlCalendarTrades, selectedPnlDateKey]);
  const pnlDrilledTrades = useMemo(() => {
    if (!pnlDrill) return pnlScopedTrades;
    const ids = new Set(pnlDrill.ids);
    return pnlScopedTrades.filter(trade => ids.has(trade.id));
  }, [pnlScopedTrades, pnlDrill]);
  const drilledReport = useMemo(() => pnlReportingTrades(pnlDrilledTrades, pnlScope.asset === "all"), [pnlDrilledTrades, pnlScope.asset]);
  const pnlVisuals = useMemo(() => summarisePnl(drilledReport), [drilledReport]);
  const reportedOutcomes = useMemo(() => new Map(drilledReport.map(t => [t.id, pnlOutcome(t.netPnl)])), [drilledReport]);
  const visiblePnlTrades = useMemo(() => pnlDrilledTrades.filter(t => pnlHistoryFilter === "all" || reportedOutcomes.get(t.id) === pnlHistoryFilter), [pnlDrilledTrades, pnlHistoryFilter, reportedOutcomes]);
  const visiblePnlSessions = useMemo(() => new Map(showPnlHistory ? pnlSessions(pnlReportingTrades(visiblePnlTrades, pnlScope.asset === "all")).map(s => [s.day, s]) : []), [visiblePnlTrades, pnlScope.asset, showPnlHistory]);
  const tradeSelectionScope = `${pnlOpen}:${selectedPnlDateKey}:${pnlHistoryFilter}:${JSON.stringify(pnlScope)}:${pnlDrill?.label ?? ""}:${pnlTab}`;
  const selectingTrades = tradeSelection?.scope === tradeSelectionScope;
  useTransientBack(Boolean(selectedPnlDateKey && pnlOpen), () => setSelectedPnlDateKey(null));
  useTransientBack(Boolean(selectingTrades && pnlOpen), () => setTradeSelection(null));
  useTransientBack(Boolean(pendingDeleteIds && pnlOpen), () => setPendingDeleteIds(null));
  useTransientBack(showTradeSymbols, () => setShowTradeSymbols(false));
  useTransientBack(orderSheetOpen || desktopTicketOpen, () => { setOrderSheetOpen(false); setDesktopTicketOpen(false); });
  useTransientBack(desktopChartWatchlistOpen, () => setDesktopChartWatchlistOpen(false));
  useTransientBack(riskSizingOpen, () => setRiskSizingOpen(false));
  useTransientBack(fnoTradeDockOpen, () => setFnoTradeDockOpen(false));
  useTransientBack(showApi, () => setShowApi(false));
  useTransientBack(fundsOpen, () => setFundsOpen(false));
  useTransientBack(downloadOpen, () => setDownloadOpen(false));
  useTransientBack(feedbackOpen, () => setFeedbackOpen(false));
  useTransientBack(accountOpen && accountDeleteArmed, () => { if (accountDeleteWorking) return false; setAccountDeleteArmed(false); });
  const selectedTradeIds = selectingTrades ? visiblePnlTrades.filter((trade) => tradeSelection.ids.includes(trade.id)).map((trade) => trade.id) : [];
  const selectingGlobalTrades = selectedTradeIds.length ? selectedTradeIds[0].startsWith('global:') : pnlScope.asset === 'global';
  const selectablePnlTrades = visiblePnlTrades.filter(trade => isGlobalPnlTrade(trade) === selectingGlobalTrades);
  const deletingGlobalTrades = Boolean(pendingDeleteIds?.some(id => id.startsWith('global:')));
  const pendingDeletion = useMemo(() => !pendingDeleteIds ? null : pendingDeleteIds.some(id => id.startsWith('global:')) ? { trades: globalPnlTrades.filter(trade => pendingDeleteIds.includes(trade.id)), error: pendingDeleteIds.every(id => id.startsWith('global:')) ? '' : 'Select trades from one market at a time.' } : prepareClosedTradeDeletion(orders, pendingDeleteIds), [orders, pendingDeleteIds, globalPnlTrades]);
  function toggleTradeSelection(id: string) {
    const sameMarket = selectedTradeIds.filter(selectedId => selectedId.startsWith('global:') === id.startsWith('global:'));
    setTradeSelection({ scope: tradeSelectionScope, ids: sameMarket.includes(id) ? sameMarket.filter((selectedId) => selectedId !== id) : [...sameMarket, id] });
  }
  const paperOrdersById = useMemo(() => new Map(orders.map((order) => [order.id, order])), [orders]);
  const orderMarkerRoles = useMemo(() => {
    const roles = new Map<string, "ENTRY" | "EXIT">();
    closedTrades.forEach((trade) => {
      trade.sourceOrderIds.forEach((orderId, index) => {
        roles.set(orderId, index === trade.sourceOrderIds.length - 1 ? "EXIT" : "ENTRY");
      });
    });
    return roles;
  }, [closedTrades]);
  const selectedTradeMarkers = useMemo<ChartTradeMarker[]>(() => orders
    .filter((order) => order.instrumentKey === selected.instrumentKey || order.symbol === selected.symbol)
    .map((order) => orderTradeMarker(order, orderMarkerRoles.get(order.id) ?? "ENTRY"))
    .filter((marker) => marker.time > 0), [orders, orderMarkerRoles, selected.instrumentKey, selected.symbol]);
  const requestedExitQuantity = Number.parseInt(exitQuantity, 10);
  const safeExitQuantity = selectedPosition.quantity > 0
    ? Math.min(Math.max(quantityStep, Math.floor((Number.isFinite(requestedExitQuantity) ? requestedExitQuantity : quantityStep) / quantityStep) * quantityStep), selectedPosition.quantity)
    : 1;

  function protectionValues() {
    const target = targetPrice.trim() ? Number(targetPrice) : undefined;
    const stopLoss = stopLossPrice.trim() ? Number(stopLossPrice) : undefined;
    return { target, stopLoss };
  }

  function activateRiskTool(nextSide: "BUY" | "SELL") {
    setSide(nextSide);
    const positionMatches = selectedPosition.quantity > 0 && positionProduct === product && selectedPosition.side === (nextSide === "BUY" ? "LONG" : "SHORT");
    // Opening a ticket never creates a target or stop loss.
    setTargetPrice(positionMatches ? selectedProtection?.targetPrice?.toFixed(2) ?? "" : "");
    setStopLossPrice(positionMatches ? selectedProtection?.stopLossPrice?.toFixed(2) ?? "" : "");
  }

  function updateChartRiskLevel(level: "target" | "stopLoss", value: number, committed: boolean) {
    if (selectedDeltaChartSymbol) {
      if (!committed) return;
      const symbol = selectedDeltaChartSymbol;
      const lastCandle = selectedDeltaSymbol && globalCandleScopeRef.current === `${symbol}:${timeframe}` ? globalCandles?.at(-1) : undefined;
      const extreme = lastCandle && lastCandle.time > 0 ? { time: lastCandle.time, high: lastCandle.high, low: lastCandle.low, frame: timeframe } : undefined;
      if (selectedDeltaSymbol && extreme) globalTrading.noteCandle(selectedDeltaSymbol, extreme);
      let error = "Could not save protection. Please try again.";
      void globalTrading.transact((account, perps, options) => {
        try {
          const quote = selectedDeltaOption ? options[symbol]?.quote : perps[symbol]?.quote;
          if (!quote) throw new Error("Waiting for a fresh global quote.");
          return selectedDeltaOption ? moveOptionChartLevel(account, symbol, level, value > 0 ? value : undefined, quote, Date.now()) : moveGlobalChartLevel(account, symbol, level, value, quote, Date.now(), extreme);
        } catch (cause) { error = cause instanceof Error ? cause.message : error; throw cause; }
      }).then(saved => setToast(saved ? `${level === "target" ? "Target" : "Stop loss"} saved · ${symbol} · USD` : error));
      return;
    }
    if (!committed || selectedPosition.quantity <= 0 || selectedPosition.side === "FLAT") return;
    if (Number.isFinite(value) && value <= 0) {
      if (level === "target") setTargetPrice("");
      else setStopLossPrice("");
      saveProtection({
        id: selectedProtection?.id ?? `${new Date().getTime()}-chart-risk`,
        symbol: selected.symbol,
        product: positionProduct,
        side: selectedPosition.side,
        targetPrice: level === "target" ? undefined : selectedProtection?.targetPrice,
        stopLossPrice: level === "stopLoss" ? undefined : selectedProtection?.stopLossPrice,
        createdAt: selectedProtection?.createdAt ?? new Date().getTime(),
      }, selected.symbol, positionProduct);
      setToast(`${level === "target" ? "Take profit" : "Stop loss"} removed · ${selected.symbol}`);
      return;
    }
    if (!verifiedLivePrice || !Number.isFinite(value) || value <= 0) {
      setToast("Live price unavailable. Protection was not placed.");
      return;
    }
    const direction = selectedPosition.side === "LONG" ? 1 : -1;
    const validSide = (value - verifiedLivePrice) * direction * (level === "target" ? 1 : -1) > 0;
    if (!validSide) {
      setToast("That level is already crossed by the live price. Choose a new level.");
      return;
    }
    const formatted = value.toFixed(currencyPrecision(selected.instrumentKey));
    if (level === "target") setTargetPrice(formatted);
    else setStopLossPrice(formatted);
    const nextTarget = level === "target" ? value : selectedProtection?.targetPrice;
    const nextStop = level === "stopLoss" ? value : selectedProtection?.stopLossPrice;
    saveProtection({
      id: selectedProtection?.id ?? `${new Date().getTime()}-chart-risk`,
      symbol: selected.symbol,
      product: positionProduct,
      side: selectedPosition.side,
      targetPrice: nextTarget,
      stopLossPrice: nextStop,
      createdAt: selectedProtection?.createdAt ?? new Date().getTime(),
    }, selected.symbol, positionProduct);
    setToast(`${level === "target" ? "Take profit" : "Stop loss"} paper order placed · ${selected.symbol} · ${selectedPosition.quantity} units at ${formatInr(value)}`);
  }

  function toggleTheme() {
    setTheme((current) => {
      const next = current === "light" ? "neon" : "light";
      localStorage.setItem("papertrade-theme", next);
      return next;
    });
  }

  function copySuggestionContact(value: string, label: string) {
    void navigator.clipboard?.writeText(value);
    setToast(`${label} copied for suggestions`);
  }

  function openFunds(currency: "INR" | "USD") {
    setFundsCurrency(currency);
    setFundsInput("");
    setFundsOpen(true);
  }

  function openHeaderWallet() {
    setNotificationsOpen(false);
    setAccountOpen(false);
    if (selectedDeltaChartSymbol && activeNavigationSection === "trade") { openFunds("USD"); return; }
    try {
      const saved = JSON.parse(localStorage.getItem(homePreferenceKey(user?.id ?? "guest")) ?? "null") as { market?: string } | null;
      openFunds(saved?.market === "global" ? "USD" : "INR");
    } catch { openFunds("INR"); }
  }

  function closeGlobalChartPosition() {
    const symbol = selectedDeltaChartSymbol;
    if (!symbol) return;
    let error = "Could not close this paper position. Please try again.";
    void globalTrading.transact((account, perps, options) => {
      try {
        if (selectedDeltaOption) {
          const p = account.optionPositions?.find(p => p.symbol === symbol), q = options[symbol]?.quote;
          if (!p || !q) throw new Error("Position or live option quote is unavailable.");
          return closeOption(account, symbol, q, p.contracts, Date.now());
        }
        const p = account.positions.find(p => p.symbol === symbol), q = perps[symbol]?.quote;
        if (!p || !q) throw new Error("Position or live quote is unavailable.");
        return closePerp(account, symbol, q, p.contracts, Date.now());
      } catch (cause) { error = cause instanceof Error ? cause.message : error; throw cause; }
    }).then(saved => setToast(saved ? `Paper position closed · ${symbol}` : error));
  }

  async function addVirtualFunds() {
    const requestedAmount = Number(fundsInput);
    try {
      if (fundsCurrency === "USD") {
        if (!globalTrading.account) throw new Error("Global wallet is still loading.");
        const ok = await globalTrading.transact(account => ({ ...account, wallet: addPaperCash(account.wallet, requestedAmount), revision: account.revision + 1 }));
        if (!ok) throw new Error("Dollar wallet could not be saved. Please try again.");
        setToast(`${formatUsd(requestedAmount)} added to your global practice wallet`);
      } else {
        const stored = Number(localStorage.getItem("papertrade-balance") ?? balance);
        const nextBalance = addPaperCash(stored, requestedAmount);
        localStorage.setItem("papertrade-balance", String(nextBalance));
        setBalance(nextBalance);
        setToast(`${formatInr(requestedAmount)} added to your Indian practice wallet`);
      }
      setFundsOpen(false);
    } catch (error) { setToast(error instanceof Error ? error.message : "Could not add practice cash."); }
  }

  async function confirmClosedTradeDeletion() {
    if (!pendingDeleteIds) return;
    if (deletingGlobalTrades) {
      if (globalTrading.busy || pendingDeletion?.error) return;
      try {
        if (!await globalTrading.transact(account => deleteGlobalPnlTrades(account, pendingDeleteIds))) { setToast('Could not delete global P&L trades. Please retry.'); return; }
        setPendingDeleteIds(null); setTradeSelection(null); setPnlTradeMenuId(null);
        setToast(`${pendingDeleteIds.length} global trade${pendingDeleteIds.length === 1 ? '' : 's'} removed from P&L. Wallet unchanged.`);
      } catch { setToast('Could not delete global P&L trades. Please retry.'); }
      return;
    }
    const deletion = prepareClosedTradeDeletion(orders, pendingDeleteIds);
    if (deletion.error || !deletion.removedOrders.length) return;
    const nextBalance = balance + deletion.balanceAdjustment;
    setOrders(deletion.orders);
    setBalance(nextBalance);
    writePaperOrders(deletion.orders);
    localStorage.setItem("papertrade-balance", String(nextBalance));
    const nextProtections = protections.filter((protection) => {
      const affected = deletion.trades.some((trade) => trade.symbol === protection.symbol && trade.product === protection.product);
      return !affected || calculatePosition(deletion.orders, protection.symbol, Number.NaN, protection.product).quantity !== 0;
    });
    setProtections(nextProtections);
    writePaperProtections(nextProtections);
    setPendingDeleteIds(null);
    setTradeSelection(null);
    setPnlTradeMenuId(null);
    setToast(`${deletion.trades.length} trade${deletion.trades.length === 1 ? "" : "s"} deleted and account totals recalculated`);
  }

  function protectionError(direction: "LONG" | "SHORT", referencePrice: number) {
    const { target, stopLoss } = protectionValues();
    if (target !== undefined && (!Number.isFinite(target) || target <= 0)) return "Enter a valid target price";
    if (stopLoss !== undefined && (!Number.isFinite(stopLoss) || stopLoss <= 0)) return "Enter a valid stop-loss price";
    if (direction === "LONG" && target !== undefined && target <= referencePrice) return "Long target must be above the live price";
    if (direction === "LONG" && stopLoss !== undefined && stopLoss >= referencePrice) return "Long stop loss must be below the live price";
    if (direction === "SHORT" && target !== undefined && target >= referencePrice) return "Short target must be below the live price";
    if (direction === "SHORT" && stopLoss !== undefined && stopLoss <= referencePrice) return "Short stop loss must be above the live price";
    return null;
  }

  function saveProtection(protection: PaperProtection | null, symbol: string, protectionProduct: "INTRADAY" | "DELIVERY") {
    const remaining = protections.filter((item) => !(item.symbol === symbol && item.product === protectionProduct));
    const next = protection ? [protection, ...remaining] : remaining;
    setProtections(next);
    writePaperProtections(next);
  }

  function applyProtectionToOpenPosition() {
    if (!selectedPosition.quantity || selectedPosition.side === "FLAT") return;
    if (!verifiedLivePrice) {
      setToast("Live Upstox price unavailable. Protection was not changed.");
      return;
    }
    const error = protectionError(selectedPosition.side, verifiedLivePrice);
    if (error) {
      setToast(error);
      return;
    }
    const { target, stopLoss } = protectionValues();
    if (target === undefined && stopLoss === undefined) {
      saveProtection(null, selected.symbol, positionProduct);
      setToast("Target and stop loss removed");
    } else {
      saveProtection({
        id: `${new Date().getTime()}`,
        symbol: selected.symbol,
        product: positionProduct,
        side: selectedPosition.side,
        targetPrice: target,
        stopLossPrice: stopLoss,
        createdAt: new Date().getTime(),
      }, selected.symbol, positionProduct);
      setToast("Target and stop loss updated");
    }
  }

  function placeOrder() {
    if (referenceKey) return;
    if (isGlobalInstrumentKey(selected.instrumentKey)) { setOrderSheetOpen(true); setGlobalTicketTab("Order"); return; }
    if (selected.assetType === "FUTURE" && !isListedFuture(selected, indiaDateKey(new Date()), Date.now())) {
      setToast("Choose an active futures contract with a verified lot size.");
      return;
    }
    if (researchDraft && researchDraft.instrument.instrumentKey !== selected.instrumentKey) { setResearchDraft(null); setToast("Select the research instrument again to load its trade plan."); return; }
    if (researchDraft && (orderType !== "Market" || side !== "BUY" || product !== "DELIVERY")) { setToast("This research draft uses a delivery market buy. Clear the research draft to start a different order."); return; }
    if (orderType !== "Market") {
      setOrderSheetOpen(false);
      setPriceRequest({ instrument: selected, price: verifiedLivePrice ?? selected.price, mode: "order", side, orderType: orderType === "SL" ? "SL" : "Limit", quantity, product });
      return;
    }
    const currentSession = instrumentSession(selected);
    if (researchDraft && !currentSession.isOpen) { setToast("Research draft saved in the ticket. An open market and fresh quote are required for its protected paper entry."); return; }
    if (!selectedDeltaChartSymbol && !currentSession.isOpen && afterHoursDeliveryCanQueue) {
      if (!Number.isSafeInteger(quantity) || quantity < 1) { setToast("Enter a valid delivery quantity."); return; }
      setOrderSheetOpen(false);
      setPriceRequest({ instrument: selected, price: afterHoursDeliveryEstimate, mode: "order", side, orderType: "Market", quantity, product: "DELIVERY" });
      return;
    }
    if (!selectedDeltaSymbol && !currentSession.isOpen) { setToast(currentSession.message); return; }
    if (!Number.isFinite(quantity) || quantity < 1) return;
    if ((selected.assetType === "OPTION" || selected.assetType === "FUTURE") && quantity % quantityStep !== 0) {
      setToast(`F&O quantity must be a multiple of the ${quantityStep}-unit lot size.`);
      return;
    }
    const executionPrice = verifiedLivePrice;
    if (!executionPrice || !Number.isFinite(executionPrice) || executionPrice <= 0) {
      setToast(selectedDeltaSymbol ? "Live Delta price unavailable. Paper order was not placed." : "Live Upstox price unavailable. Paper order was not placed.");
      return;
    }
    if (researchDraft) {
      const researchError = researchExecutionError(researchDraft, quantity, executionPrice, Number(stopLossPrice), Number(targetPrice));
      if (researchError) { setToast(researchError); return; }
    }
    if (selectedIsWatchOnly) {
      setToast("Brent is available as a watch-only global reference.");
      return;
    }
    if (!selectedDeltaSymbol) {
      if (!marketOrdersAllowed) {
        setToast(selectedSessionStatus.message);
        return;
      }
      if (product === "INTRADAY" && !intradayOrdersAllowed) {
        setToast(intradayStatusMessage);
        return;
      }
    }
    if (isCashDeliveryOrder && side === "SELL") {
      const sellError = validateDeliverySell(orders, selected.symbol, quantity);
      if (sellError) {
        setToast(sellError);
        return;
      }
    }
    const executionCharges = calculateInstrumentCharges(selected, { side, product, quantity, price: executionPrice });
    const executionCapital = paperOrderCapitalValue(selected.assetType, product, quantity, executionPrice);
    if (selected.assetType !== "FUTURE" && side === "BUY" && executionCapital + executionCharges.total > balance) {
      setToast(`Insufficient virtual cash. Required ${formatInr(executionCapital + executionCharges.total)}.`);
      return;
    }
    const intendedDirection = side === "BUY" ? "LONG" : "SHORT";
    const riskError = isCashDeliveryOrder && side === "SELL" ? null : protectionError(intendedDirection, executionPrice);
    if (riskError) {
      setToast(riskError);
      return;
    }
    prepareProtectionAlerts();
    const order: PaperOrder = {
      id: `${new Date().getTime()}`, symbol: selected.symbol, side, quantity, price: executionPrice,
      status: "COMPLETE", time: new Date().toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit", second: "2-digit" }),
      product, createdAt: new Date().getTime(), charges: executionCharges,
      priceSource: selectedQuote?.lastPrice ? "UPSTOX_QUOTE" : "UPSTOX_CANDLE",
      instrumentKey: selected.instrumentKey,
      instrumentName: selected.name,
      assetType: selected.assetType ?? "EQUITY",
      optionType: selected.optionType,
      strikePrice: selected.strikePrice,
      expiry: selected.expiry,
      lotSize: selected.lotSize,
      underlyingKey: selected.underlyingKey,
      underlyingSymbol: selected.underlyingSymbol,
      journalPlan: { strategy: tradeStrategy, thesis: tradeThesis.trim(), confidence: tradeConfidence },
    };
    const futureCash = selected.assetType === "FUTURE" ? futureFillCashDelta(orders, order) : null;
    const currentFuturePosition = futureCash ? calculatePosition(orders, selected.symbol, executionPrice, product) : null;
    const reducingFuture = !!currentFuturePosition && currentFuturePosition.quantity >= quantity &&
      ((currentFuturePosition.side === "LONG" && side === "SELL") || (currentFuturePosition.side === "SHORT" && side === "BUY"));
    if (futureCash && balance + futureCash.cashDelta < 0 && !reducingFuture) {
      setToast(`Insufficient virtual cash for estimated futures margin. Required ${formatInr(-futureCash.cashDelta)}.`);
      return;
    }
    if (futureCash) order.cashDelta = futureCash.cashDelta;
    const nextOrders = [order, ...orders];
    const nextBalance = futureCash ? balance + futureCash.cashDelta : (side === "BUY" ? balance - executionCapital : balance + executionCapital) - executionCharges.total;
    const nextPosition = calculatePosition(nextOrders, selected.symbol, executionPrice, product);
    const requestedProtection = protectionValues();
    const { target, stopLoss } = requestedProtection;
    if ((target !== undefined || stopLoss !== undefined) && nextPosition.quantity > 0 && nextPosition.side === intendedDirection) {
      saveProtection({
        id: `${new Date().getTime()}-risk`,
        symbol: selected.symbol,
        product,
        side: intendedDirection,
        targetPrice: target,
        stopLossPrice: stopLoss,
        createdAt: new Date().getTime(),
      }, selected.symbol, product);
    } else if (!nextPosition.quantity || nextPosition.side !== intendedDirection) {
      saveProtection(null, selected.symbol, product);
    }
    setOrders(nextOrders);
    setBalance(nextBalance);
    writePaperOrders(nextOrders);
    localStorage.setItem("papertrade-balance", String(nextBalance));
    setTargetPrice("");
    setStopLossPrice("");
    setTradeThesis("");
    setResearchDraft(null);
    setOrderSheetOpen(false);
    setToast(`${side === "BUY" ? "Bought" : "Sold"} ${quantity} ${selected.symbol} · charges ${formatInr(executionCharges.total)}`);
  }

  function exitPosition(requestedQuantity: number, requestedPosition?: {
    symbol: string;
    product: "INTRADAY" | "DELIVERY";
    side: "LONG" | "SHORT";
    quantity: number;
    livePrice: number;
  }) {
    const exitInstrument = requestedPosition
      ? tradingUniverse.find((item) => item.symbol === requestedPosition.symbol)
      : selected;
    const exitSide = requestedPosition?.side ?? selectedPosition.side;
    const exitPositionQuantity = requestedPosition?.quantity ?? selectedPosition.quantity;
    const exitProduct = requestedPosition?.product ?? positionProduct;
    const executionPrice = requestedPosition?.livePrice ?? verifiedLivePrice;
    if (!exitInstrument || exitPositionQuantity <= 0 || exitSide === "FLAT") return;
    if (!executionPrice || !Number.isFinite(executionPrice) || executionPrice <= 0) {
      setToast("Live Upstox price unavailable. Position was not exited.");
      return;
    }
    const exitIsDelta = Boolean(deltaSymbolFromInstrumentKey(exitInstrument.instrumentKey));
    if (!exitIsDelta && !instrumentSession(exitInstrument).isOpen) {
      setToast(selectedSessionStatus.message);
      return;
    }
    if (!exitIsDelta && exitProduct === "INTRADAY" && getNseMarketStatus().minutesFromMidnight >= instrumentCutoff(exitInstrument)) {
      setToast(intradayStatusMessage);
      return;
    }
    const exitStep = exitInstrument.assetType === "FUTURE" || exitInstrument.assetType === "OPTION" ? Math.max(1, exitInstrument.lotSize ?? 1) : 1;
    const closingQuantity = Math.min(exitPositionQuantity, Math.max(exitStep, Math.floor(requestedQuantity / exitStep) * exitStep));
    const closingSide = exitSide === "LONG" ? "SELL" : "BUY";
    const exitCharges = calculateInstrumentCharges(exitInstrument, { side: closingSide, product: exitProduct, quantity: closingQuantity, price: executionPrice });
    const order: PaperOrder = {
      id: `${new Date().getTime()}`,
      symbol: exitInstrument.symbol,
      side: closingSide,
      quantity: closingQuantity,
      price: executionPrice,
      status: "COMPLETE",
      time: new Date().toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit", second: "2-digit" }),
      product: exitProduct,
      createdAt: new Date().getTime(),
      charges: exitCharges,
      exitReason: "MANUAL",
      priceSource: marketQuotes[exitInstrument.instrumentKey]?.lastPrice ? "UPSTOX_QUOTE" : "UPSTOX_CANDLE",
      instrumentKey: exitInstrument.instrumentKey,
      instrumentName: exitInstrument.name,
      assetType: exitInstrument.assetType ?? "EQUITY",
      optionType: exitInstrument.optionType,
      strikePrice: exitInstrument.strikePrice,
      expiry: exitInstrument.expiry,
      lotSize: exitInstrument.lotSize,
      underlyingKey: exitInstrument.underlyingKey,
      underlyingSymbol: exitInstrument.underlyingSymbol,
    };
    const futureCash = exitInstrument.assetType === "FUTURE" ? futureFillCashDelta(orders, order) : null;
    if (futureCash) order.cashDelta = futureCash.cashDelta;
    const nextOrders = [order, ...orders];
    const exitCapital = paperOrderCapitalValue(exitInstrument.assetType, exitProduct, closingQuantity, executionPrice);
    const nextBalance = futureCash ? balance + futureCash.cashDelta : (closingSide === "BUY" ? balance - exitCapital : balance + exitCapital) - exitCharges.total;
    setOrders(nextOrders);
    setBalance(nextBalance);
    setExitQuantity(String(exitStep));
    writePaperOrders(nextOrders);
    localStorage.setItem("papertrade-balance", String(nextBalance));
    if (closingQuantity >= exitPositionQuantity) saveProtection(null, exitInstrument.symbol, exitProduct);
    setToast(`Exited ${closingQuantity} ${exitInstrument.symbol} · charges ${formatInr(exitCharges.total)}`);
  }

  function toggleIndicator(name: keyof ChartIndicators) {
    setIndicators((current) => ({ ...current, [name]: !current[name] }));
  }

  async function submitOptionBasket(order: BasketOrder) {
    if (placingBasket.current) throw new Error("A paper basket is already being placed.");
    placingBasket.current = true;
    try { await processOptionBasket(order, "place"); } finally { placingBasket.current = false; }
  }

  async function processOptionBasket(order: BasketOrder, action: "review" | "place"): Promise<number> {
    const owner = walletOwner;
    if (!order.legs.length) throw new Error("Select at least one contract.");
    if (order.market === "crypto") {
      const entries = await Promise.all(order.legs.map(async ({contract}) => {
        const resp = await fetch("/api/global-markets?" + new URLSearchParams({symbol:contract.id}), {cache:"no-store",signal:AbortSignal.timeout(12_000)});
        const data = await resp.json();
        const kind = contract.kind !== "FUT" ? "option" : contract.futureExpiry ? "dated-future" : "perpetual";
        if (!resp.ok || !data.ok || data.kind !== kind || !data.spec || !data.quote) throw new Error("Fresh Delta quotes are unavailable for " + contract.id + ".");
        return [contract.id, {spec:data.spec,quote:data.quote}] as const;
      }));
      if (activeWalletOwner.current !== owner) throw new Error("The paper account changed. Review the basket again.");
      const snapshots: Record<string, DeltaBasketSnapshot> = Object.fromEntries(entries);
      if (action === "review") {
        if (!globalTrading.account) throw new Error("Wait for the USD paper wallet to load.");
        const preview = fillDeltaBasket(globalTrading.account, order, snapshots, Date.now());
        return availablePerpCash(globalTrading.account) - availablePerpCash(preview);
      }
      let reason = "";
      const saved = await globalTrading.transact(account => {
        try { return fillDeltaBasket(account, order, snapshots, Date.now()); }
        catch (error) { reason = error instanceof Error ? error.message : "The basket could not be filled."; throw error; }
      });
      if (!saved) throw new Error(reason || "The USD wallet could not confirm the basket. Check your orders before retrying.");
    } else {
      if (!paperDataReady) throw new Error("Wait for the INR paper account to load.");
      const sample = {instrumentKey: order.legs[0].contract.id, categories: [] as string[], underlyingSymbol: order.rootLabel};
      const checkSession = (at: Date) => {
        const status = instrumentSession(sample,at);
        if (!status.isOpen || order.expiry.slice(0,10) < indiaDateKey(at)) throw new Error("The selected option is outside its trading session.");
      };
      checkSession(new Date());
      const params = new URLSearchParams({keys:order.legs.map(leg=>leg.contract.id).join(","),depth:"1"});
      const resp = await fetch("/api/upstox/quotes?" + params, {cache:"no-store",signal:AbortSignal.timeout(12_000)});
      const data = await resp.json();
      if (!resp.ok || !data.ok || !data.books) throw new Error("Live Upstox order-book quotes are unavailable.");
      if (action === "review") {
        if (activeWalletOwner.current !== owner) throw new Error("The paper account changed. Review the basket again.");
        const cash = Number(localStorage.getItem("papertrade-balance") ?? "1000000");
        const preview = fillIndianBasket(order, data.books, cash, Date.now(), "preview", readPaperOrders());
        return cash - preview.balance;
      }
      if (!navigator.locks) throw new Error("The browser could not lock the paper wallet for this order.");
      await navigator.locks.request("papertrade-inr-option-orders", () => {
        if (activeWalletOwner.current !== owner) throw new Error("The paper account changed. Review the basket again.");
        const now = Date.now();
        checkSession(new Date(now));
        const before = localStorage.getItem("papertrade-balance");
        const currentOrders = readPaperOrders();
        const next = fillIndianBasket(order, data.books as Record<string, IndianBook>, Number(before ?? "1000000"), now, crypto.randomUUID(), currentOrders);
        const nextOrders = [...next.fills].reverse().concat(currentOrders);
        localStorage.setItem("papertrade-balance", String(next.balance));
        try { writePaperOrders(nextOrders); }
        catch (error) {
          if (before === null) localStorage.removeItem("papertrade-balance"); else localStorage.setItem("papertrade-balance", before);
          throw error;
        }
        setOrders(nextOrders); setBalance(next.balance);
        const entered = next.fills.map((fill): Instrument => ({
          symbol:fill.symbol, name:fill.instrumentName ?? fill.symbol, exchange:futuresExchange(fill),
          instrumentKey:fill.instrumentKey!, price:fill.price, change:0, categories:[], assetType:fill.assetType, optionType:fill.optionType,
          lotSize:fill.lotSize, strikePrice:fill.strikePrice, expiry:fill.expiry, underlyingKey:fill.underlyingKey, underlyingSymbol:fill.underlyingSymbol,
        }));
        setDerivativeInstruments(old => [...entered, ...old.filter(item => !entered.some(leg => leg.instrumentKey === item.instrumentKey))]);
      });
    }
    setToast(order.legs.length === 1 ? "Paper order filled." : "Paper strategy basket filled.");
    return 0;
  }

  function openFuturesForUnderlying(underlying: FnoUnderlying) {
    showFutures({ market: "india", rootKey: underlying.instrumentKey, label: underlying.symbol });
  }

  function openFuturesForChart() {
    showFutures({ market: selected.exchange === "DELTA" ? "global" : "india", rootKey: chartFuturesRoot, label: selected.underlyingSymbol ?? selected.symbol });
  }

  function openContractTicket(item: Instrument, side: "BUY" | "SELL") {
    openNavigationSection("trade");
    chooseTradeInstrument(item);
    setSide(side); setOrderType("Market"); setGlobalTicketTab("Order");
    setOrderSheetOpen(true); setDesktopOrderPanelOpen(true);
  }

  function tradeDeltaFromChain(symbol: string, side: "BUY" | "SELL") {
    const item = globalInstruments.find(instrument => instrument.symbol === symbol && instrument.assetType === "OPTION");
    if (!item) { setToast("This option is no longer listed."); return; }
    openContractTicket(item, side);
  }

  function chooseTradeInstrument(item: Instrument, singleChart = false) {
    setPositionsOpen(false);
    setOptionChainOpen(false);
    setFuturesScope(null);
    setDeltaOptionListOpen(false);
    setDesktopChartWatchlistOpen(false);
    setResearchDraft(null);
    if (activeNavigationSection !== "trade" || selected.instrumentKey !== item.instrumentKey || positionsOpen || optionChainOpen || deltaOptionListOpen || futuresScope) rememberLocation();
    const quote = marketQuotes[item.instrumentKey] ?? marketQuotes[item.symbol];
    const price = quote?.lastPrice ?? 0;
    const nextInstrument = { ...item, price: price > 0 ? price : 0 };
    setRecentStocks((current) => [item.symbol, ...current.filter((symbol) => symbol !== item.symbol)].slice(0, 6));
    setSelected(nextInstrument);
    if (isGlobalInstrumentKey(item.instrumentKey) || item.assetType === "FUTURE") setProduct("DELIVERY");
    if (item.assetType === "FUTURE") { setQuantityInput(String(Math.max(1, item.lotSize ?? 1))); setExitQuantity(String(Math.max(1, item.lotSize ?? 1))); }
    if (singleChart || item.assetType !== "OPTION" || isGlobalInstrumentKey(item.instrumentKey)) {
      setWorkspaceMode("trade");
      setSpotInstrument(null);
      setFnoUnderlying(null);
      setFnoFutureInstrument(null);
      setFnoTopMode("SPOT");
      setOptionChainOpen(false);
      setFnoTradeDockOpen(false);
    }
    setShowTradeSymbols(false);
    setTradeSymbolSearch("");
    setTargetPrice("");
    setStopLossPrice("");
    setSidebarOpen(false);
    const url = new URL(window.location.href);
    url.searchParams.set("symbol", item.symbol);
    url.searchParams.set("timeframe", timeframe);
    const nextState = { ...window.history.state, papertradeChart: { instrument: nextInstrument, timeframe }, papertradeFno: !singleChart && item.assetType === "OPTION" && !isGlobalInstrumentKey(item.instrumentKey) };
    window.history.replaceState(nextState, "", url);
  }

  function chooseOptionTradeInstrument(option: Instrument, spot: Instrument) {
    setDerivativeInstruments((current) => current.some((item) => item.instrumentKey === option.instrumentKey)
      ? current.map((item) => item.instrumentKey === option.instrumentKey ? option : item)
      : [option, ...current]);
    chooseTradeInstrument(option);
    setSpotInstrument(spot);
    setQuantityInput(String(Math.max(1, option.lotSize ?? 1)));
    setExitQuantity(String(Math.max(1, option.lotSize ?? 1)));
    setFnoTradeDockOpen(false);
    setWorkspaceMode("fno");
    setFnoListOpen(false);
    setMarketsOpen(false);
    localStorage.setItem(LAST_CHART_STORAGE_KEY, JSON.stringify({ symbol: option.symbol, timeframe, instrument: option, spotInstrument: spot, fnoUnderlying, workspaceMode: "fno", fnoTopMode }));
  }

  function openFnoNormalChart(underlying: FnoUnderlying) {
    const listedInstrument = stockUniverse.find((item) => item.instrumentKey === underlying.instrumentKey || item.symbol === underlying.symbol);
    const quote = marketQuotes[underlying.instrumentKey] ?? marketQuotes[underlying.symbol];
    const normalInstrument = listedInstrument
      ? { ...listedInstrument, price: quote?.lastPrice ?? listedInstrument.price }
      : underlyingToInstrument(underlying, quote?.lastPrice ?? 0);
    chooseTradeInstrument(normalInstrument);
    setFnoUnderlying(underlying);
    const nearestFuture = underlying.futures?.[0];
    setFnoFutureInstrument(nearestFuture ? futureToInstrument(nearestFuture, underlying) : null);
    setFnoTopMode("SPOT");
    setMarketsOpen(false);
    setFnoListOpen(false);
  }

  async function openFnoUnderlying(underlying: FnoUnderlying) {
    if (pendingFno.current) return;
    const controller = new AbortController();
    pendingFno.current = controller;
    setOpeningUnderlyingKey(underlying.instrumentKey);
    setToast(`Opening ${underlying.symbol} spot and option charts…`);
    try {
      const expiries = await loadOptionExpiries(underlying, controller.signal);
      const rows = await loadOptionChain(underlying, expiries[0], controller.signal);
      if (controller.signal.aborted) return;
      const atmRow = nearestAtmRow(rows);
      const contract = defaultOptionSide(atmRow);
      if (!atmRow || !contract) throw new Error("No live ATM option contract is available for this symbol.");
      const nearestFuture = underlying.futures?.[0];
      setFnoUnderlying(underlying);
      setFnoFutureInstrument(nearestFuture ? futureToInstrument(nearestFuture, underlying) : null);
      setFnoTopMode("SPOT");
      chooseOptionTradeInstrument(
        optionToInstrument(contract, atmRow, underlying),
        underlyingToInstrument(underlying, atmRow.underlyingSpotPrice),
      );
      setOptionSplitPercent(50);
      setToast(`${underlying.symbol} opened with the nearest ATM ${contract.optionType}.`);
    } catch (error) {
      if (controller.signal.aborted) return;
      setFnoUnderlying(null);
      setFnoFutureInstrument(null);
      setToast(error instanceof Error ? error.message : "Unable to open this F&O symbol.");
    } finally {
      if (pendingFno.current === controller) { pendingFno.current = null; setOpeningUnderlyingKey(""); }
    }
  }

  async function toggleFnoOptionType() {
    if (!activeFnoUnderlying || !selected.expiry || !selected.strikePrice || pendingFno.current) return;
    const controller = new AbortController();
    pendingFno.current = controller;
    setFnoSwitchingOption(true);
    try {
      const rows = await loadOptionChain(activeFnoUnderlying, selected.expiry, controller.signal);
      if (controller.signal.aborted) return;
      const row = rows.find((item) => item.strikePrice === selected.strikePrice);
      const contract = selected.optionType === "CE" ? row?.put : row?.call;
      if (!row || !contract || contract.marketData.ltp <= 0) throw new Error("The matching Call/Put contract is unavailable.");
      chooseOptionTradeInstrument(optionToInstrument(contract, row, activeFnoUnderlying), underlyingToInstrument(activeFnoUnderlying, row.underlyingSpotPrice));
    } catch (error) {
      if (!controller.signal.aborted) setToast(error instanceof Error ? error.message : "Unable to switch the option contract.");
    } finally {
      if (pendingFno.current === controller) { pendingFno.current = null; setFnoSwitchingOption(false); }
    }
  }

  function beginOptionSplitDrag(event: ReactPointerEvent<HTMLButtonElement>) {
    event.preventDefault();
    event.stopPropagation();
    const container = event.currentTarget.parentElement;
    if (!container) return;
    const bounds = container.getBoundingClientRect();
    const move = (nextEvent: PointerEvent) => {
      nextEvent.preventDefault();
      const percent = ((nextEvent.clientY - bounds.top) / bounds.height) * 100;
      setOptionSplitPercent(Math.max(16, Math.min(84, percent)));
    };
    const stop = () => {
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerup", stop);
      window.removeEventListener("pointercancel", stop);
      document.body.classList.remove("resizing-option-charts");
    };
    document.body.classList.add("resizing-option-charts");
    window.addEventListener("pointermove", move, { passive: false });
    window.addEventListener("pointerup", stop, { once: true });
    window.addEventListener("pointercancel", stop, { once: true });
  }

  function openOrderSheet(nextSide: "BUY" | "SELL") {
    if (selectedIsWatchOnly) { setToast("This global reference has no live paper order contract."); return; }
    if (selected.assetType === "INDEX") { setToast("Indices cannot be traded directly. Choose a stock or F&O contract."); return; }
    if (!selectedDeltaChartSymbol && !instrumentSession(selected).isOpen) setProduct("DELIVERY");
    if (selectedDeltaSymbol || selectedDeltaOption) { setSide(nextSide); setGlobalTicketTab("Order"); setDesktopOrderPanelOpen(true); }
    else if (researchDraft && nextSide === "BUY") { setSide("BUY"); setTargetPrice(researchDraft.target.toFixed(2)); setStopLossPrice(researchDraft.stop.toFixed(2)); }
    else { setResearchDraft(null); activateRiskTool(nextSide); }
    setOrderSheetOpen(true);
  }

  function saveCustomWatchlists(nextLists: CustomWatchlist[]) {
    setCustomWatchlists(nextLists);
    localStorage.setItem(CUSTOM_WATCHLIST_STORAGE_KEY, JSON.stringify(nextLists));
  }

  function openWatchlistPicker(item: Instrument | null) {
    setWatchlistTarget(item);
    setNewWatchlistName("");
    setWatchlistPickerOpen(true);
  }

  function openFnoWatchlistPicker(underlying: FnoUnderlying) {
    const quote = marketQuotes[underlying.instrumentKey] ?? marketQuotes[underlying.symbol];
    const listedInstrument = stockUniverse.find((item) => item.instrumentKey === underlying.instrumentKey || item.symbol === underlying.symbol);
    const instrument = listedInstrument
      ? { ...listedInstrument, price: quote?.lastPrice ?? listedInstrument.price }
      : underlyingToInstrument(underlying, quote?.lastPrice ?? 0);
    setDerivativeInstruments((current) => current.some((item) => item.instrumentKey === instrument.instrumentKey) ? current : [instrument, ...current]);
    openWatchlistPicker(instrument);
  }

  function toggleWatchlistMembership(listId: string) {
    if (!watchlistTarget) return;
    const nextLists = customWatchlists.map((list) => list.id !== listId ? list : {
      ...list,
      symbols: list.symbols.includes(watchlistTarget.symbol)
        ? list.symbols.filter((symbol) => symbol !== watchlistTarget.symbol)
        : [...list.symbols, watchlistTarget.symbol],
    });
    saveCustomWatchlists(nextLists);
  }

  function createCustomWatchlist() {
    const name = newWatchlistName.trim();
    if (!name || customWatchlists.length >= 5) return;
    if (customWatchlists.some((list) => list.name.toLowerCase() === name.toLowerCase())) {
      setToast("A watchlist with this name already exists");
      return;
    }
    const list: CustomWatchlist = {
      id: `${new Date().getTime()}`,
      name,
      symbols: watchlistTarget ? [watchlistTarget.symbol] : [],
    };
    saveCustomWatchlists([...customWatchlists, list]);
    setWatchlist(`custom:${list.id}`);
    setWatchlistLimit(60);
    setWatchlistPickerOpen(false);
    setToast(watchlistTarget ? `${watchlistTarget.symbol} added to ${name}` : `${name} created`);
  }

  function renameCustomWatchlist(listId: string, name: string) {
    const trimmedName = name.trim();
    if (!trimmedName) return;
    saveCustomWatchlists(customWatchlists.map((list) => list.id === listId ? { ...list, name: trimmedName.slice(0, 24) } : list));
  }

  function deleteCustomWatchlist(listId: string) {
    saveCustomWatchlists(customWatchlists.filter((list) => list.id !== listId));
    if (watchlist === `custom:${listId}`) setWatchlist("NIFTY 50");
  }

  function removeStockFromCustomWatchlist(listId: string, symbol: string) {
    saveCustomWatchlists(customWatchlists.map((list) => list.id === listId ? { ...list, symbols: list.symbols.filter((item) => item !== symbol) } : list));
    setToast(`${symbol} removed from watchlist`);
  }

  function openHomeTradeChart(trade: HomeTradeChart) {
    let instrument = trade.instrument;
    if (trade.currency === "USD") {
      instrument = deltaTradeInstrument(trade.symbol, globalInstruments, globalTrading.account);
    } else if (!instrument) {
      const fill = orders.find(order => order.instrumentKey && (!order.status || order.status === "COMPLETE") && (trade.sourceOrderIds?.length
        ? trade.sourceOrderIds.includes(order.id)
        : order.symbol === trade.symbol && (order.product ?? "INTRADAY") === trade.product));
      const listed = tradingUniverse.find(item => item.symbol === trade.symbol && !isGlobalInstrumentKey(item.instrumentKey));
      instrument = fill?.instrumentKey ? instrumentFromPaperOrder(fill, tradingUniverse) : listed;
    }
    if (!instrument || !isSupportedMarketInstrument(instrument)) { setToast(`Chart unavailable for ${trade.symbol}.`); return; }
    pendingChartRestoreRef.current = null;
    openNavigationSection("trade", false);
    chooseTradeInstrument(instrument, true);
    if (trade.currency === "INR" && trade.product) setProduct(trade.product);
  }

  function openPositionChart(symbol: string) {
    const instrument = tradingUniverse.find((item) => item.symbol === symbol);
    if (!instrument) { setToast("This instrument is unavailable."); return; }
    openNavigationSection("trade");
    setSidebarOpen(false);
    setPositionsOpen(false);
    setHoldingsOpen(false);
    setOrdersOpen(false);
    setMarketsOpen(false);
    setPnlOpen(false);
    chooseTradeInstrument(instrument);
    if (instrument.assetType === "OPTION" && instrument.underlyingKey) {
      setWorkspaceMode("fno");
      const knownSpot = stockUniverse.find((item) => item.instrumentKey === instrument.underlyingKey || item.symbol === instrument.underlyingSymbol);
      setSpotInstrument(knownSpot ?? {
        symbol: instrument.underlyingSymbol || "SPOT",
        name: instrument.underlyingSymbol || "Underlying spot",
        exchange: futuresExchange({ instrumentKey: instrument.underlyingKey }),
        price: 0,
        change: 0,
        instrumentKey: instrument.underlyingKey,
        categories: [],
        assetType: /^(?:NSE|BSE)_INDEX\|/.test(instrument.underlyingKey) ? "INDEX" : "EQUITY",
      });
    }
  }

  function openPaperOrderChart(order: PaperOrder) {
    setHomeOpen(false);
    setFnoListOpen(false);
    setOptionChainOpen(false);
    setOrderSheetOpen(false);
    setSidebarOpen(false);
    setPositionsOpen(false);
    setHoldingsOpen(false);
    setOrdersOpen(false);
    setMarketsOpen(false);
    setPnlOpen(false);
    const instrument = instrumentFromPaperOrder(order, tradingUniverse);
    chooseTradeInstrument(instrument);
    if (instrument.assetType === "OPTION" && instrument.underlyingKey) {
      setWorkspaceMode("fno");
      const knownSpot = stockUniverse.find((item) => item.instrumentKey === instrument.underlyingKey || item.symbol === instrument.underlyingSymbol);
      setSpotInstrument(knownSpot ?? {
        symbol: instrument.underlyingSymbol || "SPOT",
        name: instrument.underlyingSymbol || "Underlying spot",
        exchange: futuresExchange({ instrumentKey: instrument.underlyingKey }),
        price: 0,
        change: 0,
        instrumentKey: instrument.underlyingKey,
        categories: [],
        assetType: /^(?:NSE|BSE)_INDEX\|/.test(instrument.underlyingKey) ? "INDEX" : "EQUITY",
      });
    }
  }

  function openHoldingSell(symbol: string, heldQuantity: number) {
    openPositionChart(symbol);
    setProduct("DELIVERY");
    setSide("SELL");
    setQuantityInput(String(heldQuantity));
    setTargetPrice("");
    setStopLossPrice("");
    setOrderSheetOpen(true);
  }

  function openPositionsPage() {
    if (positionsOpen) return;
    rememberLocation();
    setPositionsOpen(true);
  }

  function showFutures(scope: FuturesScope) {
    rememberLocation();
    setFuturesScope(scope);
    setFields(current => ({ ...current, "futures.query": "", "futures.group": "All", "futures.limit": 35 }));
  }

  function showOptionChain(delta = false) {
    rememberLocation();
    if (delta) setDeltaOptionListOpen(true);
    else setOptionChainOpen(true);
  }

  function closeNavigationPage() {
    if (!navigationHistory.back()) openNavigationSection("home", false);
  }

  function openNavigationSection(section: NavigationSection, remember = true) {
    setNotificationsOpen(false);
    setAccountOpen(false);
    if (section === "fundamentals") setAnalysisVisited(true);
    setFundamentalsOpen(section === "fundamentals");
    if (remember && (section !== activeNavigationSection || notificationsOpen || accountOpen || positionsOpen || optionChainOpen || deltaOptionListOpen || futuresScope || (section === "home" && fields["home.market"] && fields["home.market"] !== "all"))) {
      rememberLocation();
    }
    setOptionChainOpen(false);
    setDeltaOptionListOpen(false);
    setFuturesScope(null);
    setOrderSheetOpen(false);
    setDesktopTicketOpen(false);
    setDesktopChartWatchlistOpen(false);
    setFnoTradeDockOpen(false);
    if (section === "home") {
      if (remember) setFields(current => Object.fromEntries(Object.entries(current).filter(([key]) => !key.startsWith("home."))));
      setHomeOpen(true);
      setSidebarOpen(false); setPositionsOpen(false); setHoldingsOpen(false); setOrdersOpen(false); setMarketsOpen(false); setPnlOpen(false);
      setFnoListOpen(false); setOptionChainOpen(false); setOrderSheetOpen(false); setFnoTradeDockOpen(false);
      return;
    }
    setHomeOpen(false);
    if (section === "trade") {
      setSidebarOpen(false); setPositionsOpen(false); setHoldingsOpen(false); setOrdersOpen(false); setMarketsOpen(false); setPnlOpen(false);
      setFnoListOpen(false);
      if (remember && selected.assetType === "OPTION" && spotInstrument) closeFnoWorkspace();
      else setWorkspaceMode("trade");
      return;
    }
    if (section === "fno") {
      setSidebarOpen(false); setPositionsOpen(false); setHoldingsOpen(false); setOrdersOpen(false); setMarketsOpen(false); setPnlOpen(false);
      if (selected.assetType === "OPTION" && spotInstrument) {
        setWorkspaceMode("fno");
        setFnoListOpen(false);
        return;
      }
      const saved = lastFnoWorkspaceRef.current;
      if (!saved) {
        setWorkspaceMode("fno");
        setFnoListOpen(true);
        return;
      }
      setSelected(saved.option);
      setSpotInstrument(saved.spot);
      setFnoUnderlying(saved.underlying);
      setFnoFutureInstrument(saved.future);
      setFnoTopMode(saved.topMode);
      setWorkspaceMode("fno");
      setFnoListOpen(false);
      return;
    }
    setFnoListOpen(false);
    setSidebarOpen(section === "watchlist");
    setPositionsOpen(false);
    setHoldingsOpen(section === "holdings");
    setOrdersOpen(section === "orders");
    setMarketsOpen(section === "markets");
    if (section === "pnl") {
      setPnlHistoryOnly(false);
      setPnlTab("overview");
      setPnlScope(readPnlScope());
      setPnlDrill(null);
      setPnlHistoryFilter("all");
      setSelectedPnlDateKey(null);
    }
    setPnlOpen(section === "pnl");
  }

  function fillPriceOrder(task: PriceTask, executionPrice: number): string | null {
    if (isGlobalInstrumentKey(task.instrument.instrumentKey)) return "Use the Crypto order ticket for this instrument.";
    if (!paperDataReady) return "Paper account is not ready. Please queue the order again.";
    const invalid = priceTaskError(task);
    if (invalid) return invalid;
    if (!instrumentSession(task.instrument).isOpen) return "Market is closed.";
    if (task.product === "INTRADAY" && getNseMarketStatus().minutesFromMidnight >= instrumentCutoff(task.instrument)) return "Intraday trading is closed.";
    const instrument = task.instrument;
    const currentOrders = readPaperOrders();
    if (currentOrders.some(o => o.id === task.id)) return null;
    const storedCash = Number(localStorage.getItem("papertrade-balance"));
    const currentCash = Number.isFinite(storedCash) ? storedCash : balance;
    const position = calculatePosition(currentOrders, instrument.symbol, executionPrice, task.product);
    const reduces = position.quantity >= task.quantity && ((position.side === "LONG" && task.side === "SELL") || (position.side === "SHORT" && task.side === "BUY"));
    if (instrument.assetType === "FUTURE" && !isListedFuture(instrument, indiaDateKey(new Date()), Date.now())) return "This futures contract is expired or its lot size is unavailable.";
    if (instrument.expiry && instrument.expiry.slice(0,10) < indiaDateKey(new Date())) return "The derivative has expired.";
    if (task.product === "DELIVERY" && task.side === "SELL" && !["OPTION", "FUTURE"].includes(instrument.assetType ?? "")) {
      const error = validateDeliverySell(currentOrders, instrument.symbol, task.quantity); if (error) return error;
    }
    const charges = calculateInstrumentCharges(instrument, { side: task.side, product: task.product, quantity: task.quantity, price: executionPrice });
    const capital = paperOrderCapitalValue(instrument.assetType, task.product, task.quantity, executionPrice);
    if (instrument.assetType !== "FUTURE" && !reduces && capital + charges.total > currentCash) return "Insufficient virtual cash at the trigger price.";
    const now = Date.now();
    const order: PaperOrder = { ...instrument, id: task.id, symbol: instrument.symbol, instrumentName: instrument.name, side: task.side, product: task.product, quantity: task.quantity, price: executionPrice, status: "COMPLETE", createdAt: now, time: new Date(now).toLocaleTimeString("en-IN"), charges, priceSource: "UPSTOX_QUOTE" };
    const futureCash = instrument.assetType === "FUTURE" ? futureFillCashDelta(currentOrders, order) : null;
    if (futureCash && currentCash + futureCash.cashDelta < 0 && !reduces) return "Insufficient virtual cash for estimated futures margin at the trigger price.";
    if (futureCash) order.cashDelta = futureCash.cashDelta;
    const next = [order, ...currentOrders];
    const nextBalance = futureCash ? currentCash + futureCash.cashDelta : currentCash + (task.side === "BUY" ? -capital : capital) - charges.total;
    setOrders(next); setBalance(nextBalance); writePaperOrders(next); localStorage.setItem("papertrade-balance", String(nextBalance));
    const nextPosition = calculatePosition(next, instrument.symbol, executionPrice, task.product);
    if (!nextPosition.quantity || nextPosition.side !== position.side) saveProtection(null, instrument.symbol, task.product);
    return null;
  }

  function validateQueuedPriceOrder(task: PriceTask): string | null {
    if (isGlobalInstrumentKey(task.instrument.instrumentKey)) return "Use the Crypto order ticket for this instrument.";
    if (task.instrument.assetType === "FUTURE" && !isListedFuture(task.instrument, indiaDateKey(new Date()), Date.now())) return "Choose an active futures contract with a verified lot size.";
    if (!paperDataReady) return "Please wait for your paper account to load.";
    const position = calculatePosition(orders, task.instrument.symbol, task.price, task.product);
    const reduces = position.quantity >= task.quantity && ((position.side === "LONG" && task.side === "SELL") || (position.side === "SHORT" && task.side === "BUY"));
    if (task.product === "DELIVERY" && task.side === "SELL" && !["OPTION", "FUTURE"].includes(task.instrument.assetType ?? "")) {
      const error = validateDeliverySell(orders, task.instrument.symbol, task.quantity); if (error) return error;
    }
    const charges = calculateInstrumentCharges(task.instrument, { side: task.side, product: task.product, quantity: task.quantity, price: task.price });
    const capital = paperOrderCapitalValue(task.instrument.assetType, task.product, task.quantity, task.price);
    if (task.instrument.assetType === "FUTURE") {
      const estimate: PaperOrder = { id: String(Date.now()), symbol: task.instrument.symbol, side: task.side, quantity: task.quantity, price: task.price, status: "COMPLETE", time: "", product: task.product, charges, instrumentKey: task.instrument.instrumentKey, assetType: "FUTURE" };
      const cash = futureFillCashDelta(orders, estimate);
      if (!reduces && balance + cash.cashDelta < 0) return `Insufficient virtual cash. Estimated futures margin: ${formatInr(-cash.cashDelta)}.`;
    } else if (!reduces && capital + charges.total > balance) return `Insufficient virtual cash. Estimated requirement: ${formatInr(capital + charges.total)}.`;
    return null;
  }

  const rememberScanner = useCallback((label: string) => {
    setRecentScanners((current) => [label, ...current.filter((item) => item !== label)].slice(0, 4));
  }, []);

  function closeAccountModal() {
    if (accountDeleteWorking) return;
    if (!navigationHistory.back()) setAccountOpen(false);
    setAccountDeleteArmed(false);
    setAccountDeleteError("");
  }

  async function permanentlyDeleteAccount() {
    if (accountDeleteWorking) return;
    setAccountDeleteWorking(true);
    setAccountDeleteError("");
    try {
      await deleteAccount();
      setAccountOpen(false); setAccountDeleteArmed(false);
    } catch (deletionError) {
      setAccountDeleteError(deletionError instanceof Error ? deletionError.message : "Account deletion failed. Please try again.");
    } finally {
      setAccountDeleteWorking(false);
    }
  }

  const tradingScanner = (universe: TradingGroup) => <TradingWatchlist universe={universe} instruments={stockUniverse} underlyings={fnoUnderlyings} search={""} active={marketsOpen} onOpen={(instrument, frame, time) => {
            const history = { token: Date.now(), date: new Date((time + 19800) * 1000).toISOString().slice(0, 10) };
            if (selected.instrumentKey === instrument.instrumentKey) setChartHistory(history);
            else pendingTradingHistory.current = history;
            openNavigationSection("trade", false);
            chooseTradeInstrument(instrument);
            setTimeframe(frame);
            setIndicators((current) => ({ ...current, psbb: true, rsi: true }));
            const url = new URL(window.location.href);
            url.searchParams.set("timeframe", frame);
            window.history.replaceState({ ...window.history.state, papertradeChart: { instrument, timeframe: frame } }, "", url);
          }} />;

  const openSilverOptions = selected.instrumentKey === "DELTA|SLVONUSD"
    ? () => setEntryBuilder({ initialMarket: "crypto", initialRoot: BINANCE_SILVER_ROOT, initialExpiry: "" })
    : undefined;
  const chartSymbolControlProps = {
    instrument: selected, venue: selectedVenueLabel, expanded: showTradeSymbols,
    onToggle: () => setShowTradeSymbols(value => !value), compared: !!comparedSymbols.length,
    onCompare: () => { setShowTimeframeMenu(false); setShowChartFunctions(false); setShowChartStyleMenu(false); setShowComparePicker(true); },
    onOptions: selectedDeltaOptions?.length ? () => showOptionChain(true) : openSilverOptions ?? (selectedFnoUnderlying?.optionContracts ? () => void openFnoUnderlying(selectedFnoUnderlying) : undefined),
    onFutures: hasChartFutures ? openFuturesForChart : undefined,
    optionsDisabled: openingUnderlyingKey === selectedFnoUnderlying?.instrumentKey, styled: chartStyle !== 'candles',
    onStyle: () => { setShowTimeframeMenu(false); setShowChartFunctions(false); setShowComparePicker(false); setShowChartStyleMenu(true); },
    query: tradeSymbolSearch, onQuery: setTradeSymbolSearch, matches: tradeSymbolMatches,
    onChoose: chooseTradeInstrument, venueLabel: instrumentVenueLabel,
  };
  return (
    <WorkspaceNavigation.Provider value={{ fields, setFields, remember: rememberLocation, back: navigationHistory.back }}>
    <StockLogoProvider instruments={tradingUniverse}>
    <OptionDeskContext.Provider value={{ owner: walletOwner, available: { INR: paperDataReady ? balance : null, USD: globalTrading.account ? availablePerpCash(globalTrading.account) : null },
      tradeDelta: tradeDeltaFromChain, placeBasket: submitOptionBasket, reviewBasket: order => processOptionBasket(order, "review"), openIndianOrder: setChainOrder, chartMcx: item => {
      openNavigationSection("trade"); chooseTradeInstrument(item); setWorkspaceMode("trade"); setSpotInstrument(null);
      setDerivativeInstruments(old => [item, ...old.filter(contract => contract.instrumentKey !== item.instrumentKey)]);
    } }}>
    <main className="terminal-shell" data-theme={theme} data-density={uiDensity} data-motion={uiPreferencesReady && motionEnabled ? "full" : "reduced"} data-platform={isAndroidApp ? "android" : "web"} data-desktop-cleanup={desktopBrowser ? "true" : undefined} data-section={desktopBrowser && positionsOpen ? "positions" : activeNavigationSection}>
      {futuresScope && <FuturesTradeDialog scope={futuresScope} instruments={listedFutures} loading={pickerFeeds.includes(null)}
        onRetry={() => { setFuturesFeed({ india: null, global: null, mcx: null }); setFuturesRefresh(count => count + 1); }}
        warning={pickerFeeds.filter(Boolean).join(" ")} onClose={closeNavigationPage} onTrade={(item, side) => {
          const now = new Date();
          if (!isListedFuture(item, indiaDateKey(now), now.getTime())) { setToast("This contract has expired."); return; }
          setFuturesScope(null); openContractTicket(item, side);
        }}/>}
      {entryBuilder && <StrategyDialog context={entryBuilder} onClose={() => setEntryBuilder(undefined)}/>}
      {chainOrder && <ChainOrderDialog order={chainOrder} onClose={() => setChainOrder(null)}/>}
      <PushNotificationBridge userId={user?.id} reviewCount={closedTrades.filter(trade => indiaDateKey(trade.closedAt) === indiaDateKey(clock || Date.now())).length} />
      <SessionOpenAlerts />
      <PaperTradeToneListener />
      <VolumeShockerAlerts instruments={volumeShockerWatch} />
      <PriceActions key={user?.id ?? "local"} ownerId={user?.id ?? "local"} globalSymbol={selectedDeltaSymbol} request={priceRequest} onClose={() => setPriceRequest(null)} onFill={fillPriceOrder} onValidate={validateQueuedPriceOrder} marketOpen={paperDataReady && marketStatus.isOpen} instrumentOpen={i => paperDataReady && instrumentSession(i).isOpen} instrumentIntradayOpen={i => instrumentSession(i).isOpen && getNseMarketStatus().minutesFromMidnight < instrumentCutoff(i)} intradayOpen={intradayOrdersAllowed} onNotice={setToast} onTasksChange={setPriceTasks} onHomeAlertsChange={setHomeAlerts} homeAlertRequest={homeAlertRequest} timeframe={timeframe} onOpenTechnical={(instrument, frame) => { openNavigationSection("trade"); chooseTradeInstrument(instrument); setTimeframe(frame); }} onCreateAlert={() => setPriceRequest({ instrument: selected, price: verifiedLivePrice ?? selected.price, mode: "alert" })} triggerHost={activeNavigationSection === "fno" ? fnoPriceActionsHost : priceActionsHost} visible={activeNavigationSection === "trade" || activeNavigationSection === "fno"} />
      <header className="topbar">
        {desktopBrowser && navigationHistory.backLabel ? <div className="brand brand-navigation">
          <button type="button" className="brand-back" aria-label={hasTransientBackLayer() ? "Go back" : backTitle} title={hasTransientBackLayer() ? "Go back" : backTitle} onClick={navigationHistory.back}><ArrowLeft size={20}/></button>
          <button type="button" aria-label="Open PaperTrade home" onClick={() => openNavigationSection("home")}>PaperTrade <b>IN</b></button>
        </div> : <Brand onClick={() => openNavigationSection("home")} />}
        <nav className="main-nav" aria-label="Main navigation">
          <button className={!(desktopBrowser && positionsOpen) && activeNavigationSection === "home" ? "nav-active" : ""} onClick={() => openNavigationSection("home")}><Home className="desktop-nav-icon" size={16} aria-hidden="true"/>Home</button>
          <button className={!(desktopBrowser && positionsOpen) && ["trade", "fno"].includes(activeNavigationSection) ? "nav-active" : ""} onClick={() => openNavigationSection("trade")}><LineChart className="desktop-nav-icon" size={16} aria-hidden="true"/>Charts</button>
          <button className={!(desktopBrowser && positionsOpen) && activeNavigationSection === "holdings" ? "nav-active" : ""} onClick={() => openNavigationSection("holdings")}><BriefcaseBusiness className="desktop-nav-icon" size={16} aria-hidden="true"/>Holdings</button>
          <button className={`desktop-nav-positions${desktopBrowser && positionsOpen ? " nav-active" : ""}`} aria-current={desktopBrowser && positionsOpen ? "page" : undefined} onClick={openPositionsPage}>Positions</button>
          <button className={!(desktopBrowser && positionsOpen) && activeNavigationSection === "orders" ? "nav-active" : ""} onClick={() => openNavigationSection("orders")}><BookOpenCheck className="desktop-nav-icon" size={16} aria-hidden="true"/>Orders</button>
          <button className={!(desktopBrowser && positionsOpen) && marketNavigationActive ? "nav-active" : ""} onClick={() => openNavigationSection("watchlist")}><Bookmark className="desktop-nav-icon" size={16} aria-hidden="true"/>Watchlist</button>
          <button className={!(desktopBrowser && positionsOpen) && activeNavigationSection === "fundamentals" ? "nav-active" : ""} aria-label="Fundamental Analysis" title="Fundamental Analysis" onClick={() => openNavigationSection("fundamentals")}><ChartNoAxesCombined className="desktop-nav-icon" size={16} aria-hidden="true"/>Analysis</button>
          <button className={!(desktopBrowser && positionsOpen) && activeNavigationSection === "pnl" ? "nav-active" : ""} onClick={() => openNavigationSection("pnl")}><Activity className="desktop-nav-icon" size={16} aria-hidden="true"/>P&amp;L</button>
        </nav>
        <span className="desktop-workspace-title">{currentScreenName}</span>
        <div className="top-actions">
          <div className={`market-status ${feedStatus.mode}`} title={feedStatus.mode === "live" ? "Live Upstox data" : "Live data unavailable"} aria-label={feedStatus.mode === "live" ? "Live market data connected" : "Live market data unavailable"}>
            <span /> <span className="market-status-text">{feedStatus.mode === "live" ? "Live data" : "Data offline"}</span>
          </div>
          {desktopBrowser && <button type="button" className="funds-button" aria-label="Practice wallet" onClick={openHeaderWallet} title="Manage practice wallets"><WalletCards size={16} /> Wallet</button>}
          {!isAndroidApp && <button className="download-button" onClick={() => setDownloadOpen(true)} title="Get the mobile app"><Download size={16} /> Get app</button>}
          {!isAndroidApp && !desktopBrowser && <button className="api-button" onClick={() => setShowApi(true)}><Cable size={16} /> Broker API</button>}
          <button className="suggestion-button" onClick={() => setFeedbackOpen(true)} aria-label="Send suggestions" title="Send suggestions"><MessageCircle size={16} /><span>Suggestions</span></button>
          <NotificationCenter open={notificationsOpen} setOpen={open => {
            if (open) { rememberLocation(); setNotificationsOpen(true); }
            else if (!navigationHistory.back()) setNotificationsOpen(false);
          }} onNavigate={href => {
            const url = new URL(href, window.location.href);
            if (url.origin !== window.location.origin || url.pathname !== "/") return false;
            const section = url.searchParams.get("screen");
            if (section === "pnl" || section === "fundamentals") { openNavigationSection(section); return true; }
            const item = tradingUniverse.find(instrument => instrument.symbol === url.searchParams.get("symbol"));
            if (!item) return false;
            openNavigationSection("trade"); chooseTradeInstrument(item);
            const frame = url.searchParams.get("timeframe");
            if (frame && periods.includes(frame)) setTimeframe(frame);
            return true;
          }} />
          {!desktopBrowser && <button type="button" className="icon-button header-wallet-button" onClick={openHeaderWallet} aria-label="Practice wallet" title="Practice wallet"><WalletCards size={19} /></button>}
          <button type="button" className="icon-button theme-toggle" onClick={toggleTheme} aria-label={theme === "neon" ? "Use light theme" : "Use neon dark theme"} title={theme === "neon" ? "Use light theme" : "Use dark theme"}>{theme === "neon" ? <Sun size={19} /> : <Moon size={19} />}</button>
          {authConfigured && user && <button className="profile-button account-button" onClick={() => { if (accountOpen) { closeAccountModal(); return; } rememberLocation(); setAccountDeleteArmed(false); setAccountDeleteError(""); setAccountOpen(true); }} aria-expanded={accountOpen} aria-label="Open account" title={user.email ?? "Account"}>{user.user_metadata?.avatar_url ? <Image unoptimized width={36} height={36} src={user.user_metadata.avatar_url as string} alt="" referrerPolicy="no-referrer" /> : <UserRound size={18} />}</button>}
        </div>
      </header>

      {!holdingsOpen && !homeOpen && <div className={`workspace section-${activeNavigationSection} ${(desktopBrowser ? desktopTicketOpen || orderSheetOpen : desktopOrderPanelOpen) ? "" : "order-panel-collapsed"}`}>
        <aside className={`watchlist-panel ${sidebarOpen || desktopBrowser && desktopChartWatchlistOpen ? "mobile-open" : ""}`}>
          <button className="desktop-chart-watchlist-close" aria-label="Close chart watchlist" onClick={() => setDesktopChartWatchlistOpen(false)}><X size={17}/></button>
          {sidebarOpen && <div className="watchlist-market-header">

            <MarketSectionTabs scannerGroup={marketsInitialGroup} active="WATCHLIST" onChange={(section) => {
              if (section === "WATCHLIST") return;
              openNavigationSection("markets");
              setMarketsInitialGroup(section);
            }} />
          </div>}
          <WatchlistTabs onReorder={setWatchlistOrder} activeId={watchlist} choices={watchlistChoices} onSelect={(id) => { if (id !== watchlist) rememberLocation(); setWatchlist(id); setWatchlistLimit(60); if (id === "Indices" || id === "F&O") setSearch(""); }} onNewList={() => openWatchlistPicker(null)} />
          {!derivativeList && <div className="search-box"><Search size={16} /><input aria-label="Search watchlist" value={search} onChange={(event) => { setSearch(event.target.value); setWatchlistLimit(60); }} placeholder="Search all NSE stocks" />{search && <button type="button" className="icon-button" aria-label="Clear watchlist search" onClick={() => { setSearch(''); setWatchlistLimit(60); }}><X size={16} /></button>}</div>}
          {!sidebarOpen && <div className="watchlist-selector-row"><CompactSelectorButton label="Current watchlist" value={`${activeWatchlistName} · ${activeWatchlistCount}`} onClick={() => setShowWatchlistSelector(true)} /></div>}
          {!sidebarOpen && showWatchlistSelector && <WatchlistSelector activeId={watchlist} choices={watchlistChoices} onSelect={(id) => { if (id !== watchlist) rememberLocation(); setWatchlist(id); setWatchlistLimit(60); if (id === "Indices" || id === "F&O") setSearch(""); setShowWatchlistSelector(false); }} onNewList={() => { setShowWatchlistSelector(false); openWatchlistPicker(null); }} onClose={() => setShowWatchlistSelector(false)} />}
          {activeCustomList && <div className="custom-list-bar"><b>{activeCustomList.name}</b><span>{activeCustomList.symbols.length} stocks</span><button onClick={() => openWatchlistPicker(null)}>Edit list</button></div>}
          {derivativeList && sidebarOpen ? <FnoListsWorkspace key={derivativeList} list={derivativeList} quotes={marketQuotes} starredSymbols={customWatchlistSymbols} onQuoteKeysChange={setFnoListQuoteKeys} onSelect={openFnoNormalChart} onFutureSelect={openFuturesForUnderlying} onStar={openFnoWatchlistPicker} /> : <div className="instrument-list">
            {visibleInstruments.map((item) => {
              const quote = marketQuotes[item.instrumentKey] ?? marketQuotes[item.symbol];
              const price = quote?.lastPrice ?? 0;
              const changeAvailable = Boolean(quote && quote.changeAvailable !== false && quote.previousClose > 0);
              const change = quote?.changePercent ?? 0;
              const netChange = quote?.netChange ?? 0;
              const saved = customWatchlists.some((list) => list.symbols.includes(item.symbol));
              return (
                <div key={item.symbol} className={`instrument-row ${selected.symbol === item.symbol ? "selected" : ""}`} role="button" tabIndex={0} onClick={() => chooseTradeInstrument(item)} onKeyDown={(event) => { if (event.key === "Enter" || event.key === " ") chooseTradeInstrument(item); }}>
                  <StockLogo {...item} />
                  <span className="instrument-name"><b>{item.symbol}</b><small>{item.name}</small></span>
                  {desktopBrowser && activeNavigationSection === "watchlist" && <>
                    <span className="desktop-watchlist-trend"><DesktopPriceLine instrumentKey={item.instrumentKey} label={item.symbol} reference={quote?.previousClose} referenceAt={quote?.updatedAt}/></span>
                    <DesktopWatchlistFacts quote={quote}/>
                  </>}
                  <span className="instrument-price"><b>{price > 0 ? price.toLocaleString("en-IN", { minimumFractionDigits: 2 }) : "—"}</b><small className={`market-move-line ${price > 0 ? change >= 0 ? "positive" : "negative" : ""}`}>{price > 0 ? changeAvailable ? formatSignedMarketMove(netChange, change) : "—" : <CandleLoader compact label="Loading quote" />}</small></span>
                  {activeCustomList?.symbols.includes(item.symbol) ? (
                    <button className="watchlist-star remove" onClick={(event) => { event.stopPropagation(); removeStockFromCustomWatchlist(activeCustomList.id, item.symbol); }} aria-label={`Remove ${item.symbol} from ${activeCustomList.name}`}><X size={15} /></button>
                  ) : (
                    <button className={`watchlist-star ${saved ? "saved" : ""}`} onClick={(event) => { event.stopPropagation(); openWatchlistPicker(item); }} aria-label={`Add ${item.symbol} to a custom watchlist`}><Star size={15} fill={saved ? "currentColor" : "none"} /></button>
                  )}
                </div>
              );
            })}
            {watchlistLoading && <CandleLoader label="Loading NSE stocks" />}
            {!watchlistLoading && !filtered.length && <div className="empty-list">No matching NSE stocks.</div>}
            {visibleInstruments.length < filtered.length && <button className="load-more-stocks" onClick={() => setWatchlistLimit((value) => value + 60)}>Load 60 more <small>{visibleInstruments.length} of {filtered.length}</small></button>}
          </div>}
        </aside>

        <section className="chart-area">
          <section className="trade-cockpit" aria-label="Trade workspace controls">
          <div className="instrument-header">
            <div className="trade-identity-cluster">
              <div className="trade-context-line">
                <span className={`trade-feed-chip ${selectedQuoteIsFresh && selectedMarketOrdersAllowed ? "live" : "waiting"}`} title={referenceKey ? activeReference?.source : selectedDeltaChartSymbol ? "Delta Exchange India market data" : selectedSessionStatus.message}><i />{selectedIsWatchOnly ? "WATCH" : !selectedMarketOrdersAllowed && !selectedDeltaChartSymbol ? "CLOSED" : selectedQuoteIsFresh ? "LIVE" : "SYNCING"}</span>
                <span>{!isGlobalInstrumentKey(selected.instrumentKey) ? "Paper practice" : referenceKey ? "Market data · USD" : "Crypto practice"}</span>
              </div>
              <div ref={tradeSymbolPickerRef} className="instrument-title trade-symbol-picker">
                <ChartSymbolControls {...chartSymbolControlProps}/>
              </div>
            </div>
            {referenceKey ? <div className="quote-block">
              <strong>{lastReferenceBar ? formatUsd(lastReferenceBar.close) : "—"}</strong>
              <span>{lastReferenceBar && activeReference ? `${activeReference.source} · Candle ${new Date(lastReferenceBar.time * 1000).toLocaleString("en-IN", ["1D", "1W", "1M", "1Y"].includes(timeframe) ? { dateStyle: "medium", timeZone: "UTC" } : { dateStyle: "short", timeStyle: "short" })}` : "Waiting for market data"}</span>
            </div> : <div className="quote-block"><strong>{verifiedLivePrice ? verifiedLivePrice.toLocaleString("en-IN", { minimumFractionDigits: priceDecimals, maximumFractionDigits: priceDecimals }) : "—"}</strong><span className={selectedChange >= 0 ? "positive" : "negative"}>{selectedChangeAvailable ? `${selectedNetChange >= 0 ? "+" : ""}${selectedNetChange.toFixed(2)} (${selectedChange >= 0 ? "+" : ""}${selectedChange.toFixed(2)}%)` : selectedQuoteIsFresh ? "Daily change unavailable" : `Waiting for ${selectedVenueLabel === "NSE" ? "Upstox" : selectedVenueLabel}`}</span></div>}
            {!referenceKey && <><div className="trade-day-range">
              <header><span>DAY RANGE</span><b>{selectedQuoteIsFresh ? `${Math.round(selectedDayRangeProgress)}%` : "—"}</b></header>
              <div><i style={{ left: `${selectedDayRangeProgress}%` }} /></div>
              <footer><span>L {selectedDayLow ? selectedDayLow.toFixed(2) : "—"}</span><span>H {selectedDayHigh ? selectedDayHigh.toFixed(2) : "—"}</span></footer>
            </div>
            <div className="trade-journey" aria-label="Trading practice progress">
              <span className="complete"><i>1</i><b>Plan</b></span>
              <span className={selectedPosition.quantity > 0 ? "complete" : "active"}><i>2</i><b>Place</b></span>
              <span className={selectedPosition.quantity > 0 ? "active" : ""}><i>3</i><b>Review</b></span>
            </div></>}
            <div className="header-order-buttons"><button disabled={!selectedOrderTicketAvailable} className="compact-sell" onClick={() => openOrderSheet("SELL")}>Sell <b>{orderButtonPriceLabel}</b></button><button disabled={!selectedOrderTicketAvailable} className="compact-buy" onClick={() => openOrderSheet("BUY")}>Buy <b>{orderButtonPriceLabel}</b></button></div>
          </div>

          <div className="chart-controls">
            <div ref={desktopTradeSymbolPickerRef} className="desktop-chart-symbol trade-symbol-picker">
              <ChartSymbolControls desktop {...chartSymbolControlProps}/>
            </div>
            {desktopChartBrowser && <ChartFavouriteButton instrument={selected} saved={customWatchlists.some(list => list.symbols.includes(selected.symbol))} onClick={() => openWatchlistPicker(selected)}/>}
            <button className="chart-tools-trigger" aria-label="Open drawing tools" title="Drawing tools" onClick={() => setShowDrawingLibrary(true)}><Pencil size={18} /></button>
            <button type="button" className={`compact-selector-trigger chart-functions-trigger ${showChartFunctions ? "active" : ""}`} onClick={() => { setShowTimeframeMenu(false); setShowChartFunctions(true); }} aria-label="Functions" title="Indicators" aria-haspopup="dialog"><svg className="chart-fx-mark" viewBox="0 0 13.88 17.97" aria-hidden="true"><path fill="currentColor" d="M1.231 17.825q-.15 0-.316-.031-.167-.03-.321-.075-.154-.044-.273-.092-.118-.048-.171-.092v-.07q.035-.106.07-.264l.07-.321.067-.312q.03-.15.048-.255H.58q.246.246.531.426t.585.18q.22 0 .413-.166.193-.167.343-.484t.237-.773.088-1.037q0-.51-.009-1.218-.009-.707-.017-1.503-.01-.795-.018-1.621-.009-.826-.009-1.565 0-.676.013-1.375.014-.699.031-1.336t.04-1.169.04-.875q.034-.553.193-1.041.158-.488.395-.892t.536-.725q.3-.321.62-.54t.633-.335Q5.538.15 5.8.15q.15 0 .326.03.175.032.342.071.167.04.295.092.127.053.171.088v.08Q6.9.615 6.856.77q-.044.153-.083.32t-.08.317-.057.255h-.184q-.246-.246-.532-.43-.286-.186-.584-.186-.211 0-.41.167-.197.167-.346.488-.15.321-.238.778t-.088 1.037q0 .528.005 1.2.004.672.013 1.345t.013 1.256q.005.585.005.928 0 .369-.01.91-.008.54-.021 1.146l-.026 1.226q-.014.62-.031 1.16l-.031.945q-.013.405-.022.572-.044.843-.356 1.516-.312.672-.747 1.138t-.927.716-.888.25m8.085-6.439q-.218.212-.358.37-.14.157-.223.276t-.112.216-.031.177q0 .11.078.171.079.062.209.096L8.824 13H7.56q-.041-.035-.076-.113-.034-.079-.034-.181 0-.096.051-.209.052-.113.161-.256t.287-.328.438-.424l1.866-1.736-1.176-2.7-.731-.172.054-.307h1.696l.99 2.447.849-.807q.437-.417.615-.656t.178-.41q0-.055-.038-.096-.038-.04-.1-.071-.06-.031-.132-.055l-.134-.045.055-.307h1.21q.061.048.102.12.041.071.041.174 0 .403-.943 1.299L11.326 9.54l1.313 3.007.793.144-.055.308h-1.75l-1.142-2.735Z"/></svg></button>
            <CompactSelectorButton label="Timeframe" value={timeframe} icon={<Clock3 className="chart-timeframe-icon" size={17} aria-hidden="true" />} className={showTimeframeMenu ? "active" : ""} onClick={() => { setShowChartFunctions(false); setShowTimeframeMenu(true); }} />
            <button type="button" className={`desktop-live-pnl ${chartPnlVisible ? "visible" : ""}`} onClick={openChartPositions}>
              <span>Live P&amp;L</span><b className={chartPnl >= 0 ? "positive" : "negative"}>{chartPnlText}</b>
            </button>
            <div className="chart-control-orders"><button disabled={!selectedOrderTicketAvailable} className="compact-sell" onClick={() => openOrderSheet("SELL")}>Sell <b>{orderButtonPriceLabel}</b></button><button disabled={!selectedOrderTicketAvailable} className="compact-buy" onClick={() => openOrderSheet("BUY")}>Buy <b>{orderButtonPriceLabel}</b></button></div>
          </div>
          </section>

          <div className="chart-body">
            {!desktopChartBrowser && <ChartFavouriteButton instrument={selected} saved={customWatchlists.some(list => list.symbols.includes(selected.symbol))} onClick={() => openWatchlistPicker(selected)}/>}
            <ChartDrawingToolbar
              activeTool={activeTool}
              magnet={magnet}
              locked={drawingsLocked}
              hidden={hiddenDrawings}
              collapsed={desktopBrowser ? desktopDrawingCollapsed : tradeToolbarCollapsed}
              onToggleCollapsed={() => { if (desktopBrowser) setDesktopDrawingCollapsed(value => !value); else setTradeToolbarCollapsed(value => !value); }}
              onSelect={(tool) => { setActiveTool(tool); setToolSignal((value) => value + 1); }}
              onAllTools={() => setShowDrawingLibrary(true)}
              onOpenObjects={() => setChartAction(current => ({ type: "drawing-list", token: (current?.token ?? 0) + 1, instrumentKey: selected.instrumentKey, timeframe }))}
              onToggleMagnet={() => setMagnet((value) => !value)}
              onUndo={() => setUndoSignal((value) => value + 1)}
              onRedo={() => setRedoSignal((value) => value + 1)}
              onToggleLock={() => setDrawingsLocked((value) => !value)}
              onToggleHidden={() => setHiddenDrawings((value) => !value)}
              onClear={() => setClearSignal((value) => value + 1)}
            />
            {showDrawingLibrary && <DrawingToolLibrary activeTool={activeTool} onSelect={(tool) => { setActiveTool(tool); setToolSignal((value) => value + 1); }} onClose={() => setShowDrawingLibrary(false)} />}
            {showChartFunctions && <ChartFunctionMenu indicators={indicators} onToggleIndicator={toggleIndicator} onDrawing={tool=>{setActiveTool(tool);setToolSignal(value=>value+1);}} onAction={(type: ChartAction) => setChartAction((current) => ({ type, token: (current?.token ?? 0) + 1, ...((type === "drawing-list" || type === "pine-editor") ? { instrumentKey: selected.instrumentKey, timeframe } : {}) }))} onClose={() => setShowChartFunctions(false)} />}
            {showTimeframeMenu && <ChartTimeframeMenu current={timeframe} onSelect={(period) => { chooseTimeframe(period); setShowTimeframeMenu(false); }} onClose={() => setShowTimeframeMenu(false)} />}
            {showChartStyleMenu && <ChartStyleMenu onClose={() => setShowChartStyleMenu(false)} />}
            {showComparePicker && <CompareSymbolPicker instruments={tradingUniverse} currentKey={selected.instrumentKey} onClose={() => setShowComparePicker(false)} />}
            {selected.assetType === "OPTION" && spotInstrument ? (
              <div className="fno-chart-underlay" />
            ) : (
              <MarketChart
                key={`${selected.instrumentKey}-${timeframe}${activeReference ? `-${activeReference.source}` : ""}${replayOnChart && chartReplay.candles.length ? "-replay" : ""}`}
                instrument={selected}
                timeframe={timeframe}
                historyRequest={chartHistory}
                activeTool={activeTool}
                toolSignal={toolSignal}
                magnet={magnet}
                hiddenDrawings={hiddenDrawings}
                candlesOnly={hiddenDrawings}
                lockedDrawings={drawingsLocked}
                clearSignal={clearSignal}
                undoSignal={undoSignal}
                redoSignal={redoSignal}
                indicators={indicators}
                indicatorHost={chartIndicatorHost}
                chartAction={chartAction}
                onDrawingListClose={() => setChartAction(undefined)}
                chartTheme={theme}
                externalCandles={referenceKey ? activeReference?.candles ?? [] : selectedDeltaChartSymbol ? (globalCandleScopeRef.current === `${selectedDeltaChartSymbol}:${timeframe}` ? globalCandles : []) : undefined}
                priceIncrement={selectedDeltaSymbol ? globalTrading.snapshots[selectedDeltaSymbol]?.spec.tick : selectedDeltaOption ? globalTrading.optionSnapshots[selectedDeltaOption]?.spec.tick : undefined}
                exchangeLabel={selectedVenueLabel}
                tradeMarkers={replayOnChart || referenceKey ? [] : selectedTradeMarkers}
                orderTool={replayOnChart || referenceKey ? undefined : selectedGlobalPosition ? { enabled: true, side: selectedGlobalPosition.side, entryPrice: selectedGlobalPosition.entry, ...globalChartLevels(selectedGlobalPosition), quantity: Number((selectedGlobalPosition.contracts * selectedGlobalPosition.spec.lot).toFixed(8)), currency: "USD", tickSize: selectedGlobalPosition.spec.tick, referencePrice: selectedGlobalQuote ? triggerValue(selectedGlobalQuote, selectedGlobalPosition.protection?.source) : undefined, positionKey: String(selectedGlobalPosition.openedAt) }
                  : selectedOptionPosition ? { enabled: true, side: selectedOptionPosition.side, entryPrice: selectedOptionPosition.entry, targetPrice: selectedOptionPosition.target ?? 0, stopLossPrice: selectedOptionPosition.stopLoss ?? 0, quantity: Number((selectedOptionPosition.contracts * selectedOptionPosition.spec.lot).toFixed(8)), currency: "USD", tickSize: selectedOptionPosition.spec.tick, referencePrice: selectedOptionQuote?.mark, positionKey: String(selectedOptionPosition.openedAt) }
                  : { enabled: !selectedDeltaChartSymbol && activeRiskToolEnabled, side: riskToolSide, entryPrice: riskEntryPrice, targetPrice: selectedProtection?.targetPrice ?? 0, stopLossPrice: selectedProtection?.stopLossPrice ?? 0, quantity: riskDisplayQuantity, positionKey: positionProduct, referencePrice: verifiedLivePrice ?? undefined, tickSize: isCurrencyFuture(selected.instrumentKey) ? .0025 : .01 }}
                onOrderToolChange={updateChartRiskLevel}
                onOrderToolExit={referenceKey ? undefined : selectedGlobalPosition || selectedOptionPosition ? closeGlobalChartPosition : selectedPosition.quantity > 0 ? () => exitPosition(selectedPosition.quantity) : undefined}
                onPrice={referenceKey ? undefined : handleChartPrice}
                liveTick={replayOnChart ? undefined : selectedGlobalQuote ? { instrumentKey: selected.instrumentKey, price: selectedGlobalQuote.last, timestampMs: selectedGlobalQuote.at }
                  : selectedQuote ? { instrumentKey: selected.instrumentKey, price: selectedQuote.lastPrice, timestampMs: Date.parse(selectedQuote.lastTradeAt), previousClose: selectedQuote.changeAvailable !== false ? selectedQuote.previousClose : undefined, updatedAtMs: Date.parse(selectedQuote.updatedAt) } : undefined}
                onPriceAction={referenceKey ? undefined : (price, mode, drawing) => { if (selectedDeltaChartSymbol && mode === "order") openOrderSheet(side); else setPriceRequest({ instrument: selected, price, mode, drawing }); }}
                priceTasks={referenceKey ? [] : priceTasks}
                onDrawingComplete={() => setActiveTool("cursor")}
                onRemoveIndicator={id=>setIndicators(current=>({...current,[id]:false}))}
                onFeedStatus={handleFeedStatus}
                replayCandles={replayOnChart && chartReplay.candles.length ? chartReplay.visible : undefined}
                replaySelecting={replayOnChart && chartReplay.selecting}
                replayPlaying={replayOnChart && chartReplay.playing}
                replayStartTime={replayOnChart ? chartReplay.replayStartTime : null}
                replayPrompt={replayOnChart && chartReplay.prompt}
                onReplayPreview={replayOnChart ? chartReplay.previewAt : undefined}
                onReplaySelect={replayOnChart ? chartReplay.selectAt : undefined}
                onReplayPlay={replayOnChart ? chartReplay.playFromHere : undefined}
              />
            )}
          </div>
          {replayOnChart && <ChartReplayBar replay={chartReplay} onExit={exitChartReplay} />}
          <div className={`chart-statusbar feed-${feedStatus.mode}`} title={feedStatus.mode === "error" ? feedStatus.message : undefined}>
            <ChartHistoryControls request={chartHistory} onChange={request => { if (request?.years) chooseTimeframe("1D"); setChartHistory(request); }} />
            <button type="button" className="chart-statusbar-replay" onClick={() => setReplayInstrument(selected)} aria-label={`Bar replay for ${selected.symbol}`} title="Bar replay"><StepBack size={12} /><span>Replay</span></button>
            <div ref={setChartIndicatorHost} className="chart-indicator-slot" role="group" aria-label="Active chart functions" tabIndex={0}/>
            {feedStatus.mode === "error" && <div className="chart-feed-warning" role="status">{feedStatus.message}</div>}
            <div className="chart-status-clock">{clock ? `${String(clock.getDate()).padStart(2, "0")}/${String(clock.getMonth() + 1).padStart(2, "0")}/${String(clock.getFullYear()).slice(-2)} ${clock.toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit", second: "2-digit", hour12: false })}` : ""}</div>
          </div>
          {activeNavigationSection === "trade" && !replayOnChart && !referenceKey && <div className="chart-trade-footer permanent-trade-footer">
            <div className="chart-trade-buttons">
              <button disabled={!selectedOrderTicketAvailable} className="sell" onClick={() => openOrderSheet("SELL")}><span>Sell</span><b>{orderButtonPriceLabel}</b></button>
              <button disabled={!selectedOrderTicketAvailable} className="buy" onClick={() => openOrderSheet("BUY")}><span>Buy</span><b>{orderButtonPriceLabel}</b></button>
            </div>
            <div className="chart-trade-meta">
            <button className={`chart-footer-pnl ${(selectedDeltaChartSymbol ? globalOpenPnl : totalOpenPnl) >= 0 ? "positive" : "negative"}`} aria-label="Open positions profit and loss" onClick={openChartPositions}>{selectedDeltaChartSymbol ? formatUsd(globalOpenPnl) : `${totalOpenPnl >= 0 ? "+" : ""}${formatInr(totalOpenPnl)}`}</button>
            <button className="chart-positions-trigger" onClick={openChartPositions}>
              <span>{selectedDeltaChartSymbol ? "Crypto · USD" : selected.assetType === "OPTION" ? "F&O" : "Stocks"} <ChevronDown size={14} /></span>
            </button>
            <div className="chart-price-actions-slot" ref={setPriceActionsHost} />
            </div>
          </div>}
        </section>

        {orderSheetOpen && <button className="order-sheet-backdrop" aria-label="Close paper order" onClick={() => setOrderSheetOpen(false)} />}
        <nav className="desktop-chart-rail" aria-label="Chart workspace panels">
          <button onClick={() => openNavigationSection('home')}><Home size={19}/><span>Explore</span></button>
          <button onClick={openChartPositions}><BriefcaseBusiness size={19}/><span>Positions</span></button>
          {!!selectedFnoUnderlying?.optionContracts && <button disabled={openingUnderlyingKey === selectedFnoUnderlying.instrumentKey} onClick={() => void openFnoUnderlying(selectedFnoUnderlying)}><Link2 size={19}/><span>F&O chain</span></button>}
          {!!selectedDeltaOptions?.length && <button onClick={() => showOptionChain(true)}><Link2 size={19}/><span>Option chain</span></button>}
          <button onClick={() => openNavigationSection('orders')}><BookOpenCheck size={19}/><span>Orders</span></button>
          <button aria-pressed={desktopChartWatchlistOpen} onClick={() => { setDesktopChartWatchlistOpen(value => !value); setDesktopTicketOpen(false); setOrderSheetOpen(false); }}><Bookmark size={19}/><span>Watchlist</span></button>
          <button onClick={() => openNavigationSection('holdings')}><BriefcaseBusiness size={19}/><span>Holdings</span></button>
          <button aria-label="Toggle paper trade ticket" aria-expanded={desktopTicketOpen || orderSheetOpen} onClick={() => { setDesktopTicketOpen(!(desktopTicketOpen || orderSheetOpen)); setOrderSheetOpen(false); setDesktopChartWatchlistOpen(false); }}><Plus size={19}/><span>Trade</span></button>
          <button onClick={openHeaderWallet}><WalletCards size={19}/><span>Wallet</span></button>
        </nav>
        <button type="button" className="desktop-order-panel-toggle" onClick={() => { if (desktopBrowser) { setDesktopTicketOpen(!(desktopTicketOpen || orderSheetOpen)); setOrderSheetOpen(false); } else setDesktopOrderPanelOpen(value => !value); }} aria-label={(desktopBrowser ? desktopTicketOpen || orderSheetOpen : desktopOrderPanelOpen) ? "Hide paper order panel" : "Show paper order panel"} title="Paper order panel"><ChevronRight size={16} /></button>
        <aside className={`order-ticket ${orderSheetOpen ? "mobile-open" : ""}`}>
          <button className="mobile-order-close icon-button" onClick={() => setOrderSheetOpen(false)} aria-label="Close paper order"><X size={20} /></button>
          {selectedDeltaSymbol ? <GlobalOrderTicket key={`${user?.id ?? "guest"}:${selectedDeltaSymbol}`} owner={user?.id ?? "guest"} symbol={selectedDeltaSymbol} side={side} onSide={setSide} trading={globalTrading} tab={globalTicketTab} onTab={setGlobalTicketTab} /> : selectedDeltaOption ? <GlobalOptionTicket key={`${user?.id ?? "guest"}:${selectedDeltaOption}`} symbol={selectedDeltaOption} side={side} onSide={setSide} trading={globalTrading} tab={globalTicketTab} onTab={setGlobalTicketTab} /> : <>
          <div className="ticket-heading"><div><span className="eyebrow">{selected.assetType === "OPTION" ? `Paper option · ${selected.optionType}` : "Paper order"}</span><h2 className="stock-identity"><StockLogo {...selected} size={26} />{selected.symbol}</h2>{selected.assetType === "OPTION" && <small className="contract-summary">Expiry {selected.expiry} · lot size {selected.lotSize}</small>}</div><span className="paper-badge">No real money</span></div>
          <div className="side-switch"><button className={side === "BUY" ? "buy-active" : ""} onClick={() => activateRiskTool("BUY")}>Buy</button><button className={side === "SELL" ? "sell-active" : ""} disabled={isCashDeliveryOrder && deliveryHoldingQuantity <= 0} title={isCashDeliveryOrder && deliveryHoldingQuantity <= 0 ? "Buy delivery shares before selling" : undefined} onClick={() => activateRiskTool("SELL")}>Sell</button></div>
          <div className="order-type-tabs">{["Market", "Limit", "SL"].map((type) => <button key={type} className={orderType === type ? "active" : ""} onClick={() => { if (type === "Market") setOrderType(type); else { setOrderSheetOpen(false); setPriceRequest({ instrument: selected, price: orderEstimatePrice, mode: "order", side, orderType: type === "SL" ? "SL" : "Limit", quantity, product }); } }}>{type}</button>)}</div>
          <div className="input-grid">
            <label><span className="quantity-heading"><span>{selected.assetType === "OPTION" || selected.assetType === "FUTURE" ? "Quantity (lot multiples)" : "Quantity"}</span><span className="quantity-margin"><small>{isCashDeliveryOrder ? "Est. funds" : "Est. margin"}</small><b>{verifiedLivePrice ? formatInr(estimatedFundsRequired) : "—"}</b></span></span><div className="stepper"><button onClick={() => setQuantityInput(String(Math.max(quantityStep, quantity - quantityStep)))}><Minus size={15} /></button><input type="text" inputMode="numeric" value={quantityInput} onFocus={(event) => event.currentTarget.select()} onChange={(event) => setQuantityInput(event.target.value.replace(/\D/g, ""))} onBlur={() => setQuantityInput(String(selected.assetType === "OPTION" || selected.assetType === "FUTURE" ? Math.max(quantityStep, Math.round(quantity / quantityStep) * quantityStep) : quantity))} aria-label="Order quantity" /><button onClick={() => setQuantityInput(String(quantity + quantityStep))}><Plus size={15} /></button></div>{(selected.assetType === "OPTION" || selected.assetType === "FUTURE") && <small className="lot-helper">{Number.isInteger(orderLots) ? orderLots : orderLots.toFixed(2)} lot{orderLots === 1 ? "" : "s"} · {isCurrencyFuture(selected.instrumentKey) ? currencyLotLabel(selected.underlyingSymbol,quantityStep) : quantityStep + " units"} per lot{selected.assetType === "FUTURE" ? " · margin is a 20% paper estimate" : ""}</small>}</label>
            {orderType !== "Market" && <label>Price (₹)<input className="text-input" type="number" value={verifiedLivePrice?.toFixed(priceDecimals) ?? ""} readOnly /></label>}
          </div>
          <div className="protection-grid">
            <label>Target (₹)<input type="number" min="0.01" step="0.05" value={targetPrice} onChange={(event) => { setTargetPrice(event.target.value); }} placeholder={verifiedLivePrice ? (side === "BUY" ? `Above ${verifiedLivePrice.toFixed(2)}` : `Below ${verifiedLivePrice.toFixed(2)}`) : "Waiting for live price"} /></label>
            <label>Stop loss (₹)<input type="number" min="0.01" step="0.05" value={stopLossPrice} onChange={(event) => { setStopLossPrice(event.target.value); }} placeholder={verifiedLivePrice ? (side === "BUY" ? `Below ${verifiedLivePrice.toFixed(2)}` : `Above ${verifiedLivePrice.toFixed(2)}`) : "Waiting for live price"} /></label>
            {selectedPosition.quantity > 0 && <button type="button" onClick={applyProtectionToOpenPosition}>Apply to open position</button>}
          </div>
          {researchDraft && <div className="research-ticket-note"><b>Top Stocks research draft</b><small>Reference {formatInr(researchDraft.reference)} · {researchDraft.asOf}. Live budget {formatInr(researchDraft.budget)} · planned loss budget {formatInr(researchDraft.riskBudget)} including estimated charges. Fresh quotes and an open session are required.</small><button type="button" onClick={() => { setResearchDraft(null); setTradeThesis(""); }}>Clear research draft</button></div>}
          <RiskSizingPlan open={riskSizingOpen} onToggle={() => setRiskSizingOpen((value) => !value)} maxRisk={maxRiskInput} onMaxRiskChange={setMaxRiskInput} suggestedQuantity={suggestedRiskQuantity} onApply={() => setQuantityInput(String(suggestedRiskQuantity))} risk={plannedRisk} reward={plannedReward} ratio={rewardRiskRatio} strategy={tradeStrategy} onStrategyChange={setTradeStrategy} confidence={tradeConfidence} onConfidenceChange={setTradeConfidence} thesis={tradeThesis} onThesisChange={setTradeThesis} />
          <div className="product-select"><label className={!intradayOrdersAllowed ? "disabled-product" : ""}><input type="radio" name="product" checked={product === "INTRADAY"} disabled={!intradayOrdersAllowed} onChange={() => setProduct("INTRADAY")} /><span><b>Intraday</b><small>{intradayOrdersAllowed ? "MIS · auto square-off" : "Closed for this session"}</small></span></label><label><input type="radio" name="product" checked={product === "DELIVERY"} onChange={() => { setProduct("DELIVERY"); if (selected.assetType !== "OPTION" && selected.assetType !== "FUTURE" && deliveryHoldingQuantity <= 0 && side === "SELL") activateRiskTool("BUY"); }} /><span><b>{selected.assetType === "OPTION" || selected.assetType === "FUTURE" ? "Carry forward" : "Delivery"}</b><small>{selected.assetType === "FUTURE" ? "Paper cash settlement · no share delivery" : selected.assetType === "OPTION" ? "NRML · until expiry" : "CNC · buy or sell holdings"}</small></span></label></div>
          {afterHoursDeliveryCanQueue && <p className="after-hours-order-note">NSE is closed. Delivery can be queued now and will use a fresh quote when the app is open during the next trading session. The displayed price is only an estimate.</p>}
          <div className="margin-card"><div><span>Order value</span><b>{formatInr(orderValue)}</b></div><div><span>{isCashDeliveryOrder ? "Funds required" : "Est. margin"}</span><b>{formatInr(isCashDeliveryOrder ? estimatedFundsRequired : margin)}</b></div><div><span>{isCashDeliveryOrder ? "Est. delivery charges" : "Est. taxes & charges"}</span><b>{formatInr(estimatedOrderCharges.total)}</b></div><div><span>Available cash</span><b>{formatInr(balance)}</b></div></div>
          {selectedPosition.quantity > 0 && (
            <div className="ticket-live-position">
              <div><span>{selectedPosition.side} · {selectedPosition.quantity} units</span><b className={selectedPosition.unrealizedPnl >= 0 ? "positive" : "negative"}>{selectedPosition.unrealizedPnl >= 0 ? "+" : ""}{formatInr(selectedPosition.unrealizedPnl)}</b></div>
              <small>Avg {formatInr(selectedPosition.averagePrice)} · Live {verifiedLivePrice ? formatInr(verifiedLivePrice) : "paused"} · {selectedPosition.returnPercent >= 0 ? "+" : ""}{selectedPosition.returnPercent.toFixed(2)}%</small>
              {selectedProtection && (
                <div className="active-protection">
                  <span>Active exits</span>
                  <b>{selectedProtection.targetPrice ? `Target ${formatInr(selectedProtection.targetPrice)}` : "No target"}</b>
                  <b>{selectedProtection.stopLossPrice ? `SL ${formatInr(selectedProtection.stopLossPrice)}` : "No SL"}</b>
                  <button type="button" onClick={() => saveProtection(null, selected.symbol, positionProduct)}>Remove</button>
                </div>
              )}
              <div className="ticket-exit-controls">
                <label>Exit qty<input type="text" inputMode="numeric" value={exitQuantity} onFocus={() => setExitQuantity("")} onChange={(event) => setExitQuantity(event.target.value.replace(/\D/g, ""))} onBlur={() => setExitQuantity(String(safeExitQuantity))} /></label>
                <button disabled={!marketOrdersAllowed || (positionProduct === "INTRADAY" && !intradayOrdersAllowed)} onClick={() => exitPosition(safeExitQuantity)}>Exit {safeExitQuantity}</button>
                <button disabled={!marketOrdersAllowed || (positionProduct === "INTRADAY" && !intradayOrdersAllowed)} onClick={() => exitPosition(selectedPosition.quantity)}>Exit all</button>
              </div>
              {positionProduct === "INTRADAY" && !intradayOrdersAllowed && <small className="market-closed-note">{intradayStatusMessage}</small>}
            </div>
          )}
          <button disabled={(researchDraft !== null && (!marketStatus.isOpen || !verifiedLivePrice)) || (!verifiedLivePrice && !afterHoursDeliveryCanQueue) || (!selectedMarketOrdersAllowed && !afterHoursDeliveryCanQueue) || (!selectedDeltaSymbol && product === "INTRADAY" && !intradayOrdersAllowed) || Boolean(deliverySellError)} className={`place-order ${side.toLowerCase()}`} onClick={placeOrder}>{researchDraft && !marketStatus.isOpen ? "RESEARCH DRAFT · MARKET CLOSED" : deliverySellError ? deliveryHoldingQuantity > 0 ? `ONLY ${deliveryHoldingQuantity} HELD` : "BUY BEFORE DELIVERY SELL" : afterHoursDeliveryCanQueue ? `QUEUE ${side} ${quantity} ${selected.symbol}` : !verifiedLivePrice ? `WAITING FOR ${selectedVenueLabel === "NSE" ? "UPSTOX" : selectedVenueLabel}` : !selectedMarketOrdersAllowed ? selectedIsWatchOnly ? "WATCH ONLY" : "MARKET CLOSED" : !selectedDeltaSymbol && product === "INTRADAY" && !intradayOrdersAllowed ? "INTRADAY CLOSED" : `${side} ${quantity} ${selected.symbol}`}<ChevronRight size={18} /></button>
          <p className="disclaimer"><ShieldCheck size={15} /> Simulation only. Orders are saved on this device and never reach an exchange.</p>
          <div className="recent-orders-mini">
            <div className="section-line"><b>Recent orders</b><button onClick={() => openNavigationSection("orders")}>View all</button></div>
            {todayOrders.slice(0, 3).map((order) => <div className="mini-order" key={order.id}><span className={order.side === "BUY" ? "buy-tag" : "sell-tag"}>{order.side}</span><button className="mini-order-symbol stock-identity" onClick={() => openPositionChart(order.symbol)}><StockLogo {...order} size={28} /><span><b>{order.symbol}</b><small>{order.quantity} × {order.price.toFixed(2)}</small></span></button><small>{order.time}</small></div>)}
            {!todayOrders.length && <div className="no-orders">Today&apos;s simulated trades will appear here.</div>}
          </div>
          </>}
        </aside>
      </div>}

      {activeNavigationSection === "fno" && selected.assetType === "OPTION" && spotInstrument && fnoTopInstrument && (
        <FnoChartWorkspace
          priceActionsHostRef={setFnoPriceActionsHost}
          priceTasks={priceTasks}
          onPriceAction={(instrument, price, mode, drawing) => setPriceRequest({ instrument, price, mode, drawing })}
          onReplay={setReplayInstrument}
          compareInstruments={tradingUniverse}
          topInstrument={fnoTopInstrument}
          topMode={fnoTopMode}
          canToggleFuture={Boolean(fnoFutureInstrument)}
          onFutures={hasChartFutures ? openFuturesForChart : undefined}
          option={selected}
          timeframe={timeframe}
          topPrice={verifiedTopPrice}
          topTick={topQuote && fnoTopInstrument ? { instrumentKey: fnoTopInstrument.instrumentKey, price: topQuote.lastPrice, timestampMs: Date.parse(topQuote.lastTradeAt), previousClose: topQuote.changeAvailable !== false ? topQuote.previousClose : undefined, updatedAtMs: Date.parse(topQuote.updatedAt) } : undefined}
          optionTick={selectedQuote ? { instrumentKey: selected.instrumentKey, price: selectedQuote.lastPrice, timestampMs: Date.parse(selectedQuote.lastTradeAt), previousClose: selectedQuote.changeAvailable !== false ? selectedQuote.previousClose : undefined, updatedAtMs: Date.parse(selectedQuote.updatedAt) } : undefined}
          topChange={verifiedTopChange}
          topChangeAvailable={topQuoteIsFresh && topQuote?.changeAvailable !== false && (topQuote?.previousClose ?? 0) > 0}
          optionPrice={verifiedLivePrice ?? selected.price}
          optionChange={selectedChange}
          optionChangeAvailable={selectedChangeAvailable}
          splitPercent={optionSplitPercent}
          quantity={quantity}
          lotSize={quantityStep}
          margin={margin}
          tradeDockOpen={fnoTradeDockOpen}
          optionSwitching={fnoSwitchingOption}
          onToggleTradeDock={() => setFnoTradeDockOpen((value) => !value)}
          onSplitPointerDown={beginOptionSplitDrag}
          onOpenSymbols={() => { rememberLocation(); setFnoListOpen(true); }}
          onOptionChain={() => showOptionChain()}
          onTimeframeChange={chooseTimeframe}
          onToggleTopMode={() => setFnoTopMode((current) => current === "SPOT" && fnoFutureInstrument ? "FUTURE" : "SPOT")}
          onToggleOptionType={() => void toggleFnoOptionType()}
          onQuantityChange={(nextQuantity) => setQuantityInput(String(nextQuantity))}
          onOpenOrder={(nextSide, mode) => { if (mode === "Market") { setOrderType(mode); openOrderSheet(nextSide); } else setPriceRequest({ instrument: selected, price: verifiedLivePrice ?? selected.price, mode: "order", side: nextSide, orderType: "Limit" }); }}
          ordersEnabled={marketOrdersAllowed}
          orderTool={{ enabled: activeRiskToolEnabled, side: riskToolSide, entryPrice: riskEntryPrice, targetPrice: selectedProtection?.targetPrice ?? 0, stopLossPrice: selectedProtection?.stopLossPrice ?? 0, quantity: riskDisplayQuantity, positionKey: positionProduct, referencePrice: verifiedLivePrice ?? undefined }}
          onOrderToolChange={updateChartRiskLevel}
          onOrderToolExit={selectedPosition.quantity > 0 ? () => exitPosition(selectedPosition.quantity) : undefined}
          tradeMarkers={selectedTradeMarkers}
          onFeedStatus={handleFeedStatus}
          chartTheme={theme}
        />
      )}

      {activeNavigationSection === "fno" && fnoListOpen && <FnoListsWorkspace quotes={marketQuotes} starredSymbols={customWatchlistSymbols} onQuoteKeysChange={setFnoListQuoteKeys} onSelect={openFnoNormalChart} onFutureSelect={openFuturesForUnderlying} onStar={openFnoWatchlistPicker} onClose={closeNavigationPage} />}

      {homeOpen && <HomeWorkspace
        key={user?.id ?? "guest"}
        preferenceOwner={user?.id ?? 'guest'}
        favouriteSymbols={[...new Set(customWatchlists.flatMap(list => list.symbols))]}
        recentSymbols={recentStocks}
        onClearRecent={() => setRecentStocks([])}
        firstName={typeof user?.user_metadata?.full_name === "string" ? user.user_metadata.full_name : undefined}
        indices={LIVE_INDEX_TICKERS.map((item) => {
          const quote = marketQuotes[item.instrumentKey];
          const asOf=quote?.lastTradeAt||quote?.updatedAt,at=Date.parse(asOf??'');
          const available=quote&&Number.isFinite(quote.lastPrice)&&quote.lastPrice>0;
          const isFresh=Boolean(available&&clock&&Number.isFinite(at)&&at<=clock.getTime()+5000&&clock.getTime()-at<=90_000);
          const hasChange=available&&quote.changeAvailable!==false&&Number.isFinite(quote.previousClose)&&quote.previousClose>0;
          return { symbol: item.symbol, label: item.label, price: available?quote.lastPrice:null, points: hasChange&&Number.isFinite(quote.netChange)?quote.netChange:null, changePercent: hasChange&&Number.isFinite(quote.changePercent)?quote.changePercent:null, live: isFresh && marketStatus.isOpen && feedStatus.mode === "live", asOf };
        })}
        activity={{ indiaReady: paperDataReady, positions: openPositions, openMarks: pnlOpenMarks, priceTasks, closed: closedTrades, global: globalTrading.account, globalClosed: globalPnlTrades }}
        onOpenTradeChart={openHomeTradeChart}
        balance={balance}
        indiaFundsInUse={openPositions.reduce((sum, position) => sum + paperOrderCapitalValue(tradingUniverse.find(item => item.symbol === position.symbol)?.assetType, position.product, position.quantity, position.averagePrice), 0)}
        globalClosedCount={globalPnlTrades.length}
        onOpenGlobalPnl={() => { openNavigationSection("pnl"); setPnlScope({...DEFAULT_PNL_SCOPE, asset: "global"}); }}
        globalWallet={globalTrading.account?.wallet ?? null}
        globalWalletError={globalTrading.error}
        globalAvailable={globalTrading.account ? availablePerpCash(globalTrading.account) : null}
        globalPositions={[...(globalTrading.account?.positions.map(position => ({ symbol: position.symbol, side: position.side === 'BUY' ? 'Long' : 'Short' })) ?? []), ...(globalTrading.account?.optionPositions?.map(position => ({ symbol: position.symbol, side: position.side === 'BUY' ? 'Long' : 'Short' })) ?? [])]}
        globalOpenOrders={(globalTrading.account?.orders.length ?? 0) + (globalTrading.account?.optionOrders?.length ?? 0)}
        globalOpenPnl={globalOpenPnl}
        globalPnlComplete={!!globalTrading.account && globalTrading.account.positions.every(position => freshPerpQuote(globalTrading.snapshots[position.symbol]?.quote, globalTrading.clock)) && (globalTrading.account.optionPositions ?? []).every(position => freshOptionQuote(globalTrading.optionSnapshots[position.symbol]?.quote, globalTrading.clock))}
        onAddCash={openFunds}
        todayPnl={todayClosedPnl+(homeOpenDayChange??0)}
        realisedToday={todayClosedPnl}
        openChangeToday={homeOpenDayChange}
        attention={[...positionAttention(openPositions,protections,orders),...(homeAlerts.ownerId===(user?.id??'local')?homeAlerts.items:[])].slice(0,3)}
        onAttention={(item:HomeAttention)=>{if(item.target.kind==='alerts'){setHomeAlertRequest({key:Date.now(),tab:item.target.tab,id:item.target.id});}else{openPositionChart(item.target.symbol);setProduct(item.target.product);}}}
        onOpenRealised={() => { openNavigationSection("pnl"); setPnlScope({...DEFAULT_PNL_SCOPE, period: "today", asset: "india"}); setPnlTab("trades"); }}
        holdingsCount={holdings.length}
        openPositionsCount={openPositions.length}
        closedTradesCount={closedTrades.length}
        stockOptions={homeStockOptions}
        cards={homeCards}
        riskSummary={homeRiskSummary}
        onOpenWatchlist={() => openNavigationSection("watchlist")}
        onOpenHoldings={() => openNavigationSection("holdings")}
        onOpenPositions={openPositionsPage}
        onDesktopNavigate={openNavigationSection}
        onOpenTradeHistory={() => {
          setSelectedPnlDateKey(null);
          setPnlHistoryFilter("all");
          openNavigationSection("pnl");
          setPnlScope({...DEFAULT_PNL_SCOPE, asset: "india"});
          setPnlHistoryOnly(true);
          setPnlTradeMenuId(null);
          setTradeSelection(null);
        }}
        onOpenPnl={asset => { openNavigationSection("pnl"); setPnlScope({ ...DEFAULT_PNL_SCOPE, asset }); }}
        onOpenFutures={market => showFutures({market})}
        onOpenInstrument={instrument => { openNavigationSection("trade"); chooseTradeInstrument(instrument); }}
        onOpenStock={(symbol) => {
          const globalInstrument = globalInstruments.find((item) => item.symbol === symbol);
          if (globalInstrument) {
            openNavigationSection("trade");
            chooseTradeInstrument(globalInstrument);
            return;
          }
          const stock = tradingUniverse.find((item) => item.symbol === symbol);
          const index = SEARCHABLE_INDEX_TICKERS.find((item) => item.symbol === symbol);
          if (!stock && !index) { setToast("This instrument is unavailable."); return; }
          openNavigationSection("trade");
          if (stock) chooseTradeInstrument(stock);
          else if (index) {
            const quote = marketQuotes[index.instrumentKey] ?? marketQuotes[index.symbol];
            chooseTradeInstrument({ symbol: index.symbol, name: index.name, exchange: index.instrumentKey.startsWith("BSE_") ? "BSE" : "NSE", price: quote?.lastPrice ?? 0, change: quote?.changePercent ?? 0, instrumentKey: index.instrumentKey, categories: [], assetType: "INDEX" });
          }
        }}
      />}

      <nav className="mobile-bottom-nav" aria-label="Quick navigation" data-has-active={true} style={{ "--nav-index": activeNavigationSection === "home" ? 0 : ["trade", "fno"].includes(activeNavigationSection) ? 1 : marketNavigationActive ? 2 : activeNavigationSection === "fundamentals" ? 3 : 4 } as CSSProperties}>
        <button className={activeNavigationSection === "home" ? "active" : ""} onClick={() => openNavigationSection("home")}><Home size={19} /><span>Home</span></button>
        <button className={["trade", "fno"].includes(activeNavigationSection) ? "active" : ""} onClick={() => openNavigationSection("trade")}><LineChart size={19} /><span>Charts</span></button>
        <button className={marketNavigationActive ? "active" : ""} onClick={() => { if (!marketNavigationActive) openNavigationSection("watchlist"); }}><Bookmark size={19} /><span>Watchlist</span></button>
        <button className={activeNavigationSection === "fundamentals" ? "active" : ""} aria-label="Fundamental Analysis" title="Fundamental Analysis" onClick={() => openNavigationSection("fundamentals")}><BookOpenCheck size={19} /><span>Analysis</span></button>
        <button className={["holdings", "orders", "pnl"].includes(activeNavigationSection) ? "active" : ""} onClick={() => openNavigationSection("pnl")}><ChartNoAxesCombined size={19} /><span>P&amp;L</span></button>
      </nav>

      {analysisVisited && <RetainedView mode={fundamentalsOpen ? "visible" : "hidden"}><FundamentalWorkspace key={user?.id ?? "guest"} ownerId={user?.id ?? "guest"} instruments={stockUniverse} balance={balance} onSimulate={draft => {
        openNavigationSection("trade");
        setStockUniverse(current => current.some(item => item.instrumentKey === draft.instrument.instrumentKey) ? current : mergeInstrumentUniverse([...current, draft.instrument]));
        chooseTradeInstrument(draft.instrument);
        setTimeframe("1D"); setProduct("DELIVERY"); setSide("BUY"); setOrderType("Market");
        setQuantityInput(String(draft.quantity)); setResearchDraft(draft);
        setTradeStrategy("Trend"); setTradeThesis(draft.thesis); setMaxRiskInput(String(draft.riskBudget));
        setRiskSizingOpen(true); setOrderSheetOpen(true); setDesktopOrderPanelOpen(true);
        setToast("Research plan loaded. Review the live price, size and protection before placing your paper trade.");
      }} onClose={closeNavigationPage} onOpenChart={instrument => {
        openNavigationSection("trade");
        setStockUniverse(current => current.some(item => item.instrumentKey === instrument.instrumentKey) ? current : mergeInstrumentUniverse([...current, instrument]));
        chooseTradeInstrument(instrument);
        setTimeframe("1D");
        setProduct("DELIVERY");
      }} /></RetainedView>}
      {replayInstrument && !replayOnChart && <BarReplayDialog key={replayInstrument.instrumentKey} instrument={replayInstrument} timeframe={replayReviewTimeframe ?? timeframe} theme={theme} onClose={exitChartReplay} />}
      {showApi && <ApiSettings onClose={() => setShowApi(false)} />}
      {holdingsOpen && (
        <div className="modal-backdrop navigation-page-backdrop" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget && window.innerWidth <= 760) closeNavigationPage(); }}>
          <section className="modal holdings-modal navigation-page" role="dialog" aria-modal="true" aria-label="Delivery holdings" onMouseDown={(event) => event.stopPropagation()}>
            <div className="modal-head"><div><span className="eyebrow">Paper portfolio</span><h2>Holdings</h2></div><button className="icon-button" onClick={closeNavigationPage} aria-label="Close holdings"><X size={20} /></button></div>
            <div className="holdings-layout">
              <section className="holdings-overview-card">
                <span className="holdings-asset-tab">Stocks</span>
                <div className="holdings-value-head"><span>Holdings ({holdings.length})</span><strong>{formatInr(holdingsSummary.current)}</strong></div>
                <div className="holdings-return-lines">
                  <div><span>1D returns</span><b className={holdingsSummary.dayPnl >= 0 ? "positive" : "negative"}>{holdingsSummary.dayPnl >= 0 ? "+" : ""}{formatInr(holdingsSummary.dayPnl)} ({holdingsDayReturnPercent.toFixed(2)}%)</b></div>
                  <div><span>Total returns</span><b className={holdingsSummary.pnl >= 0 ? "positive" : "negative"}>{holdingsSummary.pnl >= 0 ? "+" : ""}{formatInr(holdingsSummary.pnl)} ({holdingsTotalReturnPercent.toFixed(2)}%)</b></div>
                  <div><span>Invested</span><b>{formatInr(holdingsSummary.invested)}</b></div>
                  <div><span>Est. sell charges</span><b>{formatInr(holdingsSummary.exitCharges)}</b></div>
                </div>
              </section>
              <section className="holdings-list-card">
                <div className="holdings-list-title"><b>Your holdings</b><span /><span>Current (Invested)</span><span>Returns</span><span /></div>
              {holdings.map((holding) => {
                const instrument = tradingUniverse.find((item) => item.symbol === holding.symbol);
                const exitCharges = calculateInstrumentCharges(instrument ?? { assetType: "EQUITY" }, { side: "SELL", product: "DELIVERY", quantity: holding.quantity, price: holding.livePrice }).total;
                const holdingReturnPercent = holding.averagePrice > 0 ? (holding.livePrice - holding.averagePrice) / holding.averagePrice * 100 : 0;
                const purchase = holdingPerformance(orders, holding.symbol, holding.livePrice, null, clock?.getTime() ?? Date.now());
                return <div className="holding-row" key={holding.symbol}>
                  <button className="holding-symbol" onClick={() => openPositionChart(holding.symbol)}><StockLogo symbol={holding.symbol} /><span><b>{holding.symbol}</b><small>{holding.name}</small></span></button>
                  <span className="holding-quantity"><b>{holding.quantity} shares</b><small>Avg. {formatInr(holding.averagePrice)}</small><small>{purchase.purchasedAt ? `Bought ${new Date(purchase.purchasedAt).toLocaleDateString("en-IN", { timeZone: "Asia/Kolkata", day: "numeric", month: "short", year: "numeric" })}` : "Purchase date unavailable"}</small>{purchase.latestPurchaseAt !== purchase.purchasedAt && purchase.latestPurchaseAt && <small>Last added {new Date(purchase.latestPurchaseAt).toLocaleDateString("en-IN", { timeZone: "Asia/Kolkata", day: "numeric", month: "short" })}</small>}</span>
                  <span className="holding-values"><b>{formatInr(holding.marketValue)}</b><small>({formatInr(holding.averagePrice * holding.quantity)})</small></span>
                  <span className="holding-return"><b className={holding.unrealizedPnl >= 0 ? "positive" : "negative"}>{holding.unrealizedPnl >= 0 ? "+" : ""}{formatInr(holding.unrealizedPnl)}</b><small className={holdingReturnPercent >= 0 ? "positive" : "negative"}>{holdingReturnPercent >= 0 ? "+" : ""}{holdingReturnPercent.toFixed(2)}% · fees {formatInr(exitCharges)}</small></span>
                  <button className="holding-sell" onClick={() => openHoldingSell(holding.symbol, holding.quantity)}>Sell</button>
                </div>;
              })}
              {!holdings.length && <div className="holdings-empty"><BriefcaseBusiness size={34} /><b>No delivery holdings</b><span>Buy a stock using Delivery (CNC) and it will appear here.</span><button onClick={() => openNavigationSection("trade")}>Explore stocks</button></div>}
              </section>
            </div>
          </section>
        </div>
      )}
      {ordersOpen && (
        <div className="modal-backdrop navigation-page-backdrop" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget && window.innerWidth <= 760) closeNavigationPage(); }}>
          <section className="modal orders-modal navigation-page" role="dialog" aria-modal="true" aria-label="Paper orders" onMouseDown={(event) => event.stopPropagation()}>
            <div className="modal-head"><div><span className="eyebrow">Local account</span><h2>Paper order book</h2></div><button className="icon-button" onClick={closeNavigationPage} aria-label="Close order book"><X size={20} /></button></div>
            <div className="order-table">
              <div className="order-row table-head"><span>Time</span><span>Symbol</span><span>Side</span><span>Qty</span><span>Price</span><span>Charges</span><span>Status</span></div>
              {todayOrders.map((order) => <div className="order-row" key={order.id}><span>{order.time}</span><button className="order-symbol-link" onClick={() => openPositionChart(order.symbol)}><StockLogo {...order} size={22} />{order.symbol}</button><span className={order.side === "BUY" ? "positive" : "negative"}>{order.side}</span><span>{order.quantity}</span><span>{formatInr(order.price)}</span><span>{formatInr(getOrderCharges(order).total)}</span><span className="complete-tag">{paperOrderStatusLabel(order)}</span></div>)}
              {!todayOrders.length && <div className="order-empty"><WalletCards size={28} /><b>No orders today</b><span>The daily order book resets at midnight; completed trades remain in P&amp;L.</span></div>}
            </div>
          </section>
        </div>
      )}
      {positionsOpen && (
        <div className={desktopBrowser ? "navigation-page-backdrop desktop-positions-page" : "modal-backdrop"} role="presentation" onMouseDown={event => { if (!desktopBrowser && event.target === event.currentTarget) closeNavigationPage(); }}>
          <section className={desktopBrowser ? "modal navigation-page positions-modal" : "modal positions-modal"} role={desktopBrowser ? "region" : "dialog"} aria-modal={desktopBrowser ? undefined : true} aria-label="Open positions" onMouseDown={(event) => event.stopPropagation()}>
            <div className="modal-head"><div><span className="eyebrow">Paper portfolio</span><h2>Open positions</h2></div><button className="icon-button" onClick={closeNavigationPage} aria-label="Close positions"><X size={20} /></button></div>
            <div className="positions-summary"><span>{openPositions.length} open</span><div><small>Live P&amp;L</small><b className={totalOpenPnl >= 0 ? "positive" : "negative"}>{totalOpenPnl >= 0 ? "+" : ""}{formatInr(totalOpenPnl)}</b></div></div>
            {!!openPositions.length && <p className="positions-help">Tap a position to view its chart. Use Exit to close it at the current live price.</p>}
            <div className="positions-list">
              {openPositions.map((position) => {
                const exitUnavailableReason = !Number.isFinite(position.livePrice) || position.livePrice <= 0
                  ? "Waiting for a live price"
                  : !marketOrdersAllowed ? marketStatus.message
                    : position.product === "INTRADAY" && !intradayOrdersAllowed ? intradayStatusMessage
                      : "";
                return <div key={`${position.symbol}-${position.product}`} className="position-row">
                  <button type="button" className="position-chart-link" onClick={() => openPositionChart(position.symbol)} aria-label={`Open ${position.symbol} chart`}>
                    <span className={position.side === "LONG" ? "buy-tag" : "sell-tag"}>{position.side}</span>
                    <span className="stock-identity"><StockLogo symbol={position.symbol} size={32} /><span><b>{position.symbol}</b><small>{position.name} · {position.product} · {position.quantity} units</small></span></span>
                    <span className="position-live-result"><b className={position.unrealizedPnl >= 0 ? "positive" : "negative"}>{position.unrealizedPnl >= 0 ? "+" : ""}{formatInr(position.unrealizedPnl)}</b><small>{Number.isFinite(position.livePrice) ? formatInr(position.livePrice) : "Live price unavailable"} · {position.returnPercent >= 0 ? "+" : ""}{position.returnPercent.toFixed(2)}%</small></span>
                    <ChevronRight size={17} />
                  </button>
                  <button type="button" className="position-exit-button" disabled={Boolean(exitUnavailableReason)} title={exitUnavailableReason || `Exit all ${position.quantity} units`} onClick={() => exitPosition(position.quantity, { symbol: position.symbol, product: position.product, side: position.side as "LONG" | "SHORT", quantity: position.quantity, livePrice: position.livePrice })}>Exit</button>
                </div>;
              })}
              {!openPositions.length && <div className="positions-empty"><BriefcaseBusiness size={30} /><b>No open positions</b><span>Open a paper buy or sell order to track it here.</span></div>}
            </div>
          </section>
        </div>
      )}
      {marketsOpen && (
        <MarketsWorkspace
          tradingScanner={tradingScanner}
          underlyings={fnoUnderlyings}
          key={marketsInitialGroup}
          stockUniverse={stockUniverse}
          quotes={marketQuotes}
          onQuoteKeysChange={setMarketScannerQuoteKeys}
          onSelectCash={(item, price) => { chooseTradeInstrument({ ...item, price }); setMarketsOpen(false); }}
          onOpenWatchlist={() => openNavigationSection("watchlist")}
          group={marketsInitialGroup}
          onGroupChange={(group) => { if (group !== marketsInitialGroup) rememberLocation(); setMarketsInitialGroup(group); }}
          onScannerViewed={rememberScanner}
        />
      )}
      {deltaOptionListOpen && selectedDeltaOptions && <AppDialog screen className="delta-option-dialog" label="Delta option chain" initialFocus=".delta-option-close" onClose={closeNavigationPage}>
        <header className="delta-option-heading">
          <h2>{selectedDeltaOptionRoot} option chain</h2>
          <button type="button" className="delta-option-close" onClick={closeNavigationPage} aria-label="Close option chain"><X size={20} aria-hidden="true" /></button>
        </header>
        <DeltaOptionList instruments={selectedDeltaOptions} initialRoot={selectedDeltaOptionRoot} initialExpiry={selected.expiry} selectedSymbol={selected.symbol} onOpen={symbol => {
          const option = globalInstruments.find(item => item.symbol === symbol && item.assetType === "OPTION");
          if (option) chooseTradeInstrument(option);
        }}/>
      </AppDialog>}
      {optionChainOpen && activeFnoUnderlying && (
        <OptionChainSheet
          key={`${activeFnoUnderlying.instrumentKey}-${selected.expiry ?? ""}`}
          underlying={activeFnoUnderlying}
          currentOption={selected}
          onSelect={chooseOptionTradeInstrument}
          onClose={closeNavigationPage}
        />
      )}
      {watchlistPickerOpen && (
        <div className="modal-backdrop watchlist-picker-backdrop" role="presentation" onMouseDown={() => setWatchlistPickerOpen(false)}>
          <section className="modal watchlist-picker-modal" role="dialog" aria-modal="true" aria-label="Custom watchlists" onMouseDown={(event) => event.stopPropagation()}>
            <div className="modal-head"><div><span className="eyebrow">Custom watchlists</span><h2>{watchlistTarget ? `Add ${watchlistTarget.symbol}` : "Manage watchlists"}</h2></div><button className="icon-button" onClick={() => setWatchlistPickerOpen(false)} aria-label="Close custom watchlists"><X size={20} /></button></div>
            {!watchlistTarget && customWatchlists.length > 0 && (
              <div className="custom-list-editor">
                {customWatchlists.map((list) => <div key={list.id}><input defaultValue={list.name} maxLength={24} aria-label={`Rename ${list.name}`} onBlur={(event) => renameCustomWatchlist(list.id, event.target.value)} /><small>{list.symbols.length} stocks</small><button onClick={() => deleteCustomWatchlist(list.id)} aria-label={`Delete ${list.name}`}><Trash2 size={16} /></button></div>)}
              </div>
            )}
            {watchlistTarget && customWatchlists.length > 0 && (
              <div className="custom-watchlist-choices">
                {customWatchlists.map((list) => {
                  const included = list.symbols.includes(watchlistTarget.symbol);
                  return <button key={list.id} aria-pressed={included} onClick={() => toggleWatchlistMembership(list.id)}><span className={included ? "checked" : ""}>{included ? "✓" : ""}</span><span><b>{list.name}</b><small>{list.symbols.length} stocks</small></span><em>{included ? "Added" : "Add"}</em></button>;
                })}
              </div>
            )}
            {customWatchlists.length < 5 ? (
              <div className="new-watchlist-form">
                <label>New watchlist name<input value={newWatchlistName} maxLength={24} onChange={(event) => setNewWatchlistName(event.target.value)} onKeyDown={(event) => { if (event.key === "Enter") createCustomWatchlist(); }} placeholder="Example: Swing trades" autoFocus={!watchlistTarget} /></label>
                <button className="primary-button" type="button" disabled={!newWatchlistName.trim()} onClick={createCustomWatchlist}><Plus size={17} /> Create {watchlistTarget ? "and add" : "watchlist"}</button>
              </div>
            ) : <p className="watchlist-limit-note">You have created the maximum of 5 custom watchlists.</p>}
            {watchlistTarget && customWatchlists.length > 0 && <button className="watchlist-done" onClick={() => setWatchlistPickerOpen(false)}>Done</button>}
          </section>
        </div>
      )}
      {pnlOpen && (
        <div className="modal-backdrop navigation-page-backdrop" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget && window.innerWidth <= 760) closeNavigationPage(); }}>
          <section ref={pnlModalRef} className={`modal pnl-modal navigation-page ${pnlHistoryOnly ? "history-only" : ""}`} role="dialog" aria-modal="true" aria-label="Paper trading profit and loss" onMouseDown={(event) => event.stopPropagation()}>
            <PnlAnalytics indiaReady={paperDataReady} globalReady={Boolean(globalTrading.account)} openMarks={pnlOpenMarks}
              trades={pnlScopedTrades} calendarTrades={pnlCalendarTrades} orders={orders} scope={{...pnlScope, day: selectedPnlDateKey}}
              currency={pnlScope.asset === "global" ? "USD" : "INR"} now={pnlNow} tab={pnlHistoryOnly ? "trades" : pnlTab}
              onTab={tab => {
                if (tab !== pnlTab || pnlHistoryOnly || pnlDrill) rememberLocation();
                setPnlHistoryOnly(false); setPnlTab(tab); setPnlDrill(null); setTradeSelection(null); setPnlTradeMenuId(null);
                pnlModalRef.current?.scrollTo({top: 0});
              }}
              onScope={scope => {
                writePreference(PNL_SCOPE_KEY, scope); setPnlScope({...scope, day: null}); setSelectedPnlDateKey(scope.day ?? null);
                setPnlDrill(null); setPnlHistoryFilter("all"); setTradeSelection(null); setPnlTradeMenuId(null);
              }}
              onSelect={(ids, label) => {
                rememberLocation();
                setPnlDrill({ids, label}); setPnlHistoryOnly(false); setPnlTab("trades"); setPnlHistoryFilter("all"); setTradeSelection(null); setPnlTradeMenuId(null);
                requestAnimationFrame(() => pnlTradeListRef.current?.querySelector<HTMLElement>(".pnl-drill-filter")?.focus());
              }}/>
            {showPnlHistory && <div className="pnl-trade-list" ref={pnlTradeListRef}>
              {pnlDrill && <div className="pnl-drill-filter" tabIndex={-1}><span>{pnlDrill.label} · {pnlDrilledTrades.length} {pnlDrilledTrades.length === 1 ? "exit" : "exits"}</span><button onClick={() => { setPnlDrill(null); setTradeSelection(null); }}>Clear chart selection</button></div>}
              {!!visiblePnlTrades.length && selectingTrades && <div className={`pnl-selection-toolbar ${selectingTrades ? "is-selecting" : ""}`}>
                <div><b>{selectedTradeIds.length} selected</b><small>Choose records from one market at a time. Selecting another market starts a new selection.</small></div>
                <button type="button" onClick={() => { setTradeSelection(null); setPnlTradeMenuId(null); }}>Done</button>
                {selectingTrades && <div className="pnl-selection-actions"><button type="button" onClick={() => setTradeSelection({ scope: tradeSelectionScope, ids: selectedTradeIds.length === selectablePnlTrades.length ? [] : selectablePnlTrades.map(trade => trade.id) })}>{selectedTradeIds.length === selectablePnlTrades.length ? 'Deselect all' : selectingGlobalTrades ? 'Select Global trades' : 'Select Indian trades'}</button><button type="button" className="pnl-selection-delete" disabled={!selectedTradeIds.length || globalTrading.busy && selectingGlobalTrades} onClick={() => setPendingDeleteIds(selectedTradeIds)}><Trash2 size={15} /> Delete ({selectedTradeIds.length})</button></div>}
              </div>}
              <div className="pnl-history-toolbar">
                <div className="pnl-history-tabs" role="group" aria-label="Filter completed trades">
                  {(["all", "profit", "loss", "breakeven"] as const).map((filter, index) => <button type="button" key={filter} className={pnlHistoryFilter === filter ? "active" : ""} aria-pressed={pnlHistoryFilter === filter} onClick={() => { setTradeSelection(null); setPnlHistoryFilter(filter); }}><span>{["All", "Profit", "Loss", "Flat"][index]}</span><small>{[pnlDrilledTrades.length, pnlVisuals.wins, pnlVisuals.losses, pnlVisuals.breakevens][index]}</small></button>)}
                </div>
                {selectedPnlDateKey && <div className="pnl-history-filter"><b>{new Date(`${selectedPnlDateKey}T12:00:00+05:30`).toLocaleDateString("en-IN", { day: "numeric", month: "long", year: "numeric" })}</b><button type="button" onClick={() => { setSelectedPnlDateKey(null); setPnlDrill(null); }}>Clear selected day</button></div>}
              </div>
              {visiblePnlTrades.map((trade, index) => {
                const day = pnlDay(trade.closedAt), session = visiblePnlSessions.get(day);
                const newDay = index === 0 || pnlDay(visiblePnlTrades[index - 1].closedAt) !== day;
                const outcome = reportedOutcomes.get(trade.id);
                const globalTrade = isGlobalPnlTrade(trade);
                const tradeMoney = globalTrade ? formatUsd : formatInr;
                const menuOpen = !selectingTrades && pnlTradeMenuId === trade.id;
                const sourceOrders = trade.sourceOrderIds
                  .map((orderId) => paperOrdersById.get(orderId))
                  .filter((order): order is PaperOrder => Boolean(order))
                  .sort((first, second) => getPaperOrderTimestamp(first) - getPaperOrderTimestamp(second));
                const reviewInstrument = sourceOrders[0] ? instrumentFromPaperOrder(sourceOrders[0], tradingUniverse) : null;
                const reviewMarkers = sourceOrders
                  .map((order, index) => orderTradeMarker(order, index === sourceOrders.length - 1 ? "EXIT" : "ENTRY"))
                  .filter((marker) => marker.time > 0);
                return (
                  <Fragment key={trade.id}>
                  {newDay && <header className="pnl-ledger-date"><b>{day ? new Date(trade.closedAt).toLocaleDateString("en-IN", {timeZone: "Asia/Kolkata", day: "numeric", month: "short", year: "numeric"}) : "Undated exits"}</b>
                    {session && <span>{session.ids.length} {session.ids.length === 1 ? "exit" : "exits"} · {(pnlScope.asset === "global" ? formatUsd : formatInr)(session.net)}</span>}</header>}
                  <LongPressTradeRow onLongPress={() => { if (!selectedTradeIds.includes(trade.id)) toggleTradeSelection(trade.id); setPnlTradeMenuId(null); }} key={`${trade.id}-${trade.symbol}`} className={`pnl-trade-row ${menuOpen ? "selected" : ""} ${selectingTrades && selectedTradeIds.includes(trade.id) ? "batch-selected" : ""}`} role={selectingTrades ? "checkbox" : "button"} tabIndex={0} aria-checked={selectingTrades ? selectedTradeIds.includes(trade.id) : undefined} aria-label={selectingTrades ? `Select ${trade.symbol} trade, ${trade.quantity} units, ${trade.closedAt ? new Date(trade.closedAt).toLocaleString("en-IN") : "legacy"}, ${tradeMoney(trade.netPnl)}` : `Open ${trade.symbol} entry and exit trade chart`} aria-expanded={selectingTrades ? undefined : menuOpen} onClick={() => selectingTrades ? toggleTradeSelection(trade.id) : setPnlTradeMenuId(menuOpen ? null : trade.id)} onKeyDown={(event) => { if (event.target !== event.currentTarget) return; if (event.key === "Enter" || event.key === " ") { event.preventDefault(); if (selectingTrades) toggleTradeSelection(trade.id); else setPnlTradeMenuId(menuOpen ? null : trade.id); } }}>
                    {selectingTrades ? <span className={`trade-selection-check ${selectedTradeIds.includes(trade.id) ? "checked" : ""}`} aria-hidden="true">{selectedTradeIds.includes(trade.id) && <Check size={17} strokeWidth={3} />}</span> : <span className={outcome === "profit" ? "win" : outcome === "loss" ? "loss" : "flat"}>{outcome === "profit" ? "WIN" : outcome === "loss" ? "LOSS" : "FLAT"}</span>}
                    <button type="button" className="stock-identity pnl-stock-chart-link" aria-label={selectingTrades ? `Select ${trade.symbol} trade` : `Open ${trade.symbol} price chart`} title={selectingTrades ? undefined : `Open ${trade.symbol} price chart`} onClick={event => { event.stopPropagation(); if (selectingTrades) toggleTradeSelection(trade.id); else if (sourceOrders[0]) openPaperOrderChart(sourceOrders[0]); else openPositionChart(trade.symbol); }}><StockLogo symbol={trade.symbol} instrumentKey={sourceOrders[0]?.instrumentKey} underlyingKey={sourceOrders[0]?.underlyingKey} assetType={sourceOrders[0]?.assetType} size={36}/><span><b>{trade.symbol}<ChevronRight size={15} aria-hidden="true"/></b><small>{globalTrade ? "USD wallet" : "Indian · INR"} · {trade.product === "INTRADAY" ? "Intraday" : "Carry"}</small></span></button>
                    <TradeExecutionSummary trade={trade} exitOrder={paperOrdersById.get(trade.id)} currency={globalTrade ? "USD" : "INR"} status={paperOrdersById.get(trade.id) ? paperOrderStatusLabel(paperOrdersById.get(trade.id)!) : "Complete"} />
                    {menuOpen && <TradeReviewDialog symbol={trade.symbol} theme={theme} onClose={() => setPnlTradeMenuId(null)}>
                    <div className="pnl-review-executions"><span>Entry: {trade.openedAt ? new Date(trade.openedAt).toLocaleString("en-IN", { timeZone: "Asia/Kolkata" }) : "Time unavailable"}</span><span>Exit: {trade.closedAt ? new Date(trade.closedAt).toLocaleString("en-IN", { timeZone: "Asia/Kolkata" }) : "Time unavailable"}</span><span>Fees: {tradeMoney(trade.charges)} · included in net P&amp;L</span></div>
                    {reviewInstrument && reviewMarkers.length > 0 ? (
                      <div className="pnl-trade-review-chart" onClick={(event) => event.stopPropagation()}>
                        <div className="pnl-trade-review-head">
                          <span><b>Trade review</b><small>Entry and exit candles</small></span>
                          <button type="button" className="chart-replay-link" onClick={() => { setPnlTradeMenuId(null); setReplayReviewTimeframe(pnlReviewTimeframe); openNavigationSection("trade"); chooseTradeInstrument(reviewInstrument); setReplayInstrument(reviewInstrument); }} aria-label={`Bar replay for ${reviewInstrument.symbol}`} title="Bar replay"><StepBack size={17} /></button>
                          <label className="pnl-review-period">Timeframe<ModernSelect hideLabel label="Trade review timeframe" value={pnlReviewTimeframe} choices={CHART_TIMEFRAMES.map(value=>({value,label:value}))} onChange={chooseTimeframe}/></label>
                        </div>
                        <div className="pnl-trade-review-body">
                          <MarketChart
                            key={`review-${trade.id}-${reviewInstrument.instrumentKey}-${pnlReviewTimeframe}`}
                            instrument={reviewInstrument}
                            timeframe={pnlReviewTimeframe}
                            activeTool="cursor"
                            magnet={magnet}
                            hiddenDrawings
                            candlesOnly={hiddenDrawings}
                            lockedDrawings
                            visibleBars={pnlReviewTimeframe === "1D" || pnlReviewTimeframe === "1W" || pnlReviewTimeframe === "1M" || pnlReviewTimeframe === "1Y" ? 72 : 46}
                            indicators={indicators}
                            chartTheme={theme}
                            tradeMarkers={reviewMarkers}
                            focusTradeMarkers
                            preservePageScroll
                            onFeedStatus={() => undefined}
                          />
                        </div>
                      </div>
                    ) : <div className="positions-empty">Historical entry and exit candles are unavailable for this record.</div>}
                    <div className="pnl-trade-actions"><small>{globalTrade ? 'Remove from P&L only. Wallet history is retained.' : 'Remove only an incorrect record.'}</small><button type="button" onClick={(event) => { event.stopPropagation(); setPnlTradeMenuId(null); setPendingDeleteIds([trade.id]); }}><Trash2 size={14} /> Delete trade</button><button type="button" onClick={() => { setPnlTradeMenuId(null); setTradeSelection({ scope: tradeSelectionScope, ids: [trade.id] }); }}>Select multiple</button></div>
                    </TradeReviewDialog>}
                  </LongPressTradeRow>
                  </Fragment>
                );
              })}
              {!visiblePnlTrades.length && <div className="positions-empty"><Activity size={30} /><b>{selectedPnlDateKey ? "No completed trades on this date" : pnlHistoryFilter === "profit" ? "No profitable trades in this selection" : pnlHistoryFilter === "loss" ? "No losing trades in this selection" : pnlHistoryFilter === "breakeven" ? "No flat trades in this selection" : "No completed trades in this selection"}</b><span>{selectedPnlDateKey ? "Choose another calendar date or show all dates." : "Completed paper trades will appear here."}</span></div>}
            </div>}
            {pendingDeletion && <TradeDeleteDialog trades={pendingDeletion.trades} error={pendingDeletion.error} global={deletingGlobalTrades} busy={deletingGlobalTrades && globalTrading.busy} onCancel={() => { if (!deletingGlobalTrades || !globalTrading.busy) setPendingDeleteIds(null); }} onConfirm={() => void confirmClosedTradeDeletion()} />}
          </section>
        </div>
      )}
      {fundsOpen && (
        <div className="modal-backdrop" role="presentation" onMouseDown={() => setFundsOpen(false)}>
          <section className="modal funds-modal" role="dialog" aria-modal="true" aria-label="Add virtual money" onMouseDown={(event) => event.stopPropagation()}>
            <div className="modal-head"><div><span className="eyebrow">{fundsCurrency === 'USD' ? 'Crypto · USD' : 'Indian markets · INR'}</span><h2>Add practice cash</h2></div><button className="icon-button" onClick={() => setFundsOpen(false)} aria-label="Close virtual funds"><X size={20} /></button></div>
            <div className="funds-wallet-switch" role="group" aria-label="Choose practice wallet"><button className={fundsCurrency === 'INR' ? 'active' : ''} aria-pressed={fundsCurrency === 'INR'} onClick={() => { setFundsCurrency('INR'); setFundsInput(''); }}>🇮🇳 India · ₹</button><button className={fundsCurrency === 'USD' ? 'active' : ''} aria-pressed={fundsCurrency === 'USD'} onClick={() => { setFundsCurrency('USD'); setFundsInput(''); }}>Crypto · $</button></div>
            <div className="virtual-balance-card"><span>{fundsCurrency === 'USD' ? 'Crypto dollar wallet' : 'Indian rupee wallet'}</span><b>{fundsCurrency === 'USD' ? globalTrading.account ? formatUsd(globalTrading.account.wallet) : 'Loading…' : formatInr(balance)}</b><small>Balances stay separate. Adding cash here never changes the other wallet.</small></div>
            <label className="funds-input-label">Amount to add ({fundsCurrency === 'USD' ? '$' : '₹'})<input type="number" min="0.01" step="0.01" inputMode="decimal" placeholder="Enter any positive amount" value={fundsInput} onChange={(event) => setFundsInput(event.target.value)} /></label>
            <div className="funds-shortcuts">{(fundsCurrency === 'USD' ? [[100, '$100'], [1000, '$1,000'], [10000, '$10,000']] : [[1000, '₹1,000'], [10000, '₹10,000'], [100000, '₹1 lakh']]).map(([amount, label]) => <button key={label} onClick={() => setFundsInput(String(amount))}>{label}</button>)}</div>
            <button className="primary-button" disabled={globalTrading.busy || (fundsCurrency === 'USD' && !globalTrading.account)} onClick={() => void addVirtualFunds()}>{globalTrading.busy ? 'SAVING…' : `ADD ${fundsCurrency === 'USD' ? 'DOLLARS' : 'RUPEES'}`}</button>
            <p className="field-help">Practice cash only. No real deposit, currency conversion or broker transfer takes place.</p>
          </section>
        </div>
      )}
      {downloadOpen && (
        <div className="modal-backdrop" role="presentation" onMouseDown={() => setDownloadOpen(false)}>
          <section className="modal download-modal" role="dialog" aria-modal="true" aria-label="Download PaperTrade IN mobile app" onMouseDown={(event) => event.stopPropagation()}>
            <div className="modal-head"><div><span className="eyebrow">Official mobile apps</span><h2>Take PaperTrade IN with you</h2></div><button className="icon-button" onClick={() => setDownloadOpen(false)} aria-label="Close app download"><X size={20} /></button></div>
            <div className="download-hero"><span><Smartphone size={30} /></span><div><b>PaperTrade IN mobile</b><small>Android APK + iPhone home-screen app · Paper trading only</small></div></div>
            <div className="download-trust">
              <ShieldCheck size={20} />
              <span><b>Download confidently from the official source</b><small>This file is served directly from <strong>papertrade.site</strong>. It connects to the same secure account and virtual portfolio as this website and cannot place real exchange orders.</small></span>
            </div>
            <div className="download-options">
              <article>
                <b>Android app</b>
                <small>Install the beta APK directly from the official website.</small>
                <a className="download-primary" href="/downloads/PaperTrade-IN-v1.24-beta.apk" download><Download size={18} /> Download Android APK</a>
              </article>
              <article>
                <b>iPhone / iPad app</b>
                <small>Open <strong>papertrade.site</strong> in Safari, tap Share, then choose <strong>Add to Home Screen</strong>. It opens like an iOS app and stays synced with your account.</small>
                <Link className="download-primary ios-install-link" href="/" onClick={() => setDownloadOpen(false)}><Smartphone size={18} /> Open iOS web app</Link>
              </article>
            </div>
            <div className="download-facts"><span><ShieldCheck size={15} /><b>Private sign-in</b><small>Google and Supabase handle authentication. The app never sees your Google password.</small></span><span><LockKeyhole size={15} /><b>Verifiable Android file</b><small>SHA-256 integrity fingerprint</small></span></div>
            <code className="download-hash">AFA1D398275C8444934B3CB6AEF85E81556C63B4E0A291C1FEE9A193E5B68967</code>
            <p className="download-install-note">Android may ask you to allow installs from this browser because this beta is not yet distributed through Google Play. iOS does not allow direct APK/IPA installs from a website, so use Safari&apos;s Add to Home Screen option.</p>
          </section>
        </div>
      )}
      {feedbackOpen && (
        <div className="modal-backdrop" role="presentation" onMouseDown={() => setFeedbackOpen(false)}>
          <section className="modal feedback-modal" role="dialog" aria-modal="true" aria-label="Send suggestions for PaperTrade IN" onMouseDown={(event) => event.stopPropagation()}>
            <div className="modal-head"><div><span className="eyebrow">Help improve PaperTrade IN</span><h2>Send suggestions</h2></div><button className="icon-button" onClick={() => setFeedbackOpen(false)} aria-label="Close suggestions"><X size={20} /></button></div>
            <p className="feedback-intro">Tell us what feels missing, confusing, or useful for your paper-trading practice. Screenshots and feature ideas are welcome.</p>
            <div className="feedback-options">
              <button type="button" className="feedback-option" onClick={() => copySuggestionContact("@foujdars1", "WhatsApp contact")}>
                <span><MessageCircle size={19} /></span>
                <strong>WhatsApp</strong>
                <small>@foujdars1</small>
                <b>Copy</b>
              </button>
              <a className="feedback-option" href="https://t.me/foujdars" target="_blank" rel="noreferrer">
                <span><Send size={18} /></span>
                <strong>Telegram</strong>
                <small>@foujdars</small>
                <b>Open</b>
              </a>
              <a className="feedback-option" href="mailto:foudjars@gmail.com?subject=PaperTrade%20IN%20Suggestion">
                <span><Mail size={18} /></span>
                <strong>Email</strong>
                <small>foudjars@gmail.com</small>
                <b>Mail</b>
              </a>
            </div>
            <p className="feedback-note">Your broker credentials stay in your browser/app storage. Please do not share OTPs, access tokens, or API secrets in feedback.</p>
          </section>
        </div>
      )}
      {accountOpen && user && (
        <div className="modal-backdrop" role="presentation" onMouseDown={closeAccountModal}>
          <section className="modal account-modal" role="dialog" aria-modal="true" aria-label="Your PaperTrade account" onMouseDown={(event) => event.stopPropagation()}>
            <div className="modal-head"><div><span className="eyebrow">Secure account</span><h2>Your profile</h2></div><button className="icon-button" onClick={closeAccountModal} aria-label="Close account"><X size={20} /></button></div>
            <div className="account-profile">
              <span>{user.user_metadata?.avatar_url ? <Image unoptimized width={43} height={43} src={user.user_metadata.avatar_url as string} alt="" referrerPolicy="no-referrer" /> : <UserRound size={25} />}</span>
              <div><b>{(user.user_metadata?.full_name as string | undefined) ?? "Paper trader"}</b><small>{user.email}</small></div>
            </div>
            <div className={`account-sync sync-${syncStatus}`}>{syncStatus === "synced" ? <CheckCircle2 size={17} /> : syncStatus === "saving" || syncStatus === "loading" ? <CandleLoader compact label="Syncing portfolio" /> : <Cloud size={17} />}<span><b>{syncStatus === "synced" ? "Portfolio synced" : syncStatus === "saving" ? "Saving portfolio…" : syncStatus === "error" ? "Cloud setup required" : "Loading portfolio…"}</b><small>Virtual balance, orders, watchlists and preferences</small></span></div>
            <button className="signout-button" onClick={() => void signOut()}><LogOut size={17} /> Sign out</button>
            <div className="account-legal-links"><Link href="/privacy" target="_blank">Privacy</Link><Link href="/terms" target="_blank">Terms</Link><Link href="/delete-account" target="_blank">Delete account</Link></div>
            {!accountDeleteArmed ? (
              <button className="delete-account-button" onClick={() => setAccountDeleteArmed(true)}><Trash2 size={16} /> Delete account</button>
            ) : (
              <div className="account-delete-confirm">
                <b>Permanently delete this account?</b>
                <small>This removes your profile and synchronized portfolio. This cannot be undone.</small>
                <div><button type="button" onClick={() => { setAccountDeleteArmed(false); setAccountDeleteError(""); }}>Keep account</button><button type="button" disabled={accountDeleteWorking} onClick={() => void permanentlyDeleteAccount()}>{accountDeleteWorking ? "Deleting..." : "Delete forever"}</button></div>
              </div>
            )}
            {accountDeleteError && <p className="account-delete-error">{accountDeleteError}</p>}
          </section>
        </div>
      )}
      {toast && <div className="toast" role="status" aria-live="polite"><Target size={18} /> {toast}</div>}
    </main>
    </OptionDeskContext.Provider>
    </StockLogoProvider>
    </WorkspaceNavigation.Provider>
  );
}
