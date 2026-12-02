import assert from "node:assert/strict";
import * as tradingUniverses from "../lib/trading-universes.ts";
import * as homeQuotes from "../lib/home-quotes.ts";
import * as homePreferences from "../lib/home-preferences.ts";
import * as globalMarkets from "../lib/global-markets.ts";
import * as marketDirectory from "../lib/market-directory.ts";
import * as searchShelf from "../lib/search-shelf.ts";
import { readFile } from "node:fs/promises";
import { createRequire } from "node:module";
import test from "node:test";
import ts from "typescript";
import postcss from "postcss";

const source = (path) => readFile(new URL(`../${path}`, import.meta.url), "utf8");

test("execution summary allocates partial-exit fees and preserves short-trade sides", async () => {
  const { buildClosedTrades, getOrderCharges } = await import("../lib/trade-analytics.ts");
  const require = createRequire(import.meta.url), exports = {};
  const code = ts.transpileModule(await source("components/TradeExecutionSummary.tsx"), { compilerOptions: { module: ts.ModuleKind.CommonJS, jsx: ts.JsxEmit.ReactJSX } }).outputText;
  new Function("require", "exports", code)(id => id === "@/lib/trade-analytics" ? { getOrderCharges } : id === "@/lib/market" ? { formatInr: n => "₹" + n.toFixed(2) } : require(id), exports);
  const entry = { id: "entry", symbol: "TEST", side: "SELL", product: "INTRADAY", quantity: 80, price: 25, createdAt: Date.parse("2026-09-11T04:29:43Z"), charges: { total: 2 } };
  const exit = { ...entry, id: "exit", side: "BUY", quantity: 160, price: 24, createdAt: Date.parse("2026-09-11T04:30:02Z"), charges: { total: 6 } };
  const [trade] = buildClosedTrades([entry, exit]);
  const view = exports.TradeExecutionSummary({ trade, exitOrder: exit });
  const rendered = viewText(view);
  assert.match(rendered, /SELL80 @ ₹25.00/);
  assert.match(rendered, /BUY80 @ ₹24.00/);
  assert.match(rendered, /09:59/);
  assert.match(rendered, /10:00/);
  assert.doesNotMatch(rendered, /09:59:43|10:00:02|Fees/);
  const [pair, result] = view.props.children;
  assert.match(pair.props.children[0].props.title, /09:59:43/);
  assert.match(pair.props.children[1].props.title, /10:00:02/);
  assert.match(result.props.title, /fees ₹5.00 \(₹2.00 \+ ₹3.00\)/);
  assert.equal(pair.props.children.length, 2, "Entry and exit share the compact strip without a slash or fees column");
  assert.equal(view.props.children.length, 2, "Only the execution strip and net result occupy the card grid");
  assert.match(rendered, /\+₹75.00Complete/);
  assert.doesNotMatch(rendered, /160 @/);
});

test("pull refresh uses a passive-safe smooth layer, ignores sideways scroll and only refreshes once", async () => {
  const effects = [], events = new Map(), style = {}, layer = { style: { setProperty: (key, value) => style[key] = value }, dataset: {} };
  const host = { scrollTop: 0, addEventListener: (type, fn, options) => events.set(type, { fn, options }), removeEventListener: type => events.delete(type) };
  const exports = {};
  let raf, calls = 0, complete;
  const code = ts.transpileModule(await source("components/usePullToRefresh.ts"), { compilerOptions: { module: ts.ModuleKind.CommonJS } }).outputText;
  new Function("require", "exports", "requestAnimationFrame", "cancelAnimationFrame", code)(() => ({ useEffect: fn => effects.push(fn), useRef: current => ({ current }) }), exports, fn => { raf = fn; return 1; }, () => { raf = null; });
  exports.usePullToRefresh({ current: host }, { current: layer }, false, () => { calls++; return new Promise(resolve => { complete = resolve; }); });
  const cleanups = effects.map(fn => fn());
  const fire = (type, x = 0, y = 0) => events.get(type).fn({ touches: [{ clientX: x, clientY: y }], target: { closest: () => null }, cancelable: true, preventDefault() {} });
  const paint = () => { const next = raf; raf = null; next?.(); };
  assert.equal(events.get("touchmove").options.passive, false);
  fire("touchstart"); fire("touchmove", 120, 20); fire("touchend"); paint();
  assert.equal(calls, 0);
  fire("touchstart"); fire("touchmove", 0, 70); paint(); fire("touchend"); paint();
  assert.equal(calls, 0, "Short pulls spring back without a request");
  assert.equal(style["--pull-distance"], "0.00px");
  fire("touchstart"); fire("touchmove", 0, 200); paint();
  assert.equal(layer.dataset.pull, "ready");
  assert.ok(parseFloat(style["--pull-distance"]) < 86);
  fire("touchend"); paint();
  assert.equal(layer.dataset.pull, "refreshing"); assert.equal(calls, 1);
  fire("touchstart"); fire("touchmove", 0, 300); fire("touchend");
  assert.equal(calls, 1, "A second gesture cannot overlap a refresh");
  complete(); await new Promise(setImmediate); paint();
  assert.equal(layer.dataset.pull, "idle");
  host.scrollTop = 30; fire("touchstart"); fire("touchmove", 0, 200); fire("touchend");
  assert.equal(calls, 1, "Normal list scrolling is not intercepted");
  cleanups.forEach(fn => fn?.()); assert.equal(events.size, 0);
});

