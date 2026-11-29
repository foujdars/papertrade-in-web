import assert from "node:assert/strict";
import test from "node:test";
import { readFile } from "node:fs/promises";
import { moneycontrolCryptoSymbols, moneycontrolEquitySymbols, moneycontrolTrendingSymbols, popularHeading, searchShelfRows, matchShelfInstrument } from "../lib/search-shelf.ts";
import { boardQuotes, splitBoard } from "../lib/search-board.ts";

const instruments = [
  { symbol: "RELIANCE", name: "Reliance Industries", instrumentKey: "NSE_EQ|1", categories: [], assetType: "EQUITY" },
  { symbol: "TCS", name: "Tata Consultancy", instrumentKey: "NSE_EQ|2", categories: [], assetType: "EQUITY" },
  { symbol: "BTCUSD", name: "Bitcoin perpetual", instrumentKey: "DELTA|BTCUSD", categories: ["GLOBAL", "CRYPTO"], assetType: "FUTURE" },
  { symbol: "ETHUSD", name: "Ethereum perpetual", instrumentKey: "DELTA|ETHUSD", categories: ["GLOBAL", "CRYPTO"], assetType: "FUTURE" },
  { symbol: "AAPLXUSD", name: "Apple xStock Token perpetual", instrumentKey: "DELTA|AAPLXUSD", categories: ["GLOBAL", "US_MARKET"], assetType: "FUTURE" },
  { symbol: "NVDAXUSD", name: "NVIDIA xStock Token perpetual", instrumentKey: "DELTA|NVDAXUSD", categories: ["GLOBAL", "US_MARKET"], assetType: "FUTURE" },
  { symbol: "XAUTUSD", name: "Gold perpetual", instrumentKey: "DELTA|XAUTUSD", categories: ["GLOBAL", "GOLD"], assetType: "FUTURE" },
];
const popular = {
  in: ["TCS", "RELIANCE", "INFY"],
  crypto: ["ETH", "BTC"],
  sources: { in: "moneycontrol", crypto: "moneycontrol" },
};

test("Moneycontrol pages yield NSE symbols and crypto bases", () => {
  const trending = moneycontrolTrendingSymbols({ a: { analytics_sequence: "2", sc_nseid: "TCS" }, b: { analytics_sequence: "1", sc_nseid: " idea " }, c: { analytics_sequence: "3", sc_nseid: "" } });
  assert.deepEqual(trending, ["IDEA", "TCS"]);
  const indian = moneycontrolEquitySymbols({ props: { pageProps: { marketStatsData: { marketStatsOverviewData: { list: [{ symbol: " sail " }, { symbol: "RELIANCE" }, { symbol: "bad symbol" }, { symbol: "RELIANCE" }] } } } } });
  assert.deepEqual(indian, ["SAIL", "RELIANCE"]);

  const crypto = moneycontrolCryptoSymbols({ props: { pageProps: { topCryptoListData: [{ baseAsset: "BTC" }, { baseAsset: "USDC" }, { baseAsset: "ETH" }] } } });
  assert.deepEqual(crypto, ["BTC", "ETH"]);
});

test("All opens with recent charts before Moneycontrol names", () => {
  const rows = searchShelfRows({ shelf: "all", instruments, recent: ["BTCUSD", "RELIANCE"], popular, query: "" });
  assert.deepEqual(rows.recent.map(item => item.symbol), ["BTCUSD", "RELIANCE"]);
  assert.deepEqual(rows.popular.map(item => item.symbol), ["TCS"]);
  assert.equal(popularHeading("all", popular), "Trending on Moneycontrol");
});

test("Indian and crypto shelves use their own rankings", () => {
  const indian = searchShelfRows({ shelf: "in", instruments, recent: ["BTCUSD", "TCS"], popular, query: "" });
  assert.deepEqual(indian.recent.map(item => item.symbol), ["TCS"]);
  assert.deepEqual(indian.popular.map(item => item.symbol), ["RELIANCE"]);
  assert.equal(popularHeading("crypto", popular), "Top on Moneycontrol");
  const crypto = searchShelfRows({ shelf: "crypto", instruments, recent: [], popular, query: "" });
  assert.deepEqual(crypto.popular.map(item => item.symbol), ["ETHUSD", "BTCUSD"]);
});

