import type { Metadata } from "next";
import { TradingDashboard } from "@/components/TradingDashboard";
import { AuthProvider } from "@/components/AuthProvider";
import type { SpreadMarket } from "@/lib/spread-chain-client";

export const metadata: Metadata = {
  title: "Option Strategy Builder | PaperTrade IN",
  description: "Build and compare option credit and debit spreads for Indian markets and crypto.",
};

export default async function StrategyBuilderPage({ searchParams }: {
  searchParams: Promise<{ market?: string | string[]; underlying?: string | string[]; expiry?: string | string[] }>;
}) {
  const query = await searchParams;
  const initialMarket: SpreadMarket = query.market === "crypto" || query.market === "metals" ? query.market : "india";
  const initialRoot = typeof query.underlying === "string" ? query.underlying : "";
  const initialExpiry = typeof query.expiry === "string" ? query.expiry : "";
  return <AuthProvider><TradingDashboard key={JSON.stringify([initialMarket, initialRoot, initialExpiry])}
    initialOptionBuilder={{initialMarket, initialRoot, initialExpiry}}/></AuthProvider>;
}