test("Back dismisses trade selection before its parent screen, and Done doesn't consume the next Back", async () => {
  const require = createRequire(import.meta.url);
  const compiled = ts.transpileModule(await source("components/useTransientBack.ts"), { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 } });
  const listeners = new Map();
  const history = [{ original: true }];
  let index = 0, home = 0, deselected = 0;
  const win = {
    addEventListener(type, callback, options) { const entries = listeners.get(type) ?? []; entries.push({ callback, once: options?.once, capture: options === true || options?.capture }); listeners.set(type, entries); },
    removeEventListener(type, callback) { listeners.set(type, (listeners.get(type) ?? []).filter(entry => entry.callback !== callback)); },
    dispatchEvent(event) { let stopped = false; event.stopImmediatePropagation = () => { stopped = true; }; for (const entry of [...(listeners.get(event.type) ?? [])].sort((a, b) => Number(b.capture) - Number(a.capture))) { if (stopped) break; entry.callback(event); if (entry.once) win.removeEventListener(event.type, entry.callback); } return !event.defaultPrevented; },
    history: { get state() { return history[index]; }, pushState(state) { history.splice(++index); history.push(state); }, back() { if (index > 0) index--; queueMicrotask(() => { const event = new Event("popstate"); event.state = history[index]; win.dispatchEvent(event); }); } },
  };
  const cleanups = [];
  const fakeReact = { useRef: current => ({ current }), useEffect: fn => { const cleanup = fn(); if (cleanup) cleanups.push(cleanup); } };
  const layerModule = {};
  const layerCode = ts.transpileModule(await source("lib/back-layers.ts"), { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 } }).outputText;
  new Function("exports", "window", layerCode)(layerModule, win);
  const exports = {};
  new Function("require", "exports", "window", "document", compiled.outputText)(name => name === "@/lib/back-layers" ? layerModule : name === "react" ? fakeReact : name === "@capacitor/core" ? { Capacitor: { isNativePlatform: () => false } } : require(name), exports, win, { querySelector: () => null });
  exports.useTransientBack(true, () => home++);
  await new Promise(setImmediate);
  exports.useTransientBack(true, () => deselected++);
  await new Promise(setImmediate);
  win.history.back(); await new Promise(setImmediate);
  assert.equal(deselected, 1); assert.equal(home, 0);
  cleanups.pop()();
  win.history.back(); await new Promise(setImmediate);
  assert.equal(home, 1);
  cleanups.pop()();
  exports.useTransientBack(true, () => home++); await new Promise(setImmediate);
  exports.useTransientBack(true, () => deselected++); await new Promise(setImmediate);
  cleanups.pop()(); // Done
  await new Promise(setImmediate);
  assert.equal(home, 1, "Done must not close the parent screen");
  win.history.back(); await new Promise(setImmediate);
  assert.equal(home, 2, "No lingering cleanup listener may swallow the next Back");
  cleanups.pop()();

  let committing = true, closed = 0;
  exports.useTransientBack(true, () => {
    if (committing) return false;
    closed++;
  });
  await new Promise(setImmediate);
  win.history.back(); await new Promise(setImmediate);
  assert.equal(closed, 0, "A pending order keeps its dialog");
  assert.ok(win.history.state.papertradeLayer, "Browser Back remains attached to the pending order");
  committing = false;
  win.history.back(); await new Promise(setImmediate);
  assert.equal(closed, 1);
  cleanups.pop()();
});

test("holding a trade selects it once, while taps, scrolling and cancelled holds stay safe", async () => {
  const require = createRequire(import.meta.url);
  const compiled = ts.transpileModule(await source("components/LongPressTradeRow.tsx"), { compilerOptions: { module: ts.ModuleKind.CommonJS, jsx: ts.JsxEmit.ReactJSX } });
  let pending = null, selected = 0, clicked = 0;
  const effects = [];
  const fakeReact = { useRef: (current) => ({ current }), useEffect: (fn) => { effects.push(fn()); } };
  const exports = {};
  new Function("require", "exports", "setTimeout", "clearTimeout", "navigator", compiled.outputText)((name) => name === "react" ? fakeReact : require(name), exports, (fn, delay) => { assert.equal(delay, 500); pending = fn; return 1; }, () => { pending = null; }, {});
  const row = exports.LongPressTradeRow({ onLongPress: () => selected++, onClick: () => clicked++ });
  const event = { button: 0, isPrimary: true, clientX: 10, clientY: 10, target: { closest: () => null }, preventDefault() {}, stopPropagation() {} };
  row.props.onPointerDown(event);
  pending();
  row.props.onPointerUp(event);
  row.props.onClick(event);
  assert.equal(selected, 1);
  assert.equal(clicked, 0, "Release must not open chart or deselect");
  row.props.onPointerDown(event);
  row.props.onPointerUp(event);
  assert.equal(pending, null);
  row.props.onClick(event);
  assert.equal(clicked, 1);
  row.props.onPointerDown(event);
  row.props.onPointerMove({ ...event, clientY: 30 });
  assert.equal(pending, null, "Scrolling cancels selection");
  row.props.onPointerDown(event);
  row.props.onPointerCancel(event);
  assert.equal(pending, null);
  row.props.onPointerDown({ ...event, target: { closest: () => ({}) } });
  assert.equal(pending, null, "Child controls must not select the parent");
  effects.forEach((cleanup) => cleanup?.());
  const target = {};
  row.props.onKeyDown({ target, currentTarget: target, shiftKey: true, key: " ", preventDefault() {}, stopPropagation() {} });
  assert.equal(selected, 2, "Keyboard users can select without the removed header button");
});

