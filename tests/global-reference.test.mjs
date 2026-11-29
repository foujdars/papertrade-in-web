import test from "node:test";
import assert from "node:assert/strict";
import { comparisonRequest, sanitizeComparedSymbols } from "../lib/chart-compare.ts";
import { referenceCandles, referenceHistoryPlan } from "../lib/global-reference-data.ts";
import { globalReferenceInstrument } from "../lib/global-reference.ts";
import { deltaSymbolFromInstrumentKey } from "../lib/global-markets.ts";
import { isSupportedMarketInstrument } from "../lib/market-directory.ts";

const now = Date.parse("2026-10-06T15:00:00Z") / 1000;
const time = now - 300;
const plan = referenceHistoryPlan("5m", new URLSearchParams(), now);
test("only spot crypto is available from the reference feed", async () => {
  for (const symbol of ["AAPL", "SPY", "XAUUSD"]) {
    assert.equal(globalReferenceInstrument(symbol), undefined);
    assert.deepEqual(sanitizeComparedSymbols([{ instrumentKey: `REF|${symbol}`, symbol }]), []);
    await assert.rejects(referenceCandles(symbol, "5m", plan, now), /Unsupported reference instrument/);
  }
  const btc = globalReferenceInstrument("BTC-USD");
  assert.ok(isSupportedMarketInstrument(btc));
  assert.ok(isSupportedMarketInstrument({ symbol: "GOLD", instrumentKey: "MCX_FO|123", categories: ["COMMODITY"] }));
  assert.equal(deltaSymbolFromInstrumentKey(btc.instrumentKey), null);
  assert.match(comparisonRequest(btc.instrumentKey, "5m"), /^\/api\/global-reference\?symbol=BTC-USD/);
  assert.throws(() => referenceHistoryPlan("toString", new URLSearchParams(), now), /Unsupported timeframe/);
});

test("spot crypto falls back to Kraken USD and filters invalid candles", async (t) => {
  t.mock.method(globalThis, "fetch", async (url) => {
    if (url.hostname === "api.exchange.coinbase.com") {
      assert.match(url.pathname, /\/BTC-USD\/candles$/);
      return new Response(null, { status: 429 });
    }
    assert.equal(url.hostname, "api.kraken.com");
    assert.equal(url.searchParams.get("pair"), "XBTUSD");
    return Response.json({ error: [], result: { XXBTZUSD: [
      [time - 300, "101", "103", "104", "102", "102", "1"],
      [time, "101", "104", "100", "103", "102", "1"],
    ], last: time } });
  });
  const result = await referenceCandles("BTC-USD", "5m", plan, now);
  assert.equal(result.source, "Kraken");
  assert.equal(result.candles.length, 1);
  assert.equal(result.candles[0].time, time);
});
