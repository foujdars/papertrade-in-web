"use client";
import { AppDialog } from "./AppDialog";
import { OptionStrategyButton } from "./OptionStrategyButton";
import { StockLogo } from "@/components/StockLogo";

import { Activity, CandlestickChart, ChevronDown, ChevronsUpDown, GitCompareArrows, History, ListFilter, Minus, PenTool, Plus, SlidersHorizontal } from "lucide-react";
import { useState, type PointerEvent as ReactPointerEvent } from "react";
import { ChartFunctionMenu } from "@/components/ChartFunctionMenu";
import { ChartStyleMenu } from "@/components/ChartStyleMenu";
import { CompareSymbolPicker } from "@/components/CompareSymbolPicker";
import { ChartDrawingToolbar } from "@/components/ChartDrawingToolbar";
import { DrawingToolLibrary } from "@/components/DrawingToolLibrary";
import { MarketChart, type ChartAction, type ChartActionRequest, type ChartOrderTool, type ChartTradeMarker, type DrawingTool, type FeedStatus } from "@/components/MarketChart";
import { formatInr, type Instrument } from "@/lib/market";
import { usePersistentChartIndicators } from "@/lib/chart-indicator-preferences";
import { useChartPreference } from "@/lib/chart-view-preferences";
import type { CandleTick } from "@/lib/live-candles";
import type { DrawingAlertSource, PriceTask } from "@/lib/price-actions";

const FNO_TIMEFRAME_GROUPS = [
  { label: "Minute", values: ["1m", "2m", "3m", "5m", "10m", "15m", "30m"] },
  { label: "Hour", values: ["1H", "2H", "3H", "4H"] },
  { label: "Day & higher", values: ["1D", "1W", "1M", "1Y"] },
] as const;

function signedPercent(value: number) {
  return `${value >= 0 ? "+" : ""}${value.toFixed(2)}%`;
}

