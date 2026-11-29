import assert from "node:assert/strict";
import test from "node:test";
import { build } from "esbuild";

test("Binance adapter keeps silver listings, prices and actual trade candles separate", async t => {
  const result = await build({ entryPoints: ["app/api/silver-options/route.ts"], bundle: true, write: false, platform: "node", format: "esm" });
  const { GET } = await import(`data:text/javascript;base64,${Buffer.from(result.outputFiles[0].text).toString("base64")}`);
  const listed = {
    symbol: "XAG-341217-43-C", underlying: "XAGUSDT", quoteAsset: "USDT",
    contractType: "TRADFI_OPTIONS", underlyingType: "COMMODITY", status: "TRADING",
    side: "CALL", expiryDate: Date.parse("2034-12-17T22:00:00Z"), strikePrice: "43", unit: 1,
  };
  const closed = { ...listed, symbol: "XAG-341217-43-P", side: "PUT", status: "CLOSED_MARKET" };
  const fetch = t.mock.method(globalThis, "fetch", async input => {
    const url = new URL(input);
    assert.equal(url.hostname, "eapi.binance.com");
    const symbol = url.searchParams.get("symbol");
    switch (url.pathname) {
      case "/eapi/v1/exchangeInfo":
        return Response.json({ optionSymbols: [listed, closed, { ...listed, symbol: "XAU-341217-43-C", underlying: "XAUUSDT" }, { ...listed, expiryDate: 1 }] });
      case "/eapi/v1/ticker":
        return Response.json([{ symbol, bidPrice: "1.5", askPrice: "2", askQty: "0", lastPrice: "1.8" }]);
      case "/eapi/v1/mark":
        return Response.json([{ symbol, markPrice: "1.75", markIV: "0.25", delta: "0.46" }]);
      case "/eapi/v1/index":
        assert.equal(url.searchParams.get("underlying"), "XAGUSDT");
        return Response.json({ indexPrice: "43.2" });
      case "/eapi/v1/klines":
        assert.equal(symbol, listed.symbol);
        return Response.json([{ openTime: 1_680_000_000_000, open: "1.8", high: "2.1", low: "1.7", close: "2", volume: "10" },
          { openTime: 1_680_000_900_000, open: "0", high: "0", low: "0", close: "0", volume: "0" }]);
      default:
        assert.fail(url.toString());
    }
  });
  const request = params => GET(new Request(`https://papertrade.test/api/silver-options?${new URLSearchParams(params)}`));
  const directory = await (await request({})).json();
  assert.deepEqual(directory.series, [{ id: new Date(listed.expiryDate).toISOString(), expiry: "2034-12-18" }]);
  const chain = await (await request({ series: directory.series[0].id })).json();
  assert.equal(chain.reference, 43.2);
  assert.deepEqual(chain.contracts.map(c => [c.id, c.bid, c.ask, c.last, c.mark, c.greeks.delta]),
    [[listed.symbol, 1.5, null, 1.8, 1.75, 0.46], [closed.symbol, null, null, 1.8, 1.75, 0.46]]);
  const candles = await (await request({ symbol: listed.symbol, interval: "15m" })).json();
  assert.deepEqual(candles.candles, [{ time: 1_680_000_000, open: 1.8, high: 2.1, low: 1.7, close: 2, volume: 10 }]);
  const calls = fetch.mock.callCount();
  assert.equal((await request({ symbol: "BTC-341217-43-C" })).status, 400);
  assert.equal((await request({ symbol: listed.symbol, interval: "invalid" })).status, 400);
  assert.equal(fetch.mock.callCount(), calls);
});
