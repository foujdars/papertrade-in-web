import type { Instrument } from "./market";

const crypto = [
  ["BTC", "Bitcoin"], ["ETH", "Ethereum"], ["SOL", "Solana"], ["XRP", "XRP"],
  ["DOGE", "Dogecoin"], ["ADA", "Cardano"], ["LINK", "Chainlink"], ["AVAX", "Avalanche"],
  ["SUI", "Sui"], ["LTC", "Litecoin"], ["BCH", "Bitcoin Cash"], ["DOT", "Polkadot"],
] as const;

function referenceInstrument(symbol: string, name: string): Instrument {
  return {
    symbol, name, instrumentKey: `REF|${symbol}`, exchange: "GLOBAL", price: 0, change: 0,
    categories: ["GLOBAL", "CRYPTO"],
  };
}

export const GLOBAL_REFERENCE_INSTRUMENTS: Instrument[] = [
  ...crypto.map(([symbol, name]) => referenceInstrument(`${symbol}-USD`, `${name} spot`)),
];
export const isGlobalReferenceKey = (value?: string) => Boolean(value?.startsWith("REF|"));
export const globalReferenceInstrument = (symbol: string) =>
  GLOBAL_REFERENCE_INSTRUMENTS.find((instrument) => instrument.symbol === symbol);