test("welcome artwork uses each user's own name with a safe generic fallback", async () => {
  const compiled = ts.transpileModule(await source("components/WelcomeScreen.tsx"), { compilerOptions: { module: ts.ModuleKind.CommonJS, jsx: ts.JsxEmit.ReactJSX } }).outputText;
  const exports = {}, require = createRequire(import.meta.url);
  new Function("require", "exports", compiled)(id => id === "./BrandMark" ? { BrandMark: () => null } : id === "./CandleLoader" ? { CandleLoader: () => null } : require(id), exports);
  assert.match(viewText(exports.WelcomeScreen({ name: "  Asha Sharma " })), /Before you begin, Asha/);
  assert.doesNotMatch(viewText(exports.WelcomeScreen({ name: "Asha Sharma" })), /Rajkumar|Sharma/);
  for (const name of [undefined, "", "   ", 123]) assert.match(viewText(exports.WelcomeScreen({ name })), /before you begin/i);
  const disclaimer = viewText(exports.WelcomeScreen({ name: "Asha Sharma" }));
  assert.match(disclaimer, /Before you begin, AshaSEBI disclaimer/);
  assert.match(disclaimer, /not a SEBI-registered Investment Adviser or Research Analyst/);
  assert.doesNotMatch(disclaimer, /I Understand|acknowledgement|Welcome back/);
  const css = await source("app/refinements.css");
  assert.match(css, /prefers-reduced-motion: reduce/);
  assert.match(css, /welcome-candle-pulse/);
});

test("normal launches open Home while the selected chart timeframe remains the user's choice", async () => {
  const dashboard = await source("components/TradingDashboard.tsx");
  assert.match(dashboard, /Normal launches begin at Home/);
  assert.match(dashboard, /setHomeOpen\(true\);[\s\S]+setSidebarOpen\(false\);[\s\S]+setMarketsOpen\(false\);[\s\S]+setPnlOpen\(false\);/);
  assert.match(dashboard, /timeframe,[\s\S]+localStorage\.setItem\(userPreferenceKey/);
  assert.match(dashboard, /const pnlReviewTimeframe = timeframe/);
  assert.doesNotMatch(dashboard, /setTimeframe\("5m"\)/);
  assert.match(dashboard, /searchParams\.delete\("screen"\)/);
});

test("cold chart startup reads the saved hour before writing URL or storage defaults", async () => {
  const { readChartTimeframe, saveChartTimeframe } = await import("../lib/chart-timeframe-preference.ts");
  const values = new Map();
  const storage = { getItem: key => values.get(key) ?? null, setItem: (key, value) => values.set(key, value) };
  const selectors = await source("components/CompactSelectors.tsx");
  const periods = JSON.parse(selectors.match(/CHART_TIMEFRAMES = (\[[^\]]+\])/)[1]);
  for (const period of periods) {
    saveChartTimeframe(storage, "all-periods", period);
    assert.equal(readChartTimeframe(storage, "all-periods", "5m", "5m"), period);
  }
  saveChartTimeframe(storage, "asha", "1H");
  // A stale cloud chart or old startup URL cannot replace the explicit local selection.
  assert.equal(readChartTimeframe(storage, "asha", "5m", "5m"), "1H");
  assert.equal(readChartTimeframe(storage, "another-user", null, undefined), "5m");
  saveChartTimeframe(storage, "asha", "1D");
  assert.equal(readChartTimeframe(storage, "asha", null, "5m"), "1D");
  saveChartTimeframe(storage, "asha", "invalid");
  assert.equal(readChartTimeframe(storage, "asha", null, undefined), "1D");
  saveChartTimeframe(storage, "asha", "1H");
  const dashboard = await source("components/TradingDashboard.tsx");
  const ast = ts.createSourceFile("dashboard.tsx", dashboard, ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX);
  const effects = [];
  const walk = node => {
    if (ts.isCallExpression(node) && node.expression.getText(ast) === "useEffect") effects.push(node.getText(ast));
    ts.forEachChild(node, walk);
  };
  walk(ast);
  const startup = effects.find(text => text.includes("const applyRequestedChart"));
  const urlWriter = effects.find(text => text.includes("const currentState = window.history.state"));
  const timers = [], writes = [];
  const instrument = { symbol: "RELIANCE", instrumentKey: "TEST", assetType: "EQUITY" };
  const scope = {
    localStorage: storage, user: { id: "asha" }, periods: ["5m", "1H", "1D"], instruments: [instrument],
    selected: instrument, timeframe: "5m", workspaceMode: "trade", chartPreferencesReady: false,
    LAST_CHART_STORAGE_KEY: "papertrade-last-chart", pendingChartRestoreRef: { current: null },
    readChartTimeframe, URL, URLSearchParams,
    useEffect: callback => callback(),
    setTimeframe: value => { scope.timeframe = value; },
    setChartPreferencesReady: value => { scope.chartPreferencesReady = value; },
    setSelected: value => { scope.selected = value; },
    window: {
      location: { href: "https://papertrade.test/", search: "" },
      setTimeout: callback => { timers.push(callback); return timers.length; }, clearTimeout() {},
      history: { state: {}, replaceState: (state, unused, url) => { writes.push(String(url)); scope.window.location.href = String(url); scope.window.location.search = new URL(url).search; } },
    },
  };
  const run = expression => new Function("scope", `with (scope) { ${ts.transpileModule(expression, { compilerOptions: { target: ts.ScriptTarget.ES2022 } }).outputText} }`)(scope);
  run(startup);
  run(urlWriter);
  assert.equal(writes.length, 0, "Mount must not write 5m before asynchronous restoration");
  timers.forEach(callback => callback());
  assert.equal(scope.timeframe, "1H");
  run(urlWriter);
  assert.match(writes.at(-1), /timeframe=1H/);
});

