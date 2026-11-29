export const METAL_SPOT = { XAUUSD: "Gold spot", XAGUSD: "Silver spot" } as const;
export type MetalSpotSymbol = keyof typeof METAL_SPOT;

export function isMetalSpotSymbol(symbol: string): symbol is MetalSpotSymbol {
  return Object.hasOwn(METAL_SPOT, symbol);
}
