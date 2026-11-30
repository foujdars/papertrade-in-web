"use client";

import { useMemo } from "react";
import { Activity, ArrowUpRight, BriefcaseBusiness, CheckCheck, Clock3, Eye, EyeOff, Globe2, IndianRupee, Landmark, CircleDollarSign, Plus, Wallet } from "lucide-react";
import { formatInr, type Instrument } from "@/lib/market";
import { formatUsd } from "@/lib/global-order-engine";
import type { PerpAccount } from "@/lib/global-markets";
import type { PaperPosition } from "@/lib/paper-trading";
import { pnlOutcome } from "@/lib/pnl-analytics";
import { openPnlSummary, PNL_REPORTING_USD_INR, type OpenPnlMark } from "@/lib/pnl-reporting";
import type { PriceTask } from "@/lib/price-actions";
import type { ClosedPaperTrade } from "@/lib/trade-analytics";
import { useScreenField } from "./WorkspaceNavigation";

export type HomeActivityData = {
  indiaReady: boolean;
  openMarks: OpenPnlMark[];
  positions: (Pick<PaperPosition, "symbol" | "side" | "quantity" | "averagePrice"> & { product: "INTRADAY" | "DELIVERY" })[];
  priceTasks: PriceTask[];
  closed: ClosedPaperTrade[];
  global: PerpAccount | null;
  globalClosed: ClosedPaperTrade[];
};

const views = [
  { id: "open", label: "Open positions", valueLabel: "Open P&L", empty: "No open positions", icon: BriefcaseBusiness },
  { id: "closed", label: "Closed trades", valueLabel: "Net P&L", empty: "No closed trades yet", icon: CheckCheck },
  { id: "pending", label: "Pending orders", valueLabel: "Order type", empty: "No pending orders", icon: Clock3 },
] as const;
type Currency = "INR" | "USD";
export type HomeTradeChart = { symbol: string; currency: Currency; product?: ClosedPaperTrade["product"]; instrument?: Instrument; sourceOrderIds?: string[] };
type Row = HomeTradeChart & { id: string; detail: string; quantity: number; value: number | string };
const dateLabel = new Intl.DateTimeFormat("en-IN", { day: "numeric", month: "short", year: "numeric", timeZone: "Asia/Kolkata" });
const sideLabel = (side: string) => side.charAt(0).toUpperCase() + side.slice(1).toLowerCase();
const money = (value: number, currency: Currency) => currency === "INR" ? formatInr(value) : formatUsd(value);

function OpenPnlValue({ value, currency, hidden, unavailable = "Awaiting quote" }: {
  value: number | null; currency: Currency; hidden: boolean; unavailable?: string;
}) {
  if (hidden) return <strong>••••</strong>;
  if (value === null || !Number.isFinite(value)) return <strong className="home-pnl-unavailable">{unavailable}</strong>;
  const outcome = pnlOutcome(value);
  if (outcome === "breakeven") return <strong>{money(0, currency)}</strong>;
  return <strong className={outcome === "profit" ? "positive" : "negative"}>{outcome === "profit" ? "+" : ""}{money(value, currency)}</strong>;
}

