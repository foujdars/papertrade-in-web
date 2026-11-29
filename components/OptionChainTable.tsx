"use client";

import { useEffect, useLayoutEffect, useMemo, useRef } from "react";
import { CandlestickChart } from "lucide-react";
import { WORKSPACE_SCROLL_RESTORED } from "./WorkspaceNavigation";
import type { OptionQuoteCurrency, SpreadContract } from "@/lib/vertical-spread";
import type { BasketLeg, BasketSide } from "@/lib/option-basket";

export function OptionChainTable({ contracts, reference, currency, onSide, onChart, selected, legs, allowUnquoted = false, focusAtm = false, focusStrike, atmJump = 0, detail }: {
  contracts: SpreadContract[]; reference: number | null; currency: OptionQuoteCurrency;
  onSide: (contract: SpreadContract, side: BasketSide) => void;
  onChart?: (contract: SpreadContract) => void;
  selected?: string; legs?: BasketLeg[]; allowUnquoted?: boolean; focusAtm?: boolean; focusStrike?: number; atmJump?: number;
  detail?: "prices" | "metrics";
}) {
  const rows = useMemo(() => {
    const groups = new Map<number, { strike: number; CE?: SpreadContract; PE?: SpreadContract }>();
    for (const contract of contracts) {
      const row = groups.get(contract.strike) ?? { strike: contract.strike };
      row[contract.kind] = contract;
      groups.set(row.strike, row);
    }
    return [...groups.values()].sort((a,b) => a.strike - b.strike);
  }, [contracts]);
  const nearest = rows.length && reference !== null
    ? rows.reduce((best, row, i) => Math.abs(row.strike - reference) < Math.abs(rows[best].strike - reference) ? i : best, 0) : -1;
  const scroll = useRef<HTMLDivElement>(null);
  const positioned = useRef<{ series?: string; focusStrike?: number; atmJump: number } | null>(null);
  const series = contracts[0]?.series;
  const atmStrike = rows[nearest]?.strike;
  useLayoutEffect(() => {
    const box = scroll.current;
    if (!focusAtm || !box) return;
    // A delayed first quote must respect the strike restored by Back, including the top row.
    const keepPosition = () => { positioned.current = { series, focusStrike, atmJump }; };
    box.addEventListener(WORKSPACE_SCROLL_RESTORED, keepPosition);
    return () => box.removeEventListener(WORKSPACE_SCROLL_RESTORED, keepPosition);
  }, [focusAtm, series, focusStrike, atmJump]);
  useEffect(() => {
    const box = scroll.current;
    if (!focusAtm || !box || !box.clientHeight) return;
    const previous = positioned.current;
    const sameSeries = previous && previous.series === series && previous.focusStrike === focusStrike;
    if (sameSeries && previous.atmJump === atmJump) return;
    const row = (!sameSeries && box.querySelector<HTMLElement>("[data-focus='true']")) || box.querySelector<HTMLElement>("[data-atm='true']");
    if (!row) return;
    // Short screens let the whole sheet scroll. Only move its active scrollport.
    const port = getComputedStyle(box).overflowY === "visible" ? box.closest<HTMLElement>(".spread-builder-embedded") : box;
    if (!port) return;
    const headingHeight = box.querySelector("thead")?.getBoundingClientRect().height ?? 0;
    const rowTop = row.getBoundingClientRect().top - port.getBoundingClientRect().top;
    port.scrollBy(0, rowTop - (port.clientHeight + headingHeight - row.offsetHeight) / 2);
    positioned.current = { series, focusStrike, atmJump };
  }, [series, focusAtm, focusStrike, atmStrike, atmJump]);
  const priceFormat = useMemo(() => new Intl.NumberFormat(currency === "INR" ? "en-IN" : "en-US", {
    maximumFractionDigits: currency === "INR" ? 2 : 6,
  }), [currency]);
  const compact = useMemo(() => new Intl.NumberFormat("en", { notation: "compact", maximumFractionDigits: 1 }), []);
  const quoteFormat = useMemo(() => new Intl.NumberFormat(currency === "INR" ? "en-IN" : "en-US", {maximumFractionDigits:2}), [currency]);
  const fmt = (value: number | null | undefined) => value == null ? "—" : (Math.abs(value) < 1 ? priceFormat : quoteFormat).format(value);
  function cell(contract: SpreadContract | undefined) {
    if (!contract) return <span className="chain-no-contract" aria-label="Contract unavailable">—</span>;
    const name = priceFormat.format(contract.strike) + (contract.kind === "CE" ? " call" : " put");
    const current = legs?.find(leg => leg.id === contract.id);
    if (detail === "metrics") return <div className="desk-chain-metrics" aria-label={name + " market data"}>
      <span>{contract.greeks?.delta?.toFixed(2) ?? "—"}</span><span>{contract.iv == null ? "—" : (100*contract.iv).toFixed(1) + "%"}</span>
      <span title={contract.oi?.toLocaleString()}>{contract.oi == null ? "—" : compact.format(contract.oi)}</span></div>;
    return <div className="chain-contract" data-current={selected === contract.id} data-kind={contract.kind}>
      {detail && <div className="desk-mark"><b>{fmt(currency === "INR" ? contract.last : contract.mark)}</b><small>{contract.iv == null ? "—" : (100*contract.iv).toFixed(1) + "%"}</small></div>}
      <div className="chain-quotes">{(["BUY", "SELL"] as const).map(side => {
        const price = side === "BUY" ? contract.ask : contract.bid;
        const label = side === "BUY" ? "Buy" : "Sell";
        return <button key={side} type="button" data-side={side} aria-pressed={legs ? current?.side === side : undefined}
          aria-label={`${label} ${name}${price === null ? "" : " at " + priceFormat.format(price)}`}
          disabled={!contract.multiplier || (!allowUnquoted && price === null && current?.side !== side)}
          title={`${label} ${name} · ${side === "BUY" ? "ask" : "bid"}`}
          onClick={() => onSide(contract, side)}><b>{detail ? label : side === "BUY" ? "B" : "S"}</b><span>{fmt(price)}</span>
          {detail && <small>Qty {fmt(side === "BUY" ? contract.askSize : contract.bidSize)}</small>}</button>;
      })}</div>
      {onChart ? <button type="button" className="chain-chart" aria-label={`Open ${name} chart`}
        aria-pressed={selected === contract.id} onClick={() => onChart(contract)}><CandlestickChart size={13} aria-hidden="true" /><span>{contract.last !== null ? priceFormat.format(contract.last) : "Chart"}</span></button>
        : !detail && <small className="chain-last">LTP {fmt(contract.last)}</small>}
    </div>;
  }
  const headers = (kind: "CE" | "PE") => <>{kind === "CE" ? "Calls" : "Puts"}{detail === "metrics" ?
    <small className="desk-chain-metrics"><span>Delta</span><span>IV</span><span>OI</span></small> :
    detail ? <small className="desk-book-head" data-kind={kind}><span>Buy / Ask</span><span>Sell / Bid</span><span>{currency === "INR" ? "LTP" : "Mark"} / IV</span></small> :
    <small>Buy ask · Sell bid</small>}</>;
  return <div className="chain-grid-scroll" ref={scroll} tabIndex={0} role="region" aria-label="Option chain prices" data-detail={detail}>
    <table className="chain-grid"><colgroup><col/><col className="chain-strike-col"/><col/></colgroup>
      <thead><tr><th scope="col">{headers("CE")}</th><th scope="col">Strike <small>{currency}</small></th><th scope="col">{headers("PE")}</th></tr></thead>
      <tbody>{rows.map(row => <tr key={row.strike} data-focus={row.strike === focusStrike} data-atm={row.strike === atmStrike}>
        <td>{cell(row.CE)}</td><th scope="row">{priceFormat.format(row.strike)}{row.strike === rows[nearest]?.strike && <small>ATM</small>}</th><td>{cell(row.PE)}</td>
      </tr>)}</tbody>
    </table>
  </div>;
}
