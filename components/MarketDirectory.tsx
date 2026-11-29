"use client";
import { useMemo, useState } from "react";
import { ArrowUpRight, Bitcoin, CandlestickChart, Coins, Gem } from "lucide-react";
import { useScreenField, useWorkspaceNavigation } from "./WorkspaceNavigation";
import { StockLogo } from "@/components/StockLogo";
import { compareMarketInstruments, isSupportedMarketInstrument, marketDisplayName, marketGroup, marketProductLabel, marketTicker, type DirectoryInstrument } from "@/lib/market-directory";
import { deltaChartOptionRoot, deltaOptionDirectory, type ListedDeltaOption } from "@/lib/delta-option-list";
import { DeltaOptionList } from "./DeltaOptionList";
import { MetalSpotDialog } from "./MetalSpotDialog";
import { METAL_SPOT, type MetalSpotSymbol } from "@/lib/metal-spot";
import { OptionStrategyButton } from "./OptionStrategyButton";
import { BINANCE_SILVER_ROOT } from "@/lib/spread-chain-client";

const silverOptions = { initialMarket: "crypto", initialRoot: BINANCE_SILVER_ROOT, initialExpiry: "" } as const;

export function MarketDirectory({ market, instruments, onOpen }: { market: "india" | "global"; instruments: (DirectoryInstrument & ListedDeltaOption)[]; onOpen: (symbol: string) => void }) {
  const navigation = useWorkspaceNavigation();
  const [group, setGroup] = useScreenField<"crypto" | "options" | "commodities">("home.directory", "crypto");
  const [spot, setSpot] = useState<MetalSpotSymbol>();
  const [optionRoot, setOptionRoot] = useScreenField("home.optionRoot", "");
  const [indianType, setIndianType] = useScreenField("home.indianType", "stocks");
  const [limit, setLimit] = useScreenField("home.directoryLimit", 8);
  const universe = useMemo(() => instruments.filter(item => item.assetType !== "OPTION" && isSupportedMarketInstrument(item)).sort(compareMarketInstruments), [instruments]);
  const selected = market === "india" ? "india" : group;
  const matches = universe.filter(item => marketGroup(item) === selected && (market !== "india" || (indianType === "mcx" ? item.instrumentKey?.startsWith("MCX_FO|") : indianType === "indices" ? item.assetType === "INDEX" : item.assetType !== "INDEX" && !item.instrumentKey?.startsWith("MCX_FO|"))));
  const cryptoOptions = useMemo(() => instruments.filter(item => item.assetType === "OPTION" && item.instrumentKey?.startsWith("DELTA|") && isSupportedMarketInstrument(item)), [instruments]);
  const optionRoots = useMemo(() => deltaOptionDirectory(cryptoOptions), [cryptoOptions]);
  const switchGroup = (next: typeof group, root = "") => {
    if (group === next && (next !== "options" || root === optionRoot)) return;
    navigation?.remember();
    setGroup(next); setOptionRoot(root); setLimit(8);
  };
  return <section className="home-section market-directory" data-category={selected} aria-label={market === "india" ? "Browse Indian markets" : "Browse crypto"}>
    <div className="market-directory-bar">
      <nav className="market-directory-tabs" aria-label="Market categories">
        {market === "global" ? <><button aria-pressed={group === "crypto"} onClick={() => switchGroup("crypto")}><Bitcoin size={17}/><span>Crypto</span></button>
          <button aria-pressed={group === "options"} onClick={() => switchGroup("options")}><CandlestickChart size={17}/><span>Options</span></button>
          <button aria-pressed={group === "commodities"} onClick={() => switchGroup("commodities")}><Gem size={17}/><span>Gold &amp; silver</span></button>
        </> : ["stocks", "indices", "mcx"].map(key => <button key={key} aria-pressed={indianType === key} onClick={() => { if (indianType !== key) navigation?.remember(); setIndianType(key); setLimit(8); }}><span>{key === "stocks" ? "Stocks" : key === "mcx" ? "MCX" : "Indices"}</span></button>)}
      </nav>
      {selected === "options" && <OptionStrategyButton context={silverOptions} label="Silver options · Binance">
        <span className="silver-symbol" aria-hidden="true">Ag</span>
        <span className="silver-source">Silver<small>Binance</small></span>
      </OptionStrategyButton>}
    </div>
    {selected === "options" ?
      <DeltaOptionList locationKey={`home.chain.${optionRoot}`} key={optionRoot} instruments={cryptoOptions} initialRoot={optionRoot} onOpen={onOpen}/>
    : <>
      <div className="market-directory-list">
        {selected === "commodities" && (Object.keys(METAL_SPOT) as MetalSpotSymbol[]).map(symbol => <div key={symbol} className="market-directory-actions">
          <button type="button" className="market-directory-row" onClick={() => setSpot(symbol)}>
            <StockLogo symbol={symbol} size={38} className="market-directory-monogram commodities" />
            <span className="market-directory-identity"><b>{METAL_SPOT[symbol]}</b><small>{symbol} · OANDA spot reference · USD</small></span>
            <span className="market-directory-open"><ArrowUpRight size={18}/><small>Chart</small></span>
          </button>
          {symbol === "XAGUSD" ? <OptionStrategyButton context={silverOptions} label="Silver options"/> :
            <button type="button" className="market-directory-options" disabled={!optionRoots.has("XAUT")} onClick={() => switchGroup("options", "XAUT")}>Gold options</button>}
        </div>)}
        {matches.slice(0, limit).map(item => {
          const root = deltaChartOptionRoot(item);
          return <div key={item.instrumentKey ?? item.symbol} className="market-directory-actions">
            <button onClick={() => onOpen(item.symbol)} className="market-directory-row">
              <StockLogo {...item} size={38} className={`market-directory-monogram ${selected}`}
                fallback={selected === "crypto" ? <Coins size={20} aria-hidden="true"/> : undefined} />
              <span className="market-directory-identity"><b>{marketDisplayName(item)}</b><small>{selected === "commodities" ? item.symbol : marketTicker(item)} <span>· {selected === "commodities" ? "Delta India perpetual · USD" : marketProductLabel(item)}</span></small></span>
              <span className="market-directory-open"><ArrowUpRight size={18}/><small>Chart</small></span>
            </button>
            {selected !== "commodities" && root && optionRoots.has(root) && <button type="button" className="market-directory-options" aria-label={`Open ${root} options`} onClick={() => switchGroup("options", root)}>Options</button>}
          </div>;
        })}
        {!matches.length && <p className="market-directory-empty" role="status">{selected === "commodities" ? "Delta metal futures are unavailable." : "No instruments"}</p>}
      </div>
      {matches.length > limit && <button className="market-directory-more" onClick={() => setLimit(count => count + 12)}>Show more</button>}
    </>}
    {spot && <MetalSpotDialog key={spot} symbol={spot} onClose={() => setSpot(undefined)}/>}
  </section>;
}
