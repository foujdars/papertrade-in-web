"use client";

import { useRef, useState, type ReactNode, type RefObject } from "react";
import { createPortal } from "react-dom";
import dynamic from "next/dynamic";
import { ChartNoAxesCombined, X } from "lucide-react";
import { AppDialog } from "./AppDialog";
import { BINANCE_SILVER_ROOT } from "@/lib/spread-chain-client";
import { optionBuilderContext } from "@/lib/option-builder-context";
import type { Instrument } from "@/lib/market";
import { useOptionDesk, type BuilderContext } from "./OptionDeskContext";

const Builder = dynamic(() => import("./OptionSpreadBuilder").then(module => module.OptionSpreadBuilder));

export function StrategyDialog({ context, onClose, returnFocus }: {
  context: BuilderContext; onClose: () => void; returnFocus?: RefObject<HTMLElement | null>;
}) {
  const desk = useOptionDesk();
  return <AppDialog className="spread-dialog" label="Option Strategy Builder" returnFocus={returnFocus} containEscape onClose={onClose}>
    <header className="spread-dialog-heading">
      <span className="spread-dialog-mark"><ChartNoAxesCombined size={20} aria-hidden="true"/></span>
      <h2>Strategy builder</h2><span className="desk-paper-mode">{context.initialRoot === BINANCE_SILVER_ROOT ? "Strategy analysis" : "Option strategies"}</span>
      <button className="spread-close" type="button" aria-label="Close Strategy Builder" onClick={onClose}><X size={18}/></button>
    </header>
    <Builder key={JSON.stringify([desk?.owner, context])} embedded {...context}/>
  </AppDialog>;
}

type StrategyButtonProps = ({ option: Instrument } | { context: BuilderContext; label?: string }) & { children?: ReactNode };

export function OptionStrategyButton(props: StrategyButtonProps) {
  const [dialogHost, setDialogHost] = useState<Element | null>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const context = "context" in props ? props.context : optionBuilderContext(props.option);
  const label = "label" in props ? props.label ?? "Strategy builder" : "Strategy builder";
  return <>
    <button ref={trigger} type="button" className="option-strategy-trigger"
      onClick={event => setDialogHost(event.currentTarget.closest(".terminal-shell") ?? document.body)}
      title={label} aria-label={label === "Strategy builder" ? "Open Strategy Builder" : label} aria-haspopup="dialog" aria-expanded={Boolean(dialogHost)}>
      {props.children ?? <><ChartNoAxesCombined size={18} aria-hidden="true"/><span>{label}</span></>}
    </button>
    {dialogHost && createPortal(<StrategyDialog context={context} returnFocus={trigger} onClose={() => setDialogHost(null)}/>, dialogHost)}
  </>;
}