test("compact trade cards retain execution facts and only show the selection toolbar when selecting", async () => {
  const dashboard = await source("components/TradingDashboard.tsx");
  assert.doesNotMatch(dashboard, /pnl-dismiss-row|Order book positions|Hold a trade to select it/);
  assert.match(dashboard, /visiblePnlTrades.length && selectingTrades && <div/);
  assert.match(dashboard, /<TradeExecutionSummary trade={trade} exitOrder={paperOrdersById.get\(trade.id\)}/);
  assert.match(dashboard, /<TradeReviewDialog/);
  assert.match(dashboard, /className="stock-identity pnl-stock-chart-link"/);
  assert.match(dashboard, /Open \$\{trade\.symbol\} price chart/);
  assert.match(dashboard, /Open \$\{trade\.symbol\} entry and exit trade chart/);
  assert.match(dashboard, /className="pnl-review-executions"/);
  const summary = await source("components/TradeExecutionSummary.tsx");
  for (const detail of ["trade.quantity", "trade.entryPrice", "trade.exitPrice", "trade.openedAt", "trade.closedAt", "trade.charges", "trade.netPnl"]) assert.ok(summary.includes(detail), detail);
  const polish = await source("app/polish.css");
  assert.match(polish, /pnl-execution-pair::before[^}]+ENTRY & EXIT CHART/);
  assert.match(polish, /pnl-history-tabs button\.active[^}]+var\(--purple-soft\)/);
  assert.match(polish, /fno-list-tabs button\.active[^}]+var\(--studio-accent/);
});

test("chart brackets start with entry only and commit protection only after a completed drag", async () => {
  const [chart, dashboard, layout, css] = await Promise.all([source("components/MarketChart.tsx"), source("components/TradingDashboard.tsx"), source("app/layout.tsx"), source("app/chart-brackets.css")]);
  assert.doesNotMatch(dashboard, /defaultProtectionPrices|automaticProtection/);
  assert.match(dashboard, /activeRiskToolEnabled = selectedPosition.quantity > 0/);
  assert.match(dashboard, /targetPrice: selectedProtection\?\.targetPrice \?\? 0/);
  assert.match(chart, /branchesOpen && bracketLines\.entry !== null/);
  assert.match(chart, /setExpandedEntry\(branchesOpen \? "" : entryKey\)/);
  assert.match(chart, /event.type === "pointerup" \? riskPriceAt\(event.clientY\) : null/);
  assert.doesNotMatch(chart, /onOrderToolChange\?\.\(level, price, false\)/);
  assert.match(dashboard, /if \(!committed \|\| selectedPosition.quantity <= 0/);
  assert.match(dashboard, /paper order placed/);
  assert.match(layout, /chart-brackets.css/);
  assert.match(css, /\.bracket-grip[^}]*touch-action: none/);
});

test("chart protection respects long and short triggers, tick sizes and tightly spaced handles", async () => {
  const { bracketPrice, bracketLabelPositions } = await import("../lib/chart-brackets.ts");
  const long = { side: "BUY", entryPrice: 99, referencePrice: 100.05, tickSize: .05 };
  assert.equal(bracketPrice(100, "target", long), 100.1);
  assert.equal(bracketPrice(101, "stopLoss", long), 100);
  const short = { ...long, side: "SELL", tickSize: .0025 };
  assert.equal(bracketPrice(105, "target", short), 100.0475);
  assert.equal(bracketPrice(100, "stopLoss", short), 100.0525);
  assert.equal(bracketPrice(0, "target", { ...short, referencePrice: .0025 }), null);
  assert.deepEqual(bracketLabelPositions({ entry: 125, target: 124, stopLoss: 126 }, 250), { entry: 125, target: 79, stopLoss: 171 });
  assert.deepEqual(bracketLabelPositions({ entry: 1, stopLoss: 0, target: 3 }, 180), { entry: 69, stopLoss: 23, target: 115 });
});

