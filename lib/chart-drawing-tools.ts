import { MARKET_GREEN, MARKET_RED, marketTint } from "./market-colours.ts";
import type { Anchor, ControlPoint, DrawingOptions, DrawingStyle, FibRetracementOptions, Geometry, Point, Viewport } from "lightweight-charts-drawing";
import type { IPrimitivePaneView, Logical } from "lightweight-charts";
import { buildVolumeProfile, volumeValueArea, type VolumeCandle } from "./volume-profile.ts";
import { istSessionStart } from "./profile-range.ts";
import type { ProfileMode } from "./profile-range.ts";
import type { ProfileData } from "./profile-data-client.ts";
import { drawingLogicalAtTime } from "./drawing-coordinates.ts";
import { EXTRA_DRAWING_TOOLS } from "./drawing-extras.ts";
import { paintDrawingLabels, type DrawingLabel } from "./drawing-label-layout.ts";
import { drawingVisibleOnTimeframe, drawingLineTextPosition, drawingTextVisible, type DrawingPresentation } from './study-pane-drawings.ts';
import { drawingTimeForFrame } from './drawing-anchor-time.ts';
import { regressionChannel } from './regression-channel.ts';
import { CHART_INTERVAL_SECONDS } from './chart-history.ts';
import { sanitizeAdvancedDrawingPresentation, formatFibonacciLabel, extendedDrawingLine, type AdvancedDrawingPresentation } from './drawing-editing.ts';
const readableFont = () => "13px sans-serif";

function initialPositionAnchors(type: string, entry: Anchor, source: VolumeCandle[]): Anchor[] {
  const price = entry.price;
  const time = Number(entry.time);
  const times = source.map((candle) => Number(candle.time)).filter(Number.isFinite).sort((a, b) => a - b);
  const gaps = times.slice(1).map((value, index) => value - times[index]).filter((gap) => gap > 0).sort((a, b) => a - b);
  const step = gaps[Math.floor(gaps.length / 2)] || (time > 10_000 ? 86_400 : 1);
  const duration = step * 12;
  const risk = Math.abs(price) * 0.01 || 1;
  const reward = risk * 2;
  const long = type === "long-position";
  const at = (offset: number) => (Number.isFinite(time) ? time + offset : entry.time) as Anchor["time"];
  return [
    { time: at(0), price },
    { time: at(duration), price: price + (long ? -risk : risk) },
    { time: at(duration), price: price + (long ? reward : -reward) },
  ];
}

export function positionLineIndex(drawing: { type?: string; getViewport?: () => Viewport | null; getControlPoints: (viewport: Viewport) => ControlPoint[]; computeGeometry: (viewport: Viewport) => Geometry[] }, point: Point) {
  if (drawing.type !== "long-position" && drawing.type !== "short-position") return null;
  const viewport = drawing.getViewport?.() ?? null;
  if (!viewport) return null;
  const lines = drawing.computeGeometry(viewport).filter((item): item is Geometry & { start: Point; end: Point } => item.type === "line");
  let best: { index: number; distance: number } | null = null;
  for (const control of drawing.getControlPoints(viewport)) {
    const line = lines.find((item) => Math.abs(item.start.y - control.y) < 0.5);
    if (!line) continue;
    const left = Math.min(line.start.x, line.end.x) - 10;
    const right = Math.max(line.start.x, line.end.x) + 10;
    if (point.x < left || point.x > right) continue;
    const distance = Math.abs(point.y - control.y);
    if (distance <= 18 && (!best || distance < best.distance)) best = { index: control.index, distance };
  }
  return best?.index ?? null;
}

