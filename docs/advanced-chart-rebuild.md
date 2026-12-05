# Advanced chart rebuild

This is an independent implementation on Papertrade's Lightweight Charts engine, guided by public TradingView behavior observed with REA. It does not embed or redistribute the proprietary TradingView Advanced Charts library. Research provenance and limits are recorded in [chart-rebuild-rea.md](chart-rebuild-rea.md).

## Where to find it

On desktop, mobile web or the native app, open a Trade/F&O chart or the dedicated chart workspace. The indicator strip now has **Settings**, **Data window**, and **Object tree** controls. **Functions → Templates** manages indicator templates. Select a Fibonacci retracement or regression drawing and open its settings for the additional controls.

These features are now available on desktop, touch devices and Capacitor/native hosts. Dialogs and the Data window adapt to the available space; explicit appearance choices persist across layouts on the same device. See [mobile-chart-tools.md](mobile-chart-tools.md) for touch layouts, native Back handling and validation.

## Implemented behavior

- Chart settings with staged Symbol, Scales and lines, Canvas, and Templates tabs. Apply, OK, Cancel, Defaults, keyboard navigation, focus restoration, and up to 12 named appearance presets.
- Independent candle body, border and wick colors; border/wick visibility; line color/width; current-price line and last-value label; normal/log/percent/indexed scales; inversion, auto-scale, top/bottom margins; time/seconds display and right margin; background/text/grid/crosshair colors, styles and visibility.
- Real chart-engine application, including custom volume-candle intensity colors. Appearance changes preserve manual price zoom and historical scroll. Comparison removal restores the saved scale mode; live ticks preserve margins while order brackets retain needed space.
- A docked Data window showing the hovered or latest loaded candle, OHLCV, change from previous close, exchange timezone and calculated indicator plot values. Shifted indicator plots align to their rendered bar; warm-up/missing outputs remain empty. Groups collapse independently. Narrow desktop chart panes use an overlay to keep the plot usable.
- A searchable drawing object tree covering price-chart and indicator-pane drawings, with filters, select/settings/delete, individual and matching-result visibility/lock actions. Batch actions persist once per drawing domain. Existing drawing undo history is retained.
- Fibonacci level editing (up to 24 finite ratios), reversal, labels/prices, left/right extension and saved/cloned options. Price labels use the chart's formatter. Regression channels expose deviation multiplier, statistics and extensions; geometry uses fitted residual standard deviation, with original editing anchors retained.
- Up to 12 local indicator templates containing selected built-in studies plus settings, colors and visibility. Applying a preset commits settings atomically, respects the six-visible-lower-pane limit, and preserves excluded indicators. Duplicate names, full capacity and storage failures are reported.
- Appearance settings and templates persist independently. If storage fails, a session-only notice and retry are shown; another preference update does not discard unsaved choices. These are device/browser preferences, not account cloud sync.

## Existing capabilities preserved

The existing chart types, timeframes, comparison, drawing catalog, replay, horizontal rays, drawing alerts, chart history, and built-in indicators remain integrated. Horizontal-ray alerts use the edited price and existing alert service. This change does not introduce a new alert backend or broker connection.

## Validation

- `npm run test:chart:advanced`: settings normalization, volume colors, data-window alignment, template limits/transactions, drawing geometry/restoration/persistence and ray alert conditions.
- `npx tsc --noEmit` and focused lint on the new components/helpers.
- `npm run build`: complete production build.
- `node tests/browser/chart-settings.cjs`: actual dialog behavior, keyboard controls, templates, storage denial/recovery, object search and legacy view.
- `node tests/browser/chart-appearance.cjs`: actual engine colors, scale/viewport preservation, comparison, live bracket margins, volume candles and cross-platform appearance persistence.
- `node tests/browser/chart-rebuild.cjs`: integrated chart settings, data inspector, historical hover, drawings, persistence, templates and responsive layouts.
- `node tests/browser/ray-alert-settings.cjs`: ray settings, exact-price alert creation, failure/cancel/reload, desktop and mobile layouts. Alert persistence/notification hooks use deterministic fixtures; live push delivery is outside this test.

Browser runners use Vite and Playwright Chromium. Set `PLAYWRIGHT_MODULE_PATH` to an installed compatible Playwright module if it is not on the normal module path. Test feeds are deterministic fixtures, not a certification of a live exchange connection.

## Remaining differences from TradingView

This is a substantial extension of the existing app, not full Advanced Charts or tradingview.com parity. The object tree currently manages drawings; it does not offer nested groups, symbol/indicator reordering or TradingView cloud layouts. Appearance presets do not save complete symbol/layout/session state. The Data window displays the current values of study plots. Full proprietary drawing catalogs, broker APIs, every chart setting, and server-side TradingView alerts are not supplied by this change.
