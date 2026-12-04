"use client";

import { useRef, useState } from "react";
import {
  ChevronLeft,
  ChevronRight,
  Eye,
  EyeOff,
  Layers3,
  ListTree,
  Lock,
  LockOpen,
  Magnet,
  Redo2,
  Star,
  Trash2,
  Undo2,
} from "lucide-react";
import { DRAWING_TOOL_CATALOG, type DrawingTool, type DrawingToolId } from "@/components/MarketChart";
import { drawingCategory, DrawingToolList, DrawingToolSheet } from "./DrawingToolLibrary";
import { DrawingToolIcon } from "./DrawingToolIcons";
import { useChartPreference } from "@/lib/chart-view-preferences";

const groupDefaults: ReadonlyArray<{ label: string; defaultTool: DrawingToolId }> = [
  { label: "Trend lines", defaultTool: "trend-line" },
  { label: "Gann and Fibonacci", defaultTool: "fib-retracement" },
  { label: "Geometric shapes", defaultTool: "brush" },
  { label: "Annotation", defaultTool: "text-annotation" },
  { label: "Patterns", defaultTool: "xabcd-pattern" },
  { label: "Forecasting and measurement", defaultTool: "long-position" },
  { label: "Visuals", defaultTool: "heart-stamp" },
];
const toolGroups = groupDefaults.map(group => ({ ...group, tools: DRAWING_TOOL_CATALOG.filter(tool => drawingCategory(tool) === group.label) }));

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
  const [favorites, setFavorites] = useChartPreference("drawingFavorites");
  const [showFavorites] = useChartPreference("showDrawingFavorites");
  const [groupTools] = useChartPreference("drawingGroupTools");
  const groupTrigger = useRef<HTMLButtonElement>(null);
  const [groupLabel, setGroupLabel] = useState<string | null>(null);
  const favoriteGroup = { label: "Favorites", defaultTool: null, tools: DRAWING_TOOL_CATALOG.filter(tool => favorites.includes(tool.id)) };
  const groups = showFavorites && (favoriteGroup.tools.length || groupLabel === favoriteGroup.label) ? [...toolGroups, favoriteGroup] : toolGroups;
  const group = groups.find(item => item.label === groupLabel);
  const closeGroup = () => setGroupLabel(null);

  return (
    <div className={`drawing-toolbar ${collapsed ? "collapsed" : ""} ${className}`.trim()} role="group" aria-label="Drawing tools">
      {onToggleCollapsed && <button type="button" className="drawing-toolbar-toggle" onClick={onToggleCollapsed} aria-label={collapsed ? "Show drawing toolbar" : "Hide drawing toolbar"} aria-expanded={!collapsed} title={collapsed ? "Show tools" : "Hide tools"}>{collapsed ? <ChevronRight size={16} /> : <ChevronLeft size={16} />}</button>}
      {!collapsed && <>
        <button type="button" className={activeTool === "cursor" ? "active" : ""} onClick={() => onSelect("cursor")} aria-label="Cursor" aria-pressed={activeTool === "cursor"} title="Cursor"><DrawingToolIcon tool="cursor" /></button>
        {groups.map(category => {
          const { label, defaultTool, tools } = category;
          const active = defaultTool ? tools.find(tool => tool.id === activeTool) : undefined;
          const displayedTool = active ?? tools.find(tool => tool.id === groupTools[label])
            ?? tools.find(tool => tool.id === defaultTool);
          return <button key={label} type="button" className={displayedTool?.id === activeTool ? "active" : ""}
            onClick={event => { groupTrigger.current = event.currentTarget; setGroupLabel(label); }} aria-label={label} aria-description={displayedTool?.label} aria-haspopup="dialog" aria-expanded={groupLabel === label} title={displayedTool ? `${label} · ${displayedTool.label}` : label}>
            {displayedTool ? <DrawingToolIcon tool={displayedTool.id} /> : <Star size={20} aria-hidden="true" />}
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
        {group && <DrawingToolSheet title={group.label} returnFocus={groupTrigger} onClose={closeGroup}>
          <div className="drawing-studio-content">
            {group.tools.length
              ? <DrawingToolList tools={group.tools} activeTool={activeTool} favorites={favorites} fromFavorites={group.label === favoriteGroup.label} setFavorites={setFavorites} onSelect={tool => { onSelect(tool); closeGroup(); }} />
              : <p className="drawing-empty">Star a drawing tool to add it here.</p>}
          </div>
        </DrawingToolSheet>}
      </>}
    </div>
  );
}