export function createChartDrawingRegistry(drawing: typeof import("lightweight-charts-drawing"), candles: () => VolumeCandle[], plotSize?: () => { width: number; height: number; dark?: boolean; formatPrice?: (price: number) => string }, profileSource?: (from:number,to:number,mode:ProfileMode,id:string)=>ProfileData, frame?: {timeframe:string;calendarOffset:number}) {
  const axisOffset = frame && !['1D','1W','1M','1Y'].includes(frame.timeframe) ? 19800 : 0;
  // A registry belongs to one chart; replay and live charts must not share a data-source closure.
  type Entry = NonNullable<ReturnType<ReturnType<typeof drawing.getToolRegistry>["get"]>>;
  const entries = new Map(drawing.getToolRegistry().getAll().map(entry => [entry.type, entry]));
  const registry = {
    register(entry: Entry) { entries.set(entry.type, entry); },
    get(type: string) { return entries.get(type); },
    getAll() { return [...entries.values()]; },
    createDrawing(type: string, id: string, anchors?: Anchor[], style?: Partial<DrawingStyle>, options?: Partial<DrawingOptions>) {
      // Validate before construction: native constructors retain their own option
      // copies, so merging sanitized fields afterwards cannot remove bad values.
      const safeOptions=options?sanitizeAdvancedDrawingPresentation(options as AdvancedDrawingPresentation):undefined;
      const item=entries.get(type)?.factory(id, anchors, style, safeOptions) as InstanceType<typeof drawing.Drawing> | undefined;if(!item)return null;
      // Drawings are annotations, not market prices. The upstream primitive
      // contributes every anchor to autoscaling, including hidden drawings and
      // old off-screen levels saved for one instrument. That can flatten only
      // that symbol's candles (a small positive anchor also prints a 0.00 tick).
      // Keep drawings editable/visible at their prices without changing the fit.
      // Explicit order-tool levels are included separately by MarketChart.
      item.autoscaleInfo = () => null;
      // Native factories only forward their known fields; retain our saved presentation too.
      if (safeOptions) item.updateOptions(safeOptions);
      if (frame && (item.options as DrawingPresentation).anchorTimeOffset === undefined) item.updateOptions({anchorTimeOffset:axisOffset} as Partial<DrawingOptions>);
      if (type === 'vertical-line' && 'setVerticalLineOptions' in item && typeof item.setVerticalLineOptions === 'function') {
        // The native default prints raw Unix seconds. User text is rendered
        // separately below, including for drawings restored from older builds.
        item.setVerticalLineOptions({ showTime: false, showLabel: false });
      }
      // Suppress prices inside the plot. Scale primitives render them in the
      // chart's own price axis, with its normal collision/alignment handling.
      const syncNativeOptions = () => {
        const presentation = item.options as DrawingPresentation;
        if ('setHorizontalLineOptions' in item && typeof item.setHorizontalLineOptions === 'function') item.setHorizontalLineOptions({ showPrice: false, showLabel: false });
        if ('setHorizontalRayOptions' in item && typeof item.setHorizontalRayOptions === 'function') item.setHorizontalRayOptions({ showPrice: false, direction: presentation.direction ?? 'right' });
      };
      syncNativeOptions();
      const updateOptions = item.updateOptions.bind(item);
      item.updateOptions = options => { updateOptions(sanitizeAdvancedDrawingPresentation(options as AdvancedDrawingPresentation)); syncNativeOptions(); };
      if (['horizontal-line','horizontal-ray','trend-line','ray','extended-line','arrow','rectangle'].includes(type)) {
        Object.assign(item, { priceAxisViews: () => item.anchors.filter((anchor, index, all) => all.findIndex(a => a.price === anchor.price) === index).map(anchor => ({
          coordinate: () => Number(item.getViewport()?.priceScale.priceToCoordinate(anchor.price) ?? -100),
          text: () => plotSize?.().formatPrice?.(anchor.price) ?? anchor.price.toLocaleString('en-US', { maximumFractionDigits: 4 }),
          textColor: () => {
            const hex = item.style.lineColor.replace('#','');
            const rgb = hex.length === 6 ? [0,2,4].map(i => parseInt(hex.slice(i,i+2),16)) : [102,87,238];
            return rgb[0]*.299 + rgb[1]*.587 + rgb[2]*.114 > 160 ? '#111827' : '#ffffff';
          },
          backColor: () => item.style.lineColor,
          tickVisible: () => true,
          visible: () => {
            const viewport = item.getViewport();
            if (!viewport || !item.options.visible || !drawingVisibleOnTimeframe(item.options as DrawingPresentation, frame?.timeframe) || !item.isValid() || (item.options as DrawingPresentation).showPriceLabel === false) return false;
            const y = viewport.priceScale.priceToCoordinate(anchor.price);
            const x = viewport.timeScale.timeToCoordinate(anchor.time);
            if (y === null || y < 0 || y > viewport.height || x === null) return false;
            if (type === 'horizontal-line') return true;
            if (type === 'horizontal-ray') return (item.options as DrawingPresentation).direction === 'left' ? x >= 0 : x <= viewport.width;
            return x >= 0 && x <= viewport.width;
          },
        })) });
      }
      // Some native tools serialize their original constructor options after
      // edited options, which would silently undo extension changes on reload.
      const originalJSON = item.toJSON.bind(item);
      item.toJSON = () => {
        const saved = originalJSON();
        return { ...saved, options: { ...saved.options, ...item.options } };
      };
      const originalGeometry = item.computeGeometry.bind(item);
      item.computeGeometry = (viewport) => {
        const presentation = item.options as DrawingOptions & DrawingPresentation;
        if (!drawingVisibleOnTimeframe(presentation, frame?.timeframe)) return [];
        let geometry = originalGeometry(viewport);
        if (type === 'rectangle') geometry = geometry.map(shape => {
          if (shape.type !== 'rectangle') return shape;
          const left = presentation.extendLeft ? 0 : shape.topLeft.x;
          const right = presentation.extendRight ? viewport.width : shape.topLeft.x + shape.width;
          return { ...shape, topLeft: { ...shape.topLeft, x: left }, width: Math.max(0, right - left) };
        });
        if (presentation.text && presentation.textEnabled !== false) {
          const points: Point[] = item.anchors.flatMap(anchor => {
            const candle = type === 'vertical-line' ? candles().find(bar=>bar.time===Number(anchor.time)) : undefined;
            const price = candle ? presentation.textVertical === 'below' ? candle.low : presentation.textVertical === 'middle' ? candle.close ?? (candle.high+candle.low)/2 : candle.high : anchor.price;
            const x=viewport.timeScale.timeToCoordinate(anchor.time),y=viewport.priceScale.priceToCoordinate(price);
            return x===null||y===null?[]:[{x:Number(x),y:Number(y)}];
          });
          if (points.length) {
            const a = {...points[0]}, b = {...points.at(-1)!};
            const label = drawingLineTextPosition(type,a,b,viewport.width,presentation);
            if (drawingTextVisible(type,a,label,viewport.width,viewport.height,presentation)) geometry = [...geometry,{type:'text',position:{x:label.x,y:label.y},text:presentation.text,align:label.align}];
          }
        }
        return geometry;
      };
      if (type === 'rectangle') {
        const nativeHit = item.testHit.bind(item);
        item.testHit = (point, viewport) => {
          const presentation = item.options as DrawingPresentation;
          if (!presentation.extendLeft && !presentation.extendRight) return nativeHit(point, viewport);
          const rect = item.computeGeometry(viewport).find(shape => shape.type === 'rectangle');
          if (!rect || rect.type !== 'rectangle' || rect.width <= 0) return false;
          const {x,y}=rect.topLeft, right=x+rect.width, bottom=y+rect.height;
          if ((item as InstanceType<typeof drawing.Rectangle>).rectangleOptions.filled) return point.x >= x && point.x <= right && point.y >= y && point.y <= bottom;
          return ((Math.abs(point.y-y)<=8 || Math.abs(point.y-bottom)<=8) && point.x>=x && point.x<=right) || ((Math.abs(point.x-x)<=8 || Math.abs(point.x-right)<=8) && point.y>=y && point.y<=bottom);
        };
      }
      const getViewport=item.getViewport.bind(item);
      item.getViewport=()=>{
        const viewport=getViewport();if(!viewport)return null;
        const native=viewport.timeScale.timeToCoordinate;
        return {...viewport,height:plotSize?.().height??viewport.height,timeScale:{...viewport.timeScale,timeToCoordinate:time=>{
          const sourceOffset=(item.options as DrawingPresentation).anchorTimeOffset??axisOffset;
          if (!frame || !['1D','1W','1M','1Y'].includes(frame.timeframe)) {
            const direct=native((Number(time)-sourceOffset+axisOffset) as Anchor['time']);
            if(direct!==null)return direct;
          }
          const times=candles().map(c=>c.time);
          const displayTime=frame?drawingTimeForFrame(Number(time),times,frame.timeframe,frame.calendarOffset,sourceOffset,axisOffset):Number(time);
          const x=native(displayTime as Anchor['time']);if(x!==null)return x;
          const logical=drawingLogicalAtTime(displayTime,times);
          return logical===null?null:viewport.timeScale.logicalToCoordinate(logical as Logical);
        }}};
      };
      if (type === 'horizontal-ray') {
        item.paneViews = () => labeledPaneViews(item);
      } else if(!["regression-trend","long-position","short-position","price-range","fib-retracement","volume-profile","anchored-volume-profile","session-volume-profile",...EXTRA_DRAWING_TOOLS.map(t=>t.id)].includes(type)) {
        const nativeViews=item.paneViews.bind(item);
        // Preserve specialized shapes (arrowheads, channels, risk/reward, etc.)
        // while normalizing their canvas units and transparent label treatment.
        item.paneViews=()=>nativeViews().map(view=>({zOrder:()=>view.zOrder?.()??"normal",renderer:()=>({draw:target=>target.useMediaCoordinateSpace(scope=>{
          const viewport=item.getViewport();if(!viewport||!item.options.visible||!drawingVisibleOnTimeframe(item.options as DrawingPresentation,frame?.timeframe)||!item.isValid())return;
          scope.context.save();scope.context.beginPath();scope.context.rect(0,0,viewport.width,viewport.height);scope.context.clip();
          scope.context.globalAlpha = ((item.options as DrawingPresentation).opacity ?? 100) / 100;
          let labelBox=false;
          const labels: DrawingLabel[] = [];
          const baseTransform=scope.context.getTransform();
          const context=new Proxy(scope.context,{
            get(ctx,key){
              // Rectangle's native renderer bypasses computeGeometry. Paint
              // both its fill and border using the same extended bounds.
              if(type==='rectangle' && (key==='fillRect' || key==='strokeRect')) return (...args:Parameters<CanvasRenderingContext2D['fillRect']>)=>{
                const rect=item.computeGeometry(viewport).find(shape=>shape.type==='rectangle');
                if(rect?.type==='rectangle')ctx[key](rect.topLeft.x,rect.topLeft.y,rect.width,rect.height);
                else ctx[key](...args);
              };
              if(key==="beginPath")return ()=>{labelBox=false;ctx.beginPath();};
              if(key==="roundRect")return (...args:Parameters<CanvasRenderingContext2D["roundRect"]>)=>{labelBox=true;ctx.roundRect(...args);};
              if(key==="fill")return (...args:unknown[])=>{if(!labelBox)Reflect.apply(ctx.fill,ctx,args);};
              if(key==="stroke")return (...args:unknown[])=>{if(!labelBox)Reflect.apply(ctx.stroke,ctx,args);};
              if(key==="fillText")return (text:string,x:number,y:number)=>{
                // Our annotation is painted once below, from its anchor geometry.
                if (text === (item.options as DrawingPresentation).text) return;
                const point=baseTransform.inverse().multiply(ctx.getTransform()).transformPoint({x,y});
                labels.push({text,x:point.x,y:labelBox?point.y-10:point.y,align:ctx.textAlign,color:plotSize?.().dark?"#c4a2ff":item.style.lineColor,anchored:text===(item.options as DrawingPresentation).text});
              };
              const value=Reflect.get(ctx,key);return typeof value==="function"?value.bind(ctx):value;
            },
            set(ctx,key,value){return Reflect.set(ctx,key,key==="font"?readableFont():value);},
          });
          view.renderer()?.draw({useBitmapCoordinateSpace:callback=>callback({context,horizontalPixelRatio:1,verticalPixelRatio:1,bitmapSize:scope.mediaSize,mediaSize:scope.mediaSize}),useMediaCoordinateSpace:callback=>callback({...scope,context})} as Parameters<NonNullable<ReturnType<IPrimitivePaneView["renderer"]>>["draw"]>[0]);
          // Native renderers such as VerticalLine draw anchors directly and
          // ignore text in computeGeometry. Paint our text explicitly once.
          const text = (item.options as DrawingPresentation).text;
          if (text && (item.options as DrawingPresentation).textEnabled !== false && !labels.some(label => label.text === text)) {
            const label = item.computeGeometry(viewport).find(shape => shape.type === 'text' && shape.text === text);
            if (label?.type === 'text') labels.push({text,x:label.position.x,y:label.position.y,align:label.align??'center',color:(item.options as DrawingPresentation).textColor ?? item.style.lineColor,fontSize:(item.options as DrawingPresentation).fontSize,bold:(item.options as DrawingPresentation).bold,italic:(item.options as DrawingPresentation).italic,opacity:(item.options as DrawingPresentation).textOpacity,background:plotSize?.().dark?'#0c142b':'#ffffff',anchored:true});
          }
          scope.context.globalAlpha = 1;
          paintDrawingLabels(scope.context,labels,viewport.width,viewport.height);
          scope.context.restore();
        })})}));
      }
      const nativeHitTest = item.hitTest.bind(item), nativeTestHit = item.testHit.bind(item), nativeControls = item.getControlPoints.bind(item);
      const shown = () => drawingVisibleOnTimeframe(item.options as DrawingPresentation, frame?.timeframe);
      const visiblePaneViews = item.paneViews.bind(item);
      item.paneViews = () => shown() ? visiblePaneViews() : [];
      item.hitTest = (x,y) => shown() ? nativeHitTest(x,y) : null;
      item.testHit = (point,viewport) => shown() && nativeTestHit(point,viewport);
      item.getControlPoints = viewport => shown() ? nativeControls(viewport) : [];
      return item;
    },
  };

  // Draw custom labels in CSS pixels, independent of the chart's backing-canvas ratio.
  const labeledPaneViews = (item: InstanceType<typeof drawing.Drawing>): IPrimitivePaneView[] => [{renderer:()=>({draw:target=>target.useMediaCoordinateSpace(({context:ctx})=>{
    const viewport=item.getViewport();if(!viewport||!item.options.visible)return;
    const size=plotSize?.()??viewport;
    ctx.save();ctx.beginPath();ctx.rect(0,0,size.width,size.height);ctx.clip();
    ctx.strokeStyle=item.style.lineColor;ctx.lineWidth=item.style.lineWidth;ctx.setLineDash(item.style.lineDash??[]);
    const presentation=item.options as DrawingPresentation;
    ctx.globalAlpha=(presentation.opacity??100)/100;
    const labels: DrawingLabel[] = [];
    for(const geometry of item.computeGeometry(viewport)) {
      if(geometry.type==="line"){ctx.beginPath();ctx.moveTo(geometry.start.x,geometry.start.y);ctx.lineTo(geometry.end.x,geometry.end.y);ctx.stroke();}
      if(geometry.type==="text") {
        labels.push({text:geometry.text,x:geometry.position.x,y:geometry.position.y,align:geometry.align??"left",bold:presentation.bold,italic:presentation.italic,opacity:presentation.textOpacity,color:presentation.textColor??geometry.color??(plotSize?.().dark?"#c4a2ff":item.style.lineColor),fontSize:presentation.fontSize??(geometry.font?parseInt(geometry.font):12),anchored:geometry.text===(item.options as DrawingPresentation).text,background:geometry.text===(item.options as DrawingPresentation).text?(plotSize?.().dark?'#0c142b':'#ffffff'):undefined});
      }
    }
    ctx.globalAlpha=1;
    paintDrawingLabels(ctx,labels,size.width,size.height);
    if (item.state === "selected" || item.state === "editing" || (item.state === "hovered" && item.type !== "horizontal-ray")) {
      ctx.setLineDash([]);ctx.lineWidth=1.5;
      for(const point of item.getControlPoints(viewport)){ctx.beginPath();ctx.arc(point.x,point.y,4,0,Math.PI*2);ctx.fillStyle=plotSize?.().dark?"#0c142b":"white";ctx.fill();ctx.stroke();}
    }
    ctx.restore();
  })})}];

  class PositionDrawing extends drawing.Drawing {
    readonly type: string;
    constructor(type: string,id:string,anchors:Anchor[]=[],style:Partial<DrawingStyle>={},options:Partial<DrawingOptions>={}) { super(id,anchors.length===1?initialPositionAnchors(type,anchors[0],candles()):anchors,style,options); this.type=type; }
    setAnchors(anchors: Anchor[]) { super.setAnchors(anchors.length===1?initialPositionAnchors(this.type,anchors[0],candles()):anchors); }
    updateAnchor(index: number, anchor: Anchor) {
      if (index === 0 && this.anchors[0]) {
        const delta = anchor.price - this.anchors[0].price;
        this.setAnchors(this.anchors.map((item) => ({ ...item, price: item.price + delta })));
        return;
      }
      if (!this.anchors[index]) return;
      this.setAnchors(this.anchors.map((item, itemIndex) => itemIndex === index ? { ...item, price: anchor.price } : item));
    }
    isValid() { return this.anchors.length >= 3; }
    getControlPoints(viewport: Viewport): ControlPoint[] {
      const box=this.positionBox(viewport); if(!box) return [];
      const x=(box.left+box.end)/2;
      return [{x,y:box.entry.y,index:0,radius:6},{x,y:box.stop.y,index:1,radius:6},{x,y:box.target.y,index:2,radius:6}];
    }
    positionBox(viewport: Viewport) {
      if (!this.isValid()) return null;
      const points=this.anchors.map(a=>this.anchorToPixel(a,viewport));
      if(points.some(p=>!p)) return null;
      const [entry,stop,target]=points as Point[];
      const width=plotSize?.().width??viewport.width;
      // The entry candle is the left boundary even for saved legacy boxes
      // whose stop anchor was automatically placed before that candle.
      const left=this.options.extendLeft?0:entry.x, right=Math.max(entry.x,stop.x,target.x);
      const end=this.options.extendRight?width:right-entry.x<8?entry.x+64:right;
      if(end<0||left>width) return null;
      return {entry,stop,target,left,end};
    }
    computeGeometry(viewport: Viewport): (Geometry & { fill?: string })[] {
      const box=this.positionBox(viewport); if(!box) return [];
      const {entry,stop,target,left,end}=box, [e,s,t]=this.anchors.map(a=>a.price), labelX=end-4;
      const sign=this.type==="long-position"?1:-1, reward=(t-e)*sign, risk=(e-s)*sign;
      const riskColor=MARKET_RED, rewardColor=MARKET_GREEN, entryColor=plotSize?.().dark?"#f0b429":"#e39b12";
      const zone=(y:number,fill:string):Geometry & {fill:string}=>({type:"polygon",closed:true,points:[{x:left,y:entry.y},{x:end,y:entry.y},{x:end,y},{x:left,y}],fill});
      const delta=(n:number)=>`${n>=0?"+":""}${n.toFixed(2)} (${n>=0?"+":""}${(e?n/e*100:0).toFixed(2)}%)`;
      return [zone(target.y,marketTint('green', .19)),zone(stop.y,marketTint('red', .18)),
        {type:"line",start:{x:left,y:target.y},end:{x:end,y:target.y}},
        {type:"line",start:{x:left,y:entry.y},end:{x:end,y:entry.y}},
        {type:"line",start:{x:left,y:stop.y},end:{x:end,y:stop.y}},
        {type:"text",position:{x:labelX,y:target.y+(target.y<entry.y?-10:14)},text:`${t.toFixed(2)} · ${delta(reward)}`,align:"right",color:rewardColor},
        {type:"text",position:{x:labelX,y:entry.y-6},text:`${e.toFixed(2)} · ${risk>0&&reward>=0?`1:${(reward/risk).toFixed(2)}`:"—"}`,align:"right",color:entryColor},
        {type:"text",position:{x:labelX,y:stop.y+(stop.y<entry.y?-10:14)},text:`${s.toFixed(2)} · ${delta(-risk)}`,align:"right",color:riskColor},
      ];
    }
    paneViews():IPrimitivePaneView[] {return [{renderer:()=>({draw:target=>target.useMediaCoordinateSpace(({context:ctx})=>{
      const viewport=this.getViewport();if(!viewport||!this.options.visible)return;
      const size=plotSize?.()??viewport, labels:DrawingLabel[]=[];
      ctx.save();ctx.beginPath();ctx.rect(0,0,size.width,size.height);ctx.clip();
      for(const g of this.computeGeometry(viewport)) {
        if(g.type==="polygon") {ctx.beginPath();g.points.forEach((p,i)=>i?ctx.lineTo(p.x,p.y):ctx.moveTo(p.x,p.y));ctx.closePath();ctx.fillStyle=g.fill!;ctx.fill();}
        else if(g.type==="line") {
          const reward=g.start.y===this.positionBox(viewport)?.target.y;
          const entryLine=g.start.y===this.positionBox(viewport)?.entry.y;
          ctx.beginPath();ctx.setLineDash([3,3]);ctx.lineWidth=1;ctx.moveTo(g.start.x,g.start.y);ctx.lineTo(g.end.x,g.end.y);
          ctx.strokeStyle=entryLine?(plotSize?.().dark?"#f0b429":"#e39b12"):reward?MARKET_GREEN:MARKET_RED;
          ctx.stroke();ctx.setLineDash([]);
        }
        else if(g.type==="text")labels.push({text:g.text,x:g.position.x,y:g.position.y,align:g.align,color:g.color});
      }
      paintDrawingLabels(ctx,labels,size.width,size.height);
      if(["selected","editing","hovered"].includes(this.state))for(const p of this.getControlPoints(viewport)){ctx.beginPath();ctx.arc(p.x,p.y,4,0,Math.PI*2);ctx.fillStyle="#fff";ctx.fill();ctx.strokeStyle="#8657d9";ctx.stroke();}
      ctx.restore();
    })})}];}
    testHit(point:Point,viewport:Viewport) {return this.computeGeometry(viewport).some(g=>g.type==="polygon"&&point.x>=Math.min(...g.points.map(p=>p.x))&&point.x<=Math.max(...g.points.map(p=>p.x))&&point.y>=Math.min(...g.points.map(p=>p.y))-5&&point.y<=Math.max(...g.points.map(p=>p.y))+5);}
    clone(id:string){return new PositionDrawing(this.type,id,[...this.anchors],this.style,this.options);}
  }
  class ManualPattern extends drawing.Drawing {
    readonly type:string;
    constructor(type:string,id:string,anchors:Anchor[]=[],style:Partial<DrawingStyle>={},options:Partial<DrawingOptions>={}){super(id,anchors,style,options);this.type=type;}
    definition(){return EXTRA_DRAWING_TOOLS.find(t=>t.id===this.type)!;}
    isValid(){return this.anchors.length>=this.definition().anchors;}
    paneViews(){return labeledPaneViews(this);}
    computeGeometry(viewport:Viewport):Geometry[]{
      if(!this.isValid())return [];
      const points=this.anchors.map(a=>this.anchorToPixel(a,viewport));if(points.some(p=>!p))return [];
      const p=points as Point[],definition=this.definition(), geometry:Geometry[]=[];
      const line=(a:Point,b:Point)=>geometry.push({type:"line",start:a,end:b});
      if(definition.category==="Visuals")return [{type:"text",position:p[0],text:definition.labels,align:"center",font:"24px sans-serif"}];
      if(["cyclic-lines","time-cycles","sine-line"].includes(this.type)) {
        const span=Math.max(12,Math.abs(p[1].x-p[0].x)),left=Math.min(p[0].x,p[1].x),width=plotSize?.().width??viewport.width;
        if(this.type==="cyclic-lines") {for(let x=left-Math.ceil(left/span)*span;x<=width;x+=span)line({x,y:0},{x,y:viewport.height});}
        else {
          const start=Math.max(0,left-Math.ceil(left/span)*span),base=Math.max(p[0].y,p[1].y),height=Math.max(12,Math.abs(p[0].y-p[1].y));
          let prev:Point|undefined;
          for(let x=start;x<=width;x+=3){const phase=(x-left)/span*Math.PI*2,y=this.type==="sine-line"?(p[0].y+p[1].y)/2-Math.sin(phase)*height/2:base-Math.abs(Math.sin(phase/2))*height;const next={x,y};if(prev)line(prev,next);prev=next;}
        }
        return geometry;
      }
      p.forEach((point,i)=>{if(i)line(p[i-1],point);geometry.push({type:"text",position:{x:point.x,y:point.y+(i%2? -12:22)},text:definition.labels.split(" ")[i]??String(i),align:"center",font:readableFont()});});
      if(["xabcd-pattern","cypher-pattern"].includes(this.type)){line(p[0],p[2]);line(p[2],p[4]);line(p[1],p[3]);}
      if(this.type==="triangle-pattern"){line(p[0],p[4]);line(p[1],p[3]);}
      if(this.type==="head-shoulders")line(p[2],p[4]);
      return geometry;
    }
    testHit(point:Point,viewport:Viewport){return this.computeGeometry(viewport).some(g=>{
      if(g.type==="text")return Math.hypot(point.x-g.position.x,point.y-g.position.y)<16;
      if(g.type!=="line")return false;const dx=g.end.x-g.start.x,dy=g.end.y-g.start.y,d=dx*dx+dy*dy,t=d?Math.max(0,Math.min(1,((point.x-g.start.x)*dx+(point.y-g.start.y)*dy)/d)):0;
      return Math.hypot(point.x-g.start.x-t*dx,point.y-g.start.y-t*dy)<7;
    });}
    clone(id:string){return new ManualPattern(this.type,id,[...this.anchors],this.style,this.options);}
  }

  class PriceMeasurement extends drawing.Drawing {
    readonly type = "price-range";
    setAnchors(anchors: Anchor[]) { const time = anchors.at(-1)?.time; super.setAnchors(anchors.map(a => ({ ...a, time: time ?? a.time }))); }
    updateAnchor(index: number, anchor: Anchor) { const anchors = this.anchors.map((a,i) => ({ ...(i === index ? anchor : a), time: anchor.time })); this.setAnchors(anchors); }
    paneViews() { return labeledPaneViews(this); }
    isValid() { return this.anchors.length >= 2; }
    computeGeometry(viewport: Viewport): Geometry[] {
      if (!this.isValid()) return [];
      const a = this.anchorToPixel(this.anchors[0], viewport), b = this.anchorToPixel(this.anchors[1], viewport);
      if (!a || !b) return [];
      const x = b.x, start = this.anchors[0].price, delta = this.anchors[1].price - start;
      const sign = delta > 0 ? "+" : "", label = `${sign}${delta.toFixed(2)} (${sign}${(start ? delta / start * 100 : 0).toFixed(2)}%)`;
      const direction = b.y < a.y ? 1 : -1;
      return [
        { type: "line", start: {x, y:a.y}, end: {x, y:b.y} },
        ...[a.y,b.y].map(y => ({ type: "line" as const, start:{x:x-12,y}, end:{x:x+12,y} })),
        { type:"line", start:{x:x-5,y:b.y+7*direction}, end:{x,y:b.y} },
        { type:"line", start:{x:x+5,y:b.y+7*direction}, end:{x,y:b.y} },
        { type:"text", position:{x:Math.max(80,Math.min((plotSize?.().width??viewport.width)-80,x)),y:Math.max(16,Math.min(a.y,b.y)-12)}, text:label, font:readableFont(), align:"center", color:this.style.lineColor },
      ];
    }
    testHit(point: Point, viewport: Viewport) {
      if (!this.isValid()) return false;
      const a=this.anchorToPixel(this.anchors[0],viewport),b=this.anchors[1]&&this.anchorToPixel(this.anchors[1],viewport);
      return !!a&&!!b&&Math.abs(point.x-b.x)<14&&point.y>=Math.min(a.y,b.y)-12&&point.y<=Math.max(a.y,b.y)+12;
    }
    clone(id: string) { return new PriceMeasurement(id,[...this.anchors],this.style,this.options); }
  }

  class VolumeProfile extends drawing.Drawing {
    readonly type: string = "volume-profile";
    readonly mode: ProfileMode = "fixed";
    paneViews(): IPrimitivePaneView[] { return [{ renderer: () => ({ draw: target => target.useMediaCoordinateSpace(({context: ctx}) => {
      const viewport = this.getViewport();
      if (!viewport || !this.options.visible) return;
      const size = plotSize?.() ?? viewport;
      ctx.save(); ctx.beginPath(); ctx.rect(0,0,size.width,size.height); ctx.clip();
      for (const geometry of this.profileGeometry(viewport)) {
        if (geometry.type === "polygon") {
          ctx.beginPath(); geometry.points.forEach((p,i) => i ? ctx.lineTo(p.x,p.y) : ctx.moveTo(p.x,p.y)); ctx.closePath(); ctx.fillStyle = geometry.fill ?? "#688ef5"; ctx.fill();
        } else if (geometry.type === "line") {
          ctx.beginPath(); ctx.moveTo(geometry.start.x,geometry.start.y); ctx.lineTo(geometry.end.x,geometry.end.y); ctx.strokeStyle = plotSize?.().dark ? "#e8e3f4" : "#191724"; ctx.lineWidth = 2; ctx.stroke();
        } else if (geometry.type === "text") {
          ctx.fillStyle = plotSize?.().dark ? "#c8bddc" : "#635776"; ctx.font = "12px sans-serif"; ctx.textAlign = "right"; ctx.fillText(geometry.text,geometry.position.x,geometry.position.y,Math.max(40,size.width-16));
        }
      }
      if (this.state === "selected" || this.state === "editing") {
        const controls = this.getControlPoints(viewport);
        ctx.setLineDash([3,4]); ctx.strokeStyle = "#a78bfa";
        for (const point of controls) { ctx.beginPath(); ctx.moveTo(point.x,0); ctx.lineTo(point.x,size.height); ctx.stroke(); }
        ctx.setLineDash([]);
        for (const point of controls) { ctx.beginPath(); ctx.arc(point.x,point.y,6,0,Math.PI*2); ctx.fillStyle="#fff"; ctx.fill(); ctx.strokeStyle="#8b5cf6";ctx.stroke(); }
      }
      ctx.restore();
    }) }) }]; }
    isValid() { return this.anchors.length >= (this.mode==="fixed"?2:1); }
    computeGeometry(viewport: Viewport): Geometry[] { return this.profileGeometry(viewport); }
    profileGeometry(viewport: Viewport): (Geometry & {fill?: string})[] {
      if (!this.isValid()) return [];
      const a=this.anchorToPixel(this.anchors[0],viewport), b=this.anchorToPixel(this.anchors[this.mode==="fixed"?1:0],viewport);
      if (!a||!b) return [];
      const from=Number(this.anchors[0].time),to=this.mode==="fixed"?Number(this.anchors[1].time):candles().at(-1)?.time??from;
      const source=profileSource?.(from,to,this.mode,this.id);
      const data=source?.candles??candles().filter(c=>this.mode==="session"?istSessionStart(c.time)===istSessionStart(from):c.time>=Math.min(from,to)&&c.time<=Math.max(from,to));
      const bins=buildVolumeProfile(data,-Infinity,Infinity,24);
      const size=plotSize?.()??viewport;
      // FRVP scales to its selected range. Right-docked profiles keep a readable
      // 30% plot width even when their anchor is the latest candle near the axis.
      const right=this.mode==="fixed"?Math.max(a.x,b.x):Math.max(0,size.width-2),start=this.mode==="fixed"?Math.min(a.x,b.x):0,width=Math.max(1,(right-start)*.3);
      if (!bins.length) return [{type:"text",position:{x:size.width-8,y:size.height-12},text:source?.label??"Volume unavailable for this range",align:"right"}];
      const max=Math.max(...bins.map(bin=>bin.volume));
      const geometry: (Geometry & {fill?:string})[]=[];
      const {low:left,high}=volumeValueArea(bins);
      for (const [index,bin] of bins.entries()) {
        const top=viewport.priceScale.priceToCoordinate(bin.high),bottom=viewport.priceScale.priceToCoordinate(bin.low);
        if(top===null||bottom===null)continue;
        const y=Math.max(0,Math.min(top,bottom)), floor=Math.min(size.height,Math.max(top,bottom)-.5);
        if(floor<=y||bin.volume<=0)continue;
        const valueArea=index>=left&&index<=high,up=width*bin.upVolume/max,down=width*bin.downVolume/max;
        const sections=this.mode==="fixed"?[[start,start+up,marketTint('green',valueArea ? .85 : .35)],[start+up,start+up+down,marketTint('red',valueArea ? .85 : .35)]] as const:[[right-up-down,right-up,marketTint('red',valueArea ? .85 : .35)],[right-up,right,marketTint('green',valueArea ? .85 : .35)]] as const;
        for(const [begin,end,fill] of sections) {
          const clippedStart=Math.max(0,begin),clippedEnd=Math.min(size.width-2,end);
          if(clippedEnd>clippedStart)geometry.push({type:"polygon",closed:true,fill,points:[{x:clippedStart,y},{x:clippedEnd,y},{x:clippedEnd,y:floor},{x:clippedStart,y:floor}]});
        }
      }
      const peak=bins.reduce((best,bin)=>bin.volume>best.volume?bin:best,bins[0]);
      const poc=viewport.priceScale.priceToCoordinate((peak.low+peak.high)/2);
      if(poc!==null&&poc>=0&&poc<=size.height&&right>=0&&start<size.width)geometry.push({type:"line",start:{x:Math.max(0,start),y:poc},end:{x:Math.min(size.width-2,right),y:poc}});
      if(this.state==="selected"||this.state==="editing")geometry.push({type:"text",position:{x:size.width-8,y:size.height-10},text:source?.label??"Candle-volume estimate · 70% value area",align:"right"});
      return geometry;
    }
    testHit(point: Point, viewport: Viewport) {
      return this.computeGeometry(viewport).some(g=>g.type==="polygon"&&point.x>=g.points[0].x&&point.x<=g.points[1].x&&point.y>=g.points[0].y&&point.y<=g.points[2].y);
    }
    clone(id: string) { return new VolumeProfile(id,[...this.anchors],this.style,this.options); }
  }
  class AnchoredVolumeProfile extends VolumeProfile { readonly type="anchored-volume-profile"; readonly mode:ProfileMode="anchored"; clone(id:string){return new AnchoredVolumeProfile(id,[...this.anchors],this.style,this.options);} }
  class SessionVolumeProfile extends VolumeProfile { readonly type="session-volume-profile"; readonly mode:ProfileMode="session"; clone(id:string){return new SessionVolumeProfile(id,[...this.anchors],this.style,this.options);} }
  class CandleRegression extends drawing.Drawing {
    readonly type = 'regression-trend';
    isValid() { return this.anchors.length >= 2; }
    paneViews() { return labeledPaneViews(this); }
    computeGeometry(viewport: Viewport): Geometry[] { return this.channelGeometry(viewport); }
    private channelGeometry(viewport:Viewport,extensions=true):Geometry[] {
      if (!this.isValid()) return [];
      const source = candles();
      const offset = (this.options as DrawingPresentation).anchorTimeOffset ?? axisOffset;
      const time = (anchor: Anchor) => {
        if (!frame) return Number(anchor.time);
        const displayed=drawingTimeForFrame(Number(anchor.time), source.map(bar => bar.time), frame.timeframe, frame.calendarOffset, offset, axisOffset);
        if (['1D','1W','1M','1Y'].includes(frame.timeframe)) return displayed;
        // Intraday anchors belong to their containing candle when changing intervals.
        let lo=0,hi=source.length;
        while(lo<hi){const mid=(lo+hi)>>>1;if(source[mid].time<=displayed)lo=mid+1;else hi=mid;}
        const containing=source[lo-1],seconds=CHART_INTERVAL_SECONDS[frame.timeframe]??0;
        return containing&&displayed-containing.time<seconds?containing.time:displayed;
      };
      const result = regressionChannel(source, time(this.anchors[0]), time(this.anchors[1]));
      if (!result) return [];
      // Data times are already in the current chart's frame; do not transform them twice.
      const x1 = viewport.timeScale.logicalToCoordinate(drawingLogicalAtTime(result.from, source.map(bar => bar.time)) as Logical);
      const x2 = viewport.timeScale.logicalToCoordinate(drawingLogicalAtTime(result.to, source.map(bar => bar.time)) as Logical);
      if (x1 === null || x2 === null) return [];
      const geometry: Geometry[] = [];
      const options=this.options as AdvancedDrawingPresentation;
      const deviation=options.regressionDeviation??2;
      for (const band of deviation===0?[0]:[0,deviation,-deviation]) {
        const y1 = viewport.priceScale.priceToCoordinate(result.start + band * result.deviation);
        const y2 = viewport.priceScale.priceToCoordinate(result.end + band * result.deviation);
        if (y1 !== null && y2 !== null) geometry.push({type:'line',...extendedDrawingLine({x:x1,y:y1},{x:x2,y:y2},viewport.width,extensions&&!!options.extendLeft,extensions&&!!options.extendRight)});
      }
      if (this.style.showLabels !== false && options.regressionShowStats!==false && geometry[0]?.type === 'line') geometry.push({type:'text',position:{x:geometry[0].end.x,y:geometry[0].end.y-10},text:`r ${result.correlation.toFixed(3)} · ${result.count} bars`,align:'right'});
      return geometry;
    }
    testHit(point: Point, viewport: Viewport) {
      return this.computeGeometry(viewport).some(g => {
        if (g.type !== 'line') return false;
        const dx=g.end.x-g.start.x,dy=g.end.y-g.start.y;
        const t=Math.max(0,Math.min(1,((point.x-g.start.x)*dx+(point.y-g.start.y)*dy)/(dx*dx+dy*dy||1)));
        return Math.hypot(point.x-g.start.x-t*dx,point.y-g.start.y-t*dy)<7;
      });
    }
    getControlPoints(viewport: Viewport) {
      const middle=this.channelGeometry(viewport,false).find(g=>g.type==='line');
      if (!middle || middle.type!=='line') return [];
      const points=Number(this.anchors[0].time)<=Number(this.anchors[1].time)?[middle.start,middle.end]:[middle.end,middle.start];
      return points.map((point,index)=>({...point,index,radius:5}));
    }
    updateAnchor(index: number, anchor: Anchor) {
      // Only the time selects the regression sample; vertical movement cannot change fitted prices.
      if(this.anchors[index])super.updateAnchor(index,{...anchor,price:this.anchors[index].price});
    }
    clone(id: string) { return new CandleRegression(id, this.anchors.map(a=>({...a})), {...this.style}, {...this.options}); }
  }
  registry.register({...registry.get('regression-trend')!,factory:(id,anchors,style,options)=>new CandleRegression(id,anchors,style,options)});
  class LabeledFibonacci extends drawing.FibRetracement {
    updateOptions(options:Partial<DrawingOptions>){
      const safe=sanitizeAdvancedDrawingPresentation(options as AdvancedDrawingPresentation);
      super.updateOptions(safe);
      if(this.fibOptions)super.setFibOptions(safe);
    }
    setFibOptions(options:Partial<FibRetracementOptions>){
      const safe=sanitizeAdvancedDrawingPresentation(options as AdvancedDrawingPresentation);
      super.setFibOptions(safe);
      super.updateOptions(safe);
    }
    paneViews() { return labeledPaneViews(this); }
    computeGeometry(viewport: Viewport): Geometry[] {
      if(!this.isValid())return [];
      const a=this.anchorToPixel(this.anchors[0],viewport),b=this.anchorToPixel(this.anchors[1],viewport);
      if(!a||!b)return [];
      const options=this.options as AdvancedDrawingPresentation;
      const extendLeft=options.extendLeft??this.fibOptions.extendLines??false;
      const extendRight=options.extendRight??this.fibOptions.extendLines??false;
      const start=extendLeft?0:Math.min(a.x,b.x),end=extendRight?viewport.width:Math.max(a.x,b.x);
      const geometry:Geometry[]=[];
      for(const level of this.fibOptions.levels??[]) {
        const price=this.getPriceAtLevel(level),y=viewport.priceScale.priceToCoordinate(price);
        if(y===null)continue;
        geometry.push({type:'line',start:{x:start,y},end:{x:end,y}});
        if(y<0||y>viewport.height||this.style.showLabels===false)continue;
        const label=formatFibonacciLabel(level,price,options,plotSize?.().formatPrice);
        if(label)geometry.push({type:'text',position:{x:Math.max(4,Math.min((plotSize?.().width??viewport.width)-42,end+4)),y:y-3},text:label,font:readableFont(),color:plotSize?.().dark?'#c4a2ff':this.style.lineColor});
      }
      return geometry;
    }
    testHit(point:Point,viewport:Viewport){
      return this.computeGeometry(viewport).some(shape=>shape.type==='line'&&point.x>=Math.min(shape.start.x,shape.end.x)&&point.x<=Math.max(shape.start.x,shape.end.x)&&Math.abs(point.y-shape.start.y)<=5);
    }
    toJSON() { return {...super.toJSON(), options:{...this.fibOptions,...this.options}}; }
    clone(id:string) { return new LabeledFibonacci(id,this.anchors.map(anchor=>({...anchor})),{...this.style},{...this.fibOptions,...this.options,levels:[...(this.fibOptions.levels??[])]}); }
  }
  registry.register({...registry.get("fib-retracement")!,factory:(id,anchors,style,options)=>new LabeledFibonacci(id,anchors,style,options)});
  for(const type of ["long-position","short-position"])registry.register({...registry.get(type)!,requiredAnchors:1,factory:(id,anchors,style,options)=>new PositionDrawing(type,id,anchors??[],style,options)});
  for(const tool of EXTRA_DRAWING_TOOLS)registry.register({type:tool.id,name:tool.label,category:"shape",requiredAnchors:tool.anchors,factory:(id,anchors,style,options)=>new ManualPattern(tool.id,id,anchors,style,options)});
  for (const [type,name,Tool] of [["price-range","Price measurement",PriceMeasurement],["volume-profile","Fixed-range volume profile",VolumeProfile]] as const) {
    registry.register({type,name,category:"measurement",requiredAnchors:2,factory:(id:string,anchors?:Anchor[],style?:Partial<DrawingStyle>,options?:Partial<DrawingOptions>)=>new Tool(id,anchors,style,options)});
  }
  for(const [type,name,Tool] of [["anchored-volume-profile","Anchored volume profile",AnchoredVolumeProfile],["session-volume-profile","Session volume profile",SessionVolumeProfile]] as const)registry.register({type,name,category:"measurement",requiredAnchors:1,factory:(id,anchors,style,options)=>new Tool(id,anchors,style,options)});
  return registry;
}
