"use client";
import { readVisibleTimeRange } from "@/lib/chart-visible-range";
import { priceRangeWithoutZeroAnchor } from "@/lib/chart-price-range";
import { MARKET_GREEN, MARKET_RED, marketTint } from "@/lib/market-colours";
import { Capacitor } from '@capacitor/core';
import { chartCanvasPalette, DESKTOP_CHART_MEDIA } from '@/lib/desktop-chart-theme';
import { desktopChartHost, useDesktopChartTools } from '@/lib/use-desktop-chart-tools';
import { useDesktopChartSettings } from '@/lib/desktop-chart-preferences';
import { desktopChartOptions, desktopSeriesOptions, resolveDesktopChartColors } from '@/lib/desktop-chart-settings';
import { averageCandleVolume, desktopVolumeCandleColors } from '@/lib/desktop-volume-candles';
import { DesktopChartSettingsDialog } from './DesktopChartSettingsDialog';
import { ChartDataWindow } from './ChartDataWindow';
import { chartDataSnapshot } from '@/lib/chart-data-window';

import { isSupportedNseInstrumentKey } from "@/lib/upstox";
import { CandleLoader } from "./CandleLoader";
import { Check, Trash2, Settings2, Eye, EyeOff, X, TableProperties, ListTree } from "lucide-react";
import { SmcLearner } from "./SmcLearner";
import { CandlePatterns } from "./CandlePatterns";
import { OpeningRange } from "./OpeningRange";
import { PreviousDayLevels } from "./PreviousDayLevels";
import { PriorLevels } from "./PriorLevels";
import { PsbbMarks } from "./PsbbMarks";
import { Ema21EntryMarks } from "./Ema21EntryMarks";
import { Ema5ReversalMarks } from "./Ema5ReversalMarks";
import { StudyPaneLayer } from "./StudyPaneLayer";
import { DrawingSettings, type DrawingCoordinate } from './DrawingSettings';
import { DrawingActionBar } from './DrawingActionBar';
import { DrawingObjects, type DrawingObject } from './DrawingObjects';
import { duplicateDrawingPoints, drawingTitle } from '@/lib/drawing-editing';
import type { DrawingPresentation } from '@/lib/study-pane-drawings';
import { AnchoredVwapOverlay } from "@/lib/anchored-vwap-overlay";
import { stampChartOverlay } from "@/lib/chart-overlay-export";
import { useTransientBack } from "./useTransientBack";
import { stackTradeMarkers, positionPnl, compactPnl } from "@/lib/trade-marker-layout";
import { createChartDrawingRegistry, positionLineIndex } from "@/lib/chart-drawing-tools";
import { createProfileDataClient } from "@/lib/profile-data-client";
import { profilePeriod } from "@/lib/profile-range";
import { drawingLogicalAtTime, drawingTimeAtLogical } from "@/lib/drawing-coordinates";
import { EXTRA_DRAWING_TOOLS } from "@/lib/drawing-extras";
import { PineEditor } from "./PineEditor";
import { DEFAULT_PINE_DOCK, PINE_DOCK_STORAGE_KEY, normalizePineDock, resizePineDock, type PineDockSettings } from '@/lib/pine-editor-layout';
import { runPineScript } from "@/lib/pine-script";
import type { AdvancedPineRun, PineRuntimeContext } from '@/lib/pine-runtime-types';
import { extractPineBarColors } from '@/lib/pine-visual-layer';
import { runPineInSandbox } from '@/lib/pine-runtime-client';
import { createPineMarketData, pineTimeframe } from '@/lib/pine-market-data';
import { loadAppliedPineScript, saveAppliedPineScript, type AppliedPineScript } from "@/lib/pine-workspace";
import { ChartStudyRenderer } from "@/lib/chart-study-renderer";
import { snapStudyCrosshair } from "@/lib/study-crosshair";
import { bracketLabelPositions, bracketPrice, type BracketLevel } from "@/lib/chart-brackets";
import { ChartPriceCursor, type PriceCursorHandle, type PriceCursorPoint } from "./ChartPriceCursor";
import { STUDY_LINE_TOOLS, formatStudyValue, locateStudyPane, studyLinePoints, studyPaneSeries, type StudyDrawing } from "@/lib/study-pane-drawings";
import { STUDIES, studyDefaults, studyTitle } from "@/lib/indicator-catalog";
import { useIndicatorSettings, restoreHiddenStudies } from "@/lib/indicator-settings";
import { IndicatorSettings } from "./IndicatorSettings";
import { ChartLineColorSettings } from "./ChartLineColorSettings";
import { useComparisonCandles } from "@/lib/indicator-comparison-feed";
import { useChartPreference } from "@/lib/chart-view-preferences";
import { isProfileStyle, prepareStyleCandles, styleBaselinePrice, styleSeriesKind, toStyleSeriesPoint, type ChartStyleId } from "@/lib/chart-style";
import { compareColor, compareQuote, formatCompareDelta, formatComparePrice } from "@/lib/chart-compare";
import { ChartProfileOverlay } from "@/lib/chart-profile-overlay";
import { cachedChartCandles, prependChartCandles, candleBucket, candlesEqual, nearestCandleIndex, rememberChartCandles, trailingCandleUpdate, type ChartHistoryRequest } from "@/lib/chart-history";
import { movingAverageWarmup } from '@/lib/indicator-discovery';
import { isGlobalReferenceKey } from "@/lib/global-reference";
import { comparisonRequest } from "@/lib/chart-compare";

import { useEffect, useMemo, useRef, useState, type CSSProperties, type PointerEvent as ReactPointerEvent } from "react";
import { createPortal } from "react-dom";
import type {
  CandlestickData,
  IChartApi,
  ISeriesApi,
  MouseEventParams,
  Logical,
  SeriesType,
  Time,
  UTCTimestamp,
} from "lightweight-charts";
import { ColorType, MismatchDirection, TrackingModeExitMode } from "lightweight-charts";
import type {
  Anchor,
  DrawingManager,
  DrawingStyle,
  DrawingOptions,
  IDrawing,
  SerializedDrawing,
} from "lightweight-charts-drawing";
import type { Candle, Instrument } from "@/lib/market";
import { openUpstoxLiveFeed } from "@/lib/upstox-live-feed";
import { exponentialBackoffMs } from "@/lib/reconnect-backoff";
import { ChartAlertLevels } from "@/components/ChartAlertLevels";
import { SessionBoard } from "./SessionBoard";
import { sessionIntervals, type MarketSessionId } from "@/lib/market-sessions";
import type { DrawingAlertSource, PriceTask } from "@/lib/price-actions";
import { formatCandleChange, selectCandleLegend } from "@/lib/candle-legend";
import { applyCandleTick, reconcileLiveCandles, validCandleTick, liveCandleBucket, LIVE_INTERVALS as LIVE_TIMEFRAME_SECONDS, type CandleTick } from "@/lib/live-candles";

export const DRAWING_TOOL_CATALOG = [
  ...EXTRA_DRAWING_TOOLS,
  { id: "trend-line", label: "Trend Line", category: "Lines", anchors: 2 },
  { id: "horizontal-line", label: "Horizontal Line", category: "Lines", anchors: 1 },
  { id: "vertical-line", label: "Vertical Line", category: "Lines", anchors: 1 },
  { id: "ray", label: "Ray", category: "Lines", anchors: 2 },
  { id: "arrow", label: "Arrow", category: "Lines", anchors: 2 },
  { id: "extended-line", label: "Extended Line", category: "Lines", anchors: 2 },
  { id: "cross-line", label: "Cross Line", category: "Lines", anchors: 1 },
  { id: "info-line", label: "Info Line", category: "Lines", anchors: 2 },
  { id: "trend-angle", label: "Trend Angle", category: "Lines", anchors: 2 },
  { id: "horizontal-ray", label: "Horizontal Ray", category: "Lines", anchors: 1 },
  { id: "parallel-channel", label: "Parallel Channel", category: "Channels", anchors: 3 },
  { id: "regression-trend", label: "Regression Trend", category: "Channels", anchors: 2 },
  { id: "flat-top-bottom", label: "Flat Top / Bottom", category: "Channels", anchors: 3 },
  { id: "disjoint-channel", label: "Disjoint Channel", category: "Channels", anchors: 4 },
  { id: "fib-retracement", label: "Fibonacci Retracement", category: "Fibonacci", anchors: 2 },
  { id: "fib-extension", label: "Fibonacci Extension", category: "Fibonacci", anchors: 3 },
  { id: "fib-channel", label: "Fibonacci Channel", category: "Fibonacci", anchors: 3 },
  { id: "fib-time-zone", label: "Fibonacci Time Zone", category: "Fibonacci", anchors: 2 },
  { id: "fib-speed-fan", label: "Fibonacci Speed Fan", category: "Fibonacci", anchors: 2 },
  { id: "fib-time-extension", label: "Trend-Based Fib Time", category: "Fibonacci", anchors: 3 },
  { id: "fib-circles", label: "Fibonacci Circles", category: "Fibonacci", anchors: 2 },
  { id: "fib-spiral", label: "Fibonacci Spiral", category: "Fibonacci", anchors: 2 },
  { id: "fib-arcs", label: "Fibonacci Arcs", category: "Fibonacci", anchors: 2 },
  { id: "fib-wedge", label: "Fibonacci Wedge", category: "Fibonacci", anchors: 3 },
  { id: "pitchfan", label: "Pitchfan", category: "Fibonacci", anchors: 3 },
  { id: "andrews-pitchfork", label: "Andrews' Pitchfork", category: "Pitchforks", anchors: 3 },
  { id: "schiff-pitchfork", label: "Schiff Pitchfork", category: "Pitchforks", anchors: 3 },
  { id: "modified-schiff-pitchfork", label: "Modified Schiff Pitchfork", category: "Pitchforks", anchors: 3 },
  { id: "inside-pitchfork", label: "Inside Pitchfork", category: "Pitchforks", anchors: 3 },
  { id: "gann-box", label: "Gann Box", category: "Gann", anchors: 2 },
  { id: "gann-fan", label: "Gann Fan", category: "Gann", anchors: 2 },
  { id: "gann-square-fixed", label: "Gann Square Fixed", category: "Gann", anchors: 1 },
  { id: "gann-square", label: "Gann Square", category: "Gann", anchors: 2 },
  { id: "long-position", label: "Long Position", category: "Trading", anchors: 1 },
  { id: "short-position", label: "Short Position", category: "Trading", anchors: 1 },
  { id: "forecast", label: "Forecast", category: "Trading", anchors: 2 },
  { id: "bars-pattern", label: "Bars Pattern", category: "Trading", anchors: 3 },
  { id: "projection", label: "Projection", category: "Trading", anchors: 3 },
  { id: "price-range", label: "Price Range", category: "Measurement", anchors: 2 },
  { id: "volume-profile", label: "Fixed-range Volume Profile", category: "Measurement", anchors: 2 },
  { id: "anchored-volume-profile", label: "Anchored Volume Profile", category: "Measurement", anchors: 1 },
  { id: "session-volume-profile", label: "Session Volume Profile", category: "Measurement", anchors: 1 },
  { id: "date-range", label: "Date Range", category: "Measurement", anchors: 2 },
  { id: "date-price-range", label: "Date and Price Range", category: "Measurement", anchors: 2 },
  { id: "rectangle", label: "Rectangle", category: "Shapes", anchors: 2 },
  { id: "rotated-rectangle", label: "Rotated Rectangle", category: "Shapes", anchors: 3 },
  { id: "circle", label: "Circle", category: "Shapes", anchors: 2 },
  { id: "triangle", label: "Triangle", category: "Shapes", anchors: 3 },
  { id: "ellipse", label: "Ellipse", category: "Shapes", anchors: 2 },
  { id: "arc", label: "Arc", category: "Shapes", anchors: 3 },
  { id: "path", label: "Path", category: "Shapes", anchors: 2 },
  { id: "polyline", label: "Polyline", category: "Shapes", anchors: 2 },
  { id: "curve", label: "Curve", category: "Shapes", anchors: 4 },
  { id: "double-curve", label: "Double Curve", category: "Shapes", anchors: 3 },
  { id: "text-annotation", label: "Text", category: "Annotations", anchors: 1 },
  { id: "callout", label: "Callout", category: "Annotations", anchors: 2 },
  { id: "anchored-text", label: "Anchored Text", category: "Annotations", anchors: 2 },
  { id: "note", label: "Note", category: "Annotations", anchors: 1 },
  { id: "price-note", label: "Price Note", category: "Annotations", anchors: 1 },
  { id: "price-label", label: "Price Label", category: "Annotations", anchors: 1 },
  { id: "flag-mark", label: "Flag Mark", category: "Annotations", anchors: 1 },
  { id: "pin", label: "Pin", category: "Annotations", anchors: 1 },
  { id: "comment", label: "Comment", category: "Annotations", anchors: 1 },
  { id: "signpost", label: "Signpost", category: "Annotations", anchors: 1 },
  { id: "table", label: "Table", category: "Annotations", anchors: 1 },
  { id: "brush", label: "Brush", category: "Annotations", anchors: 2 },
  { id: "highlighter", label: "Highlighter", category: "Annotations", anchors: 2 },
  { id: "arrow-marker", label: "Arrow Marker", category: "Annotations", anchors: 1 },
  { id: "arrow-mark-up", label: "Arrow Mark Up", category: "Annotations", anchors: 1 },
  { id: "arrow-mark-down", label: "Arrow Mark Down", category: "Annotations", anchors: 1 },
] as const;

export type DrawingToolId = (typeof DRAWING_TOOL_CATALOG)[number]["id"];
export type DrawingTool = "cursor" | DrawingToolId;

export type FeedStatus = {
  mode: "loading" | "live" | "stale" | "error";
  message: string;
  updatedAt?: string;
};

export type ChartIndicators = {
  [key: string]: boolean;
  smc: boolean;
  patterns: boolean;
  ema5: boolean;
  ema21: boolean;
  ema30: boolean;
  ema50: boolean;
  ema100: boolean;
  ema200: boolean;
  sma20: boolean;
  sma50: boolean;
  sma200: boolean;
  bollinger: boolean;
  vwap: boolean;
  supertrend: boolean;
  rsi: boolean;
  macd: boolean;
  pivots: boolean;
};

export const DEFAULT_CHART_INDICATORS: ChartIndicators = {
  smc: false,
  patterns: false,
  ema5: false,
  ema21: false,
  ema30: false,
  ema50: false,
  ema100: false,
  ema200: false,
  sma20: false,
  sma50: false,
  sma200: false,
  bollinger: false,
  vwap: false,
  supertrend: false,
  rsi: false,
  macd: false,
  pivots: false,
};

export type ChartAction =
  | "chart-settings"
  | "data-window"
  | "pine-editor"
  | "drawing-list"
  | "fit"
  | "reset"
  | "live"
  | "zoom-in"
  | "zoom-out"
  | "screenshot"
  | "toggle-grid"
  | "toggle-crosshair"
  | "scale-normal"
  | "scale-log"
  | "scale-percent"
  | "scale-indexed";

export type ChartActionRequest = { type: ChartAction; token: number; instrumentKey?: string; timeframe?: string };
type OlderHistoryStatus = "idle" | "loading" | "error" | "gap" | "end";

export type ChartOrderTool = {
  enabled: boolean;
  side: "BUY" | "SELL";
  entryPrice: number;
  targetPrice: number;
  stopLossPrice: number;
  quantity: number;
  livePnl?: number;
  currency?: "INR" | "USD";
  tickSize?: number;
  referencePrice?: number;
  positionKey?: string;
};

export type ChartTradeMarker = {
  id: string;
  time: number;
  price: number;
  side: "BUY" | "SELL";
  role: "ENTRY" | "EXIT";
  quantity?: number;
};

type DraftDrawing = {
  toolType: DrawingToolId;
  requiredAnchors: number;
  confirmed: Anchor[];
  drawing: IDrawing;
  continuous: boolean;
  pointerId: number | null;
};

type DrawingEdit = {
  drawing: IDrawing;
  anchorIndex: number | null;
  start: Anchor;
  originalAnchors: Anchor[];
  originalTimeOffset: number;
  startX: number;
  startY: number;
  moved: boolean;
  pointerId: number;
  originalPixels: (number | null)[];
};

const DRAWING_STORAGE_PREFIX = "papertrade-lwc-drawings-v1";
const LEGACY_TOOL_ALIASES: Record<string, DrawingToolId> = {
  trend: "trend-line",
  straight: "extended-line",
  diagonalRay: "ray",
  horizontal: "horizontal-line",
  vertical: "vertical-line",
  channel: "parallel-channel",
  fib: "fib-retracement",
  range: "price-range",
  long: "long-position",
  short: "short-position",
};
const CONTINUOUS_TOOLS = new Set<DrawingToolId>(["brush", "highlighter", "path"]);

const DEFAULT_DRAWING_STYLE: Partial<DrawingStyle> = {
  lineColor: "#6657ee",
  lineWidth: 1,
  lineDash: [],
  fillColor: "rgba(102, 87, 238, 0.10)",
  fillOpacity: 0.1,
  showLabels: true,
  labelColor: "#6657ee",
  labelFont: "13px Inter, sans-serif",
};

function toolStyle(tool: DrawingToolId): Partial<DrawingStyle> {
  if (tool === "volume-profile") return { ...DEFAULT_DRAWING_STYLE, fillColor: "rgba(102,87,238,.28)" };
  if (tool === "long-position") return { ...DEFAULT_DRAWING_STYLE, lineColor: MARKET_GREEN, fillColor: marketTint('green', .12) };
  if (tool === "short-position") return { ...DEFAULT_DRAWING_STYLE, lineColor: MARKET_RED, fillColor: marketTint('red', .12) };
  if (tool === "highlighter") return { ...DEFAULT_DRAWING_STYLE, lineColor: "#f5b800", fillColor: "rgba(245, 184, 0, .22)" };
  return DEFAULT_DRAWING_STYLE;
}

function toolOptions(tool: DrawingToolId) {
  if (tool === "trend-line") return { visible: true, locked: false, extendRight: false, extendLeft: false };
  if (tool === "rectangle") return { visible: true, locked: false, filled: true };
  if (tool === "parallel-channel") return { visible: true, locked: false, filled: true, showMiddleLine: true, extendLines: true };
  if (tool === "fib-retracement") return { visible: true, locked: false, levels: [0, .5, .618, .705, .786, 1, 1.618, 2.618], showPrices: false, showPercentages: false, extendLines: false, reverseDirection: true };
  if (tool.startsWith("fib-")) {
    return { visible: true, locked: false, showPrices: false, showPercentages: true, showLabels: true };
  }
  return { visible: true, locked: false };
}

function normalizeTool(tool: DrawingTool): DrawingToolId | null {
  if (tool === "cursor") return null;
  return LEGACY_TOOL_ALIASES[tool] ?? tool as DrawingToolId;
}

function drawingStorageKey(instrument: Instrument) {
  return `${DRAWING_STORAGE_PREFIX}:${instrument.instrumentKey}`;
}

function legacyDrawingStorageKey(instrument: Instrument, timeframe: string) {
  return `${DRAWING_STORAGE_PREFIX}:${instrument.instrumentKey}:${timeframe}`;
}

function readStoredDrawings(key: string, legacyKey?: string): SerializedDrawing[] {
  try {
    const current = window.localStorage.getItem(key);
    if (current !== null) {
      const parsed = JSON.parse(current) as SerializedDrawing[];
      return Array.isArray(parsed) ? parsed : [];
    }
    const legacyKeys = new Set<string>();
    if (legacyKey) legacyKeys.add(legacyKey);
    for (let index = 0; index < window.localStorage.length; index += 1) {
      const candidate = window.localStorage.key(index);
      if (candidate?.startsWith(`${key}:`)) legacyKeys.add(candidate);
    }
    const merged = new Map<string, SerializedDrawing>();
    for (const candidate of legacyKeys) {
      const parsed = JSON.parse(window.localStorage.getItem(candidate) ?? "[]") as SerializedDrawing[];
      if (!Array.isArray(parsed)) continue;
      for (const drawing of parsed) merged.set(drawing.id, drawing);
    }
    return [...merged.values()];
  } catch {
    return [];
  }
}

const IST_OFFSET_SECONDS = 19_800;
const CALENDAR_TIMEFRAMES = new Set(["1D", "1W", "1M", "1Y"]);
function usesIntradayAxisShift(timeframe: string) {
  return !CALENDAR_TIMEFRAMES.has(timeframe);
}

function chartTimeFromEpoch(epochSeconds: number, timeframe: string): UTCTimestamp {
  return Math.floor(epochSeconds + (usesIntradayAxisShift(timeframe) ? IST_OFFSET_SECONDS : 0)) as UTCTimestamp;
}

function chartTimeZone(timeframe: string) {
  return usesIntradayAxisShift(timeframe) ? "UTC" : "Asia/Kolkata";
}

function toCandleData(candle: Candle, timeframe: string): CandlestickData<Time> {
  return {
    time: chartTimeFromEpoch(Number(candle.time), timeframe),
    open: candle.open,
    high: candle.high,
    low: candle.low,
    close: candle.close,
  };
}

function styleSeriesData(candles: Candle[], style: ChartStyleId, timeframe: string) {
  const source = prepareStyleCandles(candles, style);
  return source.map((candle, index) => toStyleSeriesPoint(candle, source, index, style, chartTimeFromEpoch(Number(candle.time), timeframe)));
}

function styleLineData(candles: Candle[], timeframe: string) {
  return candles.filter((candle) => Number.isFinite(candle.close)).map((candle) => ({
    time: chartTimeFromEpoch(Number(candle.time), timeframe),
    value: candle.close,
  }));
}

function timeToTimestamp(time: Time) {
  if (typeof time === "number") return time;
  if (typeof time === "string") return Math.floor(new Date(time).getTime() / 1_000);
  return Date.UTC(time.year, time.month - 1, time.day) / 1_000;
}


function chartDisplayTime(time: Time, timeframe: string) {
  const timestamp = timeToTimestamp(time);
  return new Date(timestamp * 1_000).toLocaleString("en-IN", {
    timeZone: chartTimeZone(timeframe),
    day: "2-digit",
    month: "short",
    year: "numeric",
    ...(CALENDAR_TIMEFRAMES.has(timeframe) ? {} : { hour: "2-digit" as const, minute: "2-digit" as const, hour12: false }),
  });
}

function chartTickTime(time: Time, timeframe: string, tickType?: number) {
  const timestamp = timeToTimestamp(time);
  const date = new Date(timestamp * 1_000);
  const timeZone = chartTimeZone(timeframe);
  if (tickType === 0) return date.toLocaleDateString("en-IN", { timeZone, year: "numeric" });
  if (tickType === 1) return date.toLocaleDateString("en-IN", { timeZone, month: "short", year: "2-digit" });
  if (usesIntradayAxisShift(timeframe) && (tickType === undefined || tickType >= 3)) {
    return date.toLocaleTimeString("en-IN", {
      timeZone: "UTC",
      hour: "2-digit",
      minute: "2-digit",
      hour12: false,
    });
  }
  return date.toLocaleDateString("en-IN", {
    timeZone,
    day: "2-digit",
    month: "short",
  });
}

function pointDistance(a: { x: number; y: number }, b: { x: number; y: number }) {
  return Math.hypot(a.x - b.x, a.y - b.y);
}

function pointToSegmentDistance(point: { x: number; y: number }, start: { x: number; y: number }, end: { x: number; y: number }) {
  const dx = end.x - start.x;
  const dy = end.y - start.y;
  if (dx === 0 && dy === 0) return pointDistance(point, start);
  const position = Math.max(0, Math.min(1, ((point.x - start.x) * dx + (point.y - start.y) * dy) / (dx * dx + dy * dy)));
  return pointDistance(point, { x: start.x + position * dx, y: start.y + position * dy });
}

function chartInteractionOptions(enabled: boolean, preservePageScroll: boolean) {
  return {
    handleScroll: enabled
      ? preservePageScroll
        ? {
            mouseWheel: true,
            pressedMouseMove: true,
            horzTouchDrag: true,
            vertTouchDrag: true,
          }
        : true
      : false,
    handleScale: enabled
      ? {
          mouseWheel: true,
          pinch: true,
          axisPressedMouseMove: true,
          axisDoubleClickReset: true,
        }
      : { mouseWheel: false, pinch: true, axisPressedMouseMove: false, axisDoubleClickReset: false },
  };
}

