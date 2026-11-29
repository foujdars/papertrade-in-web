import { aggregateChartCandles, candleBucket, CHART_INTERVAL_SECONDS, deltaHistoryPlan } from "./chart-history.ts";
import { globalReferenceInstrument } from "./global-reference.ts";
import type { Candle } from "./market";

const DAY = 86_400;
const DEFAULT_CANDLE_COUNT = 600;
type Plan = ReturnType<typeof deltaHistoryPlan>;
type Result = { candles: Candle[]; source: string; history: { nextBefore: number; hasMore: boolean } };
type Page = { rows: Candle[]; start: number; limited?: boolean };
type Provider = { name: string; load: (symbol: string, frame: string, plan: Plan, now: number) => Promise<Page> };

async function json(url: URL, headers?: HeadersInit) {
  const response = await fetch(url, { headers, signal: AbortSignal.timeout(4_000), cache: "no-store" });
  if (!response.ok) throw new Error("Provider request failed.");
  return response.json();
}

function urlWithParams(base: string, params: Record<string, string>) {
  const url = new URL(base);
  url.search = new URLSearchParams(params).toString();
  return url;
}

const iso = (seconds: number) => new Date(seconds * 1000).toISOString();
const parseTime = (time: string) => Date.parse(time) / 1000;

function bar(time: number, open: unknown, high: unknown, low: unknown, close: unknown, volume: unknown = 0): Candle {
  return { time, open: Number(open), high: Number(high), low: Number(low), close: Number(close), volume: Number(volume) };
}

function validBar(candle: Candle) {
  return Number.isFinite(candle.time) && [candle.open, candle.high, candle.low, candle.close].every(value => Number.isFinite(value) && value > 0)
    && candle.high >= Math.max(candle.open, candle.close) && candle.low <= Math.min(candle.open, candle.close)
    && Number.isFinite(candle.volume) && candle.volume >= 0;
}

function windowStart(plan: Plan, frame: string, seconds: number, limit: number) {
  return Math.max(plan.start, candleBucket(plan.end - limit * seconds, frame));
}

const coinbase: Provider = {
  name: "Coinbase Exchange",
  async load(symbol, frame, plan, now) {
    const target = CHART_INTERVAL_SECONDS[frame];
    const granularity = [DAY, 3600, 900, 300, 60].find(seconds => target % seconds === 0) ?? DAY;
    const start = windowStart(plan, frame, granularity, 850);
    const end = Math.min(plan.end, now);
    const windows = [];
    for (let cursor = start; cursor < end; cursor += granularity * 299) {
      windows.push([cursor, Math.min(cursor + granularity * 299, end)]);
    }
    const pages = await Promise.all(windows.map(async ([from, to]) => {
      const rows = await json(urlWithParams(`https://api.exchange.coinbase.com/products/${symbol}/candles`, {
        start: iso(from), end: iso(to), granularity: String(granularity),
      }));
      if (!Array.isArray(rows)) throw new Error("Coinbase history is unavailable.");
      return rows.map(([time, low, high, open, close, volume]: number[]) => bar(time, open, high, low, close, volume));
    }));
    const rows = pages.flat().filter(candle => candle.time >= start && candle.time < plan.end && validBar(candle));
    return { start, rows: granularity === target ? rows : aggregateChartCandles(rows, frame) };
  },
};

const kraken: Provider = {
  name: "Kraken",
  async load(symbol, frame, plan) {
    const target = CHART_INTERVAL_SECONDS[frame] / 60;
    const interval = [10080, 1440, 240, 60, 30, 15, 5, 1].find(minutes => target % minutes === 0) ?? 1440;
    const pair = symbol === "BTC-USD" ? "XBTUSD" : symbol.replace("-", "");
    const body = await json(urlWithParams("https://api.kraken.com/0/public/OHLC", {
      pair, interval: String(interval), since: String(Math.floor(plan.start)),
    }));
    const data = Object.entries(body.result ?? {}).find(([key]) => key !== "last")?.[1];
    if (body.error?.length || !Array.isArray(data)) throw new Error("Kraken history is unavailable.");
    const rows = data.map(([time, open, high, low, close, , volume]) => bar(time, open, high, low, close, volume)).filter(validBar);
    return { start: plan.start, rows: interval === target ? rows : aggregateChartCandles(rows, frame), limited: true };
  },
};

export function referenceHistoryPlan(timeframe: string, params: URLSearchParams, now: number) {
  if (!Object.hasOwn(CHART_INTERVAL_SECONDS, timeframe)) throw new Error("Unsupported timeframe.");
  const plan = deltaHistoryPlan(timeframe, params, now * 1000);
  if (!params.has("date") && !params.has("years") && CHART_INTERVAL_SECONDS[timeframe] < DAY) {
    const lookback = Math.max(5 * DAY, CHART_INTERVAL_SECONDS[timeframe] * DEFAULT_CANDLE_COUNT);
    return { ...plan, start: candleBucket(Math.max(0, plan.end - lookback), timeframe) };
  }
  return plan;
}

export async function referenceCandles(symbol: string, timeframe: string, plan: Plan, now: number): Promise<Result> {
  if (!globalReferenceInstrument(symbol)) throw new Error("Unsupported reference instrument.");
  const providers = [coinbase, kraken];
  const frame = timeframe === "1Y" ? "1M" : timeframe;
  // Weekly and monthly APIs can normalize sessions differently. Build weekly candles from daily bars consistently.
  const providerFrame = frame === "1W" ? "1D" : frame;
  let olderHistoryExhausted = false;
  for (const provider of providers) {
    try {
      const page = await provider.load(symbol, providerFrame, plan, now);
      const data = page.rows.filter(candle => validBar(candle) && candle.time >= page.start && candle.time <= now && candle.time < plan.end);
      const unique = [...new Map(data.map(candle => [candle.time, candle])).values()].sort((a, b) => a.time - b.time);
      const candles = providerFrame === timeframe ? unique : aggregateChartCandles(unique, timeframe).filter(candle => candle.time >= plan.start);
      const last = candles.at(-1);
      if (!last) {
        olderHistoryExhausted ||= Boolean(page.limited);
        continue;
      }
      if (plan.before === null && plan.end >= now) {
        const maxAge = Math.max(CHART_INTERVAL_SECONDS[timeframe] * 2, 900);
        if (now - last.time > maxAge) continue;
      }
      const nextBefore = Math.max(plan.start, candleBucket(page.start, timeframe));
      return { candles, source: provider.name, history: { nextBefore, hasMore: !page.limited && nextBefore > 0 } };
    } catch {
      // Try the next provider for this same instrument without exposing credentials or upstream errors.
    }
  }
  if (plan.before !== null && olderHistoryExhausted) return { candles: [], source: "", history: { nextBefore: plan.start, hasMore: false } };
  throw new Error("Reference data is temporarily unavailable for this instrument and range.");
}
