/* eslint-disable @typescript-eslint/no-require-imports -- Runs the production dashboard in Chromium. */
const assert = require("node:assert/strict");
const { spawn } = require("node:child_process");
const { chromium } = require(process.env.PLAYWRIGHT_MODULE_PATH || "playwright");

const base = process.env.TEST_BASE_URL || "http://127.0.0.1:3229";
const expiry = "2034-12-17T20:00:00.000Z";
const gold = {
  symbol: "C-XAUT-3500-171234", name: "XAUT call", exchange: "DELTA", price: 0, change: 0,
  instrumentKey: "DELTA|C-XAUT-3500-171234", categories: ["GLOBAL", "OPTION", "METAL"],
  assetType: "OPTION", optionType: "CE", expiry, strikePrice: 3500, underlyingSymbol: "XAUT",
};
const nextGold = { ...gold, symbol: "C-XAUT-3500-241234", instrumentKey: "DELTA|C-XAUT-3500-241234", expiry: "2034-12-24T20:00:00.000Z" };
const metals = ["XAUT", "SLVON"].map(root => ({
  symbol: root + "USD", name: root + " perpetual", exchange: "DELTA", price: 0, change: 0,
  instrumentKey: "DELTA|" + root + "USD", categories: ["GLOBAL", "METAL"], assetType: "FUTURE",
  lotSize: 1, contractMultiplier: 0.01, underlyingSymbol: root,
}));

async function mockFeeds(page) {
  await page.route("**/api/**", route => {
    const url = new URL(route.request().url()), params = url.searchParams;
    let data;
    if (url.pathname === "/api/upstox/fno-underlyings") data = { underlyings: [{
      symbol: "RELIANCE", name: "Reliance Industries", instrumentKey: "NSE_EQ|INE002A01018",
      underlyingType: "EQUITY", optionContracts: 2, futureContracts: 0, futures: [],
    }] };
    if (url.pathname === "/api/upstox/option-chain") {
      const date = "2034-12-17";
      const contract = (kind, strike) => ({
        instrumentKey: "NSE_FO|" + strike + kind, tradingSymbol: "RELIANCE " + strike + " " + kind,
        optionType: kind, lotSize: 250, lotSizeVerified: true, greeks: {},
        marketData: { ltp: 10, bidPrice: 9, askPrice: 11, bidQty: 250, askQty: 250, closePrice: 10, volume: 50, oi: 600 },
      });
      data = params.has("expiry") ? { rows: [2000, 2100].map(strike => ({
        expiry: date, strikePrice: strike, underlyingSpotPrice: 2000, call: contract("CE", strike), put: contract("PE", strike),
      })) } : { expiries: [date] };
    }
    if (url.pathname === "/api/global-markets" && params.get("mode") === "catalog") data = { instruments: [...metals, gold, nextGold] };
    if (url.pathname === "/api/global-markets" && params.get("mode") === "crypto-option-roots") data = { roots: ["XAUT"] };
    if (url.pathname === "/api/silver-options") data = params.get("series")
      ? { reference: 44, contracts: [{ id: "XAG-341217-43-C", series: expiry, strike: 43, kind: "CE", mark: 1.75, last: 1.7, multiplier: 1 }] }
      : { series: [{ id: expiry, expiry: "2034-12-18" }] };
    if (url.pathname === "/api/market/deals") data = { date: "2026-11-27", rows: [{
      symbol: "RELIANCE", name: "Reliance Industries", isin: "INE002A01018", client: "Example", side: "Buy",
      kind: "Bulk", qty: 100, price: 2000, value: 200000, date: "2026-11-27",
    }] };
    return data ? route.fulfill({ json: { ok: true, ...data } }) : route.fulfill({ status: 503, json: { ok: false } });
  });
  await page.route("https://s3.tradingview.com/**", route => route.fulfill({ contentType: "text/javascript", body: "" }));
}