// Render the real component functions with deterministic hooks. This exercises
// their actual event handlers and state transitions without a browser or feed.
async function componentHarness(path, name, initialStates = []) {
  const require = createRequire(import.meta.url);
  const states = [...initialStates];
  const refs = [];
  let stateIndex = 0;
  let refIndex = 0;
  let effects = [];
  const react = {
    ...require("react"),
    useState(initial) {
      const index = stateIndex++;
      if (!(index in states)) states[index] = typeof initial === "function" ? initial() : initial;
      return [states[index], (next) => { states[index] = typeof next === "function" ? next(states[index]) : next; }];
    },
    useRef(initial) { const index = refIndex++; return refs[index] ??= { current: initial }; },
    useMemo: (callback) => callback(),
    useCallback: (callback) => callback,
    useEffect: (callback) => effects.push(callback),
  };
  const mocks = {
    react,
    "@/lib/trading-universes": tradingUniverses,
    "./WorkspaceNavigation": { useWorkspaceNavigation: () => null, useScreenField: (_key, initial) => react.useState(initial) },
    "./WorkspaceListPicker": { WorkspaceListPicker: () => null },
    "./useTransientBack": { useTransientBack() {}, hasTransientBackLayer() { return false; }, TRANSIENT_BACK_EVENT: "papertrade:dismiss-layer" },
    "./CandleLoader": { CandleLoader: () => null },
    "./usePullToRefresh": { usePullToRefresh() {} },
    "@/components/StockLogo": { StockLogo: () => null },
    "@/lib/home-quotes": homeQuotes,
    "@/lib/home-preferences": homePreferences,
    "@/lib/global-markets": globalMarkets,
    "@/lib/market-directory": marketDirectory,
    "@/lib/search-shelf": searchShelf,
    "@/lib/equity-watch": { volumeLabel: () => "" },
    "./MarketDirectory": { MarketDirectory: () => null },
    "@/lib/delta-option-list": await import("../lib/delta-option-list.ts"),
    "./DeltaOptionList": { DeltaOptionList: () => null },
    "./MetalSpotDialog": { MetalSpotDialog: () => null },
    "./OptionStrategyButton": { OptionStrategyButton: () => null },
    "@/lib/metal-spot": await import("../lib/metal-spot.ts"),
    "@/lib/spread-chain-client": { BINANCE_SILVER_ROOT: "XAGUSDT" },
    "./HomeActivity": { HomeActivity: () => null },
    "./HomeDerivatives": { HomeDerivatives: () => null },
    "./DesktopMarketVisuals": { DesktopPriceLine: () => null, DesktopPercentGauge: () => null },
    "./useDesktopBrowser": { useDesktopBrowser: () => false },
    "@/lib/visible-polling": { startVisiblePolling: () => () => {} },
    "@/lib/commodity-discovery": await import("../lib/commodity-discovery.ts"),
    "./IndiaPulse": { IndiaPulse: () => null, IndiaFlows: () => null },
    "./MarketMovers": { MarketMovers: () => null },
    "./EquityWatch": { EquityWatch: () => null },
    "./BulkDeals": { BulkDeals: () => null },
    "./SectorHeat": { SectorHeat: () => null },
    "./SessionBoard": { SessionBoard: () => null },
    "@/lib/global-order-engine": { formatUsd: value => `$${Number(value).toFixed(2)}` },
    "@/components/MarketSectionTabs": { MarketSectionTabs: () => null },
    "@/lib/market": { formatInr: String, deriveNetChange: () => 0, formatSignedMarketMove: String },
    "@/lib/nimble-scanner": { NIMBLE_STRATEGIES: {
      "ema-30-50-100": { label: "EMA", description: "EMA", timeframe: "1D" },
      "rsi-divergence-daily": { label: "RSI", description: "RSI", timeframe: "1D" },
    } },
  };
  const compiled = ts.transpileModule(await source(path), { compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.CommonJS, jsx: ts.JsxEmit.ReactJSX } });
  const exports = {};
  new Function("require", "exports", compiled.outputText + (name === "ScannerResults" ? "\nexports.ScannerResults = ScannerResults;" : ""))((id) => mocks[id] ?? require(id), exports);
  return {
    states,
    render(props) { stateIndex = 0; refIndex = 0; effects = []; return exports[name](props); },
    runEffects() { return effects.map((effect) => effect()); },
  };
}

function elements(view) {
  if (Array.isArray(view)) return view.flatMap(elements);
  if (!view || typeof view !== "object") return [];
  return [view, ...elements(view.props?.children)];
}

function viewText(view) {
  if (Array.isArray(view)) return view.map(viewText).join("");
  if (view && typeof view === "object") return viewText(view.props?.children);
  return typeof view === "string" || typeof view === "number" ? String(view) : "";
}

test("each Home market-pulse card opens its own index, not the last chart", async () => {
  const harness = await componentHarness("components/HomeWorkspace.tsx", "HomeWorkspace");
  const selected = [];
  const symbols = ["NIFTY", "BANKNIFTY", "SENSEX"];
  const props = {
    indices: symbols.map((symbol) => ({ symbol, label: symbol, price: null, points: null, changePercent: null, live: false })),
    stockOptions: [], cards: { market: true, portfolio: false },
    onOpenStock: (symbol) => selected.push(symbol),
  };
  const landing = harness.render(props);
  elements(landing).find(node => node.type === "button" && viewText(node).trim() === "Indian markets").props.onClick();
  const view = harness.render(props);
  const cards = elements(view).filter((node) => node.props?.className === "home-index-card");
  assert.equal(cards.length, 3);
  cards.forEach((card) => card.props.onClick());
  assert.deepEqual(selected, symbols);
});

test("Home separates Indian and crypto wallets, search, and add-cash target", async () => {
  const harness = await componentHarness("components/HomeWorkspace.tsx", "HomeWorkspace");
  const props = {
    indices: [{symbol: 'NIFTY', label: 'NIFTY', price: 1, points: 0, changePercent: 0, live: false}],
    stockOptions: [{symbol: 'RELIANCE', name: 'Reliance', instrumentKey: 'NSE_EQ|1', categories: []}, {symbol: 'BTCUSD', name: 'Bitcoin', instrumentKey: 'DELTA|BTCUSD', categories: []}],
    cards: {market: true, portfolio: false}, balance: 1000, globalWallet: 500, globalWalletError: '', globalAvailable: 450,
    globalPositions: [], globalOpenOrders: 0, globalOpenPnl: 0, globalPnlComplete: true,
    onAddCash() {}, onOpenStock() {},
  };
  let view = harness.render(props);
  assert.equal(elements(view).filter(node => node.props?.className === 'home-index-card').length, 0);
  const choices = elements(view).find(node => node.props?.className === 'home-desk-markets');
  assert.equal(choices.props.children[0].props['aria-pressed'], true);
  choices.props.children[2].props.onClick();
  view = harness.render(props);
  assert.equal(elements(view).filter(node => node.props?.className === 'home-index-card').length, 0);
  assert.ok(elements(view).some(node => node.props?.className?.includes('home-global-account')));
  assert.ok(elements(view).some(node => node.props?.placeholder?.startsWith('Search crypto')));
  assert.equal(elements(view).some(node => node.props?.className === 'home-wallet-card'), false);
});

