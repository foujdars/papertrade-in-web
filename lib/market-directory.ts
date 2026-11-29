/** Discovery order is editorial (familiar names first), not a live market-cap ranking. */
import { globalReferenceInstrument, isGlobalReferenceKey } from "./global-reference.ts";
import { isMetalSpotSymbol } from "./metal-spot.ts";
import { compareCommodityPriority } from "./commodity-discovery.ts";
import { isKnownNonCryptoDeltaSymbol, isSupportedDeltaMetalSymbol } from "./global-contracts.ts";
export type MarketGroup = "india" | "us" | "crypto" | "commodities";
export type DirectoryInstrument = { symbol: string; name: string; instrumentKey?: string; categories: string[]; assetType?: string };
const leaders: Record<MarketGroup, string[]> = {
  india: ["RELIANCE", "HDFCBANK", "TCS", "BHARTIARTL", "ICICIBANK", "INFY", "SBIN", "ITC", "LT", "HINDUNILVR", "BAJFINANCE", "MARUTI", "M&M", "SUNPHARMA", "TATAMOTORS"],
  us: ["NVDA", "AAPL", "MSFT", "GOOGL", "AMZN", "META", "TSLA", "AVGO", "TSM", "SPY", "QQQ", "AMD", "PLTR", "COIN", "MSTR", "HOOD", "INTC", "MU"],
  crypto: ["BTC", "ETH", "SOL", "XRP", "BNB", "DOGE", "ADA", "LINK", "AVAX", "SUI", "LTC", "BCH", "DOT", "TRX"],
  commodities: ["XAUT", "PAXG", "SLVON", "BRENT", "UKOIL", "USOIL", "WTI", "XAG", "COPPER"],
};
export function marketGroup(item: DirectoryInstrument): MarketGroup {
  const tags = (item.categories ?? []).map(tag => tag.toUpperCase());
  if (!item.instrumentKey?.startsWith("DELTA|") && !item.instrumentKey?.startsWith("TVC|") && !tags.includes("GLOBAL")) return "india";
  if (tags.some(tag => ["METAL", "GOLD", "ENERGY", "COMMODITY", "COMMODITIES"].includes(tag)) || /^(XAU|XAUT|PAXG|SLVON|BRENT|UKOIL|USOIL|XAG)(USD)?$/.test(item.symbol)) return "commodities";
  if (tags.includes("US_MARKET")) return "us";
  return "crypto";
}
export function isSupportedMarketInstrument(item: DirectoryInstrument): boolean {
  const key = item.instrumentKey ?? "";
  if (isGlobalReferenceKey(key)) return Boolean(globalReferenceInstrument(key.slice(4)));
  if (key.startsWith("TVC|")) return isMetalSpotSymbol(item.symbol) && key === `TVC|${item.symbol}`;
  const group = marketGroup(item);
  if (group === "india") return true;
  if (!key.startsWith("DELTA|")) return false;
  const symbol = key.slice(6);
  return group !== "us" && (isSupportedDeltaMetalSymbol(symbol) || (group === "crypto" && !isKnownNonCryptoDeltaSymbol(symbol)));
}

export function marketTicker(item: DirectoryInstrument): string {
  const group = marketGroup(item);
  if (item.assetType === "OPTION" || isGlobalReferenceKey(item.instrumentKey)) return item.symbol;
  const root = item.symbol.replace(/USD$/, "");
  return group === "us" ? root.replace(/[XB]$/, "") : group === "india" ? item.symbol : root;
}
export function marketDisplayName(item: DirectoryInstrument): string {
  return item.name.replace(/\s+(?:xStock|bStocks) Token/gi, "").replace(/\s+perpetual$/i, "");
}
export function compareMarketInstruments(a: DirectoryInstrument, b: DirectoryInstrument): number {
  if (a.instrumentKey?.startsWith("MCX_FO|") && b.instrumentKey?.startsWith("MCX_FO|")) return compareCommodityPriority(a, b);
  const groupA = marketGroup(a), groupB = marketGroup(b);
  if (groupA !== groupB) return ["india", "us", "crypto", "commodities"].indexOf(groupA) - ["india", "us", "crypto", "commodities"].indexOf(groupB);
  const referenceOrder = Number(isGlobalReferenceKey(b.instrumentKey)) - Number(isGlobalReferenceKey(a.instrumentKey));
  if (referenceOrder) return referenceOrder;
  // Keep hundreds of strikes behind their underlying contracts in search.
  const optionOrder = Number(a.assetType === "OPTION") - Number(b.assetType === "OPTION");
  if (optionOrder) return optionOrder;
  const rank = (item: DirectoryInstrument) => { const index = leaders[groupA].indexOf(marketTicker(item).replace(/-USD$/, "")); return index < 0 ? 1000 : index; };
  return rank(a) - rank(b) || marketDisplayName(a).localeCompare(marketDisplayName(b)) || a.symbol.localeCompare(b.symbol);
}
export function marketProductLabel(item: DirectoryInstrument): string {
  if (item.instrumentKey?.startsWith("NSE_COM|")) return "NSE commodity future · INR";
  if (item.instrumentKey?.startsWith("NCD_FO|")) return "NSE currency future · INR";
  if (item.instrumentKey?.startsWith("BCD_FO|")) return "BSE currency future · INR";
  if (item.instrumentKey?.startsWith("MCX_FO|")) return "MCX future · INR";
  if (item.assetType === "FUTURE" && /^(NSE|BSE)_FO\|/.test(item.instrumentKey ?? "")) return item.instrumentKey!.slice(0,3) + " future · INR";
  if (item.categories.includes("DATED_FUTURE")) return "Dated future · USD";
  if (isGlobalReferenceKey(item.instrumentKey)) return marketGroup(item) === "us"
    ? "US listing · USD · watch only"
    : "Spot · USD · watch only";
  if (item.instrumentKey?.startsWith("TVC|")) return "Reference · watch only";
  if (item.assetType === "OPTION") return "Option · USD";
  if (marketGroup(item) === "india") return item.assetType === "INDEX" ? "Index · INR" : "Stock · INR";
  return marketGroup(item) === "us" ? "Tokenised perpetual · USD" : "Perpetual · USD";
}
