import { nseDate } from "@/lib/market-hours";
import { normalizeGlobalCandles } from "@/lib/global-markets";
import { bookPrices, positiveQuote, reportedGreeks, type SpreadChain, type SpreadContract } from "@/lib/vertical-spread";

export const dynamic = "force-dynamic";
export const preferredRegion = "bom1";
export const maxDuration = 45;

const underlying = "XAGUSDT";
const silverSymbol = /^XAG-\d{6}-\d+(?:\.\d+)?-[CP]$/;
const listedStatuses = ["TRADING", "CLOSED_MARKET", "PENDING_TRADING", "TRADING_HALT", "TRADING_CANCEL_ONLY"];
const intervals = ["5m", "15m", "1h", "4h", "1d"];
const cache = new Map<string, { expires: number; response: Promise<unknown> }>();

async function binance<T>(path: string, params: Record<string, string>, cacheMs: number): Promise<T> {
  const query = new URLSearchParams(params);
  const url = `https://eapi.binance.com/eapi/v1/${path}?${query}`;
  const cached = cache.get(url);
  if (cached && cached.expires > Date.now()) return cached.response as Promise<T>;
  if (cache.size >= 256) cache.clear();
  const response = (async () => {
    const result = await fetch(url, { cache: "no-store", signal: AbortSignal.timeout(15_000) });
    if (!result.ok) throw new Error("Binance silver options data is unavailable.");
    return result.json();
  })();
  cache.set(url, { expires: Date.now() + cacheMs, response });
  try { return await response as T; }
  catch (error) {
    if (cache.get(url)?.response === response) cache.delete(url);
    throw error;
  }
}

type Listing = {
  symbol: string; underlying: string; quoteAsset: string; contractType: string; underlyingType: string;
  status: string; side: string; expiryDate: number; strikePrice: string; unit: number;
};
type Ticker = { symbol: string; bidPrice?: string; askPrice?: string; bidQty?: string; askQty?: string; lastPrice?: string };
type Mark = Partial<Record<"markPrice" | "markIV" | "delta" | "gamma" | "theta" | "vega", string>> & { symbol: string };
type Kline = { openTime: number; open: string; high: string; low: string; close: string; volume: string };

async function getListings() {
  const data = await binance<{ optionSymbols?: Listing[] }>("exchangeInfo", {}, 90_000);
  if (!Array.isArray(data.optionSymbols)) throw new Error("Binance did not return an options catalogue.");
  const now = Date.now();
  return data.optionSymbols.filter(row =>
    row.underlying === underlying && row.quoteAsset === "USDT" && row.contractType === "TRADFI_OPTIONS" &&
    row.underlyingType === "COMMODITY" && listedStatuses.includes(row.status) && silverSymbol.test(row.symbol) &&
    Number.isSafeInteger(row.expiryDate) && row.expiryDate > now && row.expiryDate < 4e12 &&
    positiveQuote(row.strikePrice) && positiveQuote(row.unit) &&
    (row.side === "CALL" ? row.symbol.endsWith("-C") : row.side === "PUT" && row.symbol.endsWith("-P")));
}

async function quoteListing(row: Listing, series: string): Promise<SpreadContract> {
  const params = { symbol: row.symbol };
  const [tickers, marks] = await Promise.all([
    binance<Ticker[]>("ticker", params, 15_000).catch(() => []),
    binance<Mark[]>("mark", params, 15_000).catch(() => []),
  ]);
  const ticker = Array.isArray(tickers) ? tickers.find(item => item.symbol === row.symbol) : undefined;
  const mark = Array.isArray(marks) ? marks.find(item => item.symbol === row.symbol) : undefined;
  const marketOpen = row.status === "TRADING";
  const bidSize = marketOpen ? positiveQuote(ticker?.bidQty) : null;
  const askSize = marketOpen ? positiveQuote(ticker?.askQty) : null;
  // The ticker reports top-of-book prices even when size is absent.
  const book = marketOpen ? bookPrices(ticker?.bidPrice, ticker?.askPrice, ticker?.bidQty == null ? 1 : bidSize, ticker?.askQty == null ? 1 : askSize) : { bid: null, ask: null };
  return {
    id: row.symbol, series, symbol: row.symbol, strike: Number(row.strikePrice),
    kind: row.side === "CALL" ? "CE" : "PE", multiplier: Number(row.unit),
    ...book, bidSize, askSize, last: positiveQuote(ticker?.lastPrice),
    mark: positiveQuote(mark?.markPrice), iv: positiveQuote(mark?.markIV), greeks: reportedGreeks(mark),
  };
}

function reply(data: object, status = 200) {
  return Response.json(data, { status, headers: { "Cache-Control": "no-store" } });
}

export async function GET(request: Request) {
  const params = new URL(request.url).searchParams;
  const symbol = params.get("symbol");
  const series = params.get("series");
  try {
    if (symbol !== null) {
      const interval = params.get("interval") ?? "15m";
      if (!silverSymbol.test(symbol) || !intervals.includes(interval)) return reply({ ok: false, error: "Invalid silver option or chart interval." }, 400);
      const data = await binance<Kline[]>("klines", { symbol, interval, limit: "300" }, 15_000);
      if (!Array.isArray(data)) throw new Error("Binance did not return option candles.");
      const candles = normalizeGlobalCandles(data.map(row => ({
        time: Number(row.openTime) / 1000, open: row.open, high: row.high, low: row.low, close: row.close, volume: row.volume,
      })).filter(row => row.time <= Date.now() / 1000));
      return reply({ ok: true, candles });
    }
    const listings = await getListings();
    if (!series) {
      const expiries = [...new Set(listings.map(row => row.expiryDate))].sort((a, b) => a - b).map(value => new Date(value).toISOString());
      return reply({ ok: true, series: expiries.map(id => ({ id, expiry: nseDate(new Date(id)) })) });
    }
    const rows = listings.filter(row => new Date(row.expiryDate).toISOString() === series);
    if (!rows.length) return reply({ ok: false, error: "That silver expiry is no longer listed." }, 404);
    const [contracts, index] = await Promise.all([
      Promise.all(rows.map(row => quoteListing(row, series))),
      binance<{ indexPrice?: string }>("index", { underlying }, 15_000).catch(() => null),
    ]);
    const chain: SpreadChain = {
      contracts, reference: positiveQuote(index?.indexPrice),
      ...(rows.every(row => row.status === "CLOSED_MARKET") ? { quoteWarning: "Binance silver options are closed. Last and mark prices may still be available." } :
        contracts.every(row => row.bid === null && row.ask === null && row.last === null && row.mark == null) ? { quoteWarning: "Silver option prices are unavailable. Listed strikes are shown." } : {}),
    };
    return reply({ ok: true, ...chain });
  } catch {
    return reply({ ok: false, error: "Binance silver options data is temporarily unavailable." }, 503);
  }
}
