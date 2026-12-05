"use client";
import { Search, Star, X, PencilRuler } from "lucide-react";
import { useState, type Dispatch, type ReactNode, type RefObject, type SetStateAction } from "react";
import { DRAWING_TOOL_CATALOG, type DrawingTool, type DrawingToolId } from "./MarketChart";
import { AppDialog } from "./AppDialog";
import { ChartDialogPortal } from "./ChartDialogPortal";
import { DrawingToolIcon } from "./DrawingToolIcons";
import { useChartPreference } from "@/lib/chart-view-preferences";

export function drawingCategory(tool: { id: string; category: string }) {
  if (["brush", "highlighter", "arrow-marker", "arrow-mark-up", "arrow-mark-down", "arrow"].includes(tool.id)) return "Geometric shapes";
  return ({ Lines: "Trend lines", Channels: "Trend lines", Pitchforks: "Gann and Fibonacci", Fibonacci: "Gann and Fibonacci", Gann: "Gann and Fibonacci", Trading: "Forecasting and measurement", Measurement: "Forecasting and measurement", Shapes: "Geometric shapes", Annotations: "Annotation", Patterns: "Patterns", Visuals: "Visuals" } as Record<string, string>)[tool.category] ?? tool.category;
}
const groups = ["Trend lines", "Gann and Fibonacci", "Patterns", "Forecasting and measurement", "Geometric shapes", "Annotation", "Visuals"];
const categories = ["Favorites", "Tools", ...groups];

export function useRememberDrawingTool() {
  const [, setGroupTools] = useChartPreference("drawingGroupTools");
  return (tool: DrawingToolId, fromFavorites = false) => {
    const definition = DRAWING_TOOL_CATALOG.find(item => item.id === tool);
    if (!definition) return;
    setGroupTools(current => ({
      ...current,
      [drawingCategory(definition)]: tool,
      ...(fromFavorites ? { Favorites: tool } : {}),
    }));
  };
}

export function DrawingToolSheet({ title, label = title, className = "", children, returnFocus, onClose }: {
  title: string;
  label?: string;
  className?: string;
  children: ReactNode;
  returnFocus?: RefObject<HTMLElement | null>;
  onClose: () => void;
}) {
  return <ChartDialogPortal>
    <AppDialog className={`drawing-tool-sheet ${className}`.trim()} label={label} returnFocus={returnFocus} containEscape onClose={onClose}>
      <header>
        <h2>{title}</h2>
        <button type="button" aria-label="Close drawing tools" onClick={onClose}><X size={20} /></button>
      </header>
      {children}
    </AppDialog>
  </ChartDialogPortal>;
}

export function DrawingToolList({ tools, activeTool, favorites, fromFavorites = false, onSelect, setFavorites }: {
  tools: ReadonlyArray<{ id: DrawingToolId; label: string }>;
  activeTool: DrawingTool;
  favorites: string[];
  fromFavorites?: boolean;
  onSelect: (tool: DrawingTool) => void;
  setFavorites: Dispatch<SetStateAction<string[]>>;
}) {
  const rememberTool = useRememberDrawingTool();
  return <ul className="drawing-tool-list">
    {tools.map(tool => {
      const saved = favorites.includes(tool.id);
      return <li key={tool.id} className={activeTool === tool.id ? "selected" : ""}>
        <button type="button" className="drawing-tool-select" aria-pressed={activeTool === tool.id} onClick={() => {
          rememberTool(tool.id, fromFavorites);
          onSelect(tool.id);
        }}>
          <DrawingToolIcon tool={tool.id} width={24} height={24} />
          <span>{tool.label}</span>
        </button>
        <button type="button" className="drawing-favorite" aria-label={`${saved ? "Unfavorite" : "Favorite"} ${tool.label}`} aria-pressed={saved}
          onClick={() => setFavorites(current => current.includes(tool.id) ? current.filter(id => id !== tool.id) : [...current, tool.id])}>
          <Star size={19} aria-hidden="true" fill={saved ? "currentColor" : "none"} />
        </button>
      </li>;
    })}
  </ul>;
}