function mockAndroid() {
  window.androidBridge = {};
  const listeners = new Map();
  window.qaExitCount = 0;
  window.Capacitor = {
    PluginHeaders: [{ name: "App", methods: [{ name: "addListener" }, { name: "removeListener" }, { name: "exitApp", rtype: "promise" }] }],
    nativeCallback(plugin, method, options, callback) {
      if (method === "removeListener") listeners.delete(options.callbackId);
      if (method === "addListener") {
        const id = crypto.randomUUID();
        listeners.set(id, { event: options.eventName, callback });
        return id;
      }
    },
    async nativePromise(plugin, method) { if (method === "exitApp") window.qaExitCount++; },
  };
  window.qaBack = () => {
    const callbacks = [...listeners.values()].filter(item => item.event === "backButton");
    if (callbacks.length !== 1) throw Error("Expected one Android Back listener");
    callbacks[0].callback({ canGoBack: true });
  };
}

async function walk(browser, platform) {
  const desktop = platform === "desktop";
  const page = await browser.newPage({ viewport: { width: desktop ? 1440 : 390, height: 844 }, isMobile: !desktop, hasTouch: !desktop });
  const errors = [];
  page.on("pageerror", err => errors.push(err.message));
  page.setDefaultTimeout(7000);
  if (platform === "android") await page.addInitScript(mockAndroid);
  await page.addInitScript(() => {
    if (!localStorage.getItem("papertrade-notification-center-v1")) localStorage.setItem("papertrade-notification-center-v1", JSON.stringify([{
      id: "qa-analysis", kind: "analysis", title: "Analysis updated", body: "", createdAt: Date.now(), read: false, url: "/?screen=fundamentals",
    }]));
  });
  await mockFeeds(page);
  const button = (name, root = page) => root.getByRole("button", { name, exact: true });
  const tab = name => page.getByRole("tab", { name, exact: true });
  const dialog = name => page.getByRole("dialog", { name, exact: true });
  const nav = page.locator(desktop ? ".main-nav" : ".mobile-bottom-nav");
  const section = name => page.locator('.terminal-shell[data-section="' + name + '"]').waitFor();
  const home = (market, subtab) => page.locator('.home-workspace[data-market="' + market + '"]' + (subtab ? '[data-desktop-tab="' + subtab + '"]' : "")).waitFor();
  const back = () => platform === "android" ? page.evaluate(() => window.qaBack()) : page.goBack();
  const pressed = locator => locator.and(page.locator('[aria-pressed="true"]')).waitFor();
  try {
    await page.goto(base);
    await home("all");
    await page.getByRole("button", { name: /^Notifications(,|$)/ }).click();
    const notice = page.locator(".notification-center-panel");
    await notice.getByRole("link", { name: /Explore Analysis/ }).click();
    await section("fundamentals"); await back(); await notice.waitFor();
    await back(); await notice.waitFor({ state: "hidden" }); await home("all");
    await button("Practice wallet").filter({ visible: true }).click();
    await button("Close funds").or(page.getByRole("heading", { name: "Add practice cash" })).first().waitFor();
    await back(); await page.getByRole("heading", { name: "Add practice cash" }).waitFor({ state: "hidden" });
    await button("Indian markets").click();
    await tab("Breadth & sectors").click();
    await tab("Flows & deals").click();
    await button("Open bulk deals, 1 deals").click();
    await button("Show RELIANCE deals").click();
    await back();
    await page.locator(".home-deal-row").waitFor({ state: "hidden" });
    await button("Open RELIANCE chart", dialog("Bulk and block deals")).click();
    await section("trade");
    await back();
    await dialog("Bulk and block deals").waitFor();
    await button("Close", dialog("Bulk and block deals")).click();
    await dialog("Bulk and block deals").waitFor({ state: "hidden" });
    await home("india", "flows");
    await back(); await home("india", "breadth");
    await back(); await home("india", "overview");
    await back(); await home("all");

    await button("Crypto", page.getByRole("group", { name: "Home markets" })).click();
    if (!desktop) assert.deepEqual(await nav.getByRole("button").allTextContents(), ["Home", "Charts", "Watchlist", "Analysis", "P&L"]);
    const directory = page.getByRole("region", { name: "Browse crypto" });
    const bitcoin = directory.getByRole("button", { name: /Bitcoin spot/ });
    await bitcoin.click(); await section("trade");
    await back(); await home("global"); await bitcoin.waitFor();
    await button("Options", directory).click();
    await button("Silver options · Binance", directory).click();
    await dialog("Option Strategy Builder").waitFor();
    await back(); await dialog("Option Strategy Builder").waitFor({ state: "hidden" });
    await pressed(button("Options", directory));
    await back(); await pressed(button("Crypto", directory));
    await button("Gold & silver").click();
    await page.getByRole("button", { name: /Gold spot XAUUSD/ }).click();
    await dialog("XAUUSD spot chart").waitFor();
    await back(); await dialog("XAUUSD spot chart").waitFor({ state: "hidden" });
    await button("Silver options").click();
    const builder = dialog("Option Strategy Builder");
    await builder.waitFor();
    await builder.locator(".basket-desk").waitFor();
    if (!desktop) {
      await builder.locator('.basket-desk nav button').nth(1).click();
      await builder.locator('.basket-desk nav button').nth(2).click();
      await back(); await builder.locator('[data-view="basket"]').waitFor();
      await back(); await builder.locator('[data-view="chain"]').waitFor();
    }
    await back(); await builder.waitFor({ state: "hidden" });
    await page.getByRole("button", { name: /SLVONUSD.*Chart/ }).click();
    await section("trade");
    await back(); await home("global");
    await pressed(button("Gold & silver"));
    if (platform !== "android") {
      await page.goForward(); await section("trade");
      await page.goBack(); await home("global");
      await pressed(button("Gold & silver"));
    }
    await button("Gold options").click();
    await directory.getByLabel("Expiry (IST)").selectOption(nextGold.expiry);
    await page.locator(".delta-options .chain-chart").first().click();
    await section("trade"); await back();
    assert.equal(await page.getByLabel("Underlying", { exact: true }).inputValue(), "XAUT");
    assert.equal(await directory.getByLabel("Expiry (IST)").inputValue(), nextGold.expiry);
    await back(); await page.getByRole("button", { name: /Gold spot XAUUSD/ }).waitFor();

    await button("Trade futures").click();
    const picker = dialog("Trade futures");
    await picker.getByLabel("Search futures contracts").fill("SLVON");
    await button("Buy SLVONUSD", picker).click();
    await section("trade");
    await back(); await page.locator(".order-sheet-backdrop").waitFor({ state: "hidden" });
    await section("trade");
    await back(); await picker.waitFor();
    assert.equal(await picker.getByLabel("Search futures contracts").inputValue(), "SLVON");
    await button("Close futures", picker).click();
    await picker.waitFor({ state: "hidden" });
    await pressed(button("Gold & silver"));
    await back(); await page.locator('.market-directory-tabs button[aria-pressed="true"]').filter({ hasText: /^Crypto$/ }).waitFor();
    await back(); await home("all");

    await page.getByLabel("Search across markets", { exact: true }).click();
    const search = dialog("Search markets");
    await search.getByLabel("Search all markets").fill("RELIANCE");
    await button("Open RELIANCE chart", search).click();
    await section("trade");
    await button("Open RELIANCE option charts").filter({ visible: true }).click();
    await section("fno");
    await button("Open option chain").filter({ visible: true }).click();
    const indianChain = dialog("RELIANCE option chain");
    await indianChain.locator(".chain-chart").last().click();
    await indianChain.waitFor({ state: "hidden" });
    await back(); await indianChain.waitFor();
    await indianChain.getByRole("button", { name: /^Buy / }).first().click();
    const optionOrder = dialog("Paper option order");
    await optionOrder.waitFor(); await back(); await optionOrder.waitFor({ state: "hidden" });
    await indianChain.waitFor();
    await button("Close option chain", indianChain).click();
    await indianChain.waitFor({ state: "hidden" }); await section("fno");
    await back(); await section("trade");
    if (platform === "mobile") {
      let started, release;
      const pending = new Promise(resolve => { started = resolve; });
      const hold = new Promise(resolve => { release = resolve; });
      await page.route("**/api/upstox/option-chain?*", async route => {
        started(); await hold; await route.fallback().catch(() => {});
      }, { times: 1 });
      await button("Open RELIANCE option charts").filter({ visible: true }).click();
      await pending; await back(); await search.waitFor();
      release();
    } else await back();
    await search.waitFor();
    assert.equal(await search.getByLabel("Search all markets").inputValue(), "RELIANCE");
    await back(); await search.waitFor({ state: "hidden" }); await home("all");

    await button("Watchlist", nav).click(); await section("watchlist");
    const marketTabs = page.locator(".market-section-tabs").filter({ visible: true });
    await button("Scanners", marketTabs).click(); await section("markets");
    const categories = page.getByRole("navigation", { name: "Scanner category" });
    await button("Investment", categories).click();
    await back(); await pressed(button("Trading", categories));
    await back(); await section("watchlist"); await back(); await home("all");

    await button("Fundamental Analysis", nav).click(); await section("fundamentals");
    await button("Peer comparison").click(); await button("Top stocks").click();
    await button("P&L", nav).click(); await section("pnl");
    const pnlTabs = page.locator(".pnl-view-tabs button");
    await pnlTabs.nth(1).click(); await pnlTabs.nth(2).click();
    await back(); await page.locator('.pnl-report[data-view="insights"]').waitFor();
    await back(); await page.locator('.pnl-report[data-view="overview"]').waitFor();
    await back(); await section("fundamentals"); await pressed(button("Top stocks"));
    await back(); await pressed(button("Peer comparison"));
    await back(); await pressed(button("Screener"));
    await back(); await home("all");

    await button("Indian markets").click();
    await button("Holdings", page.locator(".home-portfolio-row")).click(); await section("holdings");
    await button("Explore stocks").click(); await section("trade"); await back(); await section("holdings");
    if (desktop) await button("Back to Indian markets", page.locator(".brand-navigation")).click();
    else await back();
    await home("india");
    await button("Open positions", page.locator(".home-portfolio-row")).click();
    await back(); await button("Close positions").waitFor({ state: "hidden" }); await home("india");
    if (desktop) {
      await button("Orders", nav).click(); await section("orders");
      await button("Back to Indian markets", page.locator(".brand-navigation")).click(); await home("india");
    }
    await back(); await home("all");
    if (platform === "android") {
      assert.equal(await page.evaluate(() => window.qaExitCount), 0);
      await back(); assert.equal(await page.evaluate(() => window.qaExitCount), 1);
    }
    // Reload an existing screen entry, then open a standalone chart notification.
    await button("Indian markets").click(); await tab("Breadth & sectors").click();
    await page.reload(); await home("india", "breadth");
    await back(); await home("india", "overview");
    await page.goto(base + "/chart?symbol=RELIANCE&timeframe=1D"); await section("trade");
    await back(); await home("all");
    assert.deepEqual(errors, []);
    console.log("PASS " + platform + " navigation journeys");
  } catch (error) {
    console.error(platform, await page.locator(".terminal-shell").getAttribute("data-section").catch(() => null), await page.locator("dialog[open]").evaluateAll(nodes => nodes.map(n => n.getAttribute("aria-label"))));
    throw error;
  } finally { await page.close(); }
}

(async () => {
  const server = process.env.START_TEST_SERVER ? spawn(process.execPath, [require.resolve("next/dist/bin/next"), "start", "-p", new URL(base).port, "--hostname", "127.0.0.1"], { stdio: "ignore" }) : null;
  let browser;
  try {
    if (server) for (let attempt = 0; attempt < 60; attempt++) {
      try { if ((await fetch(base)).ok) break; } catch {}
      if (attempt === 59) throw Error("Production test server did not start");
      await new Promise(resolve => setTimeout(resolve, 500));
    }
    const launch = { headless: true };
    if (process.env.CHROMIUM_PACKAGE) {
      const pkg = require(process.env.CHROMIUM_PACKAGE), chromiumPackage = pkg.default || pkg;
      launch.executablePath = await chromiumPackage.executablePath();
      launch.args = chromiumPackage.args;
    }
    browser = await chromium.launch(launch);
    for (const platform of ["mobile", "android", "desktop"]) await walk(browser, platform);
  } finally { await browser?.close(); server?.kill(); }
})().catch(error => { console.error(error); process.exitCode = 1; });
