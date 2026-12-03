"use client";

import { useRef, useState, type CSSProperties, type MouseEvent } from "react";
import {
  ChartNoAxesCombined,
  ChevronLeft,
  ChevronRight,
  Eye,
  EyeOff,
  Heart,
  Layers3,
  ListTree,
  Lock,
  LockOpen,
  Magnet,
  MousePointer2,
  Network,
  Redo2,
  Shapes,
  SlidersHorizontal,
  Star,
  Trash2,
  TrendingUp,
  Type,
  Undo2,
  X,
} from "lucide-react";
import { DRAWING_TOOL_CATALOG, type DrawingTool } from "@/components/MarketChart";
import { AppDialog } from "./AppDialog";
import { ChartDialogPortal } from "./ChartDialogPortal";
import { drawingCategory } from "./DrawingToolLibrary";
import { DrawingToolIcon } from "./DrawingToolIcons";
import { useChartPreference } from "@/lib/chart-view-preferences";

const toolGroups = [
  { label: "Trend lines", icon: TrendingUp },
  { label: "Gann and Fibonacci", icon: SlidersHorizontal },
  { label: "Geometric shapes", icon: Shapes },
  { label: "Annotation", icon: Type },
  { label: "Patterns", icon: Network },
  { label: "Forecasting and measurement", icon: ChartNoAxesCombined },
  { label: "Visuals", icon: Heart },
].map(group => ({ ...group, tools: DRAWING_TOOL_CATALOG.filter(tool => drawingCategory(tool) === group.label) }));

export function ChartDrawingToolbar({
  activeTool,
  magnet,
  locked,
  hidden,
  collapsed = false,
  className = "",
  onSelect,
  onAllTools,
  onToggleMagnet,
  onUndo,
  onRedo,
  onToggleLock,
  onToggleHidden,
  onClear,
  onToggleCollapsed,
  onOpenObjects,
}: {
  activeTool: DrawingTool;
  magnet: boolean;
  locked: boolean;
  hidden: boolean;
  collapsed?: boolean;
  className?: string;
  onSelect: (tool: DrawingTool) => void;
  onAllTools: () => void;
  onToggleMagnet: () => void;
  onUndo?: () => void;
  onRedo?: () => void;
  onToggleLock: () => void;
  onToggleHidden: () => void;
  onClear: () => void;
  onToggleCollapsed?: () => void;
  onOpenObjects?: () => void;
}) {
  const [favorites] = useChartPreference("drawingFavorites");
  const [showFavorites] = useChartPreference("showDrawingFavorites");
  const rail = useRef<HTMLDivElement>(null);
  const groupTrigger = useRef<HTMLButtonElement>(null);
  const [group, setGroup] = useState<{ label: string; tools: (typeof DRAWING_TOOL_CATALOG)[number][]; position: CSSProperties } | null>(null);
  const groups = showFavorites && favorites.length
    ? [...toolGroups, { label: "Favorites", icon: Star, tools: DRAWING_TOOL_CATALOG.filter(tool => favorites.includes(tool.id)) }]
    : toolGroups;

  function openGroup(group: (typeof groups)[number], event: MouseEvent<HTMLButtonElement>) {
    const button = event.currentTarget;
    groupTrigger.current = button;
    const left = (rail.current ?? button).getBoundingClientRect().right + 6;
    const height = window.innerHeight;
    const top = Math.max(12, Math.min(button.getBoundingClientRect().top - 4, height - Math.min(404, height * .72) - 12));
    setGroup({ ...group, position: { left, top } });
  }

  return (
    <div ref={rail} className={`drawing-toolbar ${collapsed ? "collapsed" : ""} ${className}`.trim()} role="group" aria-label="Drawing tools">
      {onToggleCollapsed && <button type="button" className="drawing-toolbar-toggle" onClick={onToggleCollapsed} aria-label={collapsed ? "Show drawing toolbar" : "Hide drawing toolbar"} aria-expanded={!collapsed} title={collapsed ? "Show tools" : "Hide tools"}>{collapsed ? <ChevronRight size={16} /> : <ChevronLeft size={16} />}</button>}
      {!collapsed && <>
        <button type="button" className={activeTool === "cursor" ? "active" : ""} onClick={() => onSelect("cursor")} aria-label="Cursor" aria-pressed={activeTool === "cursor"} title="Cursor"><MousePointer2 size={18} /></button>
        {groups.map(category => {
          const { label, icon: Icon, tools } = category;
          const active = tools.find(tool => tool.id === activeTool);
          return <button key={label} type="button" className={`drawing-group-trigger${active ? " active" : ""}`}
            onClick={event => openGroup(category, event)} aria-label={label} aria-haspopup="dialog" aria-expanded={group?.label === label} title={active ? `${label} · ${active.label}` : label}>
            {active ? <DrawingToolIcon tool={active.id} /> : <Icon size={18} />}
            <ChevronRight className="drawing-group-caret" size={9} aria-hidden="true" />
          </button>;
        })}
        <span aria-hidden="true" />
        <button type="button" className={magnet ? "active" : ""} onClick={onToggleMagnet} aria-label="Magnet" aria-pressed={magnet} title="Magnet"><Magnet size={18} /></button>
        {onUndo && <button type="button" onClick={onUndo} aria-label="Undo drawing" title="Undo drawing"><Undo2 size={18} /></button>}
        {onRedo && <button type="button" onClick={onRedo} aria-label="Redo drawing" title="Redo drawing"><Redo2 size={18} /></button>}
        <button type="button" className={locked ? "active" : ""} onClick={onToggleLock} aria-label={locked ? "Unlock drawings" : "Lock drawings"} title={locked ? "Unlock drawings" : "Lock drawings"}>{locked ? <Lock size={18} /> : <LockOpen size={18} />}</button>
        <button type="button" className={hidden ? "active" : ""} onClick={onToggleHidden} aria-label={hidden ? "Show drawings and indicators" : "Hide drawings and indicators"} aria-pressed={hidden} title={hidden ? "Show drawings and indicators" : "Candles only"}>{hidden ? <EyeOff size={18} /> : <Eye size={18} />}</button>
        <button type="button" className="danger-tool" onClick={onClear} aria-label="Delete drawings" title="Delete drawings"><Trash2 size={18} /></button>
        <span aria-hidden="true" />
        {onOpenObjects && <button type="button" onClick={onOpenObjects} aria-label="Object tree" aria-haspopup="dialog" title="Object tree"><ListTree size={18} /></button>}
        <button type="button" onClick={onAllTools} aria-label="All drawing tools" aria-haspopup="dialog" title="All drawing tools"><Layers3 size={18} /></button>
        {group && <ChartDialogPortal>
          <AppDialog className="drawing-group-dialog" style={group.position} label={group.label} returnFocus={groupTrigger} containEscape onClose={() => setGroup(null)}>
            <header><h3>{group.label}</h3><button type="button" aria-label="Close drawing tools" onClick={() => setGroup(null)}><X size={17} /></button></header>
            <div className="drawing-group-options">
              {group.tools.map(tool =>
                <button key={tool.id} type="button" aria-pressed={activeTool === tool.id} onClick={() => { onSelect(tool.id); setGroup(null); }}>
                  <DrawingToolIcon tool={tool.id} /><span>{tool.label}</span>
                </button>
              )}
            </div>
          </AppDialog>
        </ChartDialogPortal>}
      </>}
    </div>
  );
}
