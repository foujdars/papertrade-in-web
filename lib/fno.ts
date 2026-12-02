import type { Instrument } from "@/lib/market";

export type FnoUnderlying = {
  symbol: string;
  name: string;
  instrumentKey: string;
  underlyingType: "INDEX" | "EQUITY";
  optionContracts: number;
  futureContracts: number;
  futures?: FutureContract[];
};

export type FutureContract = {
  instrumentKey: string;
  tradingSymbol: string;
  expiry: string;
  lotSize: number;
  lotSizeVerified?: boolean;
  lastPrice: number;
};

export type OptionMarketData = {
  ltp: number;
  volume: number;
  oi: number;
  oiAvailable?: boolean;
  prevOi?: number | null;
  closePrice: number;
  bidPrice: number;
  bidQty: number;
  askPrice: number;
  askQty: number;
};

export type OptionGreeks = Partial<Record<"delta" | "gamma" | "theta" | "vega" | "iv" | "pop", number | null>>;

export type OptionContractSide = {
  instrumentKey: string;
  tradingSymbol: string;
  optionType: "CE" | "PE";
  lotSize: number;
  lotSizeVerified?: boolean;
  marketData: OptionMarketData;
  greeks: OptionGreeks;
};

export type OptionChainRow = {
  expiry: string;
  strikePrice: number;
  underlyingSpotPrice: number;
  pcr: number;
  call: OptionContractSide | null;
  put: OptionContractSide | null;
};

export function underlyingToInstrument(underlying: FnoUnderlying, price = 0): Instrument {
  return {
    symbol: underlying.symbol,
    name: underlying.name,
    exchange: underlying.instrumentKey.startsWith("BSE_") ? "BSE" : "NSE",
    price,
    change: 0,
    instrumentKey: underlying.instrumentKey,
    categories: [],
    assetType: underlying.underlyingType === "INDEX" ? "INDEX" : "EQUITY",
  };
}

export function optionToInstrument(
  contract: OptionContractSide,
  row: OptionChainRow,
  underlying: FnoUnderlying,
): Instrument {
  return {
    symbol: contract.tradingSymbol,
    name: `${underlying.symbol} ${row.strikePrice} ${contract.optionType}`,
    exchange: contract.instrumentKey.startsWith("BSE_FO|") ? "BSE" : "NSE",
    price: contract.marketData.ltp,
    change: contract.marketData.closePrice > 0
      ? ((contract.marketData.ltp - contract.marketData.closePrice) / contract.marketData.closePrice) * 100
      : 0,
    instrumentKey: contract.instrumentKey,
    categories: [],
    assetType: "OPTION",
    optionType: contract.optionType,
    strikePrice: row.strikePrice,
    expiry: row.expiry,
    lotSize: contract.lotSize,
    underlyingKey: underlying.instrumentKey,
    underlyingSymbol: underlying.symbol,
  };
}

export function futureToInstrument(contract: FutureContract, underlying: FnoUnderlying): Instrument {
  return {
    symbol: contract.tradingSymbol,
    name: `${underlying.symbol} Future · ${new Date(`${contract.expiry}T00:00:00Z`).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" })}`,
    exchange: contract.instrumentKey.startsWith("BSE_FO|") ? "BSE" : "NSE",
    price: contract.lastPrice,
    change: 0,
    instrumentKey: contract.instrumentKey,
    categories: ["F&O", "Futures", underlying.underlyingType],
    assetType: "FUTURE",
    expiry: contract.expiry,
    lotSize: contract.lotSize,
    underlyingKey: underlying.instrumentKey,
    underlyingSymbol: underlying.symbol,
  };
}
