// Run against a local production server. Every account and price below is a browser fixture.
const assert = require("node:assert/strict");
const { chromium } = require(process.env.PLAYWRIGHT_MODULE_PATH || "playwright");

(async () => {
  const { newPerpAccount } = await import("../../lib/global-markets.ts");
  const now = Date.parse("2026-11-30T05:30:00Z");
  const asOf = new Date(now).toISOString();
  const future = { symbol: "NIFTY FUT 29 DEC 26", instrumentKey: "NSE_FO|12345", assetType: "FUTURE", lotSize: 65 };
  const option = { symbol: "NIFTY 26000 CE", instrumentKey: "NSE_FO|56789", assetType: "OPTION", optionType: "CE", strikePrice: 26000, lotSize: 65 };
  const equity = { symbol: "RELIANCE", instrumentKey: "NSE_EQ|INE002A01018", assetType: "EQUITY" };
  const fill = { product: "DELIVERY", quantity: 65, status: "COMPLETE", side: "BUY", price: 100, createdAt: now - 60000, time: "10:59" };
  const derivative = { underlyingKey: "NSE_INDEX|Nifty 50", underlyingSymbol: "NIFTY", expiry: "2026-12-29" };
  const orders = [
    { ...fill, ...future, ...derivative, id: "future" },
    { ...fill, ...equity, id: "stock", quantity: 1 },
    { ...fill, ...option, ...derivative, id: "open-option", createdAt: now - 180000 },
    { ...fill, ...option, ...derivative, id: "close-option", side: "SELL", price: 105 },
  ];
  const symbols = ["C-BTC-60500-111226", "C-BTC-55000-111226"];
  const wallet = { ...newPerpAccount(), currency: "USD", wallet: 10000, optionPositions: symbols.map((symbol, index) => ({
    symbol, side: index ? "SELL" : "BUY", contracts: 100, entry: 100, leverage: 1, openedAt: now - 60000, margin: 100,
    spec: { symbol, underlying: "BTC", strike: Number(symbol.split("-")[2]), expiry: now + 11 * 86400000, contractType: "call_options", tick: .1, lot: .001, maker: .0001, taker: .0001, premiumFeeCap: .035, fetchedAt: now, operational: true },
  })) };
  const protection = { id: "future-bracket", symbol: future.symbol, product: "DELIVERY", side: "LONG", targetPrice: 100.05, stopLossPrice: 99.95, createdAt: now };
  const candles = Array.from({ length: 180 }, (_, i) => ({
    time: now / 1000 - (180 - i) * 300, open: 100, close: 100, high: 102, low: 98, volume: 1000,
  }));
  const browser = await chromium.launch({ headless: true });
  try {
    const page = await browser.newPage({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
    await page.clock.setFixedTime(new Date(now));
    const errors = [];
    const candleFeeds = new Set();
    page.on("pageerror", error => errors.push(error.message));
    await page.addInitScript(({ orders, protection, wallet }) => {
      localStorage.setItem("papertrade-orders", JSON.stringify(orders));
      localStorage.setItem("papertrade-protections", JSON.stringify([protection]));
      localStorage.setItem("papertrade-perpetual-wallet-v1:guest", JSON.stringify(wallet));
    }, { orders, protection, wallet });
    await page.route("**/api/**", route => {
      const url = new URL(route.request().url());
      const params = url.searchParams;
      const send = fields => route.fulfill({ json: { ok: true, ...fields } });
      if (url.pathname.endsWith("/quotes")) {
        const keys = route.request().method() === "POST" ? route.request().postDataJSON().keys : (params.get("keys") || "").split(",");
        return send({ quotes: Object.fromEntries(keys.map(key => [key, { instrumentKey: key, lastPrice: 100, previousClose: 99, open: 100, high: 100, low: 100, updatedAt: asOf, lastTradeAt: asOf }])), fetchedAt: asOf });
      }
      if (url.pathname.endsWith("/candles") || params.get("mode") === "candles") {
        candleFeeds.add(params.get("instrumentKey") || params.get("symbol"));
        return send({ candles: params.has("before") ? [] : candles, history: { hasMore: false }, segments: ["historical"] });
      }
      return send({ instruments: [], underlyings: [], quotes: {}, candles: [], items: [], rows: [], connected: false, lists: { gainers: [], losers: [] } });
    });
    await page.goto(process.env.TEST_BASE_URL || "http://127.0.0.1:3000");
    const book = page.getByRole("region", { name: "Trading activity" });
    const chart = page.locator('main[data-section="trade"] .lightweight-chart:visible');
    async function openRow(symbol, expectedFeed) {
      const row = book.getByRole("row").filter({ has: page.getByRole("button", { name: `Open ${symbol} chart`, exact: true }) });
      await row.waitFor();
      await row.locator("td").last().tap();
      await page.waitForURL(url => url.searchParams.get("symbol") === symbol);
      await page.waitForFunction(key => history.state.papertradeChart?.instrument?.instrumentKey === key, expectedFeed.includes("|") ? expectedFeed : `DELTA|${expectedFeed}`);
      await chart.waitFor();
      await page.locator('main[data-section="trade"] .candle-ohlc:visible').waitFor();
      assert.ok(candleFeeds.has(expectedFeed), `Loaded candles for ${expectedFeed}`);
    }
    await openRow(future.symbol, future.instrumentKey);
    const target = page.getByRole("slider", { name: "Drag take profit price" });
    const stop = page.getByRole("slider", { name: "Drag stop loss price" });
    const entry = page.getByRole("button", { name: /TP\/SL/ });
    await target.waitFor();
    await entry.waitFor();
    assert.equal(await target.locator("span").textContent(), "+₹3.25");
    assert.equal(await stop.locator("span").textContent(), "−₹3.25");
    await page.waitForFunction(() => {
      const rect = selector => document.querySelector(selector)?.getBoundingClientRect();
      const tp = rect('.risk-target-line .bracket-grip'), sl = rect('.risk-stop-line .bracket-grip'), position = rect('.bracket-entry-details');
      return tp?.height >= 40 && sl?.height >= 40 && tp.bottom <= position.top && position.bottom <= sl.top;
    });
    const cdp = await page.context().newCDPSession(page);
    const touch = (type, points) => cdp.send("Input.dispatchTouchEvent", { type, touchPoints: points });
    const saved = () => page.evaluate(() => JSON.parse(localStorage.getItem("papertrade-protections"))[0]);
    async function drag(handle, dy, finish) {
      const initialPrice = Number(await handle.getAttribute("aria-valuenow"));
      const box = await handle.boundingBox();
      const x = box.x + 15, y = box.y + box.height / 2;
      await touch("touchStart", [{ x, y }]);
      await touch("touchMove", [{ x, y: y + dy }]);
      await page.waitForFunction(({ label, price }) => {
        const grip = [...document.querySelectorAll(".bracket-grip")].find(element => element.getAttribute("aria-label") === label);
        return grip && Number(grip.getAttribute("aria-valuenow")) !== price;
      }, { label: await handle.getAttribute("aria-label"), price: initialPrice });
      const preview = Number(await handle.getAttribute("aria-valuenow"));
      const pnl = (preview - fill.price) * fill.quantity;
      const amount = Math.abs(pnl).toLocaleString("en-IN", { maximumFractionDigits: 2 });
      assert.equal(await handle.locator("span").textContent(), `${pnl < 0 ? "−" : "+"}₹${amount}`);
      assert.deepEqual(await saved(), protection, "Preview leaves the saved protection intact");
      await touch(finish, []);
      return preview;
    }
    await drag(stop, 28, "touchCancel");
    assert.deepEqual(await saved(), protection);
    const price = await drag(target, -38, "touchEnd");
    await page.waitForFunction(value => JSON.parse(localStorage.getItem("papertrade-protections"))[0].targetPrice === value, price);
    assert.ok(price > protection.targetPrice);
    assert.equal((await saved()).stopLossPrice, protection.stopLossPrice);
    for (const [symbol, key] of [[equity.symbol, equity.instrumentKey], ...symbols.map(symbol => [symbol, symbol])]) {
      await page.goBack();
      await openRow(symbol, key);
    }
    await page.goBack();
    await book.getByRole("button", { name: /Closed trades/ }).tap();
    await openRow(option.symbol, option.instrumentKey);
    await page.goBack();
    assert.equal(await book.getByRole("button", { name: /Closed trades/ }).getAttribute("aria-pressed"), "true");
    assert.deepEqual(errors, []);
    console.log("PASS: portfolio chart feeds, Home back navigation, separated handles, draft cancellation and single-leg release.");
  } finally {
    await browser.close();
  }
})().catch(error => { console.error(error); process.exitCode = 1; });