test("crypto directory shows only crypto and opens the original chart symbol", async () => {
  const harness = await componentHarness("components/MarketDirectory.tsx", "MarketDirectory");
  const opened = [];
  const make = (symbol, name, tag) => ({ symbol, name, categories: ['GLOBAL', tag], instrumentKey: `DELTA|${symbol}`, assetType: 'FUTURE' });
  const props = {market: 'global', instruments: [make('AAPLXUSD','Apple','US_MARKET'), make('BTCUSD','Bitcoin','CRYPTO'), make('XAUTUSD','Gold','METAL')], onOpen: symbol => opened.push(symbol)};
  const view = harness.render(props);
  const rows = elements(view).filter(node => node.props?.className === 'market-directory-row');
  assert.equal(rows.length, 1);
  assert.match(viewText(rows[0]), /Bitcoin/);
  rows[0].props.onClick();
  assert.deepEqual(opened, ['BTCUSD']);
  const tabs = elements(view).find(node => node.props?.className === 'market-directory-tabs');
  assert.match(viewText(tabs), /Crypto.*Options/);
  assert.doesNotMatch(viewText(tabs), /US markets/);
  const metalsTab = elements(tabs).find(node => node.type === 'button' && /Gold & silver/.test(viewText(node)));
  metalsTab.props.onClick();
  const metals = harness.render(props);
  assert.match(viewText(metals), /XAUUSD/);
  assert.match(viewText(metals), /XAGUSD/);
  assert.match(viewText(metals), /XAUTUSD/);
  assert.doesNotMatch(viewText(metals), /AAPLXUSD/);
});

test("index row keyboard navigation does not swallow the watchlist-star action", async () => {
  const item = { symbol: "NIFTY", name: "Nifty 50", instrumentKey: "NSE_INDEX|Nifty 50", underlyingType: "INDEX" };
  const harness = await componentHarness("components/FnoListsWorkspace.tsx", "FnoListsWorkspace", ["indices", [item], false]);
  const selected = [];
  const starred = [];
  const view = harness.render({ quotes: {}, starredSymbols: new Set(), onSelect: (value) => selected.push(value), onStar: (value) => starred.push(value) });
  const row = elements(view).find((node) => node.props?.role === "button");
  const star = elements(row).find((node) => node.type === "button");
  const rowTarget = {};
  for (const key of ["Enter", " "]) {
    row.props.onKeyDown({ key, target: star, currentTarget: rowTarget, preventDefault: () => assert.fail("Do not consume the star's key") });
  }
  star.props.onClick({ stopPropagation() {} });
  assert.deepEqual(starred, [item]);
  assert.deepEqual(selected, []);
  let prevented = 0;
  for (const key of ["Enter", " "]) row.props.onKeyDown({ key, target: rowTarget, currentTarget: rowTarget, preventDefault: () => prevented++ });
  assert.deepEqual(selected, [item, item]);
  assert.equal(prevented, 2, "Space should activate without scrolling");
  assert.ok(elements(row).some((node) => node.props?.className === "fno-symbol-identity"));
});

test("scanner runs automatically; empty success clears old matches; failure keeps their original date", async (t) => {
  const originalWindow = Object.getOwnPropertyDescriptor(globalThis, "window");
  const originalDocument = Object.getOwnPropertyDescriptor(globalThis, "document");
  const originalNavigator = Object.getOwnPropertyDescriptor(globalThis, "navigator");
  let automaticRefresh;
  Object.defineProperty(globalThis, "document", { configurable: true, value: { visibilityState: "visible", addEventListener() {}, removeEventListener() {} } });
  Object.defineProperty(globalThis, "navigator", { configurable: true, value: { onLine: true } });
  const storage = new Map([["papertrade-market-scanner-mode-v1", "manual"]]);
  Object.defineProperty(globalThis, "window", { configurable: true, value: {
    localStorage: { getItem: (key) => storage.get(key) ?? null, setItem: (key, value) => storage.set(key, value) },
    setTimeout, clearTimeout, setInterval: callback => { automaticRefresh = callback; return 1; }, clearInterval() {}, addEventListener() {}, removeEventListener() {},
  } });
  t.after(() => { if (originalWindow) Object.defineProperty(globalThis, "window", originalWindow); else delete globalThis.window; });
  t.after(() => {
    if (originalDocument) Object.defineProperty(globalThis, "document", originalDocument); else delete globalThis.document;
    if (originalNavigator) Object.defineProperty(globalThis, "navigator", originalNavigator); else delete globalThis.navigator;
  });
  let payload = { ok: true, rows: [], fetchedAt: "2026-09-07T10:00:00.000Z" };
  const fetchMock = t.mock.method(globalThis, "fetch", async () => ({ ok: payload.ok, json: async () => payload }));
  const props = { universe: "Nifty 50 stocks", activeScanner: "VOLUME", scrollHost: {current:null}, group: "TRADING", stockUniverse: [{ symbol: "DEMO", name: "Demo", instrumentKey: "NSE_EQ|INE123", categories: [] }], quotes: {}, onQuoteKeysChange() {} };
  const harness = await componentHarness("components/MarketsWorkspace.tsx", "ScannerResults");
  const render = () => harness.render(props);
  const refresh = async () => {
    automaticRefresh();
    await new Promise(setImmediate);
  };
  const initial = render();
  assert.equal(elements(initial).find((node) => node.props?.role === "switch"), undefined);
  const cleanups = harness.runEffects();
  await new Promise(setImmediate);
  assert.equal(fetchMock.mock.callCount(), 1, "The scanner starts automatically without a switch");

  const previous = { rows: [{ symbol: "DEMO", name: "Demo", instrumentKey: "NSE_EQ|INE123", lastPrice: 100, changePercent: 1 }], scannedAt: "2026-09-07T09:00:00.000Z" };
  harness.states[0] = { VOLUME: previous };
  await refresh();
  assert.deepEqual(harness.states[0].VOLUME.rows, []);
  assert.equal(harness.states[0].VOLUME.scannedAt, payload.fetchedAt);
  assert.equal(harness.states[0].VOLUME.error, undefined);
  assert.match(viewText(render()), /No stocks pass this scan/);

  harness.states[0] = { VOLUME: previous };
  payload = { ok: false, error: { message: "Feed temporarily unavailable" } };
  await refresh();
  assert.deepEqual(harness.states[0].VOLUME.rows, previous.rows);
  assert.equal(harness.states[0].VOLUME.scannedAt, previous.scannedAt);
  assert.equal(harness.states[0].VOLUME.error, payload.error.message);
  assert.match(viewText(render()), /Refresh failed/);
  cleanups.forEach((cleanup) => { if (typeof cleanup === "function") cleanup(); });
});