export function HomeActivity({ data, balance, globalAvailable, globalError, privateBalances, preferencesReady, onPrivacy, onAddCash, onOpenPnl, onOpenChart }: {
  data: HomeActivityData; balance: number; globalAvailable: number | null; globalError: string;
  privateBalances: boolean; preferencesReady: boolean;
  onPrivacy: () => void; onAddCash: (currency: Currency) => void; onOpenPnl: () => void;
  onOpenChart: (trade: HomeTradeChart) => void;
}) {
  const [view, setView] = useScreenField<(typeof views)[number]["id"]>("home.activity.view", "open");
  const selection = views.find(item => item.id === view) ?? views[0];
  const [limit, setLimit] = useScreenField("home.activity.limit", 5);
  const { global, positions, closed, globalClosed, priceTasks, indiaReady, openMarks } = data;
  const complete = indiaReady && global !== null;
  const { total, priced } = openPnlSummary(openMarks, { asset: "all", product: "all" });
  const marksByPosition = useMemo(() => new Map(openMarks.map(mark => [
    mark.asset === "global" ? `global:${mark.symbol}` : `in:${mark.symbol}:${mark.product}`,
    mark.value,
  ])), [openMarks]);
  const pending = useMemo(() => priceTasks.filter(task => task.kind === "order" && task.status === "pending"), [priceTasks]);
  const counts = {
    open: positions.length + (global?.positions.length ?? 0) + (global?.optionPositions?.length ?? 0),
    closed: closed.length + globalClosed.length,
    pending: pending.length + (global?.orders.length ?? 0) + (global?.optionOrders?.length ?? 0),
  };

  // Keep the ledger order intact when showing the most recent exits first.
  const exits = useMemo(() => view === "closed" ? [
    ...closed.map(trade => ({ trade, currency: "INR" as const })),
    ...globalClosed.map(trade => ({ trade, currency: "USD" as const })),
  ].sort((a, b) => b.trade.closedAt - a.trade.closedAt) : [], [view, closed, globalClosed]);
  let rows: Row[];
  if (view === "closed") {
    rows = exits.slice(0, limit).map(({ trade, currency }) => ({
      id: `${currency}:${trade.id}`, symbol: trade.symbol, currency, product: trade.product, sourceOrderIds: trade.sourceOrderIds,
      detail: trade.closedAt > 0 ? `${sideLabel(trade.direction)} · ${dateLabel.format(trade.closedAt)}` : sideLabel(trade.direction),
      quantity: trade.quantity, value: trade.netPnl,
    }));
  } else if (view === "open") {
    rows = [
      ...positions.map(position => ({
        id: `in:${position.symbol}:${position.product}`, symbol: position.symbol, product: position.product,
        detail: `${sideLabel(position.side)} · ${position.product === "INTRADAY" ? "Intraday" : "Carry"}`,
        quantity: position.quantity, currency: "INR" as const, value: position.averagePrice,
      })),
      ...[...(global?.positions ?? []), ...(global?.optionPositions ?? [])].map(position => ({
        id: `global:${position.symbol}`, symbol: position.symbol,
        detail: position.side === "BUY" ? "Long" : "Short",
        quantity: position.contracts, currency: "USD" as const, value: position.entry,
      })),
    ];
  } else {
    rows = [
      ...pending.map(task => ({
        id: `in:${task.id}`, symbol: task.instrument.symbol, detail: sideLabel(task.side), instrument: task.instrument, product: task.product,
        currency: "INR" as const, quantity: task.quantity, value: task.orderType,
      })),
      ...(global?.orders ?? []).map(order => ({
        id: `future:${order.id}`, symbol: order.symbol, detail: sideLabel(order.side),
        currency: "USD" as const, quantity: order.contracts, value: order.type ?? "Limit",
      })),
      ...(global?.optionOrders ?? []).map(order => ({
        id: `option:${order.id}`, symbol: order.symbol, detail: sideLabel(order.side),
        currency: "USD" as const, quantity: order.contracts, value: "Limit",
      })),
    ];
  }
  const formatValue = (value: number, currency: Currency) => privateBalances ? "••••" : money(value, currency);

  return <div className="home-activity">
    <section className="home-activity-book" aria-label="Trading activity">
      <header><h2><Activity size={18} aria-hidden="true"/>Trading activity</h2><button type="button" onClick={onOpenPnl}>View P&amp;L <ArrowUpRight size={15}/></button></header>
      <div className="home-open-pnl" role="group" aria-label="Current open P&L">
        <div><b>Current open P&amp;L</b><small>Before fees{openMarks.some(mark => mark.asset === "global") && ` · Fixed $1 = ₹${PNL_REPORTING_USD_INR}`}</small></div>
        <div className="home-open-pnl-result">
          <OpenPnlValue value={complete ? total : null} currency="INR" hidden={privateBalances} unavailable={complete ? "Awaiting quotes" : "—"}/>
          {complete && total === null && !privateBalances && <small>{priced} of {counts.open} priced</small>}
        </div>
      </div>
      <div className="home-activity-switch" role="group" aria-label="Activity to display">
        {views.map(item => <button type="button" key={item.id} data-view={item.id} aria-pressed={view === item.id} onClick={() => { setView(item.id); setLimit(5); }}>
          <item.icon size={17} aria-hidden="true"/>
          <strong>{complete ? counts[item.id].toLocaleString("en-IN") : "—"}</strong>
          <span>{item.label}</span>
        </button>)}
      </div>
      {!complete && <p className="home-activity-status" role="status">{!global && globalError ? "Global wallet unavailable." : "Loading trading accounts…"}</p>}
      {rows.length > 0 ? <>
        <table className="home-activity-table" data-view={view} aria-label={selection.label}>
          <thead><tr><th scope="col">Instrument</th><th scope="col">Qty</th><th scope="col">{selection.valueLabel}</th></tr></thead>
          <tbody>{rows.slice(0, limit).map(row => <tr key={row.id} onClick={() => onOpenChart(row)}>
            <th scope="row"><button type="button" className="home-trade-chart" aria-label={`Open ${row.symbol} chart`}>{row.symbol}<ArrowUpRight size={12} aria-hidden="true"/></button><small className="home-instrument-detail">
              <span>{row.currency === "INR" ? <Landmark size={12} aria-hidden="true"/> : <Globe2 size={12} aria-hidden="true"/>}{row.currency === "INR" ? "India" : "Global"}</span>
              <span>{row.detail}</span>
            </small></th>
            <td>{row.quantity.toLocaleString("en-IN")}<small>{row.currency === "USD" ? "contracts" : "units"}</small></td>
            {view === "open" && typeof row.value === "number" ? <td>
              <OpenPnlValue value={marksByPosition.get(row.id) ?? null} currency={row.currency} hidden={privateBalances}/>
              <small>Avg. {formatValue(row.value, row.currency)}</small>
            </td> : <td className={view === "closed" && !privateBalances && typeof row.value === "number" && row.value !== 0 ? (row.value < 0 ? "negative" : "positive") : undefined}>{typeof row.value === "string" ? row.value : formatValue(row.value, row.currency)}</td>}
          </tr>)}</tbody>
        </table>
        {counts[view] > limit && <button className="home-activity-more" type="button" onClick={() => setLimit(limit + 10)}>Show more ({counts[view] - limit})</button>}
      </> : complete && <p className="home-activity-empty"><selection.icon size={20} aria-hidden="true"/>{selection.empty}</p>}
    </section>
    <section className="home-activity-wallets" aria-label="Paper wallets">
      <header><h2><Wallet size={18} aria-hidden="true"/>Paper wallets</h2><button type="button" disabled={!preferencesReady} onClick={onPrivacy} aria-label={privateBalances ? "Show balances on Home" : "Hide balances on Home"}>{privateBalances ? <Eye size={16}/> : <EyeOff size={16}/>}{privateBalances ? "Show" : "Hide"}</button></header>
      {(["INR", "USD"] as const).map(currency => {
        const available = currency === "INR" ? (indiaReady ? balance : null) : globalAvailable;
        const Icon = currency === "INR" ? IndianRupee : CircleDollarSign;
        return <div className="home-activity-wallet" key={currency} data-currency={currency}>
          <span className="home-activity-wallet-icon"><Icon size={18} aria-hidden="true"/></span>
          <div><small><strong>{currency}</strong> Available cash</small><b>{available === null ? "—" : formatValue(available, currency)}</b></div>
          <button type="button" disabled={available === null} onClick={() => onAddCash(currency)} aria-label={`Add ${currency} paper funds`}><Plus size={14} aria-hidden="true"/>Add funds</button>
        </div>;
      })}
    </section>
  </div>;
}
