# Chart tools on every platform

The chart settings, Data window, drawing object tree, advanced Fibonacci/regression settings, and indicator templates are available on desktop web, mobile web, and Capacitor app shells. Open the chart strip, or Functions → Chart controls.

## Responsive behavior

- Settings use a scrollable horizontal section bar on phones/tablets, bounded dialog height, larger touch targets, and safe-area spacing.
- The Data window docks beside a wide mouse-driven desktop chart. On touch or small screens it becomes a bottom inspector, leaving part of the chart available for candle inspection. Back closes the inspector before navigating away.
- Drawing settings keep editable Fibonacci levels and regression controls at narrow widths. Object search, filters, and batch visibility/locking remain available.
- Existing appearance and indicator-template storage keys remain valid.
- Default chart colors still follow each platform's existing app theme. Explicit appearance preferences apply on every platform and remain set when resizing or changing shells.

## Validation

`tests/browser/mobile-chart-tools.cjs` runs actual MarketChart/ChartFunctionMenu components in Edge with touch contexts at 320, 390, 768, and 1024 pixels. It checks settings persistence and real chart options, Functions access, inspector layout, Back dismissal, drawing visibility and Fibonacci edits, and saving and applying indicator templates. Native behavior is exercised using a Capacitor Android-platform stub. No physical Android/iOS device or signed store package was tested.

`tests/browser/mobile-chart-dashboard.cjs` also mounts the actual TradingDashboard with AuthProvider and checks desktop, mobile, and simulated native entry points using mocked market responses. It verifies settings persistence, template discovery, Data window, and Back behavior. This caught and fixed the two-row chart status bar being covered by order controls.

The existing chart rebuild and appearance browser regression suites also cover desktop operation and the new cross-platform persistence contract. Use `PLAYWRIGHT_MODULE_PATH` for an installed Playwright wrapper when needed; `CHART_QA_OUTPUT_DIR` selects the screenshot folder.