test("Watchlists and Scanners have distinct views with scanner categories one level below", async () => {
  const input = await source("components/MarketSectionTabs.tsx");
  const exports = {};
  const compiled = ts.transpileModule(input, { compilerOptions: { module: ts.ModuleKind.CommonJS, jsx: ts.JsxEmit.ReactJSX } });
  new Function("require", "exports", compiled.outputText)(createRequire(import.meta.url), exports);
  const actions = [];
  const view = exports.MarketSectionTabs({ active: "WATCHLIST", scannerGroup: "INVESTMENT", onChange: section => actions.push(section) });
  const buttons = elements(view).filter(node => node.type === "button");
  assert.deepEqual(buttons.map(button => viewText(button)), ["Watchlists", "Scanners"]);
  buttons[1].props.onClick();
  assert.deepEqual(actions, ["INVESTMENT"]);
  const scanned = exports.MarketSectionTabs({ active: "TRADING", onChange() {} });
  const categories = elements(scanned).filter(node => node.props?.["aria-pressed"] !== undefined);
  assert.equal(categories.length, 2);
  assert.equal(categories[0].props["aria-pressed"], true);
});

test("Watchlist stays in Markets navigation and retains saved-list controls", async () => {
  const dashboard = await source("components/TradingDashboard.tsx");
  const markets = await source("components/MarketsWorkspace.tsx");
  assert.doesNotMatch(dashboard, /top-watchlist-button/);
  assert.match(dashboard, /const marketNavigationActive = activeNavigationSection === "markets" \|\| activeNavigationSection === "watchlist"/);
  assert.match(dashboard, /<MarketSectionTabs scannerGroup={marketsInitialGroup} active="WATCHLIST"/);
  assert.match(dashboard, /onOpenWatchlist={\(\) => openNavigationSection\("watchlist"\)}/);
  assert.match(dashboard, /marketNavigationActive \? 2/);
  assert.match(dashboard, /setSidebarOpen\(section === "watchlist"\)/);
  assert.match(dashboard, /removeStockFromCustomWatchlist/);
  assert.match(dashboard, /<WatchlistSelector/);
  assert.match(markets, /<MarketSectionTabs active={props.group}/);
  assert.match(markets, /props.onOpenWatchlist\(\)/);
});