export function FnoChartWorkspace({
  priceActionsHostRef,
  priceTasks,
  topInstrument,
  topMode,
  canToggleFuture,
  onFutures,
  option,
  timeframe,
  topPrice,
  topTick,
  optionTick,
  topChange,
  topChangeAvailable = true,
  optionPrice,
  optionChange,
  optionChangeAvailable = true,
  splitPercent,
  quantity,
  lotSize,
  margin,
  tradeDockOpen,
  optionSwitching,
  onToggleTradeDock,
  onSplitPointerDown,
  onOpenSymbols,
  onOptionChain,
  onTimeframeChange,
  onToggleTopMode,
  onToggleOptionType,
  onQuantityChange,
  onOpenOrder,
  onPriceAction,
  ordersEnabled = true,
  onFeedStatus,
  orderTool,
  onOrderToolChange,
  onOrderToolClose,
  onOrderToolExit,
  tradeMarkers = [],
  chartTheme,
  onReplay,
  compareInstruments,
}: {
  priceActionsHostRef?: (element: HTMLDivElement | null) => void;
  priceTasks?: PriceTask[];
  topInstrument: Instrument;
  topMode: "SPOT" | "FUTURE";
  canToggleFuture: boolean;
  onFutures?: () => void;
  option: Instrument;
  timeframe: string;
  topPrice: number;
  topTick?: CandleTick;
  optionTick?: CandleTick;
  topChange: number;
  topChangeAvailable?: boolean;
  optionPrice: number;
  optionChange: number;
  optionChangeAvailable?: boolean;
  splitPercent: number;
  quantity: number;
  lotSize: number;
  margin: number;
  tradeDockOpen: boolean;
  optionSwitching: boolean;
  onToggleTradeDock: () => void;
  onSplitPointerDown: (event: ReactPointerEvent<HTMLButtonElement>) => void;
  onOpenSymbols: () => void;
  onOptionChain: () => void;
  onTimeframeChange: (timeframe: string) => void;
  onToggleTopMode: () => void;
  onToggleOptionType: () => void;
  onQuantityChange: (quantity: number) => void;
  onOpenOrder: (side: "BUY" | "SELL", mode: "Market" | "Limit") => void;
  onPriceAction?: (instrument: Instrument, price: number, mode: "alert" | "order", drawing?: DrawingAlertSource) => void;
  ordersEnabled?: boolean;
  onFeedStatus: (status: FeedStatus) => void;
  orderTool?: ChartOrderTool;
  onOrderToolChange?: (level: "target" | "stopLoss", value: number, committed: boolean) => void;
  onOrderToolClose?: () => void;
  onOrderToolExit?: () => void;
  tradeMarkers?: ChartTradeMarker[];
  chartTheme: "light" | "neon";
  onReplay: (instrument: Instrument) => void;
  compareInstruments?: Instrument[];
}) {
  const [orderMode, setOrderMode] = useState<"Market" | "Limit">("Market");
  const [timeMenuOpen, setTimeMenuOpen] = useState(false);
  const [indicatorMenuOpen, setIndicatorMenuOpen] = useState(false);
  const [drawingMenuOpen, setDrawingMenuOpen] = useState(false);
  const [styleMenuOpen, setStyleMenuOpen] = useState(false);
  const [compareOpen, setCompareOpen] = useState(false);
  const [indicators, setIndicators] = usePersistentChartIndicators();
  const [chartStyle] = useChartPreference("chartStyle");
  const [comparedSymbols] = useChartPreference("comparedSymbols");
  const [activeTool, setActiveTool] = useState<DrawingTool>("cursor");
  const [toolSignal, setToolSignal] = useState(0);
  const [chartAction, setChartAction] = useState<ChartActionRequest>();
  const [magnet, setMagnet] = useChartPreference("magnet");
  const [lockedDrawings, setLockedDrawings] = useState(false);
  const [hiddenDrawings, setHiddenDrawings] = useChartPreference("hidden");
  const [clearSignal, setClearSignal] = useState(0);
  const [undoSignal, setUndoSignal] = useState(0);
  const [redoSignal, setRedoSignal] = useState(0);
  const [toolbarCollapsed, setToolbarCollapsed] = useState(false);
  const underlyingSymbol = option.underlyingSymbol || topInstrument.underlyingSymbol || topInstrument.symbol;
  const optionLabel = `${option.expiry ? new Date(`${option.expiry}T00:00:00`).toLocaleDateString("en-IN", { day: "2-digit", month: "short" }) : ""} ${option.strikePrice?.toLocaleString("en-IN") ?? ""}`.trim();
  const lots = Math.max(1, Math.round(quantity / lotSize));

  function openTimeMenu(event: React.MouseEvent<HTMLButtonElement>) {
    event.stopPropagation();
    setTimeMenuOpen(true);
  }

  return (
    <section className={`fno-focus-workspace ${tradeDockOpen ? "trade-dock-visible" : ""} ${toolbarCollapsed ? "toolbar-collapsed" : ""}`} aria-label="F&O spot and option charts">
      <ChartDrawingToolbar
        className="fno-drawing-toolbar"
        activeTool={activeTool}
        magnet={magnet}
        locked={lockedDrawings}
        hidden={hiddenDrawings}
        collapsed={toolbarCollapsed}
        onToggleCollapsed={() => setToolbarCollapsed((value) => !value)}
        onSelect={(tool) => { setActiveTool(tool); setToolSignal((value) => value + 1); }}
        onAllTools={() => setDrawingMenuOpen(true)}
        onOpenObjects={() => setChartAction(current => ({ type: "drawing-list", token: (current?.token ?? 0) + 1, instrumentKey: option.instrumentKey, timeframe }))}
        onToggleMagnet={() => setMagnet((value) => !value)}
        onUndo={() => setUndoSignal((value) => value + 1)}
        onRedo={() => setRedoSignal((value) => value + 1)}
        onToggleLock={() => setLockedDrawings((value) => !value)}
        onToggleHidden={() => setHiddenDrawings((value) => !value)}
        onClear={() => setClearSignal((value) => value + 1)}
      />
      <div
        className="fno-focus-charts"
        style={{ gridTemplateRows: `minmax(0, ${splitPercent}fr) 16px minmax(0, ${100 - splitPercent}fr)` }}
      >
        <section className="fno-chart-card fno-chart-with-tools">
          <header>
            <div>
              <button className="fno-instrument-switch" disabled={!canToggleFuture} onClick={(event) => { event.stopPropagation(); onToggleTopMode(); }}>
                <StockLogo {...topInstrument} size={24} /><b>{underlyingSymbol}</b><span>{topMode === "FUTURE" ? "Fut" : "Spot"}</span>{canToggleFuture && <ChevronsUpDown size={13} />}
              </button>
              <span>{topPrice > 0 ? topPrice.toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 }) : "—"} <i className={topChangeAvailable ? topChange >= 0 ? "positive" : "negative" : ""} aria-label={topChangeAvailable ? undefined : "Daily change unavailable"}>{topChangeAvailable ? signedPercent(topChange) : "—"}</i></span>
            </div>
            <div className="fno-chart-actions">
            <button className="fno-symbol-list-link" onClick={(event) => { event.stopPropagation(); onOpenSymbols(); }} aria-label="Open indices and F&O symbols"><ListFilter size={15} /></button>
            <button type="button" className="chart-replay-link" onClick={() => onReplay(topInstrument)} aria-label={`Bar replay for ${topInstrument.symbol}`} title="Bar replay"><History size={17} aria-hidden="true" /><span>Replay</span></button>
            {onFutures && <button type="button" className="fno-option-chain-link" onClick={onFutures} aria-label={`Trade ${underlyingSymbol} futures`}>Futures</button>}
            <button className="fno-option-chain-link" onClick={(event) => { event.stopPropagation(); onOptionChain(); }} aria-label="Open option chain">Chain</button>
            <button className="fno-timeframe-trigger" onClick={openTimeMenu}>{timeframe}<SlidersHorizontal size={15} /></button>
            </div>
          </header>
          <div className="fno-clean-chart">
            <MarketChart
              key={`focus-top-${topInstrument.instrumentKey}-${timeframe}`}
              instrument={topInstrument}
              liveTick={topTick}
              priceTasks={priceTasks}
              onPriceAction={onPriceAction ? (price, mode, drawing) => onPriceAction(topInstrument, price, mode, drawing) : undefined}
              onRemoveIndicator={id=>setIndicators(current=>({...current,[id]:false}))}
              timeframe={timeframe}
              activeTool={activeTool}
              toolSignal={toolSignal}
              onDrawingComplete={() => setActiveTool("cursor")}
              magnet={magnet}
              hiddenDrawings={hiddenDrawings}
              candlesOnly={hiddenDrawings}
              lockedDrawings={lockedDrawings}
              clearSignal={clearSignal}
              undoSignal={undoSignal}
              redoSignal={redoSignal}
              indicators={indicators}
              chartAction={chartAction}
              onDrawingListClose={() => setChartAction(undefined)}
              chartTheme={chartTheme}
              onChartTap={onToggleTradeDock}
              onFeedStatus={() => undefined}
            />
          </div>
        </section>

        <button className="fno-window-slider" onPointerDown={onSplitPointerDown} aria-label="Drag to resize both chart windows"><span /></button>

        <section className="fno-chart-card fno-chart-with-tools">
          <header>
            <div>
              <button className="fno-instrument-switch" disabled={optionSwitching} onClick={(event) => { event.stopPropagation(); onToggleOptionType(); }}>
                <StockLogo {...option} size={24} /><b>{optionLabel}</b><span>{option.optionType === "CE" ? "Call" : "Put"}</span><ChevronsUpDown size={13} />
              </button>
              <span>{optionPrice > 0 ? optionPrice.toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 }) : "—"} <i className={optionChangeAvailable ? optionChange >= 0 ? "positive" : "negative" : ""} aria-label={optionChangeAvailable ? undefined : "Daily change unavailable"}>{optionChangeAvailable ? signedPercent(optionChange) : "—"}</i></span>
            </div>
            <div className="fno-chart-actions">
            <button type="button" className="chart-replay-link" onClick={() => onReplay(option)} aria-label={`Bar replay for ${option.symbol}`} title="Bar replay"><History size={17} aria-hidden="true" /><span>Replay</span></button>
            <OptionStrategyButton option={option} />
            <button className="fno-timeframe-trigger" onClick={openTimeMenu}>{timeframe}<SlidersHorizontal size={15} /></button>
            </div>
          </header>
          <div className="fno-clean-chart">
            <MarketChart
              key={`focus-option-${option.instrumentKey}-${timeframe}`}
              instrument={option}
              liveTick={optionTick}
              priceTasks={priceTasks}
              onPriceAction={onPriceAction ? (price, mode, drawing) => onPriceAction(option, price, mode, drawing) : undefined}
              onRemoveIndicator={id=>setIndicators(current=>({...current,[id]:false}))}
              timeframe={timeframe}
              activeTool={activeTool}
              toolSignal={toolSignal}
              onDrawingComplete={() => setActiveTool("cursor")}
              magnet={magnet}
              hiddenDrawings={hiddenDrawings}
              candlesOnly={hiddenDrawings}
              lockedDrawings={lockedDrawings}
              clearSignal={clearSignal}
              undoSignal={undoSignal}
              redoSignal={redoSignal}
              indicators={indicators}
              chartAction={chartAction}
              onDrawingListClose={() => setChartAction(undefined)}
              chartTheme={chartTheme}
              onChartTap={onToggleTradeDock}
              orderTool={orderTool}
              onOrderToolChange={onOrderToolChange}
              onOrderToolClose={onOrderToolClose}
              onOrderToolExit={onOrderToolExit}
              tradeMarkers={tradeMarkers}
              onFeedStatus={onFeedStatus}
            />
          </div>
        </section>
      </div>

      <div className="fno-price-actions-row" ref={priceActionsHostRef} />
      {tradeDockOpen && (
        <div className="fno-trade-dock">
          <div className="fno-order-modes"><button className={orderMode === "Market" ? "active" : ""} onClick={() => setOrderMode("Market")}>1-Tap Market</button><button className={orderMode === "Limit" ? "active" : ""} onClick={() => setOrderMode("Limit")}>Limit/Trigger on Chart</button></div>
          <div className="fno-trade-actions">
            <button disabled={!ordersEnabled} className="sell" onClick={() => onOpenOrder("SELL", orderMode)}>Sell at <b>{orderMode === "Market" ? "Mkt" : optionPrice.toFixed(2)}</b><small>Margin {formatInr(margin)}</small></button>
            <div className="fno-lot-stepper"><button onClick={() => onQuantityChange(Math.max(lotSize, quantity - lotSize))}><Minus size={16} /></button><span><b>{quantity}</b><small>{lots} lot{lots === 1 ? "" : "s"}</small></span><button onClick={() => onQuantityChange(quantity + lotSize)}><Plus size={16} /></button></div>
            <button disabled={!ordersEnabled} className="buy" onClick={() => onOpenOrder("BUY", orderMode)}>Buy at <b>{orderMode === "Market" ? "Mkt" : optionPrice.toFixed(2)}</b><small>Margin {formatInr(margin)}</small></button>
          </div>
        </div>
      )}

      {timeMenuOpen && (
        <>
          <AppDialog className="fno-timeframe-menu" label="Chart timeframe" onClose={() => setTimeMenuOpen(false)}>
            <header><b>Chart interval</b><button onClick={() => setTimeMenuOpen(false)}><ChevronDown size={17} /></button></header>
            <nav className="fno-chart-menu-tabs" aria-label="Chart menu sections">
              <button onClick={() => { setTimeMenuOpen(false); setIndicatorMenuOpen(true); }}><Activity size={16} /><span><b>Indicators</b><small>Studies</small></span></button>
              <button onClick={() => { setTimeMenuOpen(false); setDrawingMenuOpen(true); }}><PenTool size={16} /><span><b>Tools</b><small>Drawings</small></span></button>
              <button onClick={() => { setTimeMenuOpen(false); setStyleMenuOpen(true); }}><CandlestickChart size={16} /><span><b>Chart type</b><small>{chartStyle}</small></span></button>
              <button onClick={() => { setTimeMenuOpen(false); setCompareOpen(true); }}><GitCompareArrows size={16} /><span><b>Compare</b><small>{comparedSymbols.length || "Overlay"}</small></span></button>
            </nav>
            {FNO_TIMEFRAME_GROUPS.map((group) => (
              <div key={group.label}><span>{group.label}</span><nav>{group.values.map((value) => <button key={value} className={timeframe === value ? "active" : ""} onClick={() => { onTimeframeChange(value); setTimeMenuOpen(false); }}>{value}</button>)}</nav></div>
            ))}
          </AppDialog>
        </>
      )}
      {indicatorMenuOpen && <ChartFunctionMenu indicators={indicators} onDrawing={tool=>{setActiveTool(tool);setToolSignal(value=>value+1);}} onToggleIndicator={(indicator) => setIndicators((current) => ({ ...current, [indicator]: !current[indicator] }))} onAction={(type: ChartAction) => setChartAction((current) => ({ type, token: (current?.token ?? 0) + 1, ...(type === "pine-editor" ? {instrumentKey:option.instrumentKey,timeframe} : {}) }))} onClose={() => setIndicatorMenuOpen(false)} />}
      {styleMenuOpen && <ChartStyleMenu onClose={() => setStyleMenuOpen(false)} />}
      {compareOpen && <CompareSymbolPicker instruments={compareInstruments?.length ? compareInstruments : [topInstrument, option]} currentKey={topInstrument.instrumentKey} onClose={() => setCompareOpen(false)} />}
      {drawingMenuOpen && <DrawingToolLibrary activeTool={activeTool} onSelect={(tool) => { setActiveTool(tool); setToolSignal((value) => value + 1); }} onClose={() => setDrawingMenuOpen(false)} />}
    </section>
  );
}