export function MarketChart({
  instrument,
  timeframe,
  activeTool,
  toolSignal = 0,
  magnet,
  hiddenDrawings,
  candlesOnly = false,
  lockedDrawings = false,
  clearSignal = 0,
  undoSignal = 0,
  redoSignal = 0,
  visibleBars = 22,
  indicators: suppliedIndicators,
  indicatorHost,
  chartAction,
  onDrawingListClose,
  chartTheme = "light",
  orderTool,
  tradeMarkers = [],
  focusTradeMarkers = false,
  preservePageScroll = false,
  replayCandles,
  externalCandles,
  historyRequest,
  priceIncrement,
  exchangeLabel = 'NSE',
  replaySelecting = false,
  replayPlaying = false,
  replayStartTime = null,
  onReplaySelect,
  onReplayPreview,
  onReplayPlay,
  replayPrompt = false,
  onOrderSide,
  onPriceAction,
  priceTasks = [],
  onOrderToolChange,
  onOrderToolClose,
  onOrderToolExit,
  onDrawingComplete,
  onRemoveIndicator,
  onChartTap,
  onPrice,
  liveTick,
  onFeedStatus,
}: {
  instrument: Instrument;
  timeframe: string;
  activeTool: DrawingTool;
  toolSignal?: number;
  magnet: boolean;
  hiddenDrawings: boolean;
  candlesOnly?: boolean;
  lockedDrawings?: boolean;
  clearSignal?: number;
  undoSignal?: number;
  redoSignal?: number;
  visibleBars?: number;
  indicators: ChartIndicators;
  indicatorHost?: HTMLElement | null;
  chartAction?: ChartActionRequest;
  onDrawingListClose?: () => void;
  chartTheme?: "light" | "neon";
  orderTool?: ChartOrderTool;
  tradeMarkers?: ChartTradeMarker[];
  focusTradeMarkers?: boolean;
  preservePageScroll?: boolean;
  replayCandles?: Candle[];
  externalCandles?: Candle[];
  historyRequest?: ChartHistoryRequest;
  priceIncrement?: number;
  exchangeLabel?: string;
  replaySelecting?: boolean;
  replayPlaying?: boolean;
  replayStartTime?: number | null;
  onReplaySelect?: (time: number) => void;
  onReplayPreview?: (time: number) => void;
  onReplayPlay?: () => void;
  replayPrompt?: boolean;
  onOrderSide?: (side: "BUY" | "SELL") => void;
  onPriceAction?: (price: number, mode: "alert" | "order", drawing?: DrawingAlertSource) => void;
  priceTasks?: PriceTask[];
  onOrderToolChange?: (level: "target" | "stopLoss", value: number, committed: boolean) => void;
  onOrderToolClose?: () => void;
  onOrderToolExit?: () => void;
  onDrawingComplete?: () => void;
  onRemoveIndicator?: (id: string) => void;
  onChartTap?: () => void;
  onPrice?: (value: number, timestampMs: number, previousClose?: number, updatedAtMs?: number) => void;
  liveTick?: CandleTick;
  onFeedStatus: (status: FeedStatus) => void;
}) {
  // Hiding studies never changes which studies the user has selected.
  const indicators = useMemo(() => candlesOnly
    ? Object.fromEntries(Object.keys(suppliedIndicators).map(key => [key, false])) as ChartIndicators
    : suppliedIndicators.psbb ? { ...suppliedIndicators, rsi: true } : suppliedIndicators, [candlesOnly, suppliedIndicators]);
  const { settings: studySettings, setStudy } = useIndicatorSettings();
  const averageWarmup = movingAverageWarmup(indicators, studySettings, timeframe);
  const psbbWasEnabled = useRef(false);
  useEffect(() => {
    if (indicators.psbb && !psbbWasEnabled.current) {
      const companion = studySettings.rsi ?? studyDefaults('rsi');
      // Include the RSI pane even when an earlier session hid or filtered it.
      if (companion.hidden || companion.timeframes.length) setStudy('rsi', { ...companion, hidden: false, timeframes: [] });
    }
    psbbWasEnabled.current = !!indicators.psbb;
  }, [indicators.psbb, studySettings.rsi, setStudy]);
  const [chartStyle] = useChartPreference("chartStyle");
  const [primaryLineColor, setPrimaryLineColor] = useChartPreference("primaryLineColor");
  const primaryLineColorRef=useRef(primaryLineColor);
  const chartThemeRef=useRef(chartTheme);
  useEffect(()=>{primaryLineColorRef.current=primaryLineColor;chartThemeRef.current=chartTheme;},[primaryLineColor,chartTheme]);
  const [comparedSymbols, setComparedSymbols] = useChartPreference("comparedSymbols");
  const [compareMode] = useChartPreference("compareMode");
  const [enabledSessionShades, setEnabledSessionShades] = useChartPreference("enabledSessionShades");
  const chartStyleRef = useRef(chartStyle);
  chartStyleRef.current = chartStyle;
  const studySettingsRef = useRef(studySettings); studySettingsRef.current = studySettings;
  const [pineEditorOpen, setPineEditorOpen] = useState(false);
  const [pineDockSettings,setPineDockSettings]=useState(DEFAULT_PINE_DOCK);
  const [pineCanDock,setPineCanDock]=useState(false);
  const pineWorkspace=useRef<HTMLDivElement>(null);
  const pineResizePointer=useRef<number|null>(null);
  useEffect(()=>{
    const media=window.matchMedia(DESKTOP_CHART_MEDIA),refresh=()=>setPineCanDock(media.matches&&!Capacitor.isNativePlatform());refresh();media.addEventListener('change',refresh);
    // A wide desktop can keep the chart's full height while editing. Honour
    // saved layouts, and leave touch/native presentation on its existing path.
    const preferred:PineDockSettings=media.matches&&!Capacitor.isNativePlatform()
      ? {...DEFAULT_PINE_DOCK,layout:window.innerWidth>=1280?'right':'bottom',bottom:.52}
      : DEFAULT_PINE_DOCK;
    setPineDockSettings(preferred);
    try{const saved=localStorage.getItem(PINE_DOCK_STORAGE_KEY);if(saved)setPineDockSettings(normalizePineDock(JSON.parse(saved)));}catch{/* The responsive default works without storage. */}
    return()=>media.removeEventListener('change',refresh);
  },[]);
  function changePineDock(update:(current:PineDockSettings)=>PineDockSettings){setPineDockSettings(current=>{const next=normalizePineDock(update(current));try{localStorage.setItem(PINE_DOCK_STORAGE_KEY,JSON.stringify(next));}catch{/* Layout still works without storage. */}return next;});}
  const pineDock= pineEditorOpen&&pineCanDock?pineDockSettings.layout:undefined;
  function resizePineEditor(event:ReactPointerEvent<HTMLDivElement>){
    if(pineResizePointer.current!==event.pointerId||!pineDock||pineDock==='fullscreen')return;
    const rect=pineWorkspace.current?.getBoundingClientRect();if(!rect)return;
    const fraction=pineDock==='right'?(rect.right-event.clientX)/Math.max(1,rect.width):(rect.bottom-event.clientY)/Math.max(1,rect.height);
    changePineDock(current=>resizePineDock(current,pineDock,fraction));
  }
  const [appliedPine, setAppliedPine] = useState<AppliedPineScript | null>(null);
  const appliedPineRef = useRef<AppliedPineScript | null>(null);
  const [pineStatus, setPineStatus] = useState('');
  const chartHost = useRef<HTMLDivElement>(null);
  const desktopTools = useDesktopChartTools(chartHost);
  const desktopToolsRef = useRef(false);desktopToolsRef.current=desktopTools;
  const [desktopSettings,setDesktopSettings]=useDesktopChartSettings();
  const desktopSettingsRef=useRef(desktopSettings);desktopSettingsRef.current=desktopSettings;
  const [chartSettingsOpen,setChartSettingsOpen]=useState(false);
  const [dataWindowOpen,setDataWindowOpen]=useState(false);
  const [localObjectsOpen,setLocalObjectsOpen]=useState(false);
  const [dismissedObjectsAction, setDismissedObjectsAction] = useState<ChartActionRequest>();
  const desktopAppliedRef=useRef<{chart:IChartApi;settings:typeof desktopSettings}|null>(null);
  const [advancedPine, setAdvancedPine] = useState(false);
  const advancedPineRef = useRef(false);
  type PineRequest = {scope:string;key:string;data:Candle[];script:AppliedPineScript;chart:IChartApi;context:PineRuntimeContext;instrument:Instrument;replay:boolean};
  const pineJob = useRef<{scope:string;key:string;controller:AbortController;timer?:ReturnType<typeof setTimeout>} | null>(null);
  const pineCache = useRef<{scope:string;key:string;times:number[];result:AdvancedPineRun} | null>(null);
  const pinePending = useRef<PineRequest | null>(null);
  const pineScope = useRef('');
  const pineColorsRef = useRef<Map<number,string>>(new Map());
  const pinePreview = useRef<AbortController | null>(null);
  useEffect(() => {
    // Every chart uses the same isolated runtime and saved selection, including native apps.
    advancedPineRef.current=true;setAdvancedPine(true);
    const saved=loadAppliedPineScript(true);
    appliedPineRef.current=saved;setAppliedPine(saved);setPineStatus('');
    return()=>{pineJob.current?.controller.abort();if(pineJob.current?.timer)clearTimeout(pineJob.current.timer);pinePreview.current?.abort();};
  }, []);
  useEffect(()=>{
    pineJob.current?.controller.abort();
    if(pineJob.current?.timer)clearTimeout(pineJob.current.timer);
    pineJob.current=null;pineCache.current=null;pinePending.current=null;pineScope.current='';clearPineBarColors();pinePreview.current?.abort();
  },[instrument.instrumentKey,timeframe,replayCandles!==undefined,candlesOnly]);
  async function previewAdvancedPine(source:string,inputs:AppliedPineScript['inputs']) {
    pinePreview.current?.abort();const controller=new AbortController();pinePreview.current=controller;
    return runPineInSandbox(source,dataRef.current.map(c=>({...c})),inputs,
      pineRuntimeContext(),controller.signal,
      createPineMarketData(instrument,controller.signal,replayCandles!==undefined));
  }
  function applyPine(script: AppliedPineScript | null) {
    appliedPineRef.current = script;
    saveAppliedPineScript(script,advancedPineRef.current);
    pineJob.current?.controller.abort();
    if(pineJob.current?.timer)clearTimeout(pineJob.current.timer);
    pineJob.current=null;pineCache.current=null;pinePending.current=null;pineScope.current='';clearPineBarColors();
    setAppliedPine(script);
    setPineStatus('');
  }
  const [editingStudy, setEditingStudy] = useState<string | null>(null);
  const [editingLine, setEditingLine] = useState<string | null>(null);
  const [selectedStudy, setSelectedStudy] = useState<string | null>(null);
  const lastStudyTap = useRef<{time:number;x:number;y:number}|null>(null);
  const activateStudyRef = useRef((id:string,x:number,y:number) => {});
  activateStudyRef.current = (id,x,y) => {
    if (id === "script") { setPineEditorOpen(true); return; }
    setSelectedStudy(id);
  };
  useTransientBack(selectedStudy !== null, () => {setSelectedStudy(null);lastStudyTap.current=null;});
  useEffect(() => {setSelectedStudy(null);lastStudyTap.current=null;}, [instrument.instrumentKey,timeframe,candlesOnly]);
  useEffect(() => { setEditingLine(null); }, [instrument.instrumentKey]);
  useEffect(() => {if(selectedStudy&&!indicators[selectedStudy])setSelectedStudy(null);}, [indicators,selectedStudy]);
  const [studySummaries, setStudySummaries] = useState<ReturnType<ChartStudyRenderer["summaries"]>>([]);
  const [paneBounds, setPaneBounds] = useState<Array<{ top: number; bottom: number } | null>>([]);
  const paneBoundsRef = useRef(paneBounds);
  const isReplay = replayCandles !== undefined;
  const referenceFeed = isGlobalReferenceKey(instrument.instrumentKey);
  const externalFeed = externalCandles !== undefined || instrument.instrumentKey.startsWith("DELTA|") || referenceFeed;
  const historyRequestRef = useRef(historyRequest); historyRequestRef.current = historyRequest;
  const [historyMessage, setHistoryMessage] = useState("");
  const [olderHistory, setOlderHistory] = useState<OlderHistoryStatus>("idle");
  const retryOlderHistory = useRef<() => void>(() => {});
  const dateArrowRef = useRef<Candle | null>(null);
  const [dateArrow, setDateArrow] = useState<{ x: number; y: number; size: number } | null>(null);
  const [markerSize, setMarkerSize] = useState(14);
  const [compareLabels, setCompareLabels] = useState<Array<{ key: string; y: number; text: string; color: string; side: "left" | "right" }>>([]);
  const [comparePaneTops, setComparePaneTops] = useState<Record<string,number>>({});
  const [volumeOverlay, setVolumeOverlay] = useState<{ headingTop: number; value: number; color: string } | null>(null);
  const overlayFrameRef = useRef(0);
  const historyWasActiveRef = useRef(false);
  const overlayCompared = useMemo(
    () => (isReplay ? [] : comparedSymbols.filter((item) => item.instrumentKey !== instrument.instrumentKey)),
    [comparedSymbols, instrument.instrumentKey, isReplay],
  );
  const overlayComparedRef = useRef(overlayCompared); overlayComparedRef.current = overlayCompared;
  const compareModeRef = useRef(compareMode); compareModeRef.current = compareMode;
  const compareForcedPercentRef = useRef(false);
  const comparisonData=useComparisonCandles(isReplay?[]:[
    ...STUDIES.filter(s=>s.comparison&&indicators[s.id]&&!studySettings[s.id]?.hidden).map(s=>studySettings[s.id]?.comparisonKey).filter((key):key is string=>!!key),
    ...overlayCompared.map((item) => item.instrumentKey),
  ],timeframe, historyRequest);
  const comparisonRef=useRef(comparisonData);comparisonRef.current=comparisonData;
  const replayRef = useRef({ selecting: replaySelecting, start: replayStartTime, onSelect: onReplaySelect, onPreview: onReplayPreview });
  const replayFocusRef = useRef<{ time: number | null; mode: "pick" | "play" | null }>({ time: null, mode: null });
  const replayDrag = useRef<{ id: number; x: number; moved: boolean; original: number | null } | null>(null);
  const [replayMarkerX, setReplayMarkerX] = useState<number | null>(null);
  const priceCursorRef = useRef<PriceCursorHandle>(null);
  const touchGuideVisible = useRef(false);
  const resetTouchCursor = useRef<(() => void) | null>(null);
  function setPriceCursor(point: PriceCursorPoint | null) { priceCursorRef.current?.move(point); }
  const drawingCrosshairRef = useRef<HTMLDivElement>(null);
  const chartApi = useRef<IChartApi | null>(null);
  const candleSeries = useRef<ISeriesApi<SeriesType> | null>(null);
  const hlcSeries = useRef<{ high: ISeriesApi<"Line">; low: ISeriesApi<"Line"> } | null>(null);
  const compareSeries = useRef<Map<string, ISeriesApi<"Line">>>(new Map());
  const profileOverlay = useRef<ChartProfileOverlay | null>(null);
  const [chartGeneration, setChartGeneration] = useState(0);
  const sessionShadeRefreshRef = useRef<(() => void) | null>(null);
  const [sessionShades, setSessionShades] = useState<Array<{ id: MarketSessionId; key: string; left: number; width: number; color: string; edges: Array<{ x: number; label: string }> }>>([]);
  const studyRenderer = useRef<ChartStudyRenderer | null>(null);
  const drawingManager = useRef<DrawingManager | null>(null);
  const drawingRegistry = useRef<ReturnType<typeof createChartDrawingRegistry> | null>(null);
  const draftRef = useRef<DraftDrawing | null>(null);
  const editRef = useRef<DrawingEdit | null>(null);
  const activeToolRef = useRef(activeTool);
  const magnetRef = useRef(magnet);
  const lockedRef = useRef(lockedDrawings);
  const hiddenRef = useRef(hiddenDrawings);
  const candlesOnlyRef = useRef(candlesOnly);
  candlesOnlyRef.current = candlesOnly;
  const [initialData] = useState<Candle[]>(() => replayCandles ?? []);
  const dataRef = useRef<Candle[]>(initialData);
  const storedDrawingsRef = useRef<SerializedDrawing[]>([]);
  const replayDrawingsRef = useRef<{ scope: string; snapshot: SerializedDrawing[] } | null>(null);
  const historyRef = useRef<SerializedDrawing[][]>([]);
  const redoRef = useRef<SerializedDrawing[][]>([]);
  const restoringRef = useRef(false);
  const previousClear = useRef(clearSignal);
  const previousUndo = useRef(undoSignal);
  const previousRedo = useRef(redoSignal);
  const visibleBarsRef = useRef(visibleBars);
  const indicatorsRef = useRef(indicators);
  const storageKeyRef = useRef(drawingStorageKey(instrument));
  const gridVisibleRef = useRef(true);
  const crosshairVisibleRef = useRef(true);
  const [expandedEntry, setExpandedEntry] = useState("");
  const [hiddenBracket, setHiddenBracket] = useState("");
  const [draftRisk, setDraftRisk] = useState<{ key: string; level: BracketLevel; price: number } | null>(null);
  const entryKey = `${instrument.instrumentKey}:${timeframe}:${orderTool?.enabled}:${orderTool?.side}:${orderTool?.entryPrice}:${orderTool?.positionKey ?? ""}`;
  const branchesOpen = expandedEntry === entryKey;
  const orderToolRef = useRef(orderTool);
  const globalPriceFormatRef = useRef({ type: "price" as const, precision: 2, minMove: .01 });
  const externalTick = priceIncrement && priceIncrement > 0 ? priceIncrement : .01;
  globalPriceFormatRef.current = { type: "price", precision: Math.max(2, externalTick.toFixed(10).replace(/0+$/, "").split(".")[1]?.length ?? 0), minMove: externalTick };
  const tradeMarkersRef = useRef(tradeMarkers);
  const focusTradeMarkersRef = useRef(focusTradeMarkers);
  const tradeMarkerKeyRef = useRef("");
  const viewportInteractedRef = useRef(false);
  const onChartTapRef = useRef(onChartTap);
  const onDrawingCompleteRef = useRef(onDrawingComplete);
  const onPriceRef = useRef(onPrice);
  const onFeedStatusRef = useRef(onFeedStatus);
  const liveStreamConnectedRef = useRef(false);
  const liveIndicatorTimerRef = useRef(0);
  const lastLiveTickRef = useRef<CandleTick | null>(null);
  const smcRefreshRef = useRef<(() => void) | null>(null);
  const patternRefreshRef = useRef<(() => void) | null>(null);
  const openingRangeRefreshRef = useRef<(() => void) | null>(null);
  const previousDayRefreshRef = useRef<(() => void) | null>(null);
  const priorLevelsRefreshRef = useRef<(() => void) | null>(null);
  const psbbRefreshRef = useRef<(() => void) | null>(null);
  const avwapSeries = useRef<AnchoredVwapOverlay | null>(null);
  const [avwapAnchor, setAvwapAnchor] = useState<number | null>(null);
  const avwapAnchorRef = useRef<number | null>(null);
  const avwapEnabledRef = useRef(false);
  const avwapConfig = studySettings["anchored-vwap"];
  avwapEnabledRef.current = Boolean(indicators["anchored-vwap"] && !avwapConfig?.hidden && (!avwapConfig?.timeframes.length || avwapConfig.timeframes.includes(timeframe)));
  avwapAnchorRef.current = avwapAnchor;
  const tapGestureRef = useRef<{ pointerId: number; x: number; y: number; moved: boolean } | null>(null);
  const riskDragRef = useRef<{ key: string; level: BracketLevel; pointerId: number; startY: number; lineY: number; autoScale: boolean; moved: boolean; frame: number; clientY: number; price: number | null } | null>(null);
  const orderToolEnabledRef = useRef(false);
  const [latestCandle, setLatestCandle] = useState<Candle | undefined>(() => initialData.at(-1));
  const [hoveredCandle, setHoveredCandle] = useState<{ scope: string; time: number | null } | null>(null);
  const legendScope = `${instrument.instrumentKey}|${timeframe}|${chartStyle}`;
  const legendSource = prepareStyleCandles(dataRef.current, chartStyle);
  const legend = selectCandleLegend(legendSource, hoveredCandle?.scope === legendScope ? hoveredCandle.time : null);
  const [feedMode, setFeedMode] = useState<"loading" | "live" | "stale" | "error">("loading");
  const chartCacheKey = `${instrument.instrumentKey}:${timeframe}`;
  const [paintedCacheKey, setPaintedCacheKey] = useState("");
  if (!isReplay && !historyRequest && paintedCacheKey !== chartCacheKey) {
    const cached = externalFeed ? undefined : cachedChartCandles(chartCacheKey);
    dataRef.current = cached?.length ? cached : [];
    lastLiveTickRef.current = null;
    setPaintedCacheKey(chartCacheKey);
    setLatestCandle(cached?.at(-1));
    setFeedMode(cached?.length ? "stale" : "loading");
  }
  const [placementHint, setPlacementHint] = useState("");
  const [drafting, setDrafting] = useState(false);
  const [selectedDrawingId, setSelectedDrawingId] = useState<string | null>(null);
  const [studyDrawings, setStudyDrawings] = useState<StudyDrawing[]>([]);
  const [editingDrawing, setEditingDrawing] = useState<{id:string;tool:string;study:boolean;value:DrawingPresentation;coordinates:DrawingCoordinate[]}|null>(null);
  const studyAimRef = useRef<{studyId:string;time:number;value:number;x:number;y:number}|null>(null);
  const studyGestureRef = useRef<{pointerId:number;x:number;y:number;origin:NonNullable<typeof studyAimRef.current>;moved:boolean}|null>(null);
  const [studyCursor, setStudyCursor] = useState<{ y: number; text: string; color?: string } | null>(null);
  const [selectedStudyLine, setSelectedStudyLine] = useState<string | null>(null);
  const studyDrawingsRef = useRef<StudyDrawing[]>([]);
  const studyDraftRef = useRef<StudyDrawing | null>(null);
  const selectedStudyLineRef = useRef<string | null>(null);
  const rememberStudyDrawingsRef = useRef<(next: StudyDrawing[]) => void>(() => {});
  const cancelInProgressRef = useRef<() => void>(() => {});
  const studyPaneRefreshRef = useRef<(() => void) | null>(null);
  const objectsOpen = localObjectsOpen || chartAction !== dismissedObjectsAction && chartAction?.type === "drawing-list" && (!chartAction.instrumentKey || chartAction.instrumentKey === instrument.instrumentKey) && (!chartAction.timeframe || chartAction.timeframe === timeframe);
  const closeObjects = () => {setLocalObjectsOpen(false);setDismissedObjectsAction(chartAction);onDrawingListClose?.();};
  const [, setObjectsRevision] = useState(0);
  const drawingTapRef = useRef<{id:string;time:number}|null>(null);
  useEffect(() => { setEditingDrawing(null); }, [instrument.instrumentKey,timeframe]);
  const [drawingActions, setDrawingActions] = useState<{ x: number; y: number } | null>(null);
  const [priceScaleWidth, setPriceScaleWidth] = useState(42);
  const drawingGestureRef = useRef<{ pointerId: number; x: number; y: number; moved: boolean; anchor: Anchor | null; origin: { x: number; y: number } | null } | null>(null);
  const drawingAimRef = useRef<Anchor | null>(null);
  const lastCrosshairAnchorRef = useRef<Anchor | null>(null);
  const confirmDrawingPointRef = useRef<(() => void) | null>(null);
  const [riskCoordinates, setRiskCoordinates] = useState<{ entry: number | null; target: number | null; stopLoss: number | null } | null>(null);
  const [tradeMarkerCoordinates, setTradeMarkerCoordinates] = useState<Array<ChartTradeMarker & { x: number; y: number; direction: "up" | "down" }>>([]);

  useEffect(() => {
    onChartTapRef.current = onChartTap;
  }, [onChartTap]);

  useEffect(() => {
    onDrawingCompleteRef.current = onDrawingComplete;
  }, [onDrawingComplete]);

  useEffect(() => {
    onPriceRef.current = onPrice;
  }, [onPrice]);

  function acceptLiveTick(tick: CandleTick, publish: boolean) {
    if (isReplay || historyRequestRef.current || !validCandleTick(tick, instrument.instrumentKey, lastLiveTickRef.current)) return;
    lastLiveTickRef.current = tick;
    let next: Candle[];
    if (externalFeed) {
      const previous = dataRef.current.at(-1);
      if (!previous) return;
      const time = candleBucket(tick.timestampMs / 1000, timeframe);
      if (time < previous.time) return;
      next = time === previous.time
        ? [...dataRef.current.slice(0, -1), { ...previous, close: tick.price, high: Math.max(previous.high, tick.price), low: Math.min(previous.low, tick.price) }]
        : [...dataRef.current, { time, open: tick.price, high: tick.price, low: tick.price, close: tick.price, volume: 0 }];
    } else next = applyCandleTick(dataRef.current, tick, timeframe);
    if (next === dataRef.current) return;
    dataRef.current = next;
    paintLastBar(next);
    setLatestCandle(next.at(-1));
    if (publish) onPriceRef.current?.(tick.price, tick.timestampMs, tick.previousClose, tick.updatedAtMs);
    if (!liveIndicatorTimerRef.current) {
      liveIndicatorTimerRef.current = window.setTimeout(() => {
        liveIndicatorTimerRef.current = 0;
        syncIndicatorData();
      }, 400);
    }
    scheduleOverlayRefresh();
  }

  useEffect(() => { lastLiveTickRef.current = null; }, [instrument.instrumentKey, timeframe, isReplay]);
  useEffect(() => {
    if (liveTick) acceptLiveTick(liveTick, false);
  }, [liveTick?.instrumentKey, liveTick?.price, liveTick?.timestampMs, timeframe, isReplay]);

  useEffect(() => {
    onFeedStatusRef.current = onFeedStatus;
  }, [onFeedStatus]);

  function refreshRiskCoordinates() {
    const series = candleSeries.current;
    const tool = orderToolRef.current;
    if (!series || !tool?.enabled) {
      setRiskCoordinates(null);
      return;
    }
    const entry = series.priceToCoordinate(tool.entryPrice);
    const target = tool.targetPrice > 0 ? series.priceToCoordinate(tool.targetPrice) : null;
    const stopLoss = tool.stopLossPrice > 0 ? series.priceToCoordinate(tool.stopLossPrice) : null;
    if (entry === null) {
      setRiskCoordinates(null);
      return;
    }
    const paneHeight = chartApi.current?.paneSize(0).height ?? 0;
    const visibleCoordinate = (coordinate: number | null) => coordinate !== null && coordinate >= 0 && coordinate < paneHeight
      ? coordinate
      : null;
    const nextCoordinates = {
      entry: visibleCoordinate(entry),
      target: visibleCoordinate(target),
      stopLoss: visibleCoordinate(stopLoss),
    };
    setRiskCoordinates((current) => {
      const coordinateMatches = (previous: number | null, next: number | null) => previous === null || next === null
        ? previous === next
        : Math.abs(previous - next) < .3;
      if (current && coordinateMatches(current.entry, nextCoordinates.entry) && coordinateMatches(current.target, nextCoordinates.target) && coordinateMatches(current.stopLoss, nextCoordinates.stopLoss)) return current;
      return nextCoordinates;
    });
  }

  function refreshTradeMarkerCoordinates() {
    const chart = chartApi.current;
    const series = candleSeries.current;
    const markers = tradeMarkersRef.current;
    const candles = dataRef.current;
    const host = chartHost.current;
    if (!chart || !series || !host || !markers.length || !candles.length) {
      setTradeMarkerCoordinates([]);
      return;
    }
    const { height: chartHeight, width: chartWidth } = chart.paneSize(0);
    const positions = markers.flatMap((marker) => {
      const markerTime = marker.time > 1_000_000_000_000 ? Math.floor(marker.time / 1_000) : Math.floor(marker.time);
      let nearest = candles[0];
      for (const candle of candles) {
        if (Number(candle.time) > markerTime) break;
        nearest = candle;
      }
      const x = chart.timeScale().timeToCoordinate(chartTimeFromEpoch(Number(nearest.time), timeframe));
      // Keep execution arrows attached to the candle extremum as the chart moves.
      const anchorPrice = marker.side === "BUY" ? nearest.low : nearest.high;
      const yBase = series.priceToCoordinate(anchorPrice);
      if (x === null || yBase === null || x < 0 || x > chartWidth) return [];
      const y = yBase;
      if (y < 0 || y > chartHeight) return [];
      return [{ ...marker, candleTime: Number(nearest.time), x, y, direction: marker.side === "BUY" ? "up" as const : "down" as const }];
    });
    const spacing = chart.timeScale().options().barSpacing;
    const size = Math.max(9, Math.min(16, Math.round(spacing * 1.15)));
    const next = stackTradeMarkers(positions, chartHeight, chartWidth, size);
    setTradeMarkerCoordinates((current) => {
      if (current.length !== next.length) return next;
      const same = current.every((item, index) => {
        const other = next[index];
        return item.id === other.id && Math.abs(item.x - other.x) < .4 && Math.abs(item.y - other.y) < .4;
      });
      return same ? current : next;
    });
  }

  function scheduleOverlayRefresh() {
    sessionShadeRefreshRef.current?.();
    if (typeof window === "undefined" || overlayFrameRef.current) return;
    overlayFrameRef.current = window.requestAnimationFrame(() => {
      overlayFrameRef.current = 0;
      const arrow = dateArrowRef.current;
      const barSpacing = chartApi.current?.timeScale().options().barSpacing ?? 8;
      const symbolSize = Math.max(9, Math.min(16, Math.round(barSpacing * 1.15)));
      setMarkerSize((current) => current === symbolSize ? current : symbolSize);
      const arrowX = arrow ? chartApi.current?.timeScale().timeToCoordinate(chartTimeFromEpoch(arrow.time, timeframe)) : null;
      const arrowY = arrow ? candleSeries.current?.priceToCoordinate(arrow.high) : null;
      setDateArrow(arrowX != null && arrowY != null ? { x: arrowX, y: arrowY, size: symbolSize } : null);
      const hostRect = chartHost.current?.getBoundingClientRect();
      const volume = studyRenderer.current?.volumeLabel();
      const pricePaneHeight = chartApi.current?.panes()[0]?.getHeight() ?? 0;
      const nextVolume = volume && pricePaneHeight > 0
        ? { headingTop: Math.max(8, pricePaneHeight * .79), value: volume.value, color: volume.color } : null;
      setVolumeOverlay((current) => JSON.stringify(current) === JSON.stringify(nextVolume) ? current : nextVolume);
      // Axis tags carry percent and pane values. A second price axis is not used.
      setCompareLabels((current) => current.length ? [] : current);
      const paneTops = hostRect && compareModeRef.current === "pane" ? Object.fromEntries(overlayComparedRef.current.flatMap((item) => {
        const paneRect = compareSeries.current.get(item.instrumentKey)?.getPane().getHTMLElement()?.getBoundingClientRect();
        return paneRect ? [[item.instrumentKey,paneRect.top-hostRect.top]] : [];
      })) : {};
      setComparePaneTops((current) => JSON.stringify(current) === JSON.stringify(paneTops) ? current : paneTops);
      refreshDrawingCrosshair();
      smcRefreshRef.current?.();
      patternRefreshRef.current?.();
      openingRangeRefreshRef.current?.();
      previousDayRefreshRef.current?.();
      priorLevelsRefreshRef.current?.();
      psbbRefreshRef.current?.();
      studyPaneRefreshRef.current?.();
      const start = replayRef.current.start;
      const x = start === null ? null : chartApi.current?.timeScale().timeToCoordinate(chartTimeFromEpoch(start, timeframe)) ?? null;
      setReplayMarkerX(x);
      const scale = chartApi.current?.priceScale("right");
      const scaleWidth = scale?.width() ?? 42;
      // Keep the axis at its widest measured label for this chart instance.
      // Live prices must not repeatedly shrink/grow the plot or its overlays.
      if (scale && scaleWidth > scale.options().minimumWidth) scale.applyOptions({ minimumWidth: Math.ceil(scaleWidth) });
      setPriceScaleWidth((current) => Math.abs(current - scaleWidth) < 1 ? current : Math.max(48, scaleWidth));
      const selectedDrawing = drawingManager.current?.getSelectedDrawing();
      const anchors = selectedDrawing?.anchors ?? [];
      const actionPoints = anchors.flatMap((anchor) => {
        const pointX = drawingX(anchor.time, selectedDrawing);
        const pointY = candleSeries.current?.priceToCoordinate(anchor.price) ?? null;
        return pointX === null || pointY === null ? [] : [{ x: pointX, y: pointY }];
      });
      const nextActions = actionPoints.length ? {
        x: Math.max(4, Math.min((chartHost.current?.clientWidth ?? 320) - 280, (Math.min(...actionPoints.map((point) => point.x)) + Math.max(...actionPoints.map((point) => point.x))) / 2 - 136)),
        y: Math.min(...actionPoints.map((point) => point.y)) >= 104 ? Math.min(...actionPoints.map((point) => point.y)) - 104 : Math.min(...actionPoints.map((point) => point.y)) + 24,
      } : null;
      setDrawingActions((current) => current && nextActions && Math.abs(current.x - nextActions.x) < 1 && Math.abs(current.y - nextActions.y) < 1 ? current : nextActions);
      refreshRiskCoordinates();
      refreshTradeMarkerCoordinates();
    });
  }

  function hitTestLine(clientX: number, clientY: number, tolerance: number) {
    const chart = chartApi.current;
    if (!chart) return null;
    const scale = chart.timeScale();
    const candidates: Array<[string, ISeriesApi<"Line">]> = [...compareSeries.current.entries()];
    if (styleSeriesKind(chartStyleRef.current) === "line" && candleSeries.current?.seriesType() === "Line") {
      candidates.push(["primary", candleSeries.current as ISeriesApi<"Line">]);
    }
    let closest = tolerance, match: string | null = null;
    for (const [key, series] of candidates) {
      const rect = series.getPane().getHTMLElement()?.getBoundingClientRect();
      if (!rect) continue;
      const x = clientX - rect.left, y = clientY - rect.top;
      if (x < 0 || x > scale.width() || y < 0 || y > rect.height) continue;
      const logical = scale.coordinateToLogical(x);
      if (logical === null) continue;
      const left = series.dataByIndex(Math.floor(logical), MismatchDirection.NearestLeft);
      const right = series.dataByIndex(Math.ceil(logical), MismatchDirection.NearestRight);
      if (!left || !right || !("value" in left) || !("value" in right)) continue;
      const ax = scale.timeToCoordinate(left.time), bx = scale.timeToCoordinate(right.time);
      const ay = series.priceToCoordinate(left.value), by = series.priceToCoordinate(right.value);
      if (ax === null || bx === null || ay === null || by === null) continue;
      const dx = bx - ax, dy = by - ay;
      const ratio = Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy || 1)));
      const distance = Math.hypot(x - ax - ratio * dx, y - ay - ratio * dy);
      if (distance < closest) { closest = distance; match = key; }
    }
    return match;
  }

  useEffect(() => {
    replayRef.current = { selecting: replaySelecting, start: replayStartTime, onSelect: onReplaySelect, onPreview: onReplayPreview };
    scheduleOverlayRefresh();
  }, [replaySelecting, replayStartTime, onReplaySelect, onReplayPreview]);

  function orderToolPnl(tool: ChartOrderTool, price: number) {
    return positionPnl(tool.side, tool.quantity, tool.entryPrice, price);
  }

  function formatRiskPnl(value: number) {
    const sign = value > 0 ? "+" : value < 0 ? "−" : "";
    const usd = orderTool?.currency === "USD";
    return `${sign}${usd ? "$" : "₹"}${Math.abs(value).toLocaleString(usd ? "en-US" : "en-IN", { maximumFractionDigits: 2 })}`;
  }

  function compactRiskPnl(value: number) {
    return orderTool?.currency === "USD" ? formatRiskPnl(value) : compactPnl(value);
  }

  function beginRiskDrag(level: BracketLevel, lineY: number, event: ReactPointerEvent<HTMLDivElement>) {
    const scale = chartApi.current?.priceScale("right");
    if (!scale || event.button !== 0 || riskDragRef.current) return;
    const autoScale = scale.options().autoScale;
    riskDragRef.current = { key: entryKey, level, pointerId: event.pointerId, startY: event.clientY, lineY, autoScale, moved: false, frame: 0, clientY: event.clientY, price: null };
    if (autoScale) scale.setAutoScale(false);
    event.currentTarget.setPointerCapture(event.pointerId);
    event.preventDefault();
    event.stopPropagation();
  }

  function riskPriceAt(clientY: number) {
    const drag = riskDragRef.current;
    const height = chartApi.current?.paneSize(0).height;
    if (!drag || drag.key !== entryKey || !height || !orderTool?.enabled) return null;
    const dy = clientY - drag.startY;
    if (!drag.moved && Math.abs(dy) < 3) return null;
    drag.moved = true;
    const y = Math.max(0, Math.min(height - 1, drag.lineY + dy));
    const raw = candleSeries.current?.coordinateToPrice(y);
    return raw == null ? null : bracketPrice(raw, drag.level, orderTool);
  }

  function moveRiskDrag(level: BracketLevel, event: ReactPointerEvent<HTMLDivElement>) {
    const drag = riskDragRef.current;
    if (!drag || drag.pointerId !== event.pointerId) return;
    drag.clientY = event.clientY;
    if (drag.frame) return;
    drag.frame = requestAnimationFrame(() => {
      drag.frame = 0;
      if (drag !== riskDragRef.current) return;
      const price = riskPriceAt(drag.clientY);
      if (price === null || drag.price === price) return;
      drag.price = price;
      setDraftRisk({ key: drag.key, level, price });
    });
  }

  function clearRiskDrag() {
    const drag = riskDragRef.current;
    if (!drag) return;
    cancelAnimationFrame(drag.frame);
    riskDragRef.current = null;
    if (drag.autoScale) chartApi.current?.priceScale("right").setAutoScale(true);
    setDraftRisk(null);
  }

  function endRiskDrag(level: BracketLevel, event: ReactPointerEvent<HTMLDivElement>) {
    if (riskDragRef.current?.pointerId !== event.pointerId) return;
    const price = event.type === "pointerup" ? riskPriceAt(event.clientY) : null;
    clearRiskDrag();
    if (event.currentTarget.hasPointerCapture(event.pointerId)) event.currentTarget.releasePointerCapture(event.pointerId);
    if (price !== null) onOrderToolChange?.(level, price, true);
  }

  useEffect(() => clearRiskDrag, [entryKey, hiddenBracket, candlesOnly]);

  function applyVisibleRange(data = dataRef.current) {
    const chart = chartApi.current;
    if (!chart || !data.length) return;
    const count = data.length;
    if (focusTradeMarkersRef.current && tradeMarkersRef.current.length) {
      const markerIndexes = tradeMarkersRef.current
        .map((marker) => {
          const markerTime = marker.time > 1_000_000_000_000 ? Math.floor(marker.time / 1_000) : Math.floor(marker.time);
          let nearestIndex = 0;
          let nearestDistance = Math.abs(Number(data[0].time) - markerTime);
          data.forEach((candle, index) => {
            const distance = Math.abs(Number(candle.time) - markerTime);
            if (distance < nearestDistance) {
              nearestIndex = index;
              nearestDistance = distance;
            }
          });
          return nearestIndex;
        })
        .filter((index) => Number.isFinite(index));
      if (markerIndexes.length) {
        const leftMost = Math.min(...markerIndexes);
        const rightMost = Math.max(...markerIndexes);
        const padding = Math.max(8, Math.min(18, Math.round(visibleBarsRef.current * 0.22)));
        const from = Math.max(-0.5, leftMost - padding - 0.5);
        const toBase = Math.min(count - 1, rightMost + padding);
        const rightOffset = Math.max(4, Math.min(10, (toBase - from + 1) * 0.08));
        chart.timeScale().setVisibleLogicalRange({ from, to: toBase + rightOffset });
        scheduleOverlayRefresh();
        return;
      }
    }
    const bars = Math.min(count, Math.max(12, visibleBarsRef.current));
    const tool = orderToolRef.current;
    const extraRightOffset = tool?.enabled ? Math.max(5, Math.min(10, bars * 0.18)) : Math.max(2, Math.min(4, bars * 0.08));
    const scale = chart.timeScale();
    const firstIndex = scale.timeToIndex(chartTimeFromEpoch(Number(data[count - bars].time), timeframe), false);
    const lastIndex = scale.timeToIndex(chartTimeFromEpoch(Number(data[count - 1].time), timeframe), false);
    scale.setVisibleLogicalRange({
      from: Math.max(-0.5, Number(firstIndex ?? count - bars) - 0.5),
      to: Number(lastIndex ?? count - 1) + extraRightOffset,
    });
  }

  function applyInitialVisibleRange(data = dataRef.current) {
    if (viewportInteractedRef.current) return;
    applyVisibleRange(data);
  }

  function refreshStudyHeaders() {
    const next = studyRenderer.current?.summaries() ?? [];
    setStudySummaries(old => JSON.stringify(old) === JSON.stringify(next) ? old : next);
  }
  function fitStudyPanes() {
    const chart = chartApi.current;
    window.requestAnimationFrame(() => { if (chart && chartApi.current === chart) {
      const height = Math.max(280, chartHost.current?.clientHeight ?? 280);
      studyRenderer.current?.fit(height);
      if (compareModeRef.current === "pane" && compareSeries.current.size) {
        const comparePanes = [...new Set([...compareSeries.current.values()].map((series) => series.getPane()))];
        const others = chart.panes().filter((item) => item !== chart.panes()[0] && !comparePanes.includes(item)).reduce((sum, item) => sum + item.getHeight(), 0);
        const compareTotal = Math.max(0, Math.min(Math.floor(height * Math.min(.62,.38+(comparePanes.length-1)*.12)),height-others-150));
        const compareHeight = Math.max(80,Math.floor(compareTotal/comparePanes.length));
        for (const pane of comparePanes) pane.setHeight(compareHeight);
        chart.panes()[0]?.setHeight(Math.max(150,height-others-compareHeight*comparePanes.length));
      }
      window.requestAnimationFrame(() => { if (chartApi.current === chart) scheduleOverlayRefresh(); });
    } });
  }
  function pineRuntimeContext(): PineRuntimeContext {
    const india=['NSE','BSE','MCX'].includes(instrument.exchange);
    return {symbol:`${instrument.exchange}:${instrument.symbol}`,timeframe:pineTimeframe(timeframe),replay:replayCandles!==undefined,
      timezone:india?'Asia/Kolkata':'UTC',session:india?(instrument.exchange==='MCX'?'0900-2330':'0915-1530'):'0000-0000',
      tickSize:priceIncrement&&priceIncrement>0?priceIncrement:(india?.05:.01),currency:india?'INR':'USD',
      type:instrument.assetType==='OPTION'?'option':instrument.assetType==='FUTURE'?'futures':instrument.assetType==='INDEX'?'index':instrument.exchange==='DELTA'?'crypto':'stock',pointValue:instrument.assetType==='OPTION'||instrument.assetType==='FUTURE'?undefined:1};
  }
  function clearPineBarColors() {
    if(!pineColorsRef.current.size)return;
    pineColorsRef.current=new Map();
    paintPriceSeries();
  }
  function startPineJob(request: PineRequest) {
    const controller=new AbortController();
    const job={scope:request.scope,key:request.key,controller,timer:undefined as ReturnType<typeof setTimeout>|undefined};
    pineJob.current=job;
    job.timer=setTimeout(()=>{
      const latest=pinePending.current?.scope===job.scope?pinePending.current:request;
      job.key=latest.key;
      void runPineInSandbox(latest.script.source,latest.data,latest.script.inputs,latest.context,controller.signal,
        createPineMarketData(latest.instrument,controller.signal,latest.replay))
        .then(result=>finish(result))
        .catch(error=>{
          if(controller.signal.aborted)return;
          finish({plots:[],levels:[],levelStyles:[],overlay:false,title:latest.script.name,inputs:[],alerts:[],
            error:error instanceof Error?error.message:'Execution failed.',strategy:null,logs:[],warnings:[],runtime:'PineTS',drawings:[],fills:[],visuals:[]});
        });
      function finish(result:AdvancedPineRun) {
        if(controller.signal.aborted||pineJob.current!==job||pineScope.current!==job.scope||chartApi.current!==latest.chart)return;
        pineCache.current={scope:job.scope,key:latest.key,times:latest.data.map(c=>c.time),result};
        pineJob.current=null;
        pineColorsRef.current=result.error?new Map():extractPineBarColors(result.visuals);
        paintPriceSeries();
        const pending=pinePending.current;
        syncIndicatorData(pending?.scope===job.scope?pending.data:dataRef.current);
      }
    },150);
  }
  function syncIndicatorData(data = dataRef.current) {
    const chart = chartApi.current;
    if (!chart) return;
    if (!studyRenderer.current) studyRenderer.current = new ChartStudyRenderer(chart, epoch => chartTimeFromEpoch(epoch, timeframe));
    const old = studyRenderer.current.signature;
    studyRenderer.current.comparisons=comparisonRef.current;
    const script = !candlesOnly ? appliedPineRef.current : null;
    let pineResult: ReturnType<typeof runPineScript> | AdvancedPineRun | null = null;
    if (script && advancedPineRef.current) {
      const context=pineRuntimeContext();
      const scope=JSON.stringify([instrument.instrumentKey,timeframe,script.source,script.inputs,replayCandles!==undefined,context]);
      const key=JSON.stringify(data);
      if(pineScope.current!==scope){
        pineJob.current?.controller.abort();
        if(pineJob.current?.timer)clearTimeout(pineJob.current.timer);
        pineJob.current=null;pineCache.current=null;pinePending.current=null;
        pineScope.current=scope;clearPineBarColors();
      }
      const snapshot=data.map(c=>({...c}));
      const request:PineRequest={scope,key,data:snapshot,script,chart,context,instrument,replay:replayCandles!==undefined};
      pinePending.current=request;
      const cache=pineCache.current;
      // Preserve completed values during ordinary quote updates. A changed history
      // origin cannot reuse bar_index drawings or index-based plot arrays safely.
      const compatible=cache?.scope===scope&&cache.times.length<=data.length&&cache.times.every((time,index)=>data[index]?.time===time);
      if(compatible)pineResult=cache.result;
      else if(pineColorsRef.current.size)clearPineBarColors();
      if(cache?.key!==key&&!pineJob.current)startPineJob(request);
    } else if(script) {
      clearPineBarColors();
      pineResult=runPineScript(script.source,data,script.inputs);
    } else {
      pineJob.current?.controller.abort();
      if(pineJob.current?.timer)clearTimeout(pineJob.current.timer);
      pineJob.current=null;pineCache.current=null;pinePending.current=null;pineScope.current='';clearPineBarColors();
    }
    const closedIndex = data.length - 2;
    const triggered = pineResult?.alerts.filter(alert => closedIndex >= 0 && alert.values[closedIndex]).map(alert => alert.title) ?? [];
    const status = pineResult?.error ? `Script error: ${pineResult.error}` : pineResult?.alerts.length ? `${triggered.length ? 'Closed bar: '+triggered.join(', ') : 'No condition on previous closed bar'} · chart open only` : script && advancedPineRef.current && pineJob.current ? (pineResult?'Updating Pine script…':'Running Pine script…') : '';
    setPineStatus(previous => previous === status ? previous : status);
    studyRenderer.current.sync(indicatorsRef.current, studySettingsRef.current, timeframe, data, pineResult ? {result:pineResult} : undefined);
    if (compareModeRef.current === "pane" && compareSeries.current.size) {
      const comparePane = Math.max(1, ...studyRenderer.current.bundles.map((bundle) => bundle.pane + 1));
      overlayComparedRef.current.forEach((item,index) => compareSeries.current.get(item.instrumentKey)?.moveToPane(comparePane+index));
    }
    if (old !== studyRenderer.current.signature) fitStudyPanes();
    refreshStudyHeaders();
  }
  function syncIndicators(next: ChartIndicators) {
    indicatorsRef.current = next;
    syncIndicatorData();
  }

  function currentCanvasPalette() {
    return chartCanvasPalette(chartThemeRef.current, {
      mediaMatches: window.matchMedia(DESKTOP_CHART_MEDIA).matches,
      platform: desktopChartHost(chartHost.current)?.getAttribute('data-platform'),
      section: desktopChartHost(chartHost.current)?.getAttribute('data-section'),
      native: Capacitor.isNativePlatform(),
    });
  }

  function applyChartAppearance(forceScaleMode=false) {
    const chart=chartApi.current,series=candleSeries.current;if(!chart||!series)return;
    const palette=currentCanvasPalette(),style=chartStyleRef.current;
    const drawingType=normalizeTool(activeToolRef.current),pointTool=!!drawingType&&!CONTINUOUS_TOOLS.has(drawingType);
    const settings=desktopSettingsRef.current;
    const previous=desktopAppliedRef.current?.chart===chart?desktopAppliedRef.current.settings:null;
    const options=desktopChartOptions(settings,palette,CALENDAR_TIMEFRAMES.has(timeframe));
    // Appearance changes must preserve a user's scroll position and manual price zoom.
    // Only explicit changes to these preferences reconfigure the viewport.
    if(previous&&options.timeScale&&previous.rightOffset===settings.rightOffset)delete options.timeScale.rightOffset;
    if(previous&&options.rightPriceScale){
      if(previous.autoScale===settings.autoScale)delete options.rightPriceScale.autoScale;
      if(previous.invertScale===settings.invertScale)delete options.rightPriceScale.invertScale;
      if(!forceScaleMode&&previous.scaleMode===settings.scaleMode)delete options.rightPriceScale.mode;
      if(previous.scaleMarginTop===settings.scaleMarginTop&&previous.scaleMarginBottom===settings.scaleMarginBottom)delete options.rightPriceScale.scaleMargins;
    }
    if(orderToolRef.current?.enabled&&options.rightPriceScale?.scaleMargins)options.rightPriceScale.scaleMargins={top:Math.max(.24,settings.scaleMarginTop/100),bottom:Math.max(.15,settings.scaleMarginBottom/100)};
    if(riskDragRef.current&&options.rightPriceScale)options.rightPriceScale.autoScale=false;
    // A comparison in percentage mode owns the main scale until it is removed.
    if(compareForcedPercentRef.current&&options.rightPriceScale)delete options.rightPriceScale.mode;
    if(pointTool&&options.crosshair){if(options.crosshair.vertLine)options.crosshair.vertLine.visible=false;if(options.crosshair.horzLine)options.crosshair.horzLine.visible=false;}
    if (!settings.crosshairVisible) resetTouchCursor.current?.();
    if (touchGuideVisible.current && options.crosshair?.vertLine) options.crosshair.vertLine.visible = false;
    chart.applyOptions(options);
    gridVisibleRef.current=settings.horizontalGrid||settings.verticalGrid;crosshairVisibleRef.current=settings.crosshairVisible;
    if(!settings.crosshairVisible)setPriceCursor(null);
    series.applyOptions(desktopSeriesOptions(settings,palette,styleSeriesKind(style),primaryLineColorRef.current));
    if(style==='hollow-candles')series.applyOptions({upColor:'rgba(0,0,0,0)'});
    desktopAppliedRef.current={chart,settings:{...settings}};
  }

  function themedStylePoint<T extends {color?:string}>(point:T,palette:ReturnType<typeof chartCanvasPalette>):T {
    if(!['high-low','columns'].includes(chartStyleRef.current))return point;
    const colors=resolveDesktopChartColors(desktopSettingsRef.current,palette);
    return point.color===MARKET_GREEN?{...point,color:colors.up}:point.color===MARKET_RED?{...point,color:colors.down}:point;
  }

  function pineStylePoint<T extends {color?:string;wickColor?:string;borderColor?:string}>(point:T,epoch:number,candle?:Candle,averageVolume?:number,volumeColors?:ReturnType<typeof resolveDesktopChartColors>):T {
    if(volumeColors&&candle&&averageVolume!==undefined){
      point={...point,...desktopVolumeCandleColors(candle,averageVolume,volumeColors)};
    }
    if(!advancedPineRef.current||!['candles','hollow-candles','volume-candles','bars'].includes(chartStyleRef.current))return point;
    const color=pineColorsRef.current.get(epoch);
    return color?{...point,color,wickColor:color,borderColor:color}:point;
  }
  function paintPriceSeries(candles = dataRef.current) {
    const series = candleSeries.current;
    if (!series) return;
    const style = chartStyleRef.current;
    const palette=currentCanvasPalette();
    const averageVolume=style==='volume-candles'?averageCandleVolume(candles):undefined;
    const volumeColors=style==='volume-candles'?resolveDesktopChartColors(desktopSettingsRef.current,palette):undefined;
    const points = styleSeriesData(candles, style, timeframe).map((point,index)=>pineStylePoint(themedStylePoint(point,palette),Number(candles[index]?.time),candles[index],averageVolume,volumeColors));
    series.setData(points as never);
    const source = prepareStyleCandles(candles, style);
    if (hlcSeries.current && style === "hlc-area") {
      hlcSeries.current.high.setData(source.map((candle) => ({ time: chartTimeFromEpoch(Number(candle.time), timeframe), value: candle.high })));
      hlcSeries.current.low.setData(source.map((candle) => ({ time: chartTimeFromEpoch(Number(candle.time), timeframe), value: candle.low })));
    }
    profileOverlay.current?.update(style, candles, timeframe, chartTheme === "neon");
    avwapSeries.current?.update(candles, avwapEnabledRef.current ? avwapAnchorRef.current : null);
  }

  function paintLastBar(candles = dataRef.current) {
    const series = candleSeries.current;
    const last = candles.at(-1);
    if (!series || !last) return;
    const style = chartStyleRef.current;
    const source = prepareStyleCandles(candles, style);
    const point = source.at(-1);
    if (!point) return;
    const palette=currentCanvasPalette(),volumeColors=style==='volume-candles'?resolveDesktopChartColors(desktopSettingsRef.current,palette):undefined;
    series.update(pineStylePoint(themedStylePoint(toStyleSeriesPoint(point, source, source.length - 1, style, chartTimeFromEpoch(Number(point.time), timeframe)),palette),Number(point.time),point,style==='volume-candles'?averageCandleVolume(source):undefined,volumeColors) as never);
    if (hlcSeries.current && style === "hlc-area") {
      hlcSeries.current.high.update({ time: chartTimeFromEpoch(Number(point.time), timeframe), value: point.high });
      hlcSeries.current.low.update({ time: chartTimeFromEpoch(Number(point.time), timeframe), value: point.low });
    }
    profileOverlay.current?.update(style, candles, timeframe, chartTheme === "neon");
    avwapSeries.current?.update(candles, avwapEnabledRef.current ? avwapAnchorRef.current : null);
  }

  function persistDrawings(pushHistory = false, omitId?: string | null) {
    const manager = drawingManager.current;
    if (!manager || restoringRef.current) return;
    const draftId = omitId || draftRef.current?.drawing.id;
    const snapshot = manager.exportDrawings().filter((item) => item.id !== draftId);
    storedDrawingsRef.current = snapshot;
    setObjectsRevision(value=>value+1);
    if (isReplay) replayDrawingsRef.current = { scope: storageKeyRef.current, snapshot };
    if (!isReplay) window.localStorage.setItem(storageKeyRef.current, JSON.stringify(snapshot));
    if (pushHistory) {
      const previous = historyRef.current.at(-1);
      if (JSON.stringify(previous) !== JSON.stringify(snapshot)) {
        historyRef.current.push(snapshot);
        if (historyRef.current.length > 80) historyRef.current.shift();
        redoRef.current = [];
      }
    }
  }

  function restoreDrawings(snapshot: SerializedDrawing[], persist = true) {
    const manager = drawingManager.current;
    const registry = drawingRegistry.current;
    if (!manager || !registry) return;
    restoringRef.current = true;
    manager.clearAll();
    for (const item of snapshot) {
      const drawing = registry.createDrawing(item.type, item.id, item.anchors, { ...item.style, labelFont: "13px Inter, sans-serif" }, item.options);
      if (drawing) {
        drawing.updateOptions({ ...item.options, visible: !hiddenRef.current && !(item.options as DrawingPresentation).userHidden });
        manager.addDrawing(drawing);
      }
    }
    restoringRef.current = false;
    if (persist) {
      storedDrawingsRef.current = snapshot;
      if (isReplay) replayDrawingsRef.current = { scope: storageKeyRef.current, snapshot };
      if (!isReplay) window.localStorage.setItem(storageKeyRef.current, JSON.stringify(snapshot));
    }
  }

  function addCrosshairPriceLine(anchor: Anchor) {
    const manager = drawingManager.current, registry = drawingRegistry.current;
    if (!manager || !registry || lockedRef.current || hiddenRef.current || normalizeTool(activeToolRef.current)) return;
    const line = registry.createDrawing('horizontal-line', crypto.randomUUID(), [{ ...anchor }], toolStyle('horizontal-line'), { visible: true, locked: false, anchorTimeOffset: usesIntradayAxisShift(timeframe) ? IST_OFFSET_SECONDS : 0 } as DrawingOptions);
    if (!line) return;
    manager.addDrawing(line);
    persistDrawings(true);
  }

  function openDrawingSettings(id:string, study:boolean) {
    if (lockedRef.current) return;
    if (study) {
      const line=studyDrawingsRef.current.find(item=>item.id===id);
      if (!line || line.locked) return;
      setEditingDrawing({id,tool:line.tool,study:true,value:{...line.presentation,color:line.presentation?.color??'#6657ee'},coordinates:[{time:line.a.time,value:line.a.value},{time:line.b.time,value:line.b.value}].slice(0,['horizontal-line','horizontal-ray','vertical-line'].includes(line.tool)?1:2)});
    } else {
      const item=drawingManager.current?.getAllDrawings().find(line=>line.id===id);
      if (!item || item.options.locked) return;
      setEditingDrawing({id,tool:item.type,study:false,value:{...item.options,color:item.style.lineColor,lineWidth:item.style.lineWidth,lineDash:item.style.lineDash},coordinates:item.anchors.map(anchor=>({time:Number(anchor.time)-((item.options as DrawingPresentation).anchorTimeOffset??(usesIntradayAxisShift(timeframe)?IST_OFFSET_SECONDS:0))+(usesIntradayAxisShift(timeframe)?IST_OFFSET_SECONDS:0),value:anchor.price}))});
    }
  }
  function drawingAction(id:string,study:boolean,action:'duplicate'|'lock'|'hide'|'delete') {
    if (lockedRef.current) return;
    if (study) {
      const line=studyDrawingsRef.current.find(item=>item.id===id);
      if (!line || (action==='delete' && line.locked)) return;
      if (action==='duplicate') {
        const [a,b]=duplicateDrawingPoints([line.a,line.b],dataRef.current.map(c=>Number(chartTimeFromEpoch(Number(c.time),timeframe))));
        const copy={...line,id:crypto.randomUUID(),a,b,locked:false,hidden:false,presentation:{...line.presentation}};
        rememberStudyDrawingsRef.current([...studyDrawingsRef.current,copy]);selectedStudyLineRef.current=copy.id;setSelectedStudyLine(copy.id);
      } else {
        rememberStudyDrawingsRef.current(action==='delete'?studyDrawingsRef.current.filter(item=>item.id!==id):studyDrawingsRef.current.map(item=>item.id===id?{...item,...(action==='lock'?{locked:!line.locked}:{hidden:!line.hidden})}:item));
        if(action!=='lock'){selectedStudyLineRef.current=null;setSelectedStudyLine(null);}
      }
    } else {
      const manager=drawingManager.current, item=manager?.getAllDrawings().find(line=>line.id===id);
      if (!manager || !item || (action==='delete' && item.options.locked)) return;
      if(action==='duplicate') {
        const source=item.toJSON(), axisOffset=usesIntradayAxisShift(timeframe)?IST_OFFSET_SECONDS:0, anchors=duplicateDrawingPoints(source.anchors.map(anchor=>({...anchor,time:Number(anchor.time)-((source.options as DrawingPresentation).anchorTimeOffset??axisOffset)+axisOffset})),dataRef.current.map(c=>Number(chartTimeFromEpoch(Number(c.time),timeframe))));
        const copy=drawingRegistry.current?.createDrawing(source.type,crypto.randomUUID(),anchors.map(anchor=>({...anchor,time:anchor.time as UTCTimestamp})),source.style,{...source.options,anchorTimeOffset:axisOffset,locked:false,visible:true,userHidden:false} as DrawingOptions);
        if(copy){manager.addDrawing(copy);manager.selectDrawing(copy.id);}
      } else if(action==='lock') item.updateOptions({locked:!item.options.locked});
      else if(action==='hide') {const userHidden=!(item.options as DrawingPresentation).userHidden;item.updateOptions({userHidden,visible:!hiddenRef.current&&!userHidden} as DrawingOptions);manager.deselectAll();}
      else manager.removeDrawing(id);
      persistDrawings(true);
    }
    scheduleOverlayRefresh();
  }

  function magnetArmed() {
    return magnetRef.current && Boolean(normalizeTool(activeToolRef.current));
  }

  function snapAnchor(rawTime: Time, rawPrice: number): Anchor {
    if (!magnetArmed() || !dataRef.current.length) return { time: rawTime, price: rawPrice };
    const numericTime = timeToTimestamp(rawTime);
    let nearest = dataRef.current[0];
    let distance = Math.abs(Number(chartTimeFromEpoch(Number(nearest.time), timeframe)) - numericTime);
    for (const candle of dataRef.current) {
      const nextDistance = Math.abs(Number(chartTimeFromEpoch(Number(candle.time), timeframe)) - numericTime);
      if (nextDistance < distance) {
        nearest = candle;
        distance = nextDistance;
      }
    }
    const prices = [nearest.open, nearest.high, nearest.low, nearest.close];
    const price = prices.reduce((best, value) => Math.abs(value - rawPrice) < Math.abs(best - rawPrice) ? value : best, prices[0]);
    const rawY = candleSeries.current?.priceToCoordinate(rawPrice), snapY = candleSeries.current?.priceToCoordinate(price);
    if (rawY == null || snapY == null || Math.abs(rawY - snapY) > 12) return { time: rawTime, price: rawPrice };
    return { time: chartTimeFromEpoch(Number(nearest.time), timeframe), price };
  }

  function pointerAnchor(event: PointerEvent, useMagnet = true): Anchor | null {
    const host = chartHost.current;
    const chart = chartApi.current;
    const series = candleSeries.current;
    if (!host || !chart || !series) return null;
    const bounds = host.getBoundingClientRect();
    const x = event.clientX - bounds.left;
    const y = event.clientY - bounds.top;
    const mainPaneHeight = chart.panes()[0]?.getHeight() ?? bounds.height;
    if (x < 0 || x > chart.timeScale().width() || y < 0 || y > mainPaneHeight) return null;
    const time = drawingTimeAtCoordinate(x);
    const price = series.coordinateToPrice(y);
    if (time === null || price === null) return null;
    return useMagnet ? snapAnchor(time, price) : { time, price };
  }

  function drawingX(time: Time, drawing?: IDrawing | null) {
    if (drawing) return drawing.getViewport()?.timeScale.timeToCoordinate(time) ?? null;
    const chart = chartApi.current;
    if (!chart) return null;
    const direct = chart.timeScale().timeToCoordinate(time);
    if (direct !== null) return direct;
    const logical = drawingLogicalAtTime(timeToTimestamp(time), dataRef.current.map((candle) => Number(chartTimeFromEpoch(Number(candle.time), timeframe))));
    return logical === null ? null : chart.timeScale().logicalToCoordinate(logical as Logical);
  }

  function drawingTimeAtCoordinate(x: number): Time | null {
    const scale = chartApi.current?.timeScale();
    if (!scale) return null;
    const time = scale.coordinateToTime(x);
    if (time !== null) return time;
    const logical = scale.coordinateToLogical(x), bars = dataRef.current;
    if (logical === null || !bars.length) return null;
    const epoch=drawingTimeAtLogical(Number(logical),bars.map(c=>Number(c.time)));
    return epoch===null?null:chartTimeFromEpoch(epoch,timeframe);
  }

  function refreshDrawingCrosshair() {
    const element=drawingCrosshairRef.current,chart=chartApi.current,series=candleSeries.current,anchor=drawingAimRef.current;
    if(!element)return;
    const tool=normalizeTool(activeToolRef.current);
    const studyAim=studyAimRef.current;
    if(element&&chart&&tool&&studyAim&&!hiddenRef.current) {
      element.hidden=false; element.style.width=`${chart.timeScale().width()}px`;
      element.style.height=`${chart.panes().reduce((sum,p)=>sum+p.getHeight(),0)}px`;
      element.style.setProperty('--aim-x',`${studyAim.x}px`);element.style.setProperty('--aim-y',`${studyAim.y}px`);return;
    }
    if(!chart||!series||!anchor||!tool||hiddenRef.current||CONTINUOUS_TOOLS.has(tool)){element.hidden=true;return;}
    const logical=drawingLogicalAtTime(Number(anchor.time),dataRef.current.map(c=>Number(chartTimeFromEpoch(Number(c.time),timeframe))));
    const x=chart.timeScale().timeToCoordinate(anchor.time)??(logical===null?null:chart.timeScale().logicalToCoordinate(logical as Logical));
    const y=series.priceToCoordinate(anchor.price),height=chart.panes()[0]?.getHeight()??0,width=chart.timeScale().width();
    element.hidden=x===null||y===null||x<0||x>width||y<0||y>height;
    if(element.hidden)return;
    element.style.width=`${width}px`;element.style.height=`${height}px`;
    element.style.setProperty("--aim-x",`${x}px`);element.style.setProperty("--aim-y",`${y}px`);
  }

  function updateDraftPreview(anchor: Anchor) {
    const draft = draftRef.current;
    if (!draft) return;
    const next = [...draft.confirmed, anchor];
    while (next.length < draft.requiredAnchors) next.push(anchor);
    draft.drawing.setAnchors(next);
  }

  function finishDraft() {
    const draft = draftRef.current;
    if (!draft) return;
    draft.drawing.setAnchors([...draft.confirmed]);
    draft.drawing.setState("selected");
    drawingManager.current?.selectDrawing(draft.drawing.id);
    draftRef.current = null;
    setDrafting(false);
    setPlacementHint("");
    selectedStudyLineRef.current = null;
    setSelectedStudyLine(null);
    persistDrawings(true);
    activeToolRef.current = "cursor";
    drawingManager.current?.setActiveTool("pointer-controlled");
    drawingAimRef.current = null;
    refreshDrawingCrosshair();
    chartApi.current?.clearCrosshairPosition();
    chartApi.current?.applyOptions(chartInteractionOptions(true, preservePageScroll));
    chartHost.current?.classList.remove("is-drawing");
    scheduleOverlayRefresh();
    onDrawingCompleteRef.current?.();
  }

  function cancelDraft() {
    const draft = draftRef.current;
    if (!draft) return;
    const id = draft.drawing.id;
    draftRef.current = null;
    drawingManager.current?.removeDrawing(id);
    setPlacementHint("");
    setDrafting(false);
    persistDrawings(true, id);
  }

  cancelInProgressRef.current = () => {
    const priceId = draftRef.current?.drawing.id ?? null;
    const hadStudy = Boolean(studyDraftRef.current);
    if (!priceId && !hadStudy) return;
    if (priceId) {
      draftRef.current = null;
      drawingManager.current?.removeDrawing(priceId);
      persistDrawings(true, priceId);
    }
    if (hadStudy) {
      studyDraftRef.current = null;
      setStudyDrawings(studyDrawingsRef.current.filter((item) => item.id !== "draft"));
    }
    setDrafting(false);
    setPlacementHint("");
    activeToolRef.current = "cursor";
    drawingAimRef.current = null;
    refreshDrawingCrosshair();
    drawingManager.current?.setActiveTool("pointer-controlled");
    chartApi.current?.applyOptions(chartInteractionOptions(true, preservePageScroll));
    chartApi.current?.clearCrosshairPosition();
    chartHost.current?.classList.remove("is-drawing");
    onDrawingCompleteRef.current?.();
  };

  useTransientBack(drafting, () => cancelInProgressRef.current());

  useEffect(() => {
    indicatorsRef.current = indicators;
    syncIndicators(indicators);
  }, [indicators, studySettings, comparisonData, appliedPine, candlesOnly, advancedPine]);

  useEffect(() => {
    visibleBarsRef.current = visibleBars;
    applyVisibleRange();
  }, [visibleBars]);

  useEffect(() => {
    focusTradeMarkersRef.current = focusTradeMarkers;
    applyInitialVisibleRange();
    scheduleOverlayRefresh();
  }, [focusTradeMarkers]);

  useEffect(() => {
    orderToolRef.current = orderTool;
    candleSeries.current?.applyOptions({});
    const priceScale = chartApi.current?.priceScale("right");
    const enabled = Boolean(orderTool?.enabled);
    const wasEnabled = orderToolEnabledRef.current;
    orderToolEnabledRef.current = enabled;
    const preferredMargins={top:desktopSettingsRef.current.scaleMarginTop/100,bottom:desktopSettingsRef.current.scaleMarginBottom/100};
    priceScale?.applyOptions({
      scaleMargins: enabled
        ? { top: Math.max(.24,preferredMargins.top), bottom: Math.max(.15,preferredMargins.bottom) }
        : preferredMargins,
    });
    if (!enabled) {
      // The unused entry price follows LTP. It must not reset a user's manual
      // price scale on every tick when there is no open position.
      if (wasEnabled && !viewportInteractedRef.current) {
        priceScale?.setAutoScale(true);
        applyInitialVisibleRange();
      }
    } else if (!wasEnabled && !viewportInteractedRef.current && !riskDragRef.current) {
      priceScale?.setAutoScale(true);
      applyInitialVisibleRange();
    }
    scheduleOverlayRefresh();
    if (!enabled) return;
    const interval = window.setInterval(() => {
      refreshRiskCoordinates();
      refreshTradeMarkerCoordinates();
    }, 120);
    return () => window.clearInterval(interval);
  }, [orderTool?.enabled, orderTool?.entryPrice, orderTool?.quantity, orderTool?.side, orderTool?.stopLossPrice, orderTool?.targetPrice, orderTool?.referencePrice, orderTool?.tickSize]);

  const tradeMarkerKey = tradeMarkers
    .map((marker) => `${marker.id}:${marker.time}:${marker.side}:${marker.price}`)
    .join("|");

  useEffect(() => {
    tradeMarkersRef.current = tradeMarkers;
    if (tradeMarkerKeyRef.current !== tradeMarkerKey) {
      tradeMarkerKeyRef.current = tradeMarkerKey;
      applyInitialVisibleRange();
    }
    scheduleOverlayRefresh();
  }, [tradeMarkerKey, tradeMarkers]);

  useEffect(() => {
    const media = window.matchMedia(DESKTOP_CHART_MEDIA);
    const refresh = () => {
      const chart = chartApi.current;
      if (!chart) return;
      const palette = currentCanvasPalette();
      chart.applyOptions({
        layout: { background: {type: ColorType.Solid, color: palette.background}, textColor: palette.text, attributionLogo: false,
          panes: {separatorColor: palette.separator, separatorHoverColor: palette.separatorHover, enableResize: true} },
        grid: {vertLines: {color: gridVisibleRef.current ? palette.grid : 'rgba(0,0,0,0)'}, horzLines: {color: gridVisibleRef.current ? palette.grid : 'rgba(0,0,0,0)'}},
        rightPriceScale: {borderColor: palette.border}, timeScale: {borderColor: palette.border},
        crosshair: {vertLine: {color: palette.crosshair, labelBackgroundColor: palette.crosshairLabel}, horzLine: {color: palette.crosshair, labelBackgroundColor: palette.crosshairLabel}},
      });
      const series = candleSeries.current;
      series?.applyOptions({priceLineColor:palette.desktop?palette.accent:"#6657ee"});
      if (series?.seriesType() === 'Candlestick') series.applyOptions({upColor: chartStyle === 'hollow-candles' ? marketTint('green',0) : palette.up, downColor:palette.down, borderUpColor:palette.up, borderDownColor:palette.down, wickUpColor:palette.up, wickDownColor:palette.down});
      else if (series?.seriesType() === 'Bar') series.applyOptions({upColor:palette.up,downColor:palette.down});
      applyChartAppearance();
      paintPriceSeries();
    };
    refresh();
    media.addEventListener('change', refresh);
    const shell=desktopChartHost(chartHost.current);
    const observer=new MutationObserver(refresh);
    if(shell)observer.observe(shell,{attributes:true,attributeFilter:['data-platform','data-section']});
    return () => {media.removeEventListener('change', refresh);observer.disconnect();};
  }, [chartTheme, chartStyle]);

  useEffect(()=>{applyChartAppearance();paintPriceSeries();},[desktopTools,desktopSettings,chartGeneration,primaryLineColor,chartStyle]);

  useEffect(() => {
    magnetRef.current = magnet;
    activeToolRef.current = activeTool;
    const chart = chartApi.current;
    if (!chart) return;
    const armed = magnet && Boolean(normalizeTool(activeTool));
    void import("lightweight-charts").then(({ CrosshairMode }) => {
      chart.applyOptions({ crosshair: { mode: armed ? CrosshairMode.MagnetOHLC : CrosshairMode.Normal } });
    });
  }, [magnet, activeTool]);

  useEffect(() => {
    activeToolRef.current = activeTool;
    resetTouchCursor.current?.();
    setSelectedStudy(null);
    lastStudyTap.current = null;
    if (studyDraftRef.current) {
      studyDraftRef.current = null;
      setStudyDrawings(studyDrawingsRef.current.filter((item) => item.id !== "draft"));
      setDrafting(false);
    }
    cancelDraft();
    const chart = chartApi.current;
    const manager = drawingManager.current;
    const drawingType = normalizeTool(activeTool);
    // Pointer input owns selection as well as placement; disable the library's competing mouse click selector.
    manager?.setActiveTool("pointer-controlled");
    chart?.applyOptions(chartInteractionOptions(activeTool === "cursor", preservePageScroll));
    chartHost.current?.classList.toggle("is-drawing", activeTool !== "cursor");
    const definition = drawingType ? DRAWING_TOOL_CATALOG.find((tool) => tool.id === drawingType) : undefined;
    const pointTool = drawingType && !CONTINUOUS_TOOLS.has(drawingType);
    const centerTime = chart ? drawingTimeAtCoordinate(chart.timeScale().width() / 2) : null;
    const centerPrice = chart ? candleSeries.current?.coordinateToPrice((chart.panes()[0]?.getHeight() ?? 0) / 2) : null;
    drawingAimRef.current = pointTool ? lastCrosshairAnchorRef.current ?? (centerTime !== null && centerPrice != null ? { time: centerTime, price: centerPrice } : null) : null;
    if (!studyAimRef.current && drawingAimRef.current && candleSeries.current) chart?.setCrosshairPosition(drawingAimRef.current.price, drawingAimRef.current.time, candleSeries.current);
    chart?.applyOptions({crosshair:{vertLine:{visible:!pointTool&&(!desktopToolsRef.current||desktopSettingsRef.current.crosshairVisible)},horzLine:{visible:!pointTool&&(!desktopToolsRef.current||desktopSettingsRef.current.crosshairVisible)}}});
    refreshDrawingCrosshair();
    const hint = definition ? `${definition.label} · drag crosshair, tap anywhere to confirm` : drawingType ? "Drag crosshair · tap anywhere to confirm" : "";
    const hintTimer = window.setTimeout(() => setPlacementHint(hint), 0);
    return () => window.clearTimeout(hintTimer);
  }, [activeTool, preservePageScroll, toolSignal]);

  useEffect(() => {
    lockedRef.current = lockedDrawings;
    setObjectsRevision(value=>value+1);
  }, [lockedDrawings]);

  useEffect(() => {
    hiddenRef.current = hiddenDrawings;
    for (const drawing of drawingManager.current?.getAllDrawings() ?? []) drawing.updateOptions({ visible: !hiddenDrawings && !(drawing.options as DrawingPresentation).userHidden });
    refreshDrawingCrosshair();
    persistDrawings();
  }, [hiddenDrawings]);

  useEffect(() => {
    if(chartAction?.type === 'chart-settings'||chartAction?.type==='data-window'){
      if(desktopToolsRef.current&&(!chartAction.instrumentKey||chartAction.instrumentKey===instrument.instrumentKey)&&(!chartAction.timeframe||chartAction.timeframe===timeframe)){
        if(chartAction.type==='chart-settings')setChartSettingsOpen(true);else setDataWindowOpen(value=>!value);
      }return;
    }
    if(chartAction?.type === "pine-editor") {
      if((!chartAction.instrumentKey || chartAction.instrumentKey===instrument.instrumentKey) && (!chartAction.timeframe || chartAction.timeframe===timeframe)) setPineEditorOpen(true);
      return;
    }
    const chart = chartApi.current;
    if (!chartAction || chartAction.type === "drawing-list" || !chart) return;
    if (chartAction.type === "fit") {
      viewportInteractedRef.current = false;
      chart.priceScale("right").setAutoScale(true);
      chart.timeScale().fitContent();
    }
    if (chartAction.type === "reset") {
      viewportInteractedRef.current = false;
      chart.priceScale("right").setAutoScale(true);
      applyVisibleRange();
      chart.timeScale().scrollToRealTime();
    }
    if (chartAction.type === "live") {
      viewportInteractedRef.current = false;
      chart.priceScale("right").setAutoScale(true);
      chart.timeScale().scrollToRealTime();
    }
    if (chartAction.type === "zoom-in" || chartAction.type === "zoom-out") {
      const range = chart.timeScale().getVisibleLogicalRange();
      if (range) {
        const middle = (range.from + range.to) / 2;
        const half = ((range.to - range.from) / 2) * (chartAction.type === "zoom-in" ? 0.72 : 1.38);
        chart.timeScale().setVisibleLogicalRange({ from: middle - half, to: middle + half });
      }
    }
    if (chartAction.type === "screenshot") {
      const canvas = chart.takeScreenshot(true, true);
      void stampChartOverlay(canvas, chartHost.current).catch(() => undefined).then(() => canvas.toBlob((blob) => {
        if (!blob) return;
        const url = URL.createObjectURL(blob);
        const link = document.createElement("a");
        link.href = url;
        link.download = `${instrument.symbol}-${timeframe}-chart.png`;
        link.click();
        URL.revokeObjectURL(url);
      }, "image/png"));
    }
    if (chartAction.type === "toggle-grid" && desktopToolsRef.current) {setDesktopSettings(current=>({...current,verticalGrid:!current.verticalGrid,horizontalGrid:!current.verticalGrid}));return;}
    if (chartAction.type === "toggle-crosshair" && desktopToolsRef.current) {setDesktopSettings(current=>({...current,crosshairVisible:!current.crosshairVisible}));return;}
    if (chartAction.type.startsWith('scale-')&&desktopToolsRef.current) {const mode=chartAction.type.slice(6);if(['normal','log','percent','indexed'].includes(mode))setDesktopSettings(current=>({...current,scaleMode:mode as typeof current.scaleMode}));return;}
    if (['fit','reset','live'].includes(chartAction.type)&&desktopToolsRef.current&&!desktopSettingsRef.current.autoScale)setDesktopSettings(current=>({...current,autoScale:true}));
    if (chartAction.type === "toggle-grid") {
      gridVisibleRef.current = !gridVisibleRef.current;
      const palette = currentCanvasPalette();
      const color = gridVisibleRef.current ? (palette.desktop ? palette.grid : "#edf0f6") : "rgba(0,0,0,0)";
      chart.applyOptions({ grid: { vertLines: { color }, horzLines: { color } } });
    }
    if (chartAction.type === "toggle-crosshair") {
      crosshairVisibleRef.current = !crosshairVisibleRef.current;
      resetTouchCursor.current?.();
      setPriceCursor(null);
      chart.applyOptions({ crosshair: { vertLine: { visible: crosshairVisibleRef.current }, horzLine: { visible: crosshairVisibleRef.current } } });
    }
    if (chartAction.type.startsWith("scale-")) {
      void import("lightweight-charts").then(({ PriceScaleMode }) => {
        const modes = {
          "scale-normal": PriceScaleMode.Normal,
          "scale-log": PriceScaleMode.Logarithmic,
          "scale-percent": PriceScaleMode.Percentage,
          "scale-indexed": PriceScaleMode.IndexedTo100,
        } as const;
        const mode = modes[chartAction.type as keyof typeof modes];
        if (mode !== undefined) chart.priceScale("right").applyOptions({ mode });
      });
    }
  }, [chartAction, instrument.symbol, instrument.instrumentKey, timeframe]);

  useEffect(() => {
    if (!chartHost.current) return;
    const host = chartHost.current;
    viewportInteractedRef.current = false;
    let cancelled = false;
    let observer: ResizeObserver | null = null;
    let manager: DrawingManager | null = null;
    let resizeChart: (() => void) | null = null;
    let refreshOverlays: (() => void) | null = null;
    let crosshairMove: ((event: MouseEventParams<Time>) => void) | null = null;
    let replayClick: ((event: MouseEventParams<Time>) => void) | null = null;
    let avwapClick: ((event: MouseEventParams<Time>) => void) | null = null;
    let resizeFrame = 0;
    let measuredWidth = 0, measuredHeight = 0;
    let profileClient: ReturnType<typeof createProfileDataClient> | undefined;
    let profileRefresh: ReturnType<typeof setInterval> | undefined;

    void Promise.all([import("lightweight-charts"), import("lightweight-charts-drawing")]).then(([lwc, drawing]) => {
      if (cancelled) return;
      const neon = chartTheme === "neon";
      const palette = currentCanvasPalette();
      const chart = lwc.createChart(host, {
        autoSize: false,
        width: Math.max(1, Math.floor(host.clientWidth)),
        height: Math.max(1, Math.floor(host.clientHeight)),
        layout: {
          background: { type: lwc.ColorType.Solid, color: palette.background },
          textColor: palette.text,
          fontFamily: "Inter, system-ui, sans-serif",
          fontSize: 11,
          attributionLogo: false,
          panes: { separatorColor: palette.separator, separatorHoverColor: palette.separatorHover, enableResize: true },
        },
        grid: {
          vertLines: { color: gridVisibleRef.current ? palette.grid : "rgba(0,0,0,0)", style: lwc.LineStyle.Dashed },
          horzLines: { color: gridVisibleRef.current ? palette.grid : "rgba(0,0,0,0)", style: lwc.LineStyle.Dashed },
        },
        rightPriceScale: {
          visible: true,
          borderColor: palette.border,
          scaleMargins: orderToolRef.current?.enabled
            ? { top: 0.24, bottom: 0.15 }
            : { top: 0.10, bottom: 0.10 },
          minimumWidth: 42,
          entireTextOnly: true,
        },
        leftPriceScale: { visible: false },
        timeScale: {
          borderColor: palette.border,
          timeVisible: !CALENDAR_TIMEFRAMES.has(timeframe),
          secondsVisible: timeframe === "1m",
          tickMarkFormatter: (time: Time, tickType: number) => chartTickTime(time, timeframe, tickType),
          rightOffset: 8,
          barSpacing: 7,
          minBarSpacing: 2,
          fixLeftEdge: false,
          fixRightEdge: false,
          rightBarStaysOnScroll: false,
          // Follow new bars only at the live edge; Lightweight Charts preserves
          // a viewport that the user has scrolled into history.
          shiftVisibleRangeOnNewBar: true,
          lockVisibleTimeRangeOnResize: true,
        },
        crosshair: {
          mode: magnetArmed() ? lwc.CrosshairMode.MagnetOHLC : lwc.CrosshairMode.Normal,
          vertLine: { color: palette.crosshair, width: 1, style: lwc.LineStyle.Dashed, labelBackgroundColor: palette.crosshairLabel },
          horzLine: { color: palette.crosshair, width: 1, style: lwc.LineStyle.Dashed, labelVisible: false, labelBackgroundColor: palette.crosshairLabel },
        },
        ...chartInteractionOptions(activeTool === "cursor", preservePageScroll),
        kineticScroll: { mouse: true, touch: true },
        localization: {
          locale: referenceFeed || instrument.instrumentKey?.startsWith("DELTA|") || instrument.instrumentKey?.startsWith("TVC|") ? "en-US" : "en-IN",
          priceFormatter: (price: number) => price.toLocaleString(referenceFeed || instrument.instrumentKey?.startsWith("DELTA|") || instrument.instrumentKey?.startsWith("TVC|") ? "en-US" : "en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 }),
          timeFormatter: (time: Time) => chartDisplayTime(time, timeframe),
        },
      });
      // Programmatic clears do not emit a crosshair event in Lightweight Charts.
      const clearCrosshairPosition = chart.clearCrosshairPosition.bind(chart);
      chart.clearCrosshairPosition = () => { resetTouchCursor.current?.(); setPriceCursor(null); clearCrosshairPosition(); };
      const style = chartStyleRef.current;
      const kind = styleSeriesKind(style);
      const shared = {
        ...(externalFeed ? { priceFormat: globalPriceFormatRef.current } : {}),
        priceLineVisible: false,
        priceLineColor: palette.desktop ? palette.accent : "#6657ee",
        priceLineWidth: 1 as const,
        priceLineStyle: lwc.LineStyle.Dashed,
        lastValueVisible: true,
        title: "",
        autoscaleInfoProvider: (baseImplementation: () => { priceRange: { minValue: number; maxValue: number } } | null) => {
          let base = baseImplementation();
          if (base && kind !== "histogram") {
            // Logical indexes belong to every series on the shared timeline,
            // not to this candle array. Other studies/comparisons can prepend
            // timestamps, so using those indexes to slice candles can be empty.
            const visible = readVisibleTimeRange(chart.timeScale());
            const bars = prepareStyleCandles(dataRef.current, chartStyleRef.current);
            const from = visible ? timeToTimestamp(visible.from) : -Infinity;
            const to = visible ? timeToTimestamp(visible.to) : Infinity;
            const visibleBars = bars.filter(bar => {
              const time = Number(chartTimeFromEpoch(Number(bar.time), timeframe));
              return time >= from && time <= to;
            });
            base = { ...base, priceRange: priceRangeWithoutZeroAnchor(base.priceRange, visibleBars) };
          }
          const tool = orderToolRef.current;
          if (!base || !tool?.enabled || candlesOnlyRef.current) return base;
          const levels = [tool.entryPrice, tool.targetPrice, tool.stopLossPrice].filter((value) => Number.isFinite(value) && value > 0);
          if (!levels.length) return base;
          const minValue = Math.min(base.priceRange.minValue, ...levels);
          const maxValue = Math.max(base.priceRange.maxValue, ...levels);
          const padding = Math.max((maxValue - minValue) * 0.08, tool.entryPrice * 0.002, tool.tickSize ?? 0.05);
          return { ...base, priceRange: { minValue: Math.max(0, minValue - padding), maxValue: maxValue + padding } };
        },
      };
      const series = kind === "bar"
        ? chart.addSeries(lwc.BarSeries, { ...shared, upColor: palette.up, downColor: palette.down, thinBars: style === "high-low" })
        : kind === "line"
          ? chart.addSeries(lwc.LineSeries, { ...shared, color: primaryLineColor, lineWidth: 2, lineType: style === "step-line" ? lwc.LineType.WithSteps : lwc.LineType.Simple, pointMarkersVisible: style === "line-markers", pointMarkersRadius: 3 })
          : kind === "area"
            ? chart.addSeries(lwc.AreaSeries, { ...shared, lineColor: primaryLineColor, topColor: `${primaryLineColor}47`, bottomColor: `${primaryLineColor}0a`, lineWidth: 2 })
            : kind === "baseline"
              ? chart.addSeries(lwc.BaselineSeries, { ...shared, baseValue: { type: "price", price: styleBaselinePrice(dataRef.current) }, topLineColor: MARKET_GREEN, topFillColor1: marketTint('green', .28), topFillColor2: marketTint('green', .04), bottomLineColor: MARKET_RED, bottomFillColor1: marketTint('red', .28), bottomFillColor2: marketTint('red', .04) })
              : kind === "histogram"
                ? chart.addSeries(lwc.HistogramSeries, { ...shared, color: "#2962FF" })
                : chart.addSeries(lwc.CandlestickSeries, {
                  ...shared,
                  upColor: style === "hollow-candles" ? marketTint('green', 0) : palette.up,
                  downColor: palette.down,
                  borderVisible: style === "hollow-candles",
                  borderUpColor: palette.up,
                  borderDownColor: palette.down,
                  wickUpColor: palette.up,
                  wickDownColor: palette.down,
                });
      chartApi.current = chart;
      candleSeries.current = series;
      if (style === "hlc-area") {
        hlcSeries.current = {
          high: chart.addSeries(lwc.LineSeries, { color: marketTint('green', .72), lineWidth: 1, priceLineVisible: false, lastValueVisible: false, crosshairMarkerVisible: false }),
          low: chart.addSeries(lwc.LineSeries, { color: marketTint('red', .72), lineWidth: 1, priceLineVisible: false, lastValueVisible: false, crosshairMarkerVisible: false }),
        };
      } else hlcSeries.current = null;
      if (isProfileStyle(style)) {
        const overlay = new ChartProfileOverlay();
        series.attachPrimitive(overlay);
        profileOverlay.current = overlay;
      } else profileOverlay.current = null;
      const avwapOverlay = new AnchoredVwapOverlay();
      series.attachPrimitive(avwapOverlay);
      avwapSeries.current = avwapOverlay;
      paintPriceSeries();
      setChartGeneration((value) => value + 1);

      const studyStorageKey = `papertrade-study-drawings:${instrument.instrumentKey}`;
      studyAimRef.current=null;studyGestureRef.current=null;
      const rememberStudyDrawings = (next: StudyDrawing[]) => {
        const stored = next.filter((item) => item.id !== "draft");
        studyDrawingsRef.current = stored;
        setStudyDrawings(next);
        try { window.localStorage.setItem(studyStorageKey, JSON.stringify(stored)); } catch { /* Keep the lines for this session. */ }
      };
      rememberStudyDrawingsRef.current = rememberStudyDrawings;
      try {
        const saved = JSON.parse(window.localStorage.getItem(studyStorageKey) ?? "[]") as StudyDrawing[];
        if (Array.isArray(saved)) rememberStudyDrawings(saved.filter((item) => item && item.a && item.b && item.studyId));
      } catch { rememberStudyDrawings([]); }
      const studyAt = (event: {clientX:number;clientY:number}) => {
        const bounds = host.getBoundingClientRect();
        const x = event.clientX - bounds.left;
        const y = event.clientY - bounds.top;
        if (x < 0 || x > chart.timeScale().width()) return null;
        const located = locateStudyPane(chart, studyRenderer.current?.bundles ?? [], y);
        const time = drawingTimeAtCoordinate(x);
        if (!located || time == null) return null;
        const bundle = studyRenderer.current?.bundles.find(item=>item.id===located.studyId);
        const paneSeries=studyPaneSeries(bundle);
        if (magnetArmed() && bundle && paneSeries) {
          const logical=chart.timeScale().coordinateToLogical(x);
          const point=logical===null?undefined:paneSeries.dataByIndex(Math.round(Number(logical)));
          if(point && 'value' in point && typeof point.value==='number' && Number.isFinite(point.value)) {
            let top=0;for(let i=0;i<bundle.pane;i++)top+=chart.panes()[i].getHeight();
            const sy=paneSeries.priceToCoordinate(point.value),sx=chart.timeScale().timeToCoordinate(point.time);
            if(sy!==null&&sx!==null)return {...located,time:Number(point.time),value:point.value,x:sx,y:top+sy};
          }
        }
        return { ...located, time: Number(time), x };
      };
      const finishStudyTool = (selectedId?: string) => {
        studyDraftRef.current = null;
        setDrafting(false);
        if (selectedId) {
          selectedStudyLineRef.current = selectedId;
          setSelectedStudyLine(selectedId);
          drawingManager.current?.deselectAll();
        }
        activeToolRef.current = "cursor";
        drawingManager.current?.setActiveTool("pointer-controlled");
        chart.applyOptions(chartInteractionOptions(true, preservePageScroll));
        host.classList.remove("is-drawing");
        setPlacementHint('');
        if(drawingCrosshairRef.current)drawingCrosshairRef.current.hidden=true;
        onDrawingCompleteRef.current?.();
      };
      const placeStudyPoint = (tool: string, hit: { studyId: string; value: number; time: number }) => {
        const single = tool === "horizontal-line" || tool === "horizontal-ray" || tool === "vertical-line";
        const point = { time: hit.time, value: hit.value };
        const draft = studyDraftRef.current;
        if (!draft || draft.tool !== tool || draft.studyId !== hit.studyId) {
          if (single) {
            const id = `study-${Date.now()}`;
            rememberStudyDrawings([...studyDrawingsRef.current, { id, studyId: hit.studyId, tool, a: point, b: point }]);
            finishStudyTool(id);
          } else {
            const created = { id: `study-${Date.now()}`, studyId: hit.studyId, tool, a: point, b: point };
            studyDraftRef.current = created;
            setStudyDrawings([...studyDrawingsRef.current, { ...created, id: "draft" }]);
            setDrafting(true);
            setPlacementHint('1/2 points · move crosshair, tap anywhere to confirm');
          }
          return;
        }
        rememberStudyDrawings([...studyDrawingsRef.current, { ...draft, b: point }]);
        finishStudyTool(draft.id);
      };
      const hitStudyDrawing = (x: number, y: number) => {
        const renderer = studyRenderer.current;
        if (!renderer) return null;
        let best: string | null = null;
        let score = 14;
        for (const line of studyDrawingsRef.current) {
          if (line.hidden) continue;
          const bundle = renderer.bundles.find((item) => item.id === line.studyId);
          const series = studyPaneSeries(bundle);
          if (!bundle || !series) continue;
          let top = 0;
          for (let pane = 0; pane < bundle.pane; pane += 1) top += chart.panes()[pane]?.getHeight() ?? 0;
          const ax = chart.timeScale().timeToCoordinate(line.a.time as UTCTimestamp);
          const bx = chart.timeScale().timeToCoordinate(line.b.time as UTCTimestamp);
          const ay = series.priceToCoordinate(line.a.value);
          const by = series.priceToCoordinate(line.b.value);
          if (ax == null || bx == null || ay == null || by == null) continue;
          const ends = studyLinePoints(line.tool, ax, ay + top, bx, by + top, chart.timeScale().width(), top, chart.panes()[bundle.pane]?.getHeight() ?? 0, line.presentation);
          const distance = ends ? pointToSegmentDistance({ x, y }, { x: ends.x1, y: ends.y1 }, { x: ends.x2, y: ends.y2 }) : Math.min(pointDistance({ x, y }, { x: ax, y: ay + top }), pointDistance({ x, y }, { x: bx, y: by + top }));
          if (distance < score) { score = distance; best = line.id; }
        }
        return best;
      };
      let rsiScalePurple = false;
      let rsiLastHidden = false;
      let followPane = -1;
      let crosshairOwner = -1;
      let cursorPoint: { x: number; y: number; pane: number } | null = null;
      let touchPointerStart: { id: number; x: number; y: number } | null = null;
      let cursorGesture: { id: number; x: number; y: number; origin: { x: number; y: number; pane: number }; moved: boolean; existing: boolean } | null = null;
      let keepCursorAfterTouch = false;
      let retainedTouchCursor: { x: number; y: number; pane: number } | null = null;
      let retainedCursorFrame: number | null = null;
      let touchMoveFrame = 0;
      let pendingFinger: { x: number; y: number } | null = null;
      let pinned = false;
      const useTouchGuide = (visible: boolean) => {
        if (touchGuideVisible.current === visible) return;
        touchGuideVisible.current = visible;
        chart.applyOptions({ crosshair: { vertLine: {
          visible: !visible && crosshairVisibleRef.current && !normalizeTool(activeToolRef.current),
          labelVisible: !visible,
        } } });
      };
      resetTouchCursor.current = () => {
        if (retainedCursorFrame !== null) cancelAnimationFrame(retainedCursorFrame);
        cancelAnimationFrame(touchMoveFrame);
        retainedCursorFrame = null; touchMoveFrame = 0; pendingFinger = null;
        pinned = false; cursorGesture = null; cursorPoint = null; retainedTouchCursor = null;
        keepCursorAfterTouch = false; touchPointerStart = null;
        useTouchGuide(false);
        setPriceCursor(null);
      };
      // Native tracking belongs to one pane. End that tracking on release,
      // then retain our cross-pane cursor through the public chart API.
      chart.applyOptions({ trackingMode: { exitMode: TrackingModeExitMode.OnTouchEnd } });
      const rsiCursorColor = (studyId: string | undefined) => {
        if (studyId !== "rsi") return undefined;
        const color = studyRenderer.current?.bundles.find((bundle) => bundle.id === "rsi")?.config.colors[0];
        const match = color?.match(/#[\da-f]{6}/i);
        return match ? match[0] : "#8054da";
      };
      const rsiBundle = () => studyRenderer.current?.bundles.find((bundle) => bundle.id === "rsi");
      const moveStudyReadout = (y: number, value: number, studyId: string) => {
        const text = formatStudyValue(value), color = rsiCursorColor(studyId);
        setStudyCursor(current => current && current.text === text && current.color === color && current.y === y ? current : { y, text, color });
      };
      const setRsiLastVisible = (visible: boolean) => {
        const bundle = rsiBundle();
        const line = studyPaneSeries(bundle);
        if (!bundle || !line || visible !== rsiLastHidden) return;
        rsiLastHidden = !visible;
        line.applyOptions({ lastValueVisible: visible && bundle.config.showValue !== false });
      };
      const paintRsiCrosshair = (studyId: string | undefined) => {
        const purple = studyId === "rsi";
        if (purple === rsiScalePurple) return;
        rsiScalePurple = purple;
        const label = purple ? (rsiCursorColor("rsi") ?? "#8054da") : (neon ? "#342353" : "#252b3d");
        chart.applyOptions({
          crosshair: {
            horzLine: {
              visible: crosshairVisibleRef.current && !normalizeTool(activeToolRef.current),
              labelVisible: purple,
              color: neon ? "#bf9aff" : "#8c96aa",
              labelBackgroundColor: label,
            },
          },
        });
      };
      const studyUnderCrosshair = (paneIndex: number | undefined, localY: number) => {
        if (paneIndex == null || paneIndex <= 0) return null;
        const bundle = studyRenderer.current?.bundles.find((item) => item.pane === paneIndex && studyPaneSeries(item));
        if (!bundle) return null;
        const value = studyPaneSeries(bundle)!.coordinateToPrice(localY);
        if (value == null || !Number.isFinite(value)) return null;
        let top = 0;
        const panes = chart.panes();
        for (let index = 0; index < paneIndex && index < panes.length; index += 1) top += panes[index]?.getHeight() ?? 0;
        return { studyId: bundle.id, value, y: top + localY };
      };
      const moveTrackedCursor = (point: { x: number; y: number; pane: number }, touch = false) => {
        const bundle = studyRenderer.current?.bundles.find(item => item.pane === point.pane && studyPaneSeries(item));
        const line = point.pane === 0 ? series : studyPaneSeries(bundle);
        const top = paneBoundsRef.current[point.pane]?.top ?? 0;
        const scale = chart.timeScale();
        const barTime = scale.coordinateToTime(point.x);
        const logical = scale.coordinateToLogical(point.x);
        // In the empty margin the horizontal price is still meaningful. Anchor the
        // price action to the nearest end of the series and omit its date label.
        const edge = logical !== null && logical < 0 ? dataRef.current[0] : dataRef.current.at(-1);
        const time = barTime ?? (touch && edge ? chartTimeFromEpoch(edge.time, timeframe) : null);
        const raw = line?.coordinateToPrice(point.y - top);
        if (!line || time === null || raw == null || !Number.isFinite(raw)) return;
        const rsi = rsiBundle(), datum = logical === null || barTime === null ? null : rsi?.series[0]?.dataByIndex(Math.round(logical), MismatchDirection.NearestLeft);
        const rsiValue = datum && 'value' in datum && typeof datum.value === 'number' ? datum.value : null;
        const value = bundle?.id === 'rsi' && rsiValue !== null ? rsiValue : raw;
        const free = touch && point.pane === 0 && crosshairVisibleRef.current && !normalizeTool(activeToolRef.current);
        useTouchGuide(free);
        chart.setCrosshairPosition(value, time, line);
        const vertical = chart.options().crosshair.vertLine;
        if (!normalizeTool(activeToolRef.current)) setPriceCursor(crosshairVisibleRef.current && point.pane === 0 ? {
          scope: `${instrument.instrumentKey}:${timeframe}`, anchor: { time, price: value }, y: point.y,
          width: chart.priceScale("right").width(), precision: externalFeed ? globalPriceFormatRef.current.precision : 2,
          guide: free ? { x: point.x, plotWidth: scale.width(), axisHeight: scale.height(), time: barTime, color: vertical.color,
            background: vertical.labelBackgroundColor, style: vertical.style === lwc.LineStyle.Solid ? "solid" : vertical.style === lwc.LineStyle.Dotted ? "dotted" : "dashed" } : undefined,
        } : null);
        cursorPoint = point;
        studyAimRef.current = bundle ? { studyId: bundle.id, time: Number(time), value, x: point.x, y: top + (line.priceToCoordinate(value) ?? point.y - top) } : null;
        if (point.pane === 0) lastCrosshairAnchorRef.current = { time, price: value };
        paintRsiCrosshair(bundle?.id);
        const rsiReadout = (point.pane === 0 || bundle?.id === 'rsi') && rsiValue !== null && !!rsi;
        setRsiLastVisible(!rsiReadout);
        if (rsiReadout && rsi) {
          const rsiTop = paneBoundsRef.current[rsi.pane]?.top ?? 0;
          const y = rsi.series[0]?.priceToCoordinate(rsiValue!);
          if (y != null) moveStudyReadout(rsiTop + y, rsiValue!, "rsi");
          else setStudyCursor(null);
        } else if (bundle) moveStudyReadout(point.y, value, bundle.id);
        else setStudyCursor(null);
        const stamp = typeof barTime === 'number' ? barTime - (usesIntradayAxisShift(timeframe) ? IST_OFFSET_SECONDS : 0) : null;
        setHoveredCandle(previous => previous?.scope === legendScope && previous.time === stamp ? previous : { scope: legendScope, time: stamp });
        if (replayRef.current.selecting && stamp !== null) replayRef.current.onPreview?.(stamp);
      };
      crosshairMove = (event) => {
        if (pinned || cursorGesture || (followPane >= 0 && event.paneIndex !== followPane)) return;
        if (crosshairVisibleRef.current && event.point && event.paneIndex === 0 && event.time !== undefined && !normalizeTool(activeToolRef.current)) {
          const price = series.coordinateToPrice(event.point.y);
          if (price !== null && Number.isFinite(price) && event.point.y >= 0 && event.point.y < chart.panes()[0].getHeight()) setPriceCursor({ scope: `${instrument.instrumentKey}:${timeframe}`, anchor: { time: event.time, price }, y: event.point.y, width: chart.priceScale('right').width(), precision: externalFeed ? globalPriceFormatRef.current.precision : 2 });
        } else setPriceCursor(null);
        if(studyGestureRef.current || (normalizeTool(activeToolRef.current)&&studyAimRef.current))return;
        if (!normalizeTool(activeToolRef.current)) {
          if (event.point && event.paneIndex !== undefined) {
            let top = 0;
            for (let i = 0; i < event.paneIndex; i += 1) top += chart.panes()[i]?.getHeight() ?? 0;
            cursorPoint = { x: event.point.x, y: top + event.point.y, pane: event.paneIndex };
            // A native long press starts tracking. Preserve the finger-to-cursor
            // offset so crossing a pane boundary never jumps under the finger.
            if (touchPointerStart && !pinching && event.sourceEvent && crosshairVisibleRef.current) {
              cursorGesture = { ...touchPointerStart, origin: { ...cursorPoint }, moved: false, existing: false };
              moveTrackedCursor(cursorPoint, true);
              return;
            }
          } else cursorPoint = null;
        }
        // Keep the visible crosshair when entering a drawing tool. Confirmation taps must never replace it.
        if (!normalizeTool(activeToolRef.current) && event.point && event.paneIndex === 0 && event.time !== undefined) {
          const price = series.coordinateToPrice(event.point.y);
          if (price !== null) lastCrosshairAnchorRef.current = { time: event.time, price };
        }
        if (event.point) {
          // Lightweight Charts reports the crosshair point inside the hovered pane, not from the top of the chart.
          const located = studyUnderCrosshair(event.paneIndex, event.point.y);
          const onRsi = located?.studyId === "rsi";
          if(!normalizeTool(activeToolRef.current)) {
            studyAimRef.current=located&&event.time!==undefined?{...located,time:Number(event.time),x:event.point.x}:null;
          }
          paintRsiCrosshair(located?.studyId);
          const rsiReadout=onRsi || (event.paneIndex===0&&!!rsiBundle());
          setRsiLastVisible(!rsiReadout);
          // Own the readout from the primary series datum; native pointer Y is
          // not the RSI dot value. Hide the competing native label in RSI.
          if (rsiReadout) {
            const line=rsiBundle()?.series[0], point=line&&event.seriesData.get(line);
            const value=point&&'value' in point&&typeof point.value==='number'?point.value:null;
            const y=value!==null&&line?line.priceToCoordinate(value):null;
            if(value!==null&&Number.isFinite(value)&&y!==null) {
              let top=0;for(let i=0;i<(rsiBundle()?.pane??0);i++)top+=chart.panes()[i]?.getHeight()??0;
              const globalY=top+y;
              setStudyCursor({y:globalY,text:formatStudyValue(value),color:rsiCursorColor('rsi')});
              if(onRsi&&studyAimRef.current&&magnetArmed())studyAimRef.current={...studyAimRef.current,value,y:globalY};
              if (!normalizeTool(activeToolRef.current)) snapStudyCrosshair(chart, line, event);
            } else setStudyCursor(null);
          } else {
            const text = located ? formatStudyValue(located.value) : "";
            const color = rsiCursorColor(located?.studyId);
            setStudyCursor((current) => located ? current && current.text === text && current.color === color && Math.abs(current.y - located.y) < 0.4 ? current : { y: located.y, text, color } : current ? null : current);
          }
        } else {
          paintRsiCrosshair(undefined);
          setRsiLastVisible(true);
          setStudyCursor((current) => current ? null : current);
        }
        // Series data works in price and indicator panes, and for touch crosshairs.
        // Never feed a hovered historical price back into execution or live quotes.
        const bar = event.point ? event.seriesData.get(series) : undefined;
        const stamp = bar && "time" in bar ? bar.time : event.time;
        const time = typeof stamp === "number"
          ? stamp - (usesIntradayAxisShift(timeframe) ? IST_OFFSET_SECONDS : 0)
          : null;
        setHoveredCandle((previous) => previous?.scope === legendScope && previous.time === time
          ? previous : { scope: legendScope, time });
        if (replayRef.current.selecting && time != null) replayRef.current.onPreview?.(time);
      };
      chart.subscribeCrosshairMove(crosshairMove);
      replayClick = (event) => {
        if (!replayRef.current.selecting || event.time === undefined) return;
        const time = timeToTimestamp(event.time) - (usesIntradayAxisShift(timeframe) ? IST_OFFSET_SECONDS : 0);
        replayRef.current.onSelect?.(time);
      };
      if (isReplay) chart.subscribeClick(replayClick);
      avwapClick = (event) => {
        if (!avwapEnabledRef.current || event.time === undefined) return;
        const time = timeToTimestamp(event.time) - (usesIntradayAxisShift(timeframe) ? IST_OFFSET_SECONDS : 0);
        setAvwapAnchor(time);
      };
      chart.subscribeClick(avwapClick);

      manager = new drawing.DrawingManager();
      manager.attach(chart, series, host);
      drawingManager.current = manager;
      manager.setActiveTool("pointer-controlled");
      const refreshProfiles = () => {
        for (const item of manager?.getAllDrawings() ?? []) if (item.type.endsWith("volume-profile")) item.updateOptions({});
      };
      profileClient = createProfileDataClient(instrument.instrumentKey, refreshProfiles);
      profileRefresh = setInterval(refreshProfiles, 60000);
      drawingRegistry.current = createChartDrawingRegistry(drawing,
        () => dataRef.current.map(c => ({ ...c, time: Number(chartTimeFromEpoch(Number(c.time), timeframe)) })),
        () => ({ width: chart.timeScale().width(), height: chart.panes()[0]?.getHeight() ?? host.clientHeight, dark: neon, formatPrice: (price: number) => series.priceFormatter().format(price) }),
        (from, to, mode, id) => {
          const shift = usesIntradayAxisShift(timeframe) ? IST_OFFSET_SECONDS : 0;
          const interval = LIVE_TIMEFRAME_SECONDS[timeframe] ?? ({ "1D":86400, "1W":604800, "1M":2678400, "1Y":31622400 }[timeframe] ?? 86400);
          const period = profilePeriod(from-shift, to-shift, mode, dataRef.current.map(c => Number(c.time)), interval, timeframe);
          if (isReplay || externalFeed) return { candles: dataRef.current.filter(c => Number(c.time)>=period.from && Number(c.time)<=period.to).map(c=>({...c,time:Number(c.time)})), label: `${timeframe} ${referenceFeed?'reference':externalFeed?'Delta':'replay'} volume · estimated distribution` };
          // Profiles are independent of the quote feed: no profile candle can change a fill price.
          return profileClient!.read(period.from, Math.min(period.to, Math.floor(Date.now()/60000)*60), id);
        }, {timeframe,calendarOffset:externalFeed?0:IST_OFFSET_SECONDS});
      const drawingScope = drawingStorageKey(instrument);
      const stored = isReplay ? (replayDrawingsRef.current?.scope === drawingScope ? replayDrawingsRef.current.snapshot : []) : readStoredDrawings(drawingScope, legacyDrawingStorageKey(instrument, timeframe));
      storageKeyRef.current = drawingScope;
      storedDrawingsRef.current = stored;
      if (!isReplay) window.localStorage.setItem(storageKeyRef.current, JSON.stringify(stored));
      restoreDrawings(stored, false);
      // Record the source axis for legacy drawings before another timeframe
      // is opened. Only metadata changes; the original anchor dates stay intact.
      const restored = manager.exportDrawings();
      storedDrawingsRef.current = restored;
      if (!isReplay) window.localStorage.setItem(storageKeyRef.current, JSON.stringify(restored));
      historyRef.current = [restored];
      redoRef.current = [];

      manager.on("drawing:updated", () => persistDrawings(true));
      manager.on("drawing:removed", () => persistDrawings(true));
      manager.on("drawing:cleared", () => persistDrawings(true));
      const syncSelectedDrawing = () => {
        setSelectedDrawingId(manager?.getSelectedDrawing()?.id ?? null);
        setObjectsRevision(value=>value+1);
        scheduleOverlayRefresh();
      };
      manager.on("drawing:selected", syncSelectedDrawing);
      manager.on("drawing:deselected", syncSelectedDrawing);
      manager.on("drawing:removed", syncSelectedDrawing);
      manager.on("drawing:cleared", syncSelectedDrawing);

      const pointers = new Set<number>();
      let studyEdit: { pointerId:number; original:StudyDrawing; start:{x:number;y:number;value:number}; clientX:number;clientY:number;moved:boolean; anchor:'a'|'b'|null } | null = null;
      let pinching = false;
      const aim = (event: PointerEvent) => {
        const gesture = drawingGestureRef.current;
        const origin = gesture?.origin;
        // Before the first point is confirmed, the same remote crosshair can
        // move from price into an indicator pane without changing tools.
        const tool = normalizeTool(activeToolRef.current);
        if (origin && gesture && tool && STUDY_LINE_TOOLS.has(tool) && !draftRef.current) {
          const bounds = host.getBoundingClientRect();
          const hit = studyAt({clientX:bounds.left+origin.x+event.clientX-gesture.x,clientY:bounds.top+origin.y+event.clientY-gesture.y});
          if (hit) {
            studyAimRef.current = hit;
            studyGestureRef.current = {pointerId:event.pointerId,x:event.clientX,y:event.clientY,origin:hit,moved:true};
            drawingGestureRef.current = null;
            paintRsiCrosshair(hit.studyId);
            const line = studyRenderer.current?.bundles.find(item=>item.id===hit.studyId)?.series[0];
            if(line)chart.setCrosshairPosition(hit.value,hit.time as UTCTimestamp,line);
            refreshDrawingCrosshair();
            setStudyCursor({y:hit.y,text:formatStudyValue(hit.value),color:rsiCursorColor(hit.studyId)});
            return;
          }
        }
        // Remote drags act like a trackpad, preserving the aim-to-finger offset.
        const x = origin && gesture ? Math.max(0, Math.min(chart.timeScale().width(), origin.x + event.clientX - gesture.x)) : null;
        const y = origin && gesture ? Math.max(0, Math.min(chart.panes()[0].getHeight(), origin.y + event.clientY - gesture.y)) : null;
        const time = x === null ? null : drawingTimeAtCoordinate(x);
        const price = y === null ? null : series.coordinateToPrice(y);
        const anchor = time !== null && price !== null ? snapAnchor(time, price) : pointerAnchor(event, true);
        if (!anchor) return;
        drawingAimRef.current = anchor;
        lastCrosshairAnchorRef.current = anchor;
        chart.setCrosshairPosition(anchor.price, anchor.time, series);
        refreshDrawingCrosshair();
        updateDraftPreview(anchor);
      };
      const commitOrEdit = (event: PointerEvent, aimedAnchor?: Anchor) => {
        const currentManager = drawingManager.current;
        const registry = drawingRegistry.current;
        const chartInstance = chartApi.current;
        if (!currentManager || !registry || !chartInstance) return;
        const selectedTool = normalizeTool(activeToolRef.current);
        const point = { x: event.clientX - host.getBoundingClientRect().left, y: event.clientY - host.getBoundingClientRect().top };

        if (!selectedTool) {
          tapGestureRef.current = { pointerId: event.pointerId, x: event.clientX, y: event.clientY, moved: false };
          const selectedId = currentManager.getSelectedDrawing()?.id;
          const drawings = [...currentManager.getAllDrawings()].reverse().sort((a,b)=>Number(b.id===selectedId)-Number(a.id===selectedId));
          const hit = drawings.find((drawingItem) => {
            if (!drawingItem.options.visible) return false;
            const viewport = drawingItem.getViewport();
            if (!viewport) return false;
            const controls = drawingItem.getControlPoints(viewport);
            if (drawingItem.id === selectedId && controls.some((control) => pointDistance(point, control) <= 22)) return true;
            return [[0,0],[-8,0],[8,0],[0,-8],[0,8]].some(([dx,dy]) => drawingItem.testHit({x:point.x+dx,y:point.y+dy}, viewport));
          }) ?? null;
          if (!hit) {
            currentManager.deselectAll();
            selectedStudyLineRef.current = null;
            setSelectedStudyLine(null);
            return;
          }
          tapGestureRef.current = null;
          currentManager.selectDrawing(hit.id);
          selectedStudyLineRef.current = null;
          setSelectedStudyLine(null);
          if (hit.options.locked || lockedRef.current) return;
          const start = pointerAnchor(event, false);
          if (!start) return;
          editRef.current = {
            drawing: hit,
            pointerId: event.pointerId,
            startX: event.clientX,
            startY: event.clientY,
            moved: false,
            originalPixels: hit.anchors.map((anchor) => drawingX(anchor.time, hit)),
            anchorIndex: (() => {
              const viewport = hit.getViewport();
              if (!viewport) return null;
              return hit.id !== selectedId ? null : positionLineIndex(hit as unknown as Parameters<typeof positionLineIndex>[0], point) ?? hit.getControlPoints(viewport).find((control) => pointDistance(point, control) <= 22)?.index ?? null;
            })(),
            start,
            originalTimeOffset: (hit.options as DrawingPresentation).anchorTimeOffset ?? (usesIntradayAxisShift(timeframe) ? IST_OFFSET_SECONDS : 0),
            originalAnchors: hit.anchors.map((anchor) => ({ ...anchor })),
          };
          chartInstance.applyOptions({ handleScroll: false, handleScale: false });
          host.setPointerCapture?.(event.pointerId);
          event.preventDefault();
          event.stopPropagation();
          return;
        }

        const anchor = aimedAnchor ?? pointerAnchor(event, true);
        if (!anchor) return;
        event.preventDefault();
        event.stopPropagation();
        const continuous = CONTINUOUS_TOOLS.has(selectedTool);
        let draft = draftRef.current;
        if (!draft || draft.toolType !== selectedTool) {
          const definition = registry.get(selectedTool);
          const requiredAnchors = definition?.requiredAnchors ?? 2;
          const previewAnchors = Array.from({ length: Math.max(1, requiredAnchors) }, () => ({ ...anchor }));
          const created = registry.createDrawing(
            selectedTool,
            `${selectedTool}-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
            previewAnchors,
            toolStyle(selectedTool),
            { ...toolOptions(selectedTool), visible: !hiddenRef.current, locked: false },
          );
          if (!created) return;
          draft = { toolType: selectedTool, requiredAnchors, confirmed: [anchor], drawing: created, continuous, pointerId: continuous ? event.pointerId : null };
          draftRef.current = draft;
          currentManager.addDrawing(created);
          created.setState("editing");
          if (continuous) host.setPointerCapture?.(event.pointerId);
          if (requiredAnchors === 1) finishDraft();
          else setDrafting(true);
        } else if (!continuous) {
          draft.confirmed.push(anchor);
          updateDraftPreview(anchor);
          if (draft.confirmed.length >= draft.requiredAnchors) finishDraft();
        }
        if (draftRef.current) {
          const placed = draftRef.current.confirmed.length;
          setPlacementHint(`${placed}/${draftRef.current.requiredAnchors} points · move crosshair, tap anywhere to confirm`);
        }
      };

      confirmDrawingPointRef.current = () => {
        const tool=normalizeTool(activeToolRef.current);
        if(tool&&studyAimRef.current&&STUDY_LINE_TOOLS.has(tool)){placeStudyPoint(tool,studyAimRef.current);return;}
        if (drawingAimRef.current && normalizeTool(activeToolRef.current)) commitOrEdit(new PointerEvent("pointerup"), drawingAimRef.current);
      };
      // Lightweight Charts owns separator drags, including when a crosshair or drawing tool is active.
      const onPaneDivider = (event: Event) => event.target instanceof HTMLElement && event.target.style.cursor === "row-resize";
      const paintTouchMove = () => {
        touchMoveFrame = 0;
        const finger = pendingFinger, gesture = cursorGesture;
        pendingFinger = null;
        if (!finger || !gesture || pinching) return;
        const bounds = paneBoundsRef.current;
        const bottom = bounds.at(-1)?.bottom ?? chart.paneSize(0).height;
        const x = Math.max(0, Math.min(chart.timeScale().width() - 1, gesture.origin.x + finger.x - gesture.x));
        const y = Math.max(0, Math.min(bottom - 1, gesture.origin.y + finger.y - gesture.y));
        const pane = bounds.findIndex(rect => rect && y < rect.bottom);
        followPane = Math.max(0, pane);
        moveTrackedCursor({ x, y, pane: followPane }, true);
      };
      const onPointerDown = (event: PointerEvent) => {
        if (event.button !== 0 || onPaneDivider(event)) return;
        if (hiddenRef.current && normalizeTool(activeToolRef.current)) return;
        pointers.add(event.pointerId);
        if (pointers.size > 1) {
          chart.clearCrosshairPosition();
          setSelectedStudy(null);lastStudyTap.current=null;
          viewportInteractedRef.current = true;
          pinching = true;
          drawingGestureRef.current = null;
          studyGestureRef.current = null;
          if (studyEdit) {
            const original = studyEdit.original;
            rememberStudyDrawings(studyDrawingsRef.current.map(item => item.id === original.id ? original : item));
            studyEdit = null;
          }
          if (editRef.current) { editRef.current.drawing.setAnchors(editRef.current.originalAnchors); editRef.current.drawing.updateOptions({anchorTimeOffset:editRef.current.originalTimeOffset} as Partial<DrawingOptions>); editRef.current = null; }
          chart.applyOptions(chartInteractionOptions(true, preservePageScroll));
          return;
        }
        const tool = normalizeTool(activeToolRef.current);
        // A mouse places points at the pointer; only touch uses remote aim/confirm.
        if (event.pointerType === "mouse" && tool && !CONTINUOUS_TOOLS.has(tool)) {
          const hit = studyAt(event);
          if (STUDY_LINE_TOOLS.has(tool) && hit) placeStudyPoint(tool, hit);
          else { studyAimRef.current = null; commitOrEdit(event, pointerAnchor(event, true) ?? undefined); }
          event.preventDefault(); event.stopPropagation();
          return;
        }
        if (!tool && event.pointerType === "touch") {
          if (retainedCursorFrame !== null) { cancelAnimationFrame(retainedCursorFrame); retainedCursorFrame = null; }
          const box = host.getBoundingClientRect();
          const inPlot = event.clientX - box.left < chart.timeScale().width() && event.clientY - box.top < box.height - chart.timeScale().height();
          if (!inPlot && pinned) chart.clearCrosshairPosition();
          touchPointerStart = inPlot ? { id: event.pointerId, x: event.clientX, y: event.clientY } : null;
          keepCursorAfterTouch = false;
          cursorGesture = pinned && cursorPoint && touchPointerStart ? { ...touchPointerStart, origin: { ...cursorPoint }, moved: false, existing: true } : null;
        }
        const study = studyAt(event);
        if (tool && STUDY_LINE_TOOLS.has(tool) && (studyAimRef.current||study)) {
          const aim=studyAimRef.current??study!;
          studyAimRef.current=aim;
          studyGestureRef.current={pointerId:event.pointerId,x:event.clientX,y:event.clientY,origin:{...aim},moved:false};
          host.setPointerCapture?.(event.pointerId);
          refreshDrawingCrosshair();
          event.preventDefault();
          event.stopPropagation();
          return;
        }
        if (!tool && study && !hiddenRef.current) {
          const hit = hitStudyDrawing(study.x, study.y);
          const wasSelected = selectedStudyLineRef.current === hit;
          selectedStudyLineRef.current = hit;
          setSelectedStudyLine(hit);
          if (hit) {
            drawingManager.current?.deselectAll();
            if(!lockedRef.current && !studyDrawingsRef.current.find(item=>item.id===hit)?.locked) {
              const line=studyDrawingsRef.current.find(item=>item.id===hit)!;
              const bundle=studyRenderer.current?.bundles.find(item=>item.id===line.studyId);
              let top=0;for(let i=0;i<(bundle?.pane??0);i++)top+=chart.panes()[i].getHeight();
              const distance=(key:'a'|'b')=>{const x=chart.timeScale().timeToCoordinate(line[key].time as UTCTimestamp),y=studyPaneSeries(bundle)?.priceToCoordinate(line[key].value);return x==null||y==null?Infinity:Math.hypot(x-study.x,top+y-study.y);};
              studyEdit={pointerId:event.pointerId,original:line,start:{x:study.x,y:study.y,value:study.value},clientX:event.clientX,clientY:event.clientY,moved:false,anchor:wasSelected?(distance('a')<22?'a':distance('b')<22?'b':null):null};
              chart.applyOptions(chartInteractionOptions(false,preservePageScroll));host.setPointerCapture?.(event.pointerId);
            }
            event.preventDefault();
            event.stopPropagation();
            return;
          }
        }
        if (!tool || CONTINUOUS_TOOLS.has(tool)) { commitOrEdit(event); return; }
        // Snapshot the existing crosshair BEFORE touching the screen. A tap is confirmation only.
        const anchor = drawingAimRef.current ? { ...drawingAimRef.current } : null;
        const logical = anchor ? drawingLogicalAtTime(Number(anchor.time), dataRef.current.map(c => Number(chartTimeFromEpoch(Number(c.time), timeframe)))) : null;
        const aimX = anchor ? chart.timeScale().timeToCoordinate(anchor.time) ?? (logical === null ? null : chart.timeScale().logicalToCoordinate(logical as Logical)) : null;
        const aimY = anchor ? series.priceToCoordinate(anchor.price) : null;
        drawingGestureRef.current = { pointerId: event.pointerId, x: event.clientX, y: event.clientY, moved: false, anchor, origin: aimX === null || aimY === null ? null : { x: aimX, y: aimY } };
        host.setPointerCapture?.(event.pointerId);
        event.preventDefault(); event.stopPropagation();
      };

      const onPointerMove = (event: PointerEvent) => {
        if (onPaneDivider(event) && !pointers.has(event.pointerId)) return;
        if (event.pointerType === "mouse" && pinned) resetTouchCursor.current?.();
        if (pointers.has(event.pointerId) && !cursorGesture) scheduleOverlayRefresh();
        if (pinching) return;
        if(studyEdit?.pointerId===event.pointerId) {
          const hit=studyAt(event),edit=studyEdit;
          if(!edit.moved&&Math.hypot(event.clientX-edit.clientX,event.clientY-edit.clientY)<5){event.preventDefault();event.stopPropagation();return;}
          edit.moved=true;drawingTapRef.current=null;
          if(hit&&hit.studyId===edit.original.studyId) {
            const move=(key:'a'|'b')=>{
              const old=edit.original[key];
              if(edit.anchor)return key===edit.anchor?{time:hit.time,value:hit.value}:old;
              const x=chart.timeScale().timeToCoordinate(old.time as UTCTimestamp);
              return {time:x===null?old.time:Number(drawingTimeAtCoordinate(x+hit.x-edit.start.x)??old.time),value:old.value+hit.value-edit.start.value};
            };
            const updated={...edit.original,a:move('a'),b:move('b')};
            studyDrawingsRef.current=studyDrawingsRef.current.map(item=>item.id===updated.id?updated:item);
            setStudyDrawings([...studyDrawingsRef.current]);
          }
          event.preventDefault();event.stopPropagation();return;
        }
        const studyGesture=studyGestureRef.current;
        if(studyGesture?.pointerId===event.pointerId) {
          if(Math.hypot(event.clientX-studyGesture.x,event.clientY-studyGesture.y)>6)studyGesture.moved=true;
          if(studyGesture.moved) {
            const bounds=host.getBoundingClientRect();
            const hit=studyAt({clientX:bounds.left+studyGesture.origin.x+event.clientX-studyGesture.x,clientY:bounds.top+studyGesture.origin.y+event.clientY-studyGesture.y});
            const draft=studyDraftRef.current;
            if(!hit && !draft) {
              const x=Math.max(0,Math.min(chart.timeScale().width(),studyGesture.origin.x+event.clientX-studyGesture.x));
              const y=studyGesture.origin.y+event.clientY-studyGesture.y;
              const time=drawingTimeAtCoordinate(x),price=series.coordinateToPrice(y);
              if(y>=0 && y<chart.panes()[0].getHeight() && time!==null && price!==null) {
                const anchor=snapAnchor(time,price);
                studyAimRef.current=null;studyGestureRef.current=null;
                drawingGestureRef.current={pointerId:event.pointerId,x:event.clientX,y:event.clientY,moved:true,anchor,origin:{x,y}};
                drawingAimRef.current=anchor;lastCrosshairAnchorRef.current=anchor;
                paintRsiCrosshair(undefined);setStudyCursor(null);setRsiLastVisible(true);
                chart.setCrosshairPosition(anchor.price,anchor.time,series);refreshDrawingCrosshair();
              }
            }
            if(hit&&(!draft || hit.studyId===draft.studyId)) {
              studyAimRef.current=hit;
              const bundle=studyRenderer.current?.bundles.find(item=>item.id===hit.studyId);
              const paneSeries=studyPaneSeries(bundle);if(paneSeries)chart.setCrosshairPosition(hit.value,hit.time as UTCTimestamp,paneSeries);
              refreshDrawingCrosshair();
              setStudyCursor({y:hit.y,text:formatStudyValue(hit.value),color:rsiCursorColor(hit.studyId)});
              if(draft)setStudyDrawings([...studyDrawingsRef.current,{...draft,id:'draft',b:{time:hit.time,value:hit.value}}]);
            }
          }
          event.preventDefault();event.stopPropagation();return;
        }
        const gesture = drawingGestureRef.current;
        if (gesture?.pointerId === event.pointerId && Math.hypot(event.clientX-gesture.x,event.clientY-gesture.y)>6) gesture.moved = true;
        const tap = tapGestureRef.current;
        if (tap?.pointerId === event.pointerId && Math.hypot(event.clientX - tap.x, event.clientY - tap.y) > 8) {
          tap.moved = true;
          setSelectedStudy(null);lastStudyTap.current=null;
          if (!cursorGesture) viewportInteractedRef.current = true;
        }
        const draftStudy = studyDraftRef.current;
        if (draftStudy && !STUDY_LINE_TOOLS.has(normalizeTool(activeToolRef.current)??'')) {
          const hit = studyAt(event);
          if (hit && hit.studyId === draftStudy.studyId) {
            const next = { ...draftStudy, b: { time: hit.time, value: hit.value } };
            studyDraftRef.current = next;
            setStudyDrawings([...studyDrawingsRef.current, { ...next, id: "draft" }]);
            setStudyCursor({ y: hit.y, text: formatStudyValue(hit.value), color: rsiCursorColor(hit.studyId) });
          }
          event.preventDefault();
          event.stopPropagation();
          return;
        }
        const edit = editRef.current;
        if (edit && edit.pointerId === event.pointerId) {
          if (!edit.moved && Math.hypot(event.clientX-edit.startX,event.clientY-edit.startY) < 5) { event.preventDefault(); event.stopPropagation(); return; }
          const axisOffset = usesIntradayAxisShift(timeframe) ? IST_OFFSET_SECONDS : 0;
          const editAnchors = edit.originalAnchors.map(anchor=>({...anchor,time:(Number(anchor.time)-edit.originalTimeOffset+axisOffset) as Time}));
          if (!edit.moved) { edit.drawing.setAnchors(editAnchors); edit.drawing.updateOptions({anchorTimeOffset:axisOffset} as Partial<DrawingOptions>); }
          edit.moved = true;
          drawingTapRef.current = null;
          const current = pointerAnchor(event, false);
          if (!current) return;
          const positionTool = edit.drawing.type === "long-position" || edit.drawing.type === "short-position";
          if (positionTool) {
            const centerX = edit.originalPixels[0];
            const nextCenter = centerX === null ? current.time : drawingTimeAtCoordinate(centerX + event.clientX - edit.startX) ?? editAnchors[0].time;
            const timeDelta = Number(nextCenter) - Number(editAnchors[0].time);
            const priceDelta = current.price - edit.start.price;
            const grabbed = edit.anchorIndex;
            edit.drawing.setAnchors(editAnchors.map((anchor, index) => ({
              time: (Number(anchor.time) + timeDelta) as Time,
              price: anchor.price + (grabbed === null || grabbed === 0 || index === grabbed ? priceDelta : 0),
            })));
          } else if (edit.anchorIndex !== null) {
            const original = editAnchors[edit.anchorIndex];
            const originalX = edit.originalPixels[edit.anchorIndex];
            const next = { time: originalX === null ? original.time : drawingTimeAtCoordinate(originalX + event.clientX - edit.startX) ?? original.time, price: original.price + current.price - edit.start.price };
            edit.drawing.updateAnchor(edit.anchorIndex, snapAnchor(next.time, next.price));
          } else {
            const priceDelta = current.price - edit.start.price;
            const dx = event.clientX - edit.startX;
            edit.drawing.setAnchors(editAnchors.map((anchor,index) => ({
              time: edit.originalPixels[index] !== null ? drawingTimeAtCoordinate(edit.originalPixels[index]! + dx) ?? anchor.time : anchor.time,
              price: anchor.price + priceDelta,
            })));
          }
          event.preventDefault();
          event.stopPropagation();
          return;
        }
        const tool = normalizeTool(activeToolRef.current);
        if (!tool && !studyEdit && cursorGesture?.id === event.pointerId) {
          const samples = event.getCoalescedEvents?.();
          const last = samples?.at(-1) ?? event;
          if (Math.hypot(last.clientX - cursorGesture.x, last.clientY - cursorGesture.y) > 3) cursorGesture.moved = true;
          pendingFinger = { x: last.clientX, y: last.clientY };
          if (!touchMoveFrame) touchMoveFrame = requestAnimationFrame(paintTouchMove);
          event.stopPropagation();
          return;
        }
        if (!tool && !studyEdit && pointers.has(event.pointerId) && event.pointerType !== "touch") {
          const bounds = host.getBoundingClientRect();
          const x = event.clientX - bounds.left, y = event.clientY - bounds.top;
          const hit = x >= 0 && x < chart.timeScale().width() ? paneBoundsRef.current.findIndex(rect => rect && y >= rect.top && y < rect.bottom) : -1;
          followPane = hit;
          if (crosshairOwner < 0) crosshairOwner = hit;
          if (hit >= 0) moveTrackedCursor({ x, y, pane: hit });
          if (hit > 0 || (hit >= 0 && hit !== crosshairOwner)) event.stopPropagation();
        }
        if (tool && !CONTINUOUS_TOOLS.has(tool)) {
          if (event.pointerType === "mouse") {
            const hit = studyAt(event);
            if (STUDY_LINE_TOOLS.has(tool) && hit) {
              studyAimRef.current = hit;
              const line = studyRenderer.current?.bundles.find(item => item.id === hit.studyId)?.series[0];
              if (line) chart.setCrosshairPosition(hit.value, hit.time as UTCTimestamp, line);
              refreshDrawingCrosshair();
              setStudyCursor({ y: hit.y, text: formatStudyValue(hit.value), color: rsiCursorColor(hit.studyId) });
            } else { studyAimRef.current = null; aim(event); }
          } else if (gesture?.pointerId === event.pointerId && gesture.moved) aim(event);
          event.preventDefault(); event.stopPropagation(); return;
        }
        const draft = draftRef.current;
        if (!draft) return;
        const anchor = pointerAnchor(event, true);
        if (!anchor) return;
        if (draft.continuous && draft.pointerId === event.pointerId) {
          const previous = draft.confirmed.at(-1);
          if (!previous || previous.time !== anchor.time || Math.abs(previous.price - anchor.price) > 0.0001) {
            draft.confirmed.push(anchor);
            draft.drawing.setAnchors([...draft.confirmed]);
          }
        } else {
          updateDraftPreview(anchor);
        }
        event.preventDefault();
        event.stopPropagation();
      };

      const onPointerUp = (event: PointerEvent) => {
        if (onPaneDivider(event) && !pointers.has(event.pointerId)) return;
        scheduleOverlayRefresh();
        if (cursorGesture?.id === event.pointerId) {
          cancelAnimationFrame(touchMoveFrame);
          if (event.type === "pointerup" && cursorGesture.moved) pendingFinger = { x: event.clientX, y: event.clientY };
          if (event.type === "pointerup") paintTouchMove();
          if (tapGestureRef.current) tapGestureRef.current.moved = true;
          keepCursorAfterTouch = (cursorGesture.moved || !cursorGesture.existing) && event.type !== "pointercancel";
          pinned = keepCursorAfterTouch;
          retainedTouchCursor = keepCursorAfterTouch && cursorPoint ? { ...cursorPoint } : null;
          if (!keepCursorAfterTouch) {
            chart.clearCrosshairPosition(); setPriceCursor(null); cursorPoint = null; studyAimRef.current = null;
            paintRsiCrosshair(undefined); setStudyCursor(null); setRsiLastVisible(true);
          }
          cursorGesture = null;
        }
        if (touchPointerStart?.id === event.pointerId) touchPointerStart = null;
        pointers.delete(event.pointerId);
        if (!pointers.size) { followPane = -1; crosshairOwner = -1; }
        if(studyEdit?.pointerId===event.pointerId) {
          const edit=studyEdit;studyEdit=null;
          const next=event.type==='pointercancel'?studyDrawingsRef.current.map(item=>item.id===edit.original.id?edit.original:item):studyDrawingsRef.current;
          if(edit.moved||event.type==='pointercancel')rememberStudyDrawings(next);
          else {const previous=drawingTapRef.current,now=performance.now();if(previous?.id===edit.original.id&&now-previous.time<400){openDrawingSettings(edit.original.id,true);drawingTapRef.current=null;}else drawingTapRef.current={id:edit.original.id,time:now};}
          chart.applyOptions(chartInteractionOptions(true,preservePageScroll));
          if(host.hasPointerCapture(event.pointerId))host.releasePointerCapture(event.pointerId);
          event.preventDefault();event.stopPropagation();return;
        }
        const studyGesture=studyGestureRef.current;
        if(studyGesture?.pointerId===event.pointerId) {
          studyGestureRef.current=null;
          const tool=normalizeTool(activeToolRef.current);
          if(event.type!=='pointercancel'&&!studyGesture.moved&&tool)placeStudyPoint(tool,studyGesture.origin);
          if(event.type==='pointercancel'&&studyDraftRef.current)cancelInProgressRef.current();
          if(host.hasPointerCapture(event.pointerId))host.releasePointerCapture(event.pointerId);
          event.preventDefault();event.stopPropagation();return;
        }
        if (pinching) {
          if (!pointers.size) { pinching = false; chart.applyOptions(chartInteractionOptions(activeToolRef.current === "cursor", preservePageScroll)); }
          return;
        }
        const gesture = drawingGestureRef.current;
        drawingGestureRef.current = null;
        if (event.type === "pointercancel") {
          lastStudyTap.current=null;
          if (draftRef.current) cancelDraft();
          if (editRef.current) { editRef.current.drawing.setAnchors(editRef.current.originalAnchors); editRef.current.drawing.updateOptions({anchorTimeOffset:editRef.current.originalTimeOffset} as Partial<DrawingOptions>); editRef.current = null; }
          chart.applyOptions(chartInteractionOptions(activeToolRef.current === "cursor", preservePageScroll));
          return;
        }
        if (gesture?.pointerId === event.pointerId) {
          if (!gesture.moved && gesture.anchor) commitOrEdit(event, gesture.anchor);
          if (host.hasPointerCapture(event.pointerId)) host.releasePointerCapture(event.pointerId);
          event.preventDefault();
          event.stopPropagation();
          return;
        }
        const tap = tapGestureRef.current;
        tapGestureRef.current = null;
        if (event.type === "pointerup" && tap?.pointerId === event.pointerId && !tap.moved && !editRef.current && !draftRef.current) {
          const inPlot=chart.panes().some(p=>{const r=p.getHTMLElement()?.getBoundingClientRect();return r&&event.clientX>=r.left&&event.clientX<=r.left+chart.timeScale().width()&&event.clientY>=r.top&&event.clientY<r.bottom;});
          if(inPlot&&!replayRef.current.selecting&&!riskDragRef.current&&!normalizeTool(activeToolRef.current)){
            const previous=lastStudyTap.current,now=performance.now();
            const doubleTap=previous&&now-previous.time<400&&Math.hypot(event.clientX-previous.x,event.clientY-previous.y)<24;
            if(doubleTap){
              const line = hitTestLine(event.clientX, event.clientY, event.pointerType === "touch" ? 14 : 10);
              lastStudyTap.current=null;setSelectedStudy(null);
              if (line) setEditingLine(line);
              else restoreHiddenStudies(indicatorsRef.current);
            }else{
              lastStudyTap.current={time:now,x:event.clientX,y:event.clientY};
              const study=studyRenderer.current?.hitTest(event.clientX,event.clientY,event.pointerType==='touch'?12:8);
              if(study)activateStudyRef.current(study,event.clientX,event.clientY);
              else {setSelectedStudy(null);onChartTapRef.current?.();}
            }
          }else lastStudyTap.current=null;
        }
        if (editRef.current) {
          const edit = editRef.current;
          editRef.current.drawing.setState("selected");
          editRef.current = null;
          chart.applyOptions(chartInteractionOptions(true, preservePageScroll));
          if (edit.moved) persistDrawings(true);
          else {
            const previous = drawingTapRef.current, now = performance.now();
            if (previous?.id === edit.drawing.id && now-previous.time < 400) { openDrawingSettings(edit.drawing.id, false); drawingTapRef.current = null; }
            else drawingTapRef.current = { id: edit.drawing.id, time: now };
          }
          host.releasePointerCapture?.(event.pointerId);
          event.preventDefault();
          return;
        }
        const draft = draftRef.current;
        if (draft?.continuous && draft.pointerId === event.pointerId) {
          if (draft.confirmed.length < 2) draft.confirmed.push({ ...draft.confirmed[0] });
          finishDraft();
          host.releasePointerCapture?.(event.pointerId);
          event.preventDefault();
        }
      };

      const onKeyDown = (event: KeyboardEvent) => {
        const target = event.target as HTMLElement | null;
        if (target?.closest("input, textarea, select, [contenteditable=true]")) return;
        // A replay or coach overlay must never edit drawings on the live chart behind it.
        if (!isReplay && document.querySelector(".bar-replay")) return;
        if (event.key === "Escape") {
          if (draftRef.current || studyDraftRef.current) cancelInProgressRef.current();
          else {
            drawingManager.current?.deselectAll();
            selectedStudyLineRef.current = null;
            setSelectedStudyLine(null);
          }
        }
        if ((event.key === "Delete" || event.key === "Backspace") && !draftRef.current) {
          if (selectedStudyLineRef.current && !lockedRef.current && !studyDrawingsRef.current.find(line=>line.id===selectedStudyLineRef.current)?.locked) {
            rememberStudyDrawings(studyDrawingsRef.current.filter((item) => item.id !== selectedStudyLineRef.current));
            selectedStudyLineRef.current = null;
            setSelectedStudyLine(null);
            event.preventDefault();
            return;
          }
          const selected = drawingManager.current?.getSelectedDrawing();
          if (selected && !selected.options.locked && !lockedRef.current) {
            drawingManager.current?.removeDrawing(selected.id);
            persistDrawings(true);
            event.preventDefault();
          }
        }
      };

      host.addEventListener("pointerdown", onPointerDown, true);
      host.addEventListener("pointermove", onPointerMove, true);
      host.addEventListener("pointerup", onPointerUp, true);
      host.addEventListener("pointercancel", onPointerUp, true);
      // Stop browser page magnification inside the canvas; the chart still receives the pinch.
      const containChartTouch = (event: TouchEvent) => {
        if (onPaneDivider(event)) return;
        if (event.type === "touchmove" && cursorGesture && !pinching) {
          // The old pane's native touch handler otherwise repaints its cursor
          // after our pointer handler has already moved it to the new pane.
          event.preventDefault(); event.stopPropagation(); return;
        }
        if (event.touches.length > 1 || normalizeTool(activeToolRef.current) || editRef.current) event.preventDefault();
        const tool = normalizeTool(activeToolRef.current);
        if (event.touches.length === 1 && tool && !CONTINUOUS_TOOLS.has(tool) && !pinching) event.stopPropagation();
      };
      const finishCursorTouch = (event: TouchEvent) => {
        const retained = keepCursorAfterTouch && event.type === "touchend" ? retainedTouchCursor : null;
        retainedTouchCursor = null;
        keepCursorAfterTouch = false;
        if (retained) retainedCursorFrame = requestAnimationFrame(() => {
          retainedCursorFrame = null;
          if (!host.isConnected || normalizeTool(activeToolRef.current)) return;
          if (pinned) moveTrackedCursor(retained, true);
        });
      };
      // Native mouse hover must not move the crosshair to the confirmation-click location either.
      const containDrawingMouse = (event: MouseEvent) => {
        if (onPaneDivider(event)) return;
        const tool = normalizeTool(activeToolRef.current);
        if (tool && !CONTINUOUS_TOOLS.has(tool)) { event.preventDefault(); event.stopPropagation(); }
      };
      host.addEventListener("mousemove", containDrawingMouse, true);
      host.addEventListener("mousedown", containDrawingMouse, true);
      host.addEventListener("mouseup", containDrawingMouse, true);
      host.addEventListener("touchstart", containChartTouch, { passive: false, capture: true });
      host.addEventListener("touchmove", containChartTouch, { passive: false, capture: true });
      host.addEventListener("touchend", finishCursorTouch, true);
      host.addEventListener("touchcancel", finishCursorTouch, true);
      const releaseOutsidePointer = (event: PointerEvent) => {
        pointers.delete(event.pointerId);
        if (touchPointerStart?.id === event.pointerId) touchPointerStart = null;
        if (cursorGesture?.id === event.pointerId) cursorGesture = null;
        if (pinching && !pointers.size) { pinching = false; chart.applyOptions(chartInteractionOptions(activeToolRef.current === "cursor", preservePageScroll)); }
      };
      window.addEventListener("pointerup", releaseOutsidePointer);
      window.addEventListener("pointercancel", releaseOutsidePointer);
      const onWheel = () => {
        viewportInteractedRef.current = true;
        scheduleOverlayRefresh();
      };

      host.addEventListener("wheel", onWheel, { passive: true });
      window.addEventListener("keydown", onKeyDown);
      Object.assign(host.dataset, {
        pointerListeners: "active",
      });
      (host as HTMLDivElement & { __papertradeCleanup?: () => void }).__papertradeCleanup = () => {
        if (retainedCursorFrame !== null) cancelAnimationFrame(retainedCursorFrame);
        cancelAnimationFrame(touchMoveFrame);
        resetTouchCursor.current = null;
        touchGuideVisible.current = false;
        host.removeEventListener("pointerdown", onPointerDown, true);
        host.removeEventListener("pointermove", onPointerMove, true);
        host.removeEventListener("pointerup", onPointerUp, true);
        host.removeEventListener("pointercancel", onPointerUp, true);
        host.removeEventListener("touchstart", containChartTouch, true);
        host.removeEventListener("touchmove", containChartTouch, true);
        host.removeEventListener("touchend", finishCursorTouch, true);
        host.removeEventListener("touchcancel", finishCursorTouch, true);
        host.removeEventListener("mousemove", containDrawingMouse, true);
        host.removeEventListener("mousedown", containDrawingMouse, true);
        host.removeEventListener("mouseup", containDrawingMouse, true);
        window.removeEventListener("pointerup", releaseOutsidePointer);
        window.removeEventListener("pointercancel", releaseOutsidePointer);
        confirmDrawingPointRef.current = null;
        host.removeEventListener("wheel", onWheel);
        window.removeEventListener("keydown", onKeyDown);
      };

      syncIndicators(indicatorsRef.current);
      applyVisibleRange();
      refreshOverlays = () => {
        scheduleOverlayRefresh();
      };
      chart.timeScale().subscribeVisibleLogicalRangeChange(refreshOverlays);
      resizeChart = () => {
        window.cancelAnimationFrame(resizeFrame);
        resizeFrame = window.requestAnimationFrame(() => {
          if (!chartApi.current || chartApi.current !== chart) return;
          const width = Math.max(1, Math.floor(host.clientWidth));
          const height = Math.max(1, Math.floor(host.clientHeight));
          measuredWidth = width; measuredHeight = height;
          // Explicit viewport/modal recovery must resize the rendered canvas even
          // when cached chart options already match the restored host dimensions.
          chart.resize(width, height, true);
          fitStudyPanes();
          scheduleOverlayRefresh();
        });
      };
      observer = new ResizeObserver(() => {
        if (Math.floor(host.clientWidth) !== measuredWidth || Math.floor(host.clientHeight) !== measuredHeight) resizeChart?.();
      });
      observer.observe(host);
      window.addEventListener("resize", resizeChart);
      window.visualViewport?.addEventListener("resize", resizeChart);
      resizeChart();
      window.setTimeout(resizeChart, 180);
      window.setTimeout(scheduleOverlayRefresh, 40);
      window.setTimeout(scheduleOverlayRefresh, 190);
      window.setTimeout(scheduleOverlayRefresh, 360);
      activeToolRef.current = activeTool;
      manager.setActiveTool("pointer-controlled");
      chart.applyOptions(chartInteractionOptions(activeTool === "cursor", preservePageScroll));
      host.classList.toggle("is-drawing", activeTool !== "cursor");
    });

    return () => {
      cancelled = true;
      profileClient?.dispose();
      clearInterval(profileRefresh);
      observer?.disconnect();
      window.cancelAnimationFrame(resizeFrame);
      if (resizeChart) {
        window.removeEventListener("resize", resizeChart);
        window.visualViewport?.removeEventListener("resize", resizeChart);
      }
      if (refreshOverlays) chartApi.current?.timeScale().unsubscribeVisibleLogicalRangeChange(refreshOverlays);
      if (crosshairMove) chartApi.current?.unsubscribeCrosshairMove(crosshairMove);
      if (replayClick) chartApi.current?.unsubscribeClick(replayClick);
      if (avwapClick) chartApi.current?.unsubscribeClick(avwapClick);
      avwapSeries.current = null;
      (host as HTMLDivElement & { __papertradeCleanup?: () => void }).__papertradeCleanup?.();
      if (draftRef.current || studyDraftRef.current) cancelInProgressRef.current();
      editRef.current = null;
      manager?.detach();
      chartApi.current?.remove();
      window.cancelAnimationFrame(overlayFrameRef.current);
      overlayFrameRef.current = 0;
      chartApi.current = null;
      if (riskDragRef.current) cancelAnimationFrame(riskDragRef.current.frame);
      riskDragRef.current = null;
      setDraftRisk(null);
      orderToolEnabledRef.current = false;
      candleSeries.current = null;
      hlcSeries.current = null;
      compareSeries.current.clear();
      compareForcedPercentRef.current = false;
      profileOverlay.current = null;
      studyRenderer.current = null;
      drawingManager.current = null;
      drawingRegistry.current = null;
    };
  }, [chartTheme, instrument.instrumentKey, instrument.symbol, preservePageScroll, timeframe, chartStyle]);

  // Moving a separator changes individual pane heights without resizing the chart host.
  useEffect(() => {
    const chart = chartApi.current;
    const host = chartHost.current;
    if (!chart || !host) return;
    const measure = () => {
      if (chartApi.current !== chart) return;
      const origin = host.getBoundingClientRect().top;
      const bounds = chart.panes().map(pane => {
        const rect = pane.getHTMLElement()?.getBoundingClientRect();
        return rect ? { top: rect.top - origin, bottom: rect.bottom - origin } : null;
      });
      paneBoundsRef.current = bounds;
      setPaneBounds(previous => previous.length === bounds.length && bounds.every((pane, i) =>
        pane?.top === previous[i]?.top && pane?.bottom === previous[i]?.bottom) ? previous : bounds);
    };
    const resize = new ResizeObserver(measure);
    const observePanes = () => {
      if (chartApi.current !== chart) return;
      resize.disconnect();
      for (const pane of chart.panes()) {
        const element = pane.getHTMLElement();
        if (element) resize.observe(element);
      }
      measure();
    };
    const layout = new MutationObserver(observePanes);
    const frame = requestAnimationFrame(() => {
      if (chartApi.current !== chart) return;
      const rows = chart.panes()[0]?.getHTMLElement()?.parentElement;
      if (rows) layout.observe(rows, { childList: true });
      observePanes();
    });
    return () => { cancelAnimationFrame(frame); layout.disconnect(); resize.disconnect(); };
  }, [chartGeneration]);

  useEffect(() => {
    const series = candleSeries.current;
    if (!series || !chartGeneration) return;
    const color=desktopSettingsRef.current.lineColor??primaryLineColor;
    if (series.seriesType() === "Line") series.applyOptions({ color });
    else if (series.seriesType() === "Area") series.applyOptions({ lineColor:color, topColor: `${color}47`, bottomColor: `${color}0a` });
  }, [primaryLineColor, chartGeneration]);

  useEffect(() => {
    if (!chartGeneration || !enabledSessionShades.length || CALENDAR_TIMEFRAMES.has(timeframe)) {
      setSessionShades([]);
      return;
    }
    let frame = 0;
    let intervalCache: { from: number; to: number; intervals: ReturnType<typeof sessionIntervals> } | null = null;
    const draw = () => {
      const chart = chartApi.current;
      const scale = chart?.timeScale();
      const visible = scale ? readVisibleTimeRange(scale) : null;
      const width = chartHost.current?.clientWidth ?? 0;
      if (!chart || !scale || !visible || width < 2) { setSessionShades([]); return; }
      const from = timeToTimestamp(visible.from);
      const to = timeToTimestamp(visible.to);
      const x1 = scale.timeToCoordinate(visible.from);
      const x2 = scale.timeToCoordinate(visible.to);
      if (!Number.isFinite(from) || !Number.isFinite(to) || to <= from || x1 == null || x2 == null) return;
      // Bound work over multi-year views; all intraday intervals share this renderer.
      if (to - from > 366 * 86400) { setSessionShades([]); return; }
      const plotRight = chart.priceScale("right").width();
      const plotWidth = Math.max(0, width - plotRight);
      const step = /^(\d+)(m|h)$/i.exec(timeframe);
      const barSeconds = step ? Number(step[1]) * (step[2].toLowerCase() === "h" ? 3600 : 60) : 86_400;
      const shift = usesIntradayAxisShift(timeframe) ? IST_OFFSET_SECONDS : 0;
      const bars = dataRef.current;
      const edgeLabel = (ms: number) => {
        const parts = new Intl.DateTimeFormat("en-GB", { timeZone: "Asia/Kolkata", hour: "2-digit", minute: "2-digit", hourCycle: "h23" }).formatToParts(new Date(ms));
        const hour = Number(parts.find((part) => part.type === "hour")?.value ?? "0");
        const minute = parts.find((part) => part.type === "minute")?.value ?? "00";
        return `${hour}:${minute}`;
      };
      const at = (epochSeconds: number) => {
        const chartTime = chartTimeFromEpoch(epochSeconds, timeframe);
        const exact = scale.timeToCoordinate(chartTime);
        if (exact != null) return exact;
        let lo = 0;
        let hi = bars.length;
        while (lo < hi) {
          const mid = (lo + hi) >> 1;
          if (bars[mid].time < epochSeconds) lo = mid + 1;
          else hi = mid;
        }
        const next = bars[lo];
        const prev = bars[lo - 1];
        const xOf = (time: number) => scale.timeToCoordinate(chartTimeFromEpoch(time, timeframe));
        if (prev && next) {
          const xPrev = xOf(prev.time);
          const xNext = xOf(next.time);
          const span = next.time - prev.time;
          if (xPrev == null || xNext == null || span <= 0) return null;
          return xPrev + ((epochSeconds - prev.time) / span) * (xNext - xPrev);
        }
        const anchor = prev ?? next;
        const x = anchor ? xOf(anchor.time) : null;
        if (!anchor || x == null) return x1 + ((chartTime - from) / (to - from)) * (x2 - x1);
        const spacing = scale.options().barSpacing ?? 6;
        return x + ((epochSeconds - anchor.time) / barSeconds) * spacing;
      };
      const periodFrom = Math.floor((from - shift) / 86400) * 86400 * 1000;
      const periodTo = (Math.floor((to - shift) / 86400) + 1) * 86400 * 1000;
      if (!intervalCache || intervalCache.from !== periodFrom || intervalCache.to !== periodTo) {
        intervalCache = { from: periodFrom, to: periodTo, intervals: sessionIntervals(periodFrom, periodTo).filter(interval => enabledSessionShades.includes(interval.id)) };
      }
      const next = intervalCache.intervals.flatMap((interval) => {
        const startX = at(interval.start / 1000);
        const endX = at(interval.end / 1000);
        if (startX == null || endX == null) return [];
        const left = Math.max(0, Math.min(startX, endX));
        const right = Math.min(plotWidth, Math.max(startX, endX));
        const band = right - left;
        if (band < .5) return [];
        const edges = [
          startX >= 4 && startX <= plotWidth - 4 ? { x: startX, label: edgeLabel(interval.start) } : null,
          endX >= 4 && endX <= plotWidth - 4 ? { x: endX, label: edgeLabel(interval.end) } : null,
        ].filter((edge): edge is { x: number; label: string } => edge !== null);
        return [{ id: interval.id, key: `${interval.id}-${interval.start}`, left, width: band, color: interval.color, edges }];
      });
      let lastEdge = -Infinity;
      const readableEdges = new Set(next.flatMap(shade => shade.edges).sort((a,b) => a.x-b.x).filter(edge => {
        if (edge.x-lastEdge < 44) return false;
        lastEdge = edge.x; return true;
      }));
      const shades = next.map(shade => ({ ...shade, edges: shade.edges.filter(edge => readableEdges.has(edge)) }));
      setSessionShades(current => JSON.stringify(current) === JSON.stringify(shades) ? current : shades);
    };
    const schedule = () => {
      window.cancelAnimationFrame(frame);
      frame = window.requestAnimationFrame(draw);
    };
    sessionShadeRefreshRef.current = schedule;
    const observer = new ResizeObserver(schedule);
    if (chartHost.current) observer.observe(chartHost.current);
    const scale = chartApi.current?.timeScale();
    scale?.subscribeVisibleLogicalRangeChange(schedule);
    const timer = window.setInterval(schedule, 60_000);
    schedule();
    return () => {
      window.cancelAnimationFrame(frame);
      window.clearInterval(timer);
      observer.disconnect();
      if (sessionShadeRefreshRef.current === schedule) sessionShadeRefreshRef.current = null;
      scale?.unsubscribeVisibleLogicalRangeChange(schedule);
    };
  }, [chartGeneration, timeframe, enabledSessionShades]);

  useEffect(() => {
    const chart = chartApi.current;
    if (!chart || !chartGeneration) return;
    let cancelled = false;
    const keys = overlayCompared.map((item) => item.instrumentKey);
    void import("lightweight-charts").then(({ LineSeries, LineStyle, PriceScaleMode }) => {
      if (cancelled || chartApi.current !== chart) return;
      const keep = new Set(keys);
      for (const [key, series] of compareSeries.current) {
        if (keep.has(key)) continue;
        try { chart.removeSeries(series); } catch { /* already gone with a rebuilt chart */ }
        compareSeries.current.delete(key);
      }
      const mode = compareMode;
      const comparePane = Math.max(1, ...((studyRenderer.current?.bundles ?? []).map((bundle) => bundle.pane + 1)));
      overlayCompared.forEach((item, index) => {
        const candles = comparisonData[item.instrumentKey] ?? [];
        const targetPane = mode === "pane" ? comparePane + index : 0;
        // Any id other than left/right is an overlay scale: it autoscales in this pane and draws no axis.
        const priceScaleId = mode === "price" ? `compare-${index}` : "right";
        const showAxisTag = mode !== "price";
        let series = compareSeries.current.get(item.instrumentKey);
        if (!series) {
          series = chart.addSeries(LineSeries, {
            color: item.color ?? compareColor(index),
            lineWidth: 2,
            priceScaleId,
            priceLineVisible: false,
            lastValueVisible: showAxisTag,
            baseLineVisible: false,
            title: "",
            crosshairMarkerVisible: true,
          }, targetPane);
          compareSeries.current.set(item.instrumentKey, series);
        } else {
          series.moveToPane(targetPane);
          series.applyOptions({ color: item.color ?? compareColor(index), priceScaleId, title: "", lastValueVisible: showAxisTag, priceLineVisible: false, baseLineVisible: false });
        }
        if (mode === "price") {
          try { chart.priceScale(priceScaleId, targetPane).applyOptions({ scaleMargins: { top: 0.1, bottom: 0.1 } }); } catch { /* overlay scale is created with the series */ }
        }
        series.setData(styleLineData(candles, timeframe));
      });
      const right = chart.priceScale("right", 0);
      if (keys.length && mode === "percent") {
        right.applyOptions({ mode: PriceScaleMode.Percentage });
        compareForcedPercentRef.current = true;
        candleSeries.current?.applyOptions({ baseLineVisible: true, baseLineStyle: LineStyle.SparseDotted, baseLineColor: chartTheme === "neon" ? "#5c6b86" : "#b7bdc9", baseLineWidth: 1 });
      } else if (compareForcedPercentRef.current) {
        if (right.options().mode === PriceScaleMode.Percentage) right.applyOptions({ mode: PriceScaleMode.Normal });
        compareForcedPercentRef.current = false;
        candleSeries.current?.applyOptions({ baseLineStyle: LineStyle.Solid });
        applyChartAppearance(true);
      }
      chart.priceScale("left", 0).applyOptions({ visible: false });
      if (keys.length && mode === "pane") overlayCompared.forEach((_,index)=>chart.priceScale("right", comparePane+index).applyOptions({ mode: PriceScaleMode.Normal, autoScale: true }));
      fitStudyPanes();
      scheduleOverlayRefresh();
    });
    return () => { cancelled = true; };
  }, [chartGeneration, comparisonData, overlayCompared, compareMode, timeframe]);

  useEffect(() => {
    if (clearSignal === previousClear.current) return;
    previousClear.current = clearSignal;
    cancelDraft();
    drawingManager.current?.clearAll();
    persistDrawings(true);
  }, [clearSignal]);

  useEffect(() => {
    if (undoSignal === previousUndo.current) return;
    previousUndo.current = undoSignal;
    if (historyRef.current.length <= 1) return;
    const current = historyRef.current.pop();
    if (current) redoRef.current.push(current);
    restoreDrawings(historyRef.current.at(-1) ?? []);
  }, [undoSignal]);

  useEffect(() => {
    if (redoSignal === previousRedo.current) return;
    previousRedo.current = redoSignal;
    const snapshot = redoRef.current.pop();
    if (!snapshot) return;
    historyRef.current.push(snapshot);
    restoreDrawings(snapshot);
  }, [redoSignal]);

  useEffect(() => {
    if (replayCandles === undefined) return;
    dataRef.current = replayCandles;
    paintPriceSeries(replayCandles);
    setLatestCandle(replayCandles.at(-1));
    syncIndicatorData(replayCandles);
    scheduleOverlayRefresh();
  }, [replayCandles, timeframe]);

  useEffect(() => {
    if (!isReplay || replayStartTime == null) {
      replayFocusRef.current = { time: null, mode: null };
      return;
    }
    const mode = !replaySelecting ? "play" : replayPrompt ? "pick" : null;
    if (!mode) return;
    const previous = replayFocusRef.current;
    if (mode === "play" && previous.mode === "play" && previous.time != null) {
      const previousIndex = dataRef.current.findIndex((candle) => candle.time === previous.time);
      const nextIndex = dataRef.current.findIndex((candle) => candle.time === replayStartTime);
      replayFocusRef.current = { time: replayStartTime, mode };
      if (nextIndex >= 0 && previousIndex >= 0 && nextIndex === previousIndex + 1) {
        const playingChart = chartApi.current;
        const range = playingChart?.timeScale().getVisibleLogicalRange();
        if (!playingChart || !range) return;
        const width = Math.max(12, range.to - range.from);
        if (nextIndex <= range.from + width * 0.78) return;
        const from = Math.max(-0.5, nextIndex - width * 0.62);
        playingChart.timeScale().setVisibleLogicalRange({ from, to: from + width });
        scheduleOverlayRefresh();
        return;
      }
    } else if (mode === "pick" && previous.time === replayStartTime) return;
    replayFocusRef.current = { time: replayStartTime, mode };
    const index = dataRef.current.findIndex((candle) => candle.time === replayStartTime);
    const chart = chartApi.current;
    if (index < 0 || !chart) return;
    const range = chart.timeScale().getVisibleLogicalRange();
    const width = range ? Math.max(12, range.to - range.from) : Math.max(24, visibleBarsRef.current || 40);
    const from = Math.max(-0.5, index - width * 0.32);
    chart.timeScale().setVisibleLogicalRange({ from, to: from + width });
    scheduleOverlayRefresh();
  }, [isReplay, replaySelecting, replayPrompt, replayStartTime]);

  useEffect(() => {
    if (historyRequest) { historyWasActiveRef.current = true; return; }
    if (historyWasActiveRef.current) {
      historyWasActiveRef.current = false;
      viewportInteractedRef.current = false;
      dataRef.current = [];
      lastLiveTickRef.current = null;
      chartApi.current?.timeScale().applyOptions({ minBarSpacing: 2 });
    }
  }, [historyRequest]);

  useEffect(() => {
    if (externalCandles === undefined || historyRequest) return;
    candleSeries.current?.applyOptions({ priceFormat: globalPriceFormatRef.current });
    const initial = dataRef.current.length === 0;
    const previous = dataRef.current;
    const next = reconcileLiveCandles(previous, externalCandles, null, timeframe);
    if (previous.length === next.length && previous.every((c, i) => candlesEqual(c, next[i]))) return;
    dataRef.current = next;
    if (trailingCandleUpdate(previous, next)) {
      if (next.length > previous.length) paintLastBar(next.slice(0, -1));
      paintLastBar(next);
    } else paintPriceSeries(next);
    setLatestCandle(next.at(-1));
    syncIndicatorData(next);
    if (initial && next.length) applyInitialVisibleRange(next);
    setFeedMode(next.length ? 'live' : 'loading');
    scheduleOverlayRefresh();
  }, [externalCandles,timeframe,priceIncrement,historyRequest]);

  // Fetch at the history edge or to supply real moving-average warmup bars. Keep the
  // same candles at the same pixel positions while older bars are prepended.
  useEffect(() => {
    const chart = chartApi.current;
    setOlderHistory("idle");
    if (!chart || isReplay || historyRequest) return;
    const controller = new AbortController();
    let timer = 0, busy = false, ended = false, failed = false, cursor: number | null = null;
    let emptyPages = 0;
    let status: OlderHistoryStatus = "idle";
    const showAtHistoryEdge = () => {
      const range = chart.timeScale().getVisibleLogicalRange();
      setOlderHistory(viewportInteractedRef.current && range && range.from <= 2 ? status : "idle");
    };
    const load = async () => {
      const range = chart.timeScale().getVisibleLogicalRange();
      if (busy || ended || failed || !range || !dataRef.current.length) return;
      const needsWarmup = averageWarmup > 0 && range.from < averageWarmup;
      if (!needsWarmup && (range.from > 40 || !viewportInteractedRef.current)) return;
      busy = true;
      status = "loading";
      showAtHistoryEdge();
      const before = Math.min(cursor ?? Infinity, Number(dataRef.current[0].time));
      try {
        const response = await fetch(`${comparisonRequest(instrument.instrumentKey, timeframe)}&before=${before}`, { signal: AbortSignal.any([controller.signal, AbortSignal.timeout(12_000)]), cache: "no-store" });
        const body = await response.json();
        if (!response.ok || !body.ok || !Array.isArray(body.candles)) throw new Error("Older candles unavailable");
        if (controller.signal.aborted || chartApi.current !== chart) return;
        const previous = dataRef.current;
        const older = (body.candles as Candle[]).filter(c => Number(c.time) < before);
        const next = prependChartCandles(previous, older);
        const savedRange = chart.timeScale().getVisibleLogicalRange();
        const added = next.length - previous.length;
        const nextCursor = Number(body.history?.nextBefore ?? older[0]?.time ?? before);
        cursor = nextCursor;
        ended = body.history?.hasMore === false || !Number.isFinite(nextCursor) || nextCursor >= before;
        emptyPages = added ? 0 : emptyPages + 1;
        if (added) {
          dataRef.current = next;
          if (!externalFeed) rememberChartCandles(chartCacheKey, next);
          paintPriceSeries(next);
          syncIndicatorData(next);
          if (savedRange) chart.timeScale().setVisibleLogicalRange({ from: savedRange.from + added, to: savedRange.to + added });
          scheduleOverlayRefresh();
        }
        // Sparse instruments can have empty weeks. Pause after three pages,
        // with an explicit retry, rather than looping through years of gaps.
        failed = !ended && emptyPages >= 3;
        status = ended ? "end" : failed ? "gap" : "idle";
        showAtHistoryEdge();
      } catch {
        if (!controller.signal.aborted) { failed = true; status = "error"; showAtHistoryEdge(); }
      } finally {
        busy = false;
        if (!controller.signal.aborted && !failed && !ended) schedule();
      }
    };
    const schedule = () => {
      showAtHistoryEdge();
      window.clearTimeout(timer);
      if (!busy && !failed && !ended) timer = window.setTimeout(() => void load(), 160);
    };
    retryOlderHistory.current = () => { failed = false; emptyPages = 0; viewportInteractedRef.current = true; void load(); };
    chart.timeScale().subscribeVisibleLogicalRangeChange(schedule);
    schedule();
    return () => {
      controller.abort();
      window.clearTimeout(timer);
      retryOlderHistory.current = () => {};
      chart.timeScale().unsubscribeVisibleLogicalRangeChange(schedule);
    };
  }, [chartGeneration, instrument.instrumentKey, timeframe, isReplay, historyRequest, averageWarmup]);

  useEffect(() => {
    dateArrowRef.current = null;
    setDateArrow(null);
    setHistoryMessage("");
    if (!historyRequest || isReplay) return;
    const controller = new AbortController();
    let arrowTimer = 0, readyTimer = 0;
    setHistoryMessage("Loading history…");
    async function load() {
      try {
        const params = new URLSearchParams();
        if (historyRequest?.years) params.set("years", String(historyRequest.years));
        if (historyRequest?.date) params.set("date", historyRequest.date);
        const response = await fetch(`${comparisonRequest(instrument.instrumentKey, timeframe)}&${params}`, { signal: AbortSignal.any([controller.signal, AbortSignal.timeout(12_000)]), cache: "no-store" });
        const body = await response.json();
        if (!response.ok || !body.ok || !body.candles?.length) throw new Error(typeof body.error === "string" ? body.error : body.error?.message || "No history is available for this date.");
        if (controller.signal.aborted) return;
        const candles: Candle[] = body.candles;
        const display = () => {
          if (controller.signal.aborted) return;
          const chart = chartApi.current;
          if (!chart || !candleSeries.current) { readyTimer = window.setTimeout(display, 50); return; }
          dataRef.current = candles;
          paintPriceSeries(candles);
          syncIndicatorData(candles);
          setLatestCandle(candles.at(-1));
          setFeedMode("live");
          chart.priceScale("right").applyOptions({ autoScale: true });
          if (historyRequest?.date) {
            const index = nearestCandleIndex(candles, Date.parse(historyRequest.date) / 1000, timeframe, externalFeed ? 0 : IST_OFFSET_SECONDS);
            chart.timeScale().setVisibleLogicalRange({ from: index - 18, to: index + 18 });
            dateArrowRef.current = candles[index];
            setHistoryMessage(`Candle: ${new Date(candles[index].time * 1000).toLocaleString("en-IN", { timeZone: "Asia/Kolkata", dateStyle: "medium", ...(!CALENDAR_TIMEFRAMES.has(timeframe) ? { timeStyle: "short" } : {}) })} · IST`);
            arrowTimer = window.setTimeout(() => { dateArrowRef.current = null; setDateArrow(null); }, 8000);
          } else {
            chart.timeScale().applyOptions({ minBarSpacing: 0.01 });
            chart.timeScale().fitContent();
            setHistoryMessage(`Available history from ${new Date(candles[0].time * 1000).toLocaleDateString("en-IN")}`);
          }
          scheduleOverlayRefresh();
        };
        display();
      } catch (error) {
        if (!controller.signal.aborted) setHistoryMessage(error instanceof Error ? error.message : "History unavailable. Try another date.");
      }
    }
    void load();
    return () => { controller.abort(); window.clearTimeout(arrowTimer); window.clearTimeout(readyTimer); };
  }, [historyRequest, instrument.instrumentKey, timeframe, chartTheme, chartStyle, isReplay]);

  useEffect(() => {
    if (isReplay || externalFeed || historyRequest) return;
    const controller = new AbortController();
    let retryTimer = 0;
    let candleAttempt = 0;
    let busy = false, rateLimitedUntil = 0;
    const segments = new Set<string>();
    onFeedStatusRef.current({ mode: dataRef.current.length ? "stale" : "loading", message: dataRef.current.length ? "Refreshing candles…" : "Connecting to Upstox…" });

    async function loadUpstoxCandles() {
      if (busy || controller.signal.aborted || document.hidden || Date.now() < rateLimitedUntil) return;
      busy = true;
      const pull = async (scope: "historical" | "intraday") => {
        const params = new URLSearchParams({ instrumentKey: instrument.instrumentKey, timeframe, scope });
        const signal = AbortSignal.any([controller.signal, AbortSignal.timeout(12_000)]);
        const response = await fetch(`/api/upstox/candles?${params}`, { cache: "no-store", signal });
        const payload = await response.json() as {
          ok?: boolean;
          candles?: Candle[];
          fetchedAt?: string;
          error?: { code?: string; message?: string; retryAfterSeconds?: number };
        };
        if (!response.ok || !payload.ok || !payload.candles?.length) {
          const failure = new Error(payload.error?.message ?? "Upstox candles are unavailable.") as Error & { retryAfterSeconds?: number };
          failure.retryAfterSeconds = payload.error?.retryAfterSeconds ?? (payload.error?.code === "RATE_LIMITED" ? 30 : undefined);
          throw failure;
        }
        if (signal.aborted) throw signal.reason;
        const wasEmpty = dataRef.current.length === 0;
        dataRef.current = reconcileLiveCandles(dataRef.current, payload.candles, lastLiveTickRef.current, timeframe);
        rememberChartCandles(`${instrument.instrumentKey}:${timeframe}`, dataRef.current);
        segments.add(scope);
        setLatestCandle(dataRef.current.at(-1));
        paintPriceSeries();
        if (wasEmpty || scope === "historical") applyInitialVisibleRange(dataRef.current);
        restoreDrawings(storedDrawingsRef.current, false);
        scheduleOverlayRefresh();
        window.requestAnimationFrame(() => { if (!controller.signal.aborted) syncIndicatorData(); });
        const historicalOnlyTimeframe = timeframe === "1W" || timeframe === "1M" || timeframe === "1Y";
        const hasCurrentMarketData = historicalOnlyTimeframe || segments.has("intraday");
        setFeedMode(hasCurrentMarketData ? "live" : "stale");
        onFeedStatusRef.current({
          mode: hasCurrentMarketData ? "live" : "stale",
          message: segments.has("historical") && segments.has("intraday") ? "Upstox historical + intraday candles" : segments.has("intraday") ? "Upstox intraday candles" : "Upstox historical candles",
          updatedAt: payload.fetchedAt,
        });
        return payload;
      };
      try {
        const historicalOnlyTimeframe = timeframe === "1W" || timeframe === "1M" || timeframe === "1Y";
        const requests = segments.has("historical") ? [] : [pull("historical")];
        if (!historicalOnlyTimeframe && !segments.has("intraday")) requests.push(pull("intraday"));
        const results = await Promise.allSettled(requests);
        if (controller.signal.aborted) return;
        if (results.some(result => result.status === "rejected")) {
          const error = results.find((result): result is PromiseRejectedResult => result.status === "rejected")?.reason;
          throw error instanceof Error ? error : new Error("Upstox candles are unavailable.");
        }
        candleAttempt = 0;
      } catch (error) {
        if (controller.signal.aborted) return;
        candleAttempt += 1;
        const hinted = Number((error as Error & { retryAfterSeconds?: number })?.retryAfterSeconds);
        if (Number.isFinite(hinted) && hinted > 0) rateLimitedUntil = Date.now() + hinted * 1_000;
        const delayMs = exponentialBackoffMs(candleAttempt, { baseMs: 3_000, capMs: 60_000, retryAfterMs: Number.isFinite(hinted) && hinted > 0 ? hinted * 1_000 : undefined });
        const retryAfterSeconds = Math.max(1, Math.round(delayMs / 1_000));
        const hasVerifiedCandles = dataRef.current.length > 0;
        setFeedMode(hasVerifiedCandles ? "stale" : "error");
        onFeedStatusRef.current({
          mode: hasVerifiedCandles ? "stale" : "error",
          message: `${error instanceof Error ? error.message : "Upstox candles are unavailable."} No simulation · retrying in ${retryAfterSeconds}s`,
        });
        retryTimer = window.setTimeout(() => void loadUpstoxCandles(), retryAfterSeconds * 1_000);
      } finally { busy = false; }
    }

    const resume = () => { if (!document.hidden && !busy && Date.now() >= rateLimitedUntil) { window.clearTimeout(retryTimer); void loadUpstoxCandles(); } };
    document.addEventListener("visibilitychange", resume);
    window.addEventListener("online", resume);
    void loadUpstoxCandles();
    return () => {
      controller.abort();
      window.clearTimeout(retryTimer);
      document.removeEventListener("visibilitychange", resume);
      window.removeEventListener("online", resume);
    };
  }, [instrument.instrumentKey, timeframe, isReplay, historyRequest]);

  useEffect(() => {
    if (isReplay || externalFeed || historyRequest || !LIVE_TIMEFRAME_SECONDS[timeframe]) return;
    const controller = new AbortController();
    let stopped = false;
    let reconnectTimer = 0;
    let closeSocket: (() => void) | undefined;
    let retryAttempt = 0;
    let connecting = false;

    const scheduleReconnect = (retryAfterSeconds?: number) => {
      if (stopped || controller.signal.aborted) return;
      window.clearTimeout(reconnectTimer);
      liveStreamConnectedRef.current = false;
      retryAttempt += 1;
      const hinted = Number(retryAfterSeconds);
      const delayMs = exponentialBackoffMs(retryAttempt, { retryAfterMs: Number.isFinite(hinted) && hinted > 0 ? hinted * 1_000 : undefined });
      const delaySeconds = Math.max(1, Math.round(delayMs / 1_000));
      setFeedMode(dataRef.current.length ? "stale" : "loading");
      onFeedStatusRef.current({
        mode: dataRef.current.length ? "stale" : "loading",
        message: `Upstox live stream reconnecting in ${delaySeconds}s`,
      });
      reconnectTimer = window.setTimeout(() => void connect(), delaySeconds * 1_000);
    };

    async function connect() {
      if (stopped || controller.signal.aborted || connecting) return;
      connecting = true;
      try {
        closeSocket?.();
        closeSocket = await openUpstoxLiveFeed({
          instrumentKey: instrument.instrumentKey,
          signal: controller.signal,
          onTick: (tick) => acceptLiveTick(tick, true),
          onDisconnect: () => scheduleReconnect(),
        });
        if (stopped) {
          closeSocket();
          return;
        }
        retryAttempt = 0;
        liveStreamConnectedRef.current = true;
        setFeedMode("live");
        onFeedStatusRef.current({
          mode: "live",
          message: "Upstox live tick stream",
          updatedAt: new Date().toISOString(),
        });
      } catch (error) {
        if (controller.signal.aborted) return;
        const retryAfterSeconds = Number((error as Error & { retryAfterSeconds?: number })?.retryAfterSeconds) || undefined;
        scheduleReconnect(retryAfterSeconds);
      } finally {
        connecting = false;
      }
    }

    const resume = () => {
      if (document.hidden || liveStreamConnectedRef.current) return;
      window.clearTimeout(reconnectTimer);
      retryAttempt = 0;
      void connect();
    };
    const onOffline = () => {
      liveStreamConnectedRef.current = false;
      closeSocket?.();
    };
    document.addEventListener("visibilitychange", resume);
    window.addEventListener("online", resume);
    window.addEventListener("offline", onOffline);
    void connect();
    return () => {
      stopped = true;
      document.removeEventListener("visibilitychange", resume);
      window.removeEventListener("online", resume);
      window.removeEventListener("offline", onOffline);
      liveStreamConnectedRef.current = false;
      controller.abort();
      closeSocket?.();
      window.clearTimeout(reconnectTimer);
      window.clearTimeout(liveIndicatorTimerRef.current);
      liveIndicatorTimerRef.current = 0;
    };
  }, [instrument.instrumentKey, timeframe, isReplay, historyRequest]);

  useEffect(() => {
    // Reconciliation has its own lifetime. Stream status changes must not keep
    // restarting its timer and postponing recovery indefinitely.
    if (isReplay || externalFeed || historyRequest || !LIVE_TIMEFRAME_SECONDS[timeframe]) return;
    let controller: AbortController | null = null;
    async function refreshIntradayCandles() {
      if (controller || !dataRef.current.length || historyRequestRef.current || document.hidden) return;
      const requestController = new AbortController();
      controller = requestController;
      const deadline = window.setTimeout(() => requestController.abort(), 15000);
      try {
        const params = new URLSearchParams({ instrumentKey: instrument.instrumentKey, timeframe, scope: "intraday" });
        const response = await fetch(`/api/upstox/candles?${params}`, { cache: "no-store", signal: requestController.signal });
        const payload = await response.json() as { ok?: boolean; candles?: Candle[]; fetchedAt?: string; error?: { message?: string } };
        if (!response.ok || !payload.ok || !payload.candles?.length) throw new Error(payload.error?.message ?? "Upstox intraday candles are unavailable.");
        if (requestController.signal.aborted || historyRequestRef.current) return;
        dataRef.current = reconcileLiveCandles(dataRef.current, payload.candles, lastLiveTickRef.current, timeframe);
        paintPriceSeries();
        syncIndicatorData();
        scheduleOverlayRefresh();
        const latest = dataRef.current.at(-1);
        if (latest) {
          setLatestCandle(latest);
        }
        setFeedMode("live");
        onFeedStatusRef.current({
          mode: "live",
          message: liveStreamConnectedRef.current ? "Upstox live tick stream" : "Upstox historical + intraday candles",
          updatedAt: payload.fetchedAt,
        });
      } catch (error) {
        if (requestController.signal.aborted) return;
        if (liveStreamConnectedRef.current) return;
        setFeedMode(dataRef.current.length ? "stale" : "error");
        onFeedStatusRef.current({ mode: dataRef.current.length ? "stale" : "error", message: `${error instanceof Error ? error.message : "Upstox candle refresh failed."} Chart paused · no simulation` });
      } finally {
        window.clearTimeout(deadline);
        if (controller === requestController) controller = null;
      }
    }
    const interval = window.setInterval(() => void refreshIntradayCandles(), 20_000);
    return () => {
      controller?.abort();
      window.clearInterval(interval);
    };
  }, [instrument.instrumentKey, timeframe, isReplay, historyRequest]);

  useEffect(() => {
    if (isReplay || externalFeed || historyRequest || !LIVE_TIMEFRAME_SECONDS[timeframe]) return;
    let disposed = false;
    let request: AbortController | null = null;
    let retryAt = 0;
    async function recoverQuote() {
      const now = Date.now();
      const weekday = new Date(now + IST_OFFSET_SECONDS * 1000).getUTCDay();
      if (disposed || document.hidden || request || now < retryAt || weekday === 0 || weekday === 6 || liveCandleBucket(now, timeframe) === null) return;
      // A quiet/broken socket cannot prevent the selected symbol from updating.
      // Preserve the exchange trade timestamp: a poll is not a new trade.
      if (lastLiveTickRef.current && now - lastLiveTickRef.current.timestampMs < 10000) return;
      request = new AbortController();
      const current = request;
      const deadline = window.setTimeout(() => current.abort(), 12000);
      try {
        const response = await fetch(`/api/upstox/quotes?keys=${encodeURIComponent(instrument.instrumentKey)}`, { cache: "no-store", signal: current.signal });
        const payload = await response.json() as {
          ok?: boolean;
          quotes?: Record<string, { lastPrice: number; lastTradeAt: string; previousClose: number; changeAvailable?: boolean; updatedAt: string }>;
          error?: { retryAfterSeconds?: number };
        };
        if (disposed || current.signal.aborted) return;
        if (!response.ok || !payload.ok) {
          retryAt = now + Math.max(10, Number(payload.error?.retryAfterSeconds) || 10) * 1000;
          return;
        }
        const quote = payload.quotes?.[instrument.instrumentKey];
        if (quote) acceptLiveTick({ instrumentKey: instrument.instrumentKey, price: quote.lastPrice, timestampMs: Date.parse(quote.lastTradeAt), previousClose: quote.changeAvailable !== false && quote.previousClose > 0 ? quote.previousClose : undefined, updatedAtMs: Date.parse(quote.updatedAt) }, true);
      } catch { retryAt = Date.now() + 10000; }
      finally { window.clearTimeout(deadline); request = null; }
    }
    void recoverQuote();
    const timer = window.setInterval(() => void recoverQuote(), 5000);
    const resume = () => { if (!document.hidden) void recoverQuote(); };
    document.addEventListener("visibilitychange", resume);
    window.addEventListener("online", resume);
    return () => { disposed = true; request?.abort(); window.clearInterval(timer); document.removeEventListener("visibilitychange", resume); window.removeEventListener("online", resume); };
  }, [instrument.instrumentKey, timeframe, isReplay, historyRequest]);

  useEffect(() => {
    if (!avwapEnabledRef.current) return;
    const candles = dataRef.current;
    if (!candles.length) return;
    setAvwapAnchor((current) => {
      if (current != null && candles.some((candle) => candle.time >= current)) return current;
      const visible = chartApi.current?.timeScale().getVisibleLogicalRange();
      const index = visible ? Math.max(0, Math.min(candles.length - 1, Math.floor(visible.from))) : Math.max(0, candles.length - 40);
      return candles[index]?.time ?? null;
    });
  }, [indicators, instrument.instrumentKey, timeframe, latestCandle, chartGeneration]);

  useEffect(() => {
    const candles = dataRef.current;
    const overlay = avwapSeries.current;
    if (!avwapEnabledRef.current || candles.length < 2) {
      overlay?.update(candles, null);
      return;
    }
    let anchor = avwapAnchor;
    const chosen = anchor;
    if (chosen == null || !candles.some((candle) => candle.time >= chosen)) {
      const visible = chartApi.current?.timeScale().getVisibleLogicalRange();
      const index = visible ? Math.max(0, Math.min(candles.length - 2, Math.floor(visible.from))) : Math.max(0, candles.length - 40);
      anchor = candles[index]?.time ?? null;
      if (anchor != null) setAvwapAnchor(anchor);
    }
    if (anchor == null) return;
    avwapAnchorRef.current = anchor;
    overlay?.configure(studySettings["anchored-vwap"] ?? studyDefaults("anchored-vwap"));
    overlay?.update(candles, anchor);
  }, [indicators, studySettings, avwapAnchor, latestCandle, timeframe, chartGeneration, chartStyle]);

  const bracketHeight = chartApi.current?.paneSize(0).height ?? 0;
  const bracketLines = { entry: riskCoordinates?.entry ?? null, target: riskCoordinates?.target ?? null, stopLoss: riskCoordinates?.stopLoss ?? null };
  const preview = draftRisk?.key === entryKey ? draftRisk : null;
  const bracketLevels = ["target", "stopLoss"] as const;
  for (const level of bracketLevels) {
    if (!orderTool?.enabled || hiddenBracket === entryKey) bracketLines[level] = null;
    else if (preview?.level === level) bracketLines[level] = candleSeries.current?.priceToCoordinate(preview.price) ?? null;
    else if (!(orderTool[level === "target" ? "targetPrice" : "stopLossPrice"] > 0)) {
      const above = (orderTool.side === "BUY") === (level === "target");
      bracketLines[level] = branchesOpen && bracketLines.entry !== null
        ? Math.max(0, Math.min(bracketHeight - 1, bracketLines.entry + (above ? -48 : 48))) : null;
    }
  }
  const bracketLabels = bracketLabelPositions(bracketLines, bracketHeight);
  const bracketStyle = (level: BracketLevel | "entry") => ({
    top: bracketLines[level], "--bracket-offset": `${bracketLabels[level]! - bracketLines[level]!}px`,
  } as CSSProperties);
  const entryLabel = orderTool?.side === "BUY" ? "Buy Entry" : "Sell Entry";
  const intraday = !CALENDAR_TIMEFRAMES.has(timeframe);
  const visibleSessionShades = intraday ? sessionShades.filter(shade => enabledSessionShades.includes(shade.id)) : [];
  const entryPnl = orderTool ? compactRiskPnl(orderTool.livePnl ?? orderToolPnl(orderTool, latestCandle?.close ?? orderTool.entryPrice)) : "";
  const activeStudies = STUDIES.filter(s => s.id !== "smc" && s.id !== "patterns" && indicators[s.id]);
  const indicatorLegend = (activeStudies.length || indicators.patterns || !candlesOnly) ? <div className={indicatorHost !== undefined ? "chart-indicator-strip" : "indicator-legend lightweight-indicator-legend"}>
    {desktopTools&&!candlesOnly&&<span className="desktop-chart-tools"><button type="button" className="indicator-strip-control" aria-label="Chart settings" title="Chart settings" onClick={()=>setChartSettingsOpen(true)}><Settings2 size={14}/>Settings</button><button type="button" className="indicator-strip-control" aria-label="Data window" aria-pressed={dataWindowOpen} title="Inspect candle data" onClick={()=>setDataWindowOpen(value=>!value)}><TableProperties size={14}/></button><button type="button" className="indicator-strip-control" aria-label="Object tree" title="Manage chart drawings" onClick={()=>setLocalObjectsOpen(true)}><ListTree size={14}/></button></span>}
    {!candlesOnly && <button type="button" className="indicator-strip-control" onClick={()=>setPineEditorOpen(true)} aria-label="Open Pine Editor" title="Write and run a Pine indicator">Pine Editor</button>}
    {!candlesOnly && appliedPine && <><button type="button" className="indicator-strip-control" onClick={()=>setPineEditorOpen(true)} aria-label={`Edit Pine script ${appliedPine.name}`}><i style={{background:'#8054da'}}/>{appliedPine.name}</button><button type="button" className="indicator-strip-control" onClick={()=>applyPine(null)} aria-label="Remove Pine script" title="Remove Pine script"><X size={13}/></button>{pineStatus && <small role="status" style={{color:pineStatus.startsWith('Script error:')?'var(--red,#dc2626)':'var(--muted)'}}>{pineStatus}</small>}</>}
    {indicators.patterns && <button type="button" className="indicator-strip-control chart-pattern-chip" onClick={(event) => activateStudyRef.current("patterns", event.clientX, event.clientY)} aria-label="Candlestick pattern actions" title="Tap for function actions"><i style={{ background: "var(--purple, #8054d9)" }} />Patterns</button>}
    {activeStudies.map(s => { const c = studySettings[s.id] ?? studyDefaults(s.id); const latest = studySummaries.find(v => v.id === s.id); const title = studyTitle(s.id,c); return <button key={s.id} className="indicator-strip-control" style={{opacity:c.hidden ? .5 : 1}} onClick={e => activateStudyRef.current(s.id,e.clientX,e.clientY)} aria-label={`Indicator actions for ${s.id === 'ema' ? title : s.name}`} title={`${title} · Tap for indicator actions`}><i style={{background:c.colors[0]}}/>{title}{!["opening-range", "previous-day", "prior-levels", "anchored-vwap", "psbb"].includes(s.id) && <b>{latest?.value?.toFixed(2) ?? "—"}</b>}</button>; })}
  </div> : null;
  return (
    <div ref={pineWorkspace} className="chart-stack lightweight-stack" data-desktop-tools={desktopTools} data-data-window={desktopTools&&dataWindowOpen} data-chart-theme={chartTheme} data-pine-dock={pineDock} style={pineDock?{'--pine-dock-size':`${(pineDock==='right'?pineDockSettings.right:pineDockSettings.bottom)*100}%`} as CSSProperties:undefined}>
      {desktopTools&&dataWindowOpen&&<ChartDataWindow snapshot={chartDataSnapshot(dataRef.current,hoveredCandle?.scope===legendScope?hoveredCandle.time:null,(studyRenderer.current?.bundles??[]).map(bundle=>({id:bundle.id,title:bundle.id==='script'?appliedPine?.name??'Pine script':studyTitle(bundle.id,bundle.config),result:bundle.result})))} symbol={instrument.symbol} timeframe={timeframe} timezone={['NSE','BSE','MCX'].includes(instrument.exchange)?'Asia/Kolkata':'UTC'} hovered={hoveredCandle?.scope===legendScope&&hoveredCandle.time!=null} onClose={()=>setDataWindowOpen(false)}/>}
      {desktopTools&&chartSettingsOpen&&<DesktopChartSettingsDialog palette={currentCanvasPalette()} onClose={()=>setChartSettingsOpen(false)} theme={chartTheme} symbol={instrument.symbol} chartStyle={chartStyle}/>}
      <div className="price-chart-wrap lightweight-chart-wrap" onPointerLeave={event => { if (event.pointerType !== 'touch') setPriceCursor(null); }}>
        <div ref={chartHost} className="price-chart lightweight-chart" aria-label="Interactive TradingView Lightweight Charts candlestick chart" />
        {!normalizeTool(activeTool) && <ChartPriceCursor ref={priceCursorRef} scope={`${instrument.instrumentKey}:${timeframe}`}
          showAction={!hiddenDrawings && !lockedDrawings && !candlesOnly} formatTime={time => chartDisplayTime(time, timeframe)} onAdd={addCrosshairPriceLine}/>}
        {visibleSessionShades.map((shade) => <div key={shade.key} className="chart-session-shade" style={{ left: shade.left, width: shade.width, background: shade.color }} />)}
        {visibleSessionShades.flatMap((shade) => shade.edges.map((edge) => <span key={`${shade.key}-${edge.label}-${edge.x}`} className="chart-session-edge" style={{ left: edge.x }}>{edge.label}</span>))}
        {dateArrow && <div className="chart-date-arrow" style={{ left: dateArrow.x, top: Math.max(20, dateArrow.y - dateArrow.size - 3), fontSize: dateArrow.size }} aria-label="Selected date candle">↓</div>}
        {olderHistory !== "idle" && !historyMessage && paneBounds[0] && <div className="chart-older-history" style={{ top: paneBounds[0].bottom - 4 }} role="status">
          {olderHistory === "loading" ? "Loading older candles…" : olderHistory === "end" ? "Start of available history" : olderHistory === "gap" ? "No candles in this period" : "Older candles unavailable"}
          {(olderHistory === "error" || olderHistory === "gap") && <button type="button" aria-label={olderHistory === "gap" ? "Search earlier history" : "Retry loading older candles"} onClick={() => retryOlderHistory.current()}>{olderHistory === "gap" ? "Look further back" : "Retry"}</button>}
        </div>}
        {historyMessage && <div className="chart-history-message" role="status">{historyMessage}</div>}
        {compareLabels.map((label) => <div key={label.key} className={`compare-axis-label ${label.side}`} style={{ top: label.y, color: label.color }} aria-label={`${label.text} comparison value`}>{label.text}</div>)}
        {volumeOverlay && <button type="button" className="volume-overlay-heading" style={{top:volumeOverlay.headingTop}} onClick={e=>activateStudyRef.current('volume',e.clientX,e.clientY)}><span>{studyTitle('volume',studySettings.volume??studyDefaults('volume'))}</span><b className="volume-overlay-value" style={{color:volumeOverlay.color}}>{new Intl.NumberFormat('en-US',{notation:'compact',maximumFractionDigits:2}).format(volumeOverlay.value)}</b></button>}
        {compareMode === "pane" && overlayCompared.map((item,index)=>comparePaneTops[item.instrumentKey] === undefined ? null : <div key={item.instrumentKey} className="compare-pane-heading" style={{top:comparePaneTops[item.instrumentKey]+5}}><span style={{color:item.color??compareColor(index)}}><button type="button" onClick={()=>setEditingLine(item.instrumentKey)} aria-label={`Change ${item.symbol} line color`}><i style={{background:item.color??compareColor(index)}}/>{item.symbol}</button><button type="button" onClick={()=>setComparedSymbols((current)=>current.filter((row)=>row.instrumentKey!==item.instrumentKey))} aria-label={`Remove ${item.symbol} from compare`}><X size={12}/></button></span></div>)}
        {studySummaries.map(study => {
          const pane = paneBounds[study.pane];
          if (study.pane === 0 || !pane) return null;
          if (study.id === "script") return (
            <div className="study-pane-heading" key={study.id} style={{ top: pane.top + 4 }}>
              <button className="study-pane-title" onClick={() => setPineEditorOpen(true)}>{appliedPine?.name ?? "Pine script"}</button>
              <button aria-label="Edit Pine script" onClick={() => setPineEditorOpen(true)}><Settings2 size={13}/></button>
              <button aria-label="Remove Pine script" onClick={() => applyPine(null)}><X size={13}/></button>
            </div>
          );
          const config = studySettings[study.id] ?? studyDefaults(study.id);
          const title = studyTitle(study.id, config);
          return (
            <div className="study-pane-heading" key={study.id} style={{ top: pane.top + 4 }}>
              <button className="study-pane-title" onClick={e => activateStudyRef.current(study.id, e.clientX, e.clientY)} title="Tap for indicator actions">{title}</button>
              <button aria-label={`Hide ${title}`} onClick={() => setStudy(study.id, { ...config, hidden: true })}><EyeOff size={13}/></button>
              <button aria-label={`Settings for ${title}`} onClick={() => setEditingStudy(study.id)}><Settings2 size={13}/></button>
              {onRemoveIndicator && <button aria-label={`Remove ${title}`} onClick={() => onRemoveIndicator(study.id)}><X size={13}/></button>}
              {study.message && <small title={study.message}>{study.message}</small>}
            </div>
          );
        })}
        {selectedStudy&&<div className="study-quick-actions" role="group" aria-label="Indicator actions">
          <button aria-label="Indicator settings" title="Settings" onClick={()=>{setEditingStudy(selectedStudy);setSelectedStudy(null);lastStudyTap.current=null;}}><Settings2 size={16}/></button>
          {onRemoveIndicator&&<button aria-label="Remove indicator" title="Remove" onClick={()=>{onRemoveIndicator(selectedStudy);setSelectedStudy(null);lastStudyTap.current=null;}}><Trash2 size={15}/></button>}
          <button aria-label="Close indicator actions" title="Close" onClick={()=>{setSelectedStudy(null);lastStudyTap.current=null;}}><X size={16}/></button>
        </div>}
        {editingStudy&&<IndicatorSettings key={editingStudy} id={editingStudy} onClose={()=>setEditingStudy(null)}/>}
        {editingDrawing && <DrawingSettings advanced={desktopTools} bars={dataRef.current.map(c=>Number(chartTimeFromEpoch(Number(c.time),timeframe)))} key={editingDrawing.id} tool={editingDrawing.tool} study={editingDrawing.study} value={editingDrawing.value} coordinates={editingDrawing.coordinates} coordinateOffset={CALENDAR_TIMEFRAMES.has(timeframe)?IST_OFFSET_SECONDS:0} onClose={()=>setEditingDrawing(null)} onApply={(value,points)=>{
          if (lockedRef.current) return;
          if(editingDrawing.study) rememberStudyDrawingsRef.current(studyDrawingsRef.current.map(line=>line.id===editingDrawing.id&&!line.locked?{...line,presentation:value,...(points?{a:{time:points[0].time,value:points[0].value},b:{time:(points[1]??points[0]).time,value:(points[1]??points[0]).value}}:{})}:line));
          else {const item=drawingManager.current?.getAllDrawings().find(line=>line.id===editingDrawing.id);if(item&&!item.options.locked){const {color,lineWidth,lineDash,...options}=value;item.updateOptions(options);item.updateStyle({lineColor:color??item.style.lineColor,lineWidth:lineWidth??item.style.lineWidth,lineDash:lineDash??item.style.lineDash});if(points){item.updateOptions({anchorTimeOffset:usesIntradayAxisShift(timeframe)?IST_OFFSET_SECONDS:0} as Partial<DrawingOptions>);item.setAnchors(points.map(point=>({time:point.time as UTCTimestamp,price:point.value})));}persistDrawings(true);}}
          scheduleOverlayRefresh();
        }} />}
        {objectsOpen && <DrawingObjects advanced={desktopTools} disabled={lockedDrawings} items={[...(drawingManager.current?.getAllDrawings()??[]).map(item=>({id:item.id,study:false,title:drawingTitle(item.type),text:(item.options as DrawingPresentation).text,color:item.style.lineColor,locked:!!item.options.locked,hidden:!!(item.options as DrawingPresentation).userHidden})),...studyDrawings.filter(line=>line.id!=='draft').map(line=>({id:line.id,study:true,title:drawingTitle(line.tool),text:line.presentation?.text,color:line.presentation?.color??'#6657ee',locked:!!line.locked,hidden:!!line.hidden}))]} onClose={closeObjects} onBatchAction={(items,action)=>{
          if(lockedRef.current)return;
          const hidden=action==='hide',lock=action==='lock',visibility=action==='hide'||action==='show';
          const priceIds=new Set(items.filter(item=>!item.study).map(item=>item.id));
          const studyIds=new Set(items.filter(item=>item.study).map(item=>item.id));
          if(priceIds.size){for(const drawing of drawingManager.current?.getAllDrawings()??[]){if(priceIds.has(drawing.id))drawing.updateOptions(visibility?{userHidden:hidden,visible:!hiddenRef.current&&!hidden} as Partial<DrawingOptions>:{locked:lock});}persistDrawings(true);}
          if(studyIds.size)rememberStudyDrawingsRef.current(studyDrawingsRef.current.map(line=>studyIds.has(line.id)?{...line,...(visibility?{hidden}:{locked:lock})}:line));
          scheduleOverlayRefresh();
        }} onAction={(item:DrawingObject,action)=>{
          if(action==='select'){if(item.hidden)drawingAction(item.id,item.study,'hide');if(item.study){drawingManager.current?.deselectAll();selectedStudyLineRef.current=item.id;setSelectedStudyLine(item.id);}else{selectedStudyLineRef.current=null;setSelectedStudyLine(null);drawingManager.current?.selectDrawing(item.id);}closeObjects();scheduleOverlayRefresh();}
          else if(action==='settings'){closeObjects();openDrawingSettings(item.id,item.study);}
          else drawingAction(item.id,item.study,action);
        }} />}
        {editingLine && <ChartLineColorSettings key={editingLine} name={editingLine === "primary" ? instrument.symbol : overlayCompared.find((item) => item.instrumentKey === editingLine)?.symbol ?? "Compared symbol"} color={editingLine === "primary" ? primaryLineColor : overlayCompared.find((item) => item.instrumentKey === editingLine)?.color ?? compareColor(Math.max(0, overlayCompared.findIndex((item) => item.instrumentKey === editingLine)))} onChange={(color) => {
          if (editingLine === "primary") setPrimaryLineColor(color);
          else setComparedSymbols((current) => current.map((item) => item.instrumentKey === editingLine ? { ...item, color } : item));
        }} onClose={() => setEditingLine(null)} />}
        {!candlesOnly && !isReplay && priceTasks.length > 0 && <ChartAlertLevels chart={chartApi.current} series={candleSeries.current} tasks={priceTasks} instrumentKey={instrument.instrumentKey} dark={chartTheme === "neon"} />}
        {indicators.smc && <SmcLearner key={`${instrument.instrumentKey}:${timeframe}`} candles={dataRef.current} chart={chartApi.current} series={candleSeries.current} timeframe={timeframe} replay={isReplay} dark={chartTheme === "neon"} refreshRef={smcRefreshRef} triggerHost={indicatorHost} />}
        {indicators.patterns && <CandlePatterns key={`${instrument.instrumentKey}:${timeframe}:patterns`} candles={dataRef.current} chart={chartApi.current} series={candleSeries.current} timeframe={timeframe} replay={isReplay} refreshRef={patternRefreshRef} />}
        {indicators["opening-range"] && !studySettings["opening-range"]?.hidden && <OpeningRange key={`${instrument.instrumentKey}:${timeframe}:opening-range`} candles={dataRef.current} chart={chartApi.current} series={candleSeries.current} timeframe={timeframe} refreshRef={openingRangeRefreshRef} />}
        {indicators["previous-day"] && !studySettings["previous-day"]?.hidden && <PreviousDayLevels key={`${instrument.instrumentKey}:${timeframe}:previous-day`} candles={dataRef.current} chart={chartApi.current} series={candleSeries.current} timeframe={timeframe} session={instrument.exchange === "NSE"} refreshRef={previousDayRefreshRef} onAlert={onPriceAction ? (price) => onPriceAction(price, "alert") : undefined} />}
        {indicators["prior-levels"] && !studySettings["prior-levels"]?.hidden && <PriorLevels key={`${instrument.instrumentKey}:${timeframe}:prior-levels`} candles={dataRef.current} chart={chartApi.current} series={candleSeries.current} timeframe={timeframe} instrumentKey={instrument.instrumentKey} config={studySettings["prior-levels"]} refreshRef={priorLevelsRefreshRef} onAlert={onPriceAction ? (price) => onPriceAction(price, "alert") : undefined} />}
        {indicators.psbb && !studySettings.psbb?.hidden && <PsbbMarks key={`${instrument.instrumentKey}:${timeframe}:psbb`} candles={dataRef.current} chart={chartApi.current} series={candleSeries.current} timeframe={timeframe} config={studySettings.psbb} refreshRef={psbbRefreshRef} studyRenderer={studyRenderer} divergenceOnly />}
        {indicators.ema21 && !studySettings.ema21?.hidden && (!studySettings.ema21?.timeframes.length || studySettings.ema21.timeframes.includes(timeframe)) && (timeframe === "5m" || timeframe === "15m") && ["DELTA|BTCUSD", "DELTA|ETHUSD", "DELTA|XAUTUSD"].includes(instrument.instrumentKey) && <Ema21EntryMarks candles={dataRef.current} chart={chartApi.current} series={candleSeries.current} timeframe={timeframe} />}
        {indicators.ema5 && !studySettings.ema5?.hidden && (!studySettings.ema5?.timeframes.length || studySettings.ema5.timeframes.includes(timeframe)) && (timeframe === "5m" || timeframe === "15m") && instrument.instrumentKey === "DELTA|BTCUSD" && <Ema5ReversalMarks candles={dataRef.current} chart={chartApi.current} series={candleSeries.current} timeframe={timeframe} />}
        <StudyPaneLayer timeframe={timeframe} chart={chartApi.current} studyRenderer={studyRenderer} drawings={hiddenDrawings?[]:studyDrawings.filter(line=>!line.hidden)} cursor={studyCursor} selectedId={hiddenDrawings?null:selectedStudyLine} refreshRef={studyPaneRefreshRef} disabled={lockedDrawings} onSettings={id=>openDrawingSettings(id,true)} onAction={(id,action)=>drawingAction(id,true,action)} onDone={()=>{selectedStudyLineRef.current=null;setSelectedStudyLine(null);}} />
        {avwapEnabledRef.current && dataRef.current.length > 0 && !dataRef.current.some((candle) => candle.volume > 0) && <div className="chart-or-note">Anchored VWAP needs traded volume</div>}
        {avwapEnabledRef.current && hoveredCandle?.scope === legendScope && hoveredCandle.time != null && <button type="button" className="chart-avwap-anchor" style={{ top: 72 }} onPointerDown={(event) => event.stopPropagation()} onClick={(event) => { event.stopPropagation(); if (hoveredCandle.time != null) setAvwapAnchor(hoveredCandle.time); }}>Move VWAP here</button>}
        {chartStyle === "volume-footprint" && dataRef.current.length > 0 && !dataRef.current.some((candle) => candle.volume > 0) && <div className="chart-or-note">Volume footprint needs traded volume</div>}
        {!isReplay && feedMode === "loading" && !latestCandle && <div className="chart-candle-loading"><CandleLoader label="Loading chart candles" /></div>}
        {isReplay && replaySelecting && replayMarkerX !== null && <>
          {replaySelecting && <div className="replay-future-shade" style={{ left: replayMarkerX }} />}
          <button type="button" className="replay-start-marker replay-drag-marker" style={{ left: replayMarkerX, pointerEvents: replayPlaying ? "none" : "auto" }} aria-label="Play from this candle" onPointerDown={event => {
            if (!replaySelecting) return;
            event.stopPropagation(); event.preventDefault();
            replayDrag.current = { id: event.pointerId, x: event.clientX, moved: false, original: replayStartTime };
            event.currentTarget.setPointerCapture(event.pointerId);
          }} onPointerMove={event => {
            const drag = replayDrag.current;
            if (!drag || drag.id !== event.pointerId) return;
            event.stopPropagation();
            if (Math.abs(event.clientX - drag.x) > 4) drag.moved = true;
            if (!drag.moved) return;
            const rect = chartHost.current?.getBoundingClientRect();
            const logical = rect ? chartApi.current?.timeScale().coordinateToLogical(event.clientX - rect.left) : null;
            if (logical == null) return;
            const index = Math.max(0, Math.min(dataRef.current.length - 2, Math.round(logical)));
            const candle = dataRef.current[index];
            if (candle) onReplayPreview?.(candle.time);
          }} onPointerUp={event => {
            const drag = replayDrag.current; replayDrag.current = null;
            if (!drag) return;
            event.stopPropagation();
            if (event.currentTarget.hasPointerCapture(event.pointerId)) event.currentTarget.releasePointerCapture(event.pointerId);
            if (!drag.moved) onReplayPlay?.();
          }} onPointerCancel={event => {
            const original = replayDrag.current?.original; replayDrag.current = null;
            if (original != null) onReplayPreview?.(original);
            if (event.currentTarget.hasPointerCapture(event.pointerId)) event.currentTarget.releasePointerCapture(event.pointerId);
          }} onClick={event => event.stopPropagation()} onKeyDown={event => {
            if (event.key === "Enter" || event.key === " ") { event.preventDefault(); onReplayPlay?.(); }
            if (replaySelecting && (event.key === "ArrowLeft" || event.key === "ArrowRight")) {
              event.preventDefault(); const index = dataRef.current.findIndex(candle => candle.time === replayStartTime);
              const candle = dataRef.current[Math.max(0, Math.min(dataRef.current.length - 2, index + (event.key === "ArrowLeft" ? -1 : 1)))];
              if (candle) onReplayPreview?.(candle.time);
            }
          }}>{!replayPlaying && <span>Play</span>}</button>
        </>}
        <div className="chart-symbol-legend lightweight-symbol-legend">
          <b>{instrument.name.toUpperCase()} · {timeframe} · {exchangeLabel}</b>
          {legend && (
            <span className="candle-ohlc" aria-label={`Candle OHLC and change from previous ${timeframe} candle close`}>
              <span className="candle-stat">O <i>{legend.candle.open.toFixed(2)}</i></span>
              <span className="candle-stat">H <i>{legend.candle.high.toFixed(2)}</i></span>
              <span className="candle-stat">L <i>{legend.candle.low.toFixed(2)}</i></span>
              <span className="candle-stat">C <i className={legend.candle.close >= legend.candle.open ? "positive" : "negative"}>{legend.candle.close.toFixed(2)}</i></span>
              <i className={`candle-change ${legend.changePercent === null || legend.changePercent === 0 ? "neutral" : legend.changePercent > 0 ? "positive" : "negative"}`}
                aria-label={legend.changePercent === null ? "Previous candle close unavailable" : `${formatCandleChange(legend.changePercent)} from previous ${timeframe} candle close`}>
                {formatCandleChange(legend.changePercent)}
              </i>
            </span>
          )}
          {overlayCompared.length > 0 && compareMode !== "pane" && (
            <div className={`compare-legend-row${compareMode === "percent" ? " is-percent" : ""}`} aria-label="Compared symbols">
              {compareMode === "percent" && (
                <span className="compare-legend-chip is-percent" style={{ color: primaryLineColor }}>
                  <button type="button" className="compare-color-trigger" style={{ background: primaryLineColor }} aria-label={`Change ${instrument.symbol} line color`} onClick={() => setEditingLine("primary")} />
                  <b>{instrument.name}</b>
                </span>
              )}
              {overlayCompared.map((item, index) => {
                const quote = compareMode === "price" ? compareQuote(comparisonData[item.instrumentKey] ?? []) : null;
                const tone = !quote || quote.percent === 0 ? "neutral" : quote.percent > 0 ? "positive" : "negative";
                return (
                  <span key={item.instrumentKey} className={`compare-legend-chip${compareMode === "percent" ? " is-percent" : " is-quote"}`} style={{ color: item.color ?? compareColor(index) }}>
                    <button type="button" className="compare-color-trigger" style={{ background: item.color ?? compareColor(index) }} aria-label={`Change ${item.symbol} line color`} onClick={() => setEditingLine(item.instrumentKey)} />
                    <b>{compareMode === "percent" ? item.name : item.symbol}</b>
                    {compareMode === "price" && (quote ? <><strong>{formatComparePrice(quote.price)}</strong><em className={tone}>{formatCompareDelta(quote.delta)} ({formatCandleChange(quote.percent)})</em></> : <em>—</em>)}
                  </span>
                );
              })}
            </div>
          )}
        </div>
        {!isReplay && <SessionBoard variant="chip" intraday={intraday} enabledShades={enabledSessionShades}
          onToggleShade={id => setEnabledSessionShades(current => current.includes(id) ? current.filter(item => item !== id) : [...current, id])} />}
        {indicatorHost !== undefined ? indicatorHost && createPortal(indicatorLegend, indicatorHost) : indicatorLegend}
        <div ref={drawingCrosshairRef} className="drawing-crosshair" hidden aria-hidden="true"><i /><b /><span /></div>
        {!hiddenDrawings && selectedDrawingId && drawingActions && !placementHint && <DrawingActionBar title={drawingTitle(drawingManager.current?.getSelectedDrawing()?.type??'drawing')} locked={!!drawingManager.current?.getSelectedDrawing()?.options.locked} disabled={lockedDrawings} position={drawingActions} onSettings={()=>openDrawingSettings(selectedDrawingId,false)} onAlert={!isReplay&&onPriceAction&&isSupportedNseInstrumentKey(instrument.instrumentKey)&&!instrument.instrumentKey.startsWith('MCX_FO|')&&['horizontal-ray','horizontal-line'].includes(drawingManager.current?.getSelectedDrawing()?.type??'')?()=>{const item=drawingManager.current?.getSelectedDrawing();const price=item?.anchors[0]?.price;if(item&&Number.isFinite(price)&&price!>0){drawingManager.current?.deselectAll();onPriceAction(price!,'alert',{id:item.id,type:item.type as DrawingAlertSource['type'],text:(item.options as DrawingPresentation).text});}}:undefined} onDuplicate={()=>drawingAction(selectedDrawingId,false,'duplicate')} onLock={()=>drawingAction(selectedDrawingId,false,'lock')} onHide={()=>drawingAction(selectedDrawingId,false,'hide')} onDelete={()=>drawingAction(selectedDrawingId,false,'delete')} onDone={()=>drawingManager.current?.deselectAll()} />}
        {!candlesOnly && onOrderSide && (
          <div className="chart-quick-order-buttons" aria-label="Paper trade controls">
            <button className={`chart-sell-button ${orderTool?.enabled && orderTool.side === "SELL" ? "active" : ""}`} onClick={() => onOrderSide("SELL")}><span>Sell</span><b>{latestCandle?.close.toFixed(2) ?? "—"}</b></button>
            <button className={`chart-buy-button ${orderTool?.enabled && orderTool.side === "BUY" ? "active" : ""}`} onClick={() => onOrderSide("BUY")}><span>Buy</span><b>{latestCandle?.close.toFixed(2) ?? "—"}</b></button>
          </div>
        )}
        {!candlesOnly && tradeMarkerCoordinates.map((marker) => (
          <div
            key={marker.id}
            className={`chart-trade-marker stacked-marker ${marker.side.toLowerCase()} ${marker.role.toLowerCase()} ${marker.direction}`}
            style={{ left: marker.x, top: marker.y }}
            aria-label={`${marker.role === "ENTRY" ? "Entry" : "Exit"} ${marker.side}`}
          >
            <svg width={markerSize} height={markerSize} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d={marker.direction === "up" ? "M12 21V3M5 10L12 3L19 10" : "M12 3V21M5 14L12 21L19 14"} />
            </svg>
          </div>
        ))}
        {!candlesOnly && orderTool?.enabled && riskCoordinates && bracketHeight > 0 && (
          <div className={`chart-risk-tool chart-bracket-tool ${orderTool.side.toLowerCase()} ${hiddenBracket === entryKey ? "bracket-hidden" : ""}`} style={{ right: priceScaleWidth, bottom: "auto", height: bracketHeight }} aria-label="Position target and stop-loss controls">
            {bracketLines.entry !== null && <div className="risk-line risk-entry-line" style={bracketStyle("entry")}>
              <div className="bracket-pill">
                <button type="button" aria-pressed={hiddenBracket === entryKey} aria-label={hiddenBracket === entryKey ? "Show position" : "Hide position"} title={hiddenBracket === entryKey ? "Show position" : "Hide position"} onClick={() => setHiddenBracket(hiddenBracket === entryKey ? "" : entryKey)}>{hiddenBracket === entryKey ? <EyeOff size={11} /> : <Eye size={11} />}</button>
                {hiddenBracket !== entryKey && <button className="bracket-entry-details" type="button" aria-expanded={branchesOpen} aria-label={`${orderTool.quantity} ${entryLabel}, ${entryPnl}, TP/SL`} title="Set take profit and stop loss" onClick={() => setExpandedEntry(branchesOpen ? "" : entryKey)}>
                  <span>{orderTool.quantity}</span><b>{orderTool.side === "BUY" ? "Buy" : "Sell"}</b><span>{entryPnl}</span>
                </button>}
                {onOrderToolExit && <button type="button" aria-label="Close trade" title="Close trade" onClick={onOrderToolExit}><span aria-hidden="true">×</span></button>}
              </div>
            </div>}
            {bracketLevels.map(level => {
              const top = bracketLines[level];
              if (top === null) return null;
              const target = level === "target";
              const label = target ? "take profit" : "stop loss";
              const saved = target ? orderTool.targetPrice : orderTool.stopLossPrice;
              const price = preview?.level === level ? preview.price : saved;
              const amount = price > 0 ? formatRiskPnl(orderToolPnl(orderTool, price)) : null;
              const formatted = price.toLocaleString(orderTool.currency === "USD" ? "en-US" : "en-IN", {
                minimumFractionDigits: 2, maximumFractionDigits: Math.max(2, (orderTool.tickSize ?? .01).toFixed(10).replace(/0+$/, "").split(".")[1]?.length ?? 0),
              });
              return <div key={level} className={`risk-line ${target ? "risk-target-line" : "risk-stop-line"} ${price > 0 ? "" : "bracket-unset"}`} style={bracketStyle(level)}>
                <div className="bracket-pill">
                  <div className="bracket-grip" role="slider" tabIndex={0} aria-label={`Drag ${label} price`} aria-orientation="vertical"
                    aria-valuenow={price || undefined} aria-valuetext={amount ? `${amount} at ${orderTool.currency ?? "INR"} ${formatted}` : "Not set. Drag or use the arrow keys."}
                    title={`Drag ${label}${amount ? ` · Trigger price ${orderTool.currency ?? "INR"} ${formatted}` : ""}`}
                    onPointerDown={event => beginRiskDrag(level, top, event)}
                    onPointerMove={event => moveRiskDrag(level, event)}
                    onPointerUp={event => endRiskDrag(level, event)}
                    onPointerCancel={event => endRiskDrag(level, event)}
                    onLostPointerCapture={event => endRiskDrag(level, event)}
                    onKeyDown={event => {
                      if (event.key !== "ArrowUp" && event.key !== "ArrowDown") return;
                      event.preventDefault();
                      const step = orderTool.tickSize ?? .01;
                      const raw = (price || orderTool.referencePrice || orderTool.entryPrice) + (event.key === "ArrowUp" ? step : -step);
                      const next = bracketPrice(raw, level, orderTool);
                      if (next !== null && next !== price) onOrderToolChange?.(level, next, true);
                    }}>
                    <b>{target ? "Target" : "Stop Loss"}</b><span>{amount ?? "Drag to set"}</span>
                  </div>
                  {saved > 0 && <button type="button" aria-label={`Remove ${label}`} onClick={() => onOrderToolChange?.(level, 0, true)}>×</button>}
                </div>
              </div>;
            })}
          </div>
        )}
      </div>
      {pineDock&&pineDock!=='fullscreen'&&<div className="chart-pine-resizer" role="separator" tabIndex={0} aria-label="Resize Pine Editor" aria-orientation={pineDock==='right'?'vertical':'horizontal'} aria-valuemin={25} aria-valuemax={75} aria-valuenow={Math.round(pineDockSettings[pineDock]*100)}
        onPointerDown={event=>{event.preventDefault();pineResizePointer.current=event.pointerId;event.currentTarget.setPointerCapture(event.pointerId);}}
        onPointerMove={resizePineEditor}
        onPointerUp={event=>{resizePineEditor(event);pineResizePointer.current=null;event.currentTarget.releasePointerCapture(event.pointerId);}}
        onPointerCancel={()=>{pineResizePointer.current=null;}}
        onKeyDown={event=>{if(!['ArrowUp','ArrowDown','ArrowLeft','ArrowRight','Home','End'].includes(event.key))return;event.preventDefault();const next=event.key==='Home'?.25:event.key==='End'?.75:pineDockSettings[pineDock]+(['ArrowLeft','ArrowUp'].includes(event.key)?.025:-.025);changePineDock(current=>resizePineDock(current,pineDock,next));}}/>}
      {pineEditorOpen&&<div className="chart-pine-editor-host" data-docked={!!pineDock}><PineEditor key={`${advancedPine}:${instrument.instrumentKey}:${timeframe}`} advanced={advancedPine} presentation={pineDock?'docked':'overlay'} layout={pineDockSettings.layout} onLayoutChange={pineCanDock?layout=>changePineDock(current=>({...current,layout})):undefined} onRun={previewAdvancedPine} onCancelRun={()=>pinePreview.current?.abort()} candles={dataRef.current} applied={appliedPine} onApply={applyPine} onClose={()=>{pinePreview.current?.abort();setPineEditorOpen(false);}} symbol={instrument.symbol} timeframe={timeframe} theme={chartTheme}/></div>}
    </div>
  );
}