test("scanner removes redundant controls while keeping automatic and pull refresh", async () => {
  const markets = await source("components/MarketsWorkspace.tsx");
  assert.doesNotMatch(markets, /market-command-hero|scanner-active-story|ACTIVE STRATEGY|Close markets/);
  assert.doesNotMatch(markets, /scanner-auto-switch|scanner-run-button|scanner-run-row/);
  assert.match(markets, /const scanMode = "auto"/);
  assert.match(markets, /window.setInterval\(scanWhenReady, AUTO_SCAN_INTERVAL_MS\)/);
  assert.doesNotMatch(markets, /showStrategyInfo|activeStrategyDescription|scanner-strategy-details|scanner-inline-error/);
  assert.match(markets, /runSelectedScan\(undefined, true\)/);
  assert.match(markets, /usePullToRefresh\(scrollHost, pullStageRef/);
  assert.match(markets, /Pull down to refresh/);
});

test("compact styling uses theme colours and preserves readable, scrollable controls", async () => {
  const style = await source("app/compact-workspaces.css");
  const tree = postcss.parse(style);
  assert.match(await source("app/layout.tsx"), /import "\.\/compact-workspaces.css"/);
  const declarations = (selector) => {
    const result = {};
    tree.walkRules(selector, (rule) => rule.walkDecls((decl) => { result[decl.prop] = decl.value; }));
    return result;
  };
  assert.equal(declarations(".market-section-tabs button")["min-height"], "44px");
});

test("studio theme covers every workspace without replacing navigation or scroll geometry", async () => {
  const style = await source("app/studio-theme.css");
  const tree = postcss.parse(style);
  const layout = await source("app/layout.tsx");
  assert.ok(layout.indexOf('import "./studio-theme.css"') > layout.indexOf('import "./compact-workspaces.css"'));
  for (const selector of [".home-workspace", ".trade-cockpit", ".fno-focus-workspace", ".market-discovery-panel", ".holdings-overview-card", ".pnl-calendar-card", ".notification-center-panel", ".more-menu-panel", ".auth-screen"]) {
    assert.ok(style.includes(selector), `Missing themed surface: ${selector}`);
  }
  // Workspace geometry belongs in the layout styles.
  tree.walkDecls((decl) => assert.ok(!["position", "z-index", "overflow", "display", "inset"].includes(decl.prop), `${decl.prop} must stay in the layout styles`));
  assert.doesNotMatch(style, /animation:|!important/);
});

test("light and dark studio text meet normal-text contrast on their surfaces", async () => {
  const light = postcss.parse(await source("app/globals.css"));
  const dark = postcss.parse(await source("app/studio-theme.css"));
  const values = (tree, selector) => {
    const result = {};
    tree.walkRules(selector, (rule) => rule.walkDecls((decl) => { result[decl.prop] = decl.value; }));
    return result;
  };
  const luminance = (hex) => {
    const rgb = hex.slice(1).match(/../g).map((pair) => parseInt(pair, 16) / 255).map((c) => c <= .04045 ? c / 12.92 : ((c + .055) / 1.055) ** 2.4);
    return rgb[0] * .2126 + rgb[1] * .7152 + rgb[2] * .0722;
  };
  for (const theme of [values(light, ":root"), values(dark, '.terminal-shell[data-theme="neon"]')]) {
    for (const text of ["--ink", "--muted", "--purple"]) {
      for (const surface of ["--studio-canvas", "--studio-panel", "--studio-raised"]) {
        const pair = [luminance(theme[text]), luminance(theme[surface])].sort((a, b) => b - a);
        assert.ok((pair[0] + .05) / (pair[1] + .05) >= 4.5, `${text} on ${surface} must be readable`);
      }
    }
  }
});

test("chart creation and theme changes both use the navy canvas and preserve candle colours", async () => {
  const chart = await source("components/MarketChart.tsx");
  assert.equal(chart.match(/color: neon \? "#0c142b" : "#ffffff"/g)?.length, 2);
  assert.equal(chart.match(/textColor: neon \? "#a4adc7"/g)?.length, 2);
  assert.match(chart, /upColor: "#00a67e"/);
  assert.match(chart, /downColor: "#f04458"/);
});

test("portfolio exposes complete history filters and a separate open-position exit action", async () => {
  const dashboard = await source("components/TradingDashboard.tsx");
  const home = await source("components/HomeWorkspace.tsx");
  assert.match(home, /Closed trades/);
  assert.match(home, /onOpenTradeHistory/);
  assert.match(dashboard, /setPnlHistoryOnly\(true\)/);
  const shortcut = dashboard.slice(dashboard.indexOf("onOpenTradeHistory={() =>"), dashboard.indexOf("onOpenPnl={asset =>"));
  assert.match(shortcut, /setPnlTradeMenuId\(null\)/);
  assert.doesNotMatch(shortcut, /closedTrades\[0\]/);
  assert.match(home, /className="home-today-pnl" onClick={onOpenPositions}/);
  assert.match(dashboard, /pnlHistoryOnly \? "history-only"/);
  assert.match(dashboard, /pnlHistoryFilter === "profit"/);
  assert.match(dashboard, /pnlHistoryFilter === "loss"/);
  assert.match(dashboard, /className="position-exit-button"/);
  assert.match(dashboard, /exitPosition\(position\.quantity, \{ symbol: position\.symbol/);
  assert.match(dashboard, /aria-expanded={selectingTrades \? undefined : menuOpen}/);
  assert.match(dashboard, /role={selectingTrades \? "checkbox" : "button"}/);
  assert.doesNotMatch(dashboard, /selectedPnlDateKey && <div className="pnl-trade-list"/);
});

test("portfolio controls ship styled confirmation, aligned identities and a quantity margin estimate", async () => {
  const [layout, css, dialog, dashboard] = await Promise.all([source("app/layout.tsx"), source("app/portfolio-controls.css"), source("components/TradeDeleteDialog.tsx"), source("components/TradingDashboard.tsx")]);
  assert.match(layout, /import "\.\/portfolio-controls\.css"/);
  assert.match(css, /\.position-chart-link > \.stock-identity\s*\{[^}]*flex-direction: row/s);
  assert.match(css, /\.trade-delete-dialog::backdrop/);
  assert.match(dialog, /showModal\(\)/);
  assert.match(dialog, /cancelRef\.current\?\.focus\(\)/);
  assert.match(dialog, /disabled={Boolean\(error\) \|\| !count}/);
  assert.match(dashboard, /verifiedLivePrice \? formatInr\(estimatedFundsRequired\) : "—"/);
  assert.match(dashboard, /useTransientBack\(Boolean\(pendingDeleteIds && pnlOpen\), \(\) => setPendingDeleteIds\(null\)\)/);
});

test("cash charts discover F&O eligibility regardless of where a symbol was opened", async () => {
  const dashboard = await source("components/TradingDashboard.tsx");
  assert.match(dashboard, /fetch\("\/api\/upstox\/fno-underlyings"/);
  assert.match(dashboard, /const selectedFnoUnderlying = useMemo/);
  assert.match(dashboard, /fnoUnderlyings\.find\(\(item\) => item\.instrumentKey === selected\.instrumentKey\)/);
  assert.match(dashboard, /fnoUnderlyings\.find\(\(item\) => item\.symbol === selected\.symbol\)/);
  assert.match(dashboard, /if \(listed\) return listed;\s*if \(fnoUnderlying\?\.instrumentKey === selected\.instrumentKey\) return fnoUnderlying;/);
  assert.match(dashboard, /onClick={\(\) => void openFnoUnderlying\(selectedFnoUnderlying\)}/);
});