export function DrawingFavoritesBar({ activeTool, onSelect }: { activeTool: DrawingTool; onSelect: (tool: DrawingTool) => void }) {
  const [favorites] = useChartPreference("drawingFavorites");
  const [showFavorites] = useChartPreference("showDrawingFavorites");
  const rememberTool = useRememberDrawingTool();
  if (!showFavorites) return null;

  const tools = favorites.flatMap(id => DRAWING_TOOL_CATALOG.find(tool => tool.id === id) ?? []);
  if (!tools.length) return null;

  return <div className="drawing-favorites-bar" role="group" aria-label="Favorite drawing tools">
    {tools.map(tool => <button key={tool.id} type="button" aria-label={tool.label} aria-pressed={activeTool === tool.id} title={tool.label} onClick={() => {
      rememberTool(tool.id, true);
      onSelect(tool.id);
    }}>
      <DrawingToolIcon tool={tool.id} />
    </button>)}
  </div>;
}

export function DrawingToolLibrary({ activeTool, onSelect, onClose }: { activeTool: DrawingTool; onSelect: (tool: DrawingTool) => void; onClose: () => void }) {
  const [query, setQuery] = useState(""), [category, setCategory] = useState("Favorites");
  const [favorites, setFavorites] = useChartPreference("drawingFavorites");
  const [showFavorites, setShowFavorites] = useChartPreference("showDrawingFavorites");
  const term = query.trim().toLowerCase();
  const filtered = DRAWING_TOOL_CATALOG.filter(tool => (term ? `${tool.label} ${drawingCategory(tool)}`.toLowerCase().includes(term) : category === "Tools" || (category === "Favorites" ? favorites.includes(tool.id) : drawingCategory(tool) === category)));
  const choose = (tool: DrawingTool) => { onSelect(tool); onClose(); };
  return <DrawingToolSheet title="Drawings" label="Drawing tools" className="drawing-studio" onClose={onClose}>
      <label className="drawing-library-search"><Search size={20} /><input aria-label="Search drawing tools" value={query} onChange={e => setQuery(e.target.value)} placeholder="Search drawings" />{query && <button aria-label="Clear drawing search" onClick={() => setQuery("")}><X size={17} /></button>}</label>
      <nav aria-label="Drawing tool categories">{categories.map(item => <button key={item} aria-pressed={category === item && !term} className={category === item && !term ? "active" : ""} onClick={e => { setCategory(item); setQuery(""); e.currentTarget.scrollIntoView({ block: "nearest", inline: "nearest" }); }}>{item}</button>)}</nav>
      <div className="drawing-studio-content">
        {category === "Tools" && !term && <button className="drawing-pointer" onClick={() => choose("cursor")}><DrawingToolIcon tool="cursor" />Pointer <small>Move and select drawings</small></button>}
        {groups.map(group => {
          const tools = filtered.filter(t => drawingCategory(t) === group);
          return tools.length ? <section key={group} className="drawing-tool-group"><h3>{group}</h3>{group === "Patterns" && <p className="drawing-group-hint">Manual templates. Place each turning point; no automatic detection or ratio validation.</p>}{group === "Forecasting and measurement" && <p className="drawing-group-hint">Positions: place entry → stop → target. Labels show price, per-unit change and percentage; the middle ratio is reward ÷ risk. No order is placed.</p>}
            <DrawingToolList tools={tools} activeTool={activeTool} favorites={favorites} fromFavorites={category === "Favorites" && !term} onSelect={choose} setFavorites={setFavorites} />
          </section> : null;
        })}
        {!filtered.length && <p className="drawing-empty">{term ? "No matching drawings. Try a different name." : "No favorites yet. Tap a star on any tool to keep it here."}</p>}
      </div>
      <footer><PencilRuler size={20} /><span>Show favorites on chart</span><button role="switch" aria-label="Show favorites on chart" aria-checked={showFavorites} className="drawing-favorites-switch" onClick={() => setShowFavorites(v => !v)}><i /></button></footer>
  </DrawingToolSheet>;
}