test("a query stays inside the selected tab", () => {
  const rows = searchShelfRows({ shelf: "in", instruments, recent: [], popular, query: "bit" });
  assert.deepEqual(rows.matches.map(item => item.symbol), []);
  const all = searchShelfRows({ shelf: "all", instruments, recent: [], popular, query: "gold" });
  assert.deepEqual(all.matches.map(item => item.symbol), ["XAUTUSD"]);
  const silverSpot = { symbol: "XAGUSD", name: "Silver spot", instrumentKey: "TVC|XAGUSD", categories: ["GLOBAL", "METAL"] };
  assert.deepEqual(searchShelfRows({ shelf: "crypto", instruments: [...instruments, silverSpot], recent: [], popular, query: "XAGUSD" }).matches, [silverSpot]);
  assert.deepEqual(searchShelfRows({ shelf: "all", instruments, recent: ["AAPLXUSD", "BTCUSD"], popular, query: "" }).recent.map(item => item.symbol), ["BTCUSD"]);
});

test("the search window is portaled over Home instead of sitting in the search box", async () => {
  const view = await readFile(new URL("../components/HomeWorkspace.tsx", import.meta.url), "utf8");
  const css = await readFile(new URL("../app/home-hub.css", import.meta.url), "utf8");
  assert.match(view, /createPortal\(/);
  assert.match(view, /document\.querySelector\("\.terminal-shell"\)/);
  assert.match(css, /\.home-search-sheet \{[^}]*position:\s*fixed/s);
  assert.match(css, /\.home-search-sheet \{[^}]*z-index:\s*261/s);
  assert.match(css, /\.home-search-sheet \{[^}]*right:\s*0/s);
  assert.match(css, /\.home-search-sheet \{[^}]*animation:\s*home-side-slide/s);
  assert.match(view, /home-pair-row/);
  assert.match(view, /Gainers/);
  assert.match(view, /Losers/);
  assert.match(view, /search-movers/);
});

test("search lists keep five recent names, then gainers and losers", () => {
  const many = ["RELIANCE", "TCS", "INFY", "SBIN", "ITC", "LT"].map((symbol, index) => ({ symbol, name: symbol, instrumentKey: `NSE_EQ|${index}`, categories: [], assetType: "EQUITY" }));
  const rows = searchShelfRows({ shelf: "in", instruments: many, recent: many.map(item => item.symbol), popular, query: "" });
  assert.deepEqual(rows.recent.map(item => item.symbol), ["RELIANCE", "TCS", "INFY", "SBIN", "ITC"]);
  const board = splitBoard(boardQuotes({ data: [
    { d: ["BTCUSDT", 100, 2, 2500000, "Bitcoin", 100 - 100 / 1.02] },
    { d: ["ETHUSDT", 90, -1.5, 100000, "Ethereum", 90 - 90 / 0.985] },
    { d: ["SOLUSDT", 80, 0, 10, "Flat", 0] },
  ] }));
  assert.deepEqual(board.gainers.map(row => row.symbol), ["BTC"]);
  assert.deepEqual(board.losers.map(row => row.symbol), ["ETH"]);
  assert.equal(board.gainers[0].volume, 2500000);
  assert.equal(matchShelfInstrument(instruments, "all", "AAPLXUSD"), null);
  assert.equal(matchShelfInstrument(instruments, "crypto", "BTC")?.symbol, "BTCUSD");
});

test("the popular route reads Moneycontrol", async () => {
  const route = await readFile(new URL("../app/api/market/search-popular/route.ts", import.meta.url), "utf8");
  assert.match(route, /moneycontrol\.com\/mc-apis\/trending-stocks\/limit-30/);
  assert.match(route, /moneycontrol\.com\/stocks\/market-stats\/most-active-stocks-nse/);
  assert.match(route, /moneycontrol\.com\/cryptocurrency/);
  assert.doesNotMatch(route, /us-markets|america/);
});
