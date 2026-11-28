import assert from "node:assert/strict";
import test from "node:test";
import { readFile } from "node:fs/promises";
import { appendAdTape, fiiDii, flowChartRows, flowsInRange, historyFlows, indexBreadth, indiaVix, istStamp, mergeFlows, niftyCloses, nseBreadth, putCallRatio, selectAdTape, vixBand, withNifty, FLOW_WINDOWS } from "../lib/india-pulse.ts";
import { breadthShares, mergeBreadthSnapshot } from "../lib/india-pulse.ts";

test("valid breadth remains displayable without a recorded session, including after hours", () => {
  const now = istStamp("2026-10-12", 18, 0);
  const incoming = { breadth: { advance: 1200, decline: 800 }, breadthCheckedAt: now, tape: [] };
  assert.deepEqual(mergeBreadthSnapshot(null, incoming, false, now), incoming);
  assert.deepEqual(breadthShares(incoming.breadth), { advance: 60, decline: 40, ratio: "1.50" });
  assert.deepEqual(breadthShares({ advance: 2000, decline: 0 }), { advance: 100, decline: 0, ratio: "∞" });
  assert.deepEqual(breadthShares({ advance: 0, decline: 2000 }), { advance: 0, decline: 100, ratio: "0.00" });
});

test("temporary source failures retain counts and their original checked time", () => {
  const now = istStamp("2026-10-12", 10, 0);
  const previous = { breadth: { advance: 1200, decline: 800 }, breadthCheckedAt: now, tape: [{ t: now, advance: 1200, decline: 800 }] };
  const unavailable = { breadth: null, breadthCheckedAt: null, tape: [] };
  assert.deepEqual(mergeBreadthSnapshot(previous, unavailable, true, now + 60000), previous);
  const restored = { breadth: { advance: 1300, decline: 700 }, breadthCheckedAt: now + 120000, tape: [{ t: now + 120000, advance: 1300, decline: 700 }] };
  const next = mergeBreadthSnapshot(previous, restored, true, now + 120000);
  assert.deepEqual(next.breadth, restored.breadth);
  assert.equal(next.breadthCheckedAt, restored.breadthCheckedAt);
  assert.equal(next.tape.length, 2);
  assert.deepEqual(mergeBreadthSnapshot(next, previous, true, now + 180000), next);
});

test("an empty opening response clears yesterday's chart and counts", () => {
  const yesterday = istStamp("2026-10-12", 15, 30), today = istStamp("2026-10-13", 9, 15);
  const previous = { breadth: { advance: 1200, decline: 800 }, breadthCheckedAt: yesterday, tape: [{ t: yesterday, advance: 1200, decline: 800 }] };
  const empty = { breadth: null, breadthCheckedAt: null, tape: [] };
  assert.deepEqual(mergeBreadthSnapshot(previous, empty, false, today - 60000), previous);
  assert.deepEqual(mergeBreadthSnapshot(previous, empty, true, today), empty);
  assert.deepEqual(mergeBreadthSnapshot(previous, previous, true, today), empty);
});

test("invalid breadth cannot replace a verified snapshot", () => {
  const now = istStamp("2026-10-12", 10, 0);
  const previous = { breadth: { advance: 1200, decline: 800 }, breadthCheckedAt: now, tape: [] };
  for (const breadth of [{ advance: NaN, decline: 800 }, { advance: -1, decline: 800 }, { advance: 0, decline: 0 }]) {
    assert.deepEqual(mergeBreadthSnapshot(previous, { breadth, breadthCheckedAt: now + 60000, tape: [] }, true, now + 60000), previous);
  }
});

test("NSE advance and decline come from the Moneycontrol bar", () => {
  const breadth = nseBreadth('<div class="advBar"><span style="width:43%;"></span></div><div class="bartxt"><span class="baradv">1,380</span><span class="bardecl">1870</span></div>');
  assert.deepEqual(breadth, { advance: 1380, decline: 1870 });
  assert.equal(nseBreadth("<span class=\"baradv\">1</span>"), null);
});

test("India VIX, index breadth and FII/DII cash keep their signs", () => {
  assert.deepEqual(indiaVix({ data: { pricecurrent: "13.41", pricechange: "-0.23", pricepercentchange: "-1.69", "52wklow": "9.10", "52wkhi": "22.40" } }), { price: 13.41, change: -0.23, changePercent: -1.69, low: 9.1, high: 22.4 });
  assert.deepEqual(indexBreadth({ props: { pageProps: { adRatioData: { indexList: [{ indexName: "NIFTY 50", advance: 17, decline: 32 }, { indexName: "", advance: 1, decline: 1 }] } } } }), [{ name: "NIFTY 50", advance: 17, decline: 32 }]);
  assert.deepEqual(fiiDii({ props: { pageProps: { FiiDiiData: { fiiDiiData: [{ date: "2026-09-28", fDate: "Mon 28 Sep", fiiCM: "-5,353.22", diiCM: "5,189.02" }] } } } }), [{ date: "2026-09-28", label: "Mon 28 Sep", fii: -5353.22, dii: 5189.02 }]);
});

test("VIX bands are explicit indicators and invalid index closes never draw a false plunge", () => {
  assert.deepEqual([14.99, 15, 20, 30].map(value => vixBand(value).label), ["Calm", "Watch", "Elevated", "High"]);
  assert.equal(vixBand(13.41).position < 25, true);
  assert.deepEqual(niftyCloses({ chart: { result: [{ timestamp: [1790601600, 1790688000, 1790774400], indicators: { quote: [{ close: [24600, null, 0] }] } }] } }), [{ date: "2026-09-28", close: 24600 }]);
});

test("the session tape records live NSE counts and does not invent a path", () => {
  const open = istStamp("2026-09-29", 10, 0);
  const nextMinute = istStamp("2026-09-29", 10, 1);
  const first = appendAdTape([], { advance: 700, decline: 1600 }, open);
  const second = appendAdTape(first, { advance: 710, decline: 1590 }, nextMinute);
  const sameMinute = appendAdTape(second, { advance: 720, decline: 1580 }, nextMinute + 20_000);
  assert.equal(first.length, 1);
  assert.equal(second.length, 2);
  assert.equal(sameMinute.length, 2);
  assert.equal(sameMinute[1].advance, 720);
  assert.equal(appendAdTape(sameMinute, { advance: 1, decline: 1 }, istStamp("2026-09-29", 16, 0)).length, 2);
  assert.equal(appendAdTape([], { advance: 1380, decline: 1870 }, istStamp("2026-09-27", 11, 0)).length, 0);
  assert.equal(appendAdTape([], { advance: 1380, decline: 1870 }, istStamp("2026-10-02", 11, 0)).length, 0);
  assert.equal(appendAdTape(sameMinute, null, open), sameMinute);
});

test("after the close the full session stays up until the next 9:15 tape forms", () => {
  const tuesday = [{ t: istStamp("2026-09-29", 15, 30), advance: 1380, decline: 1870 }];
  assert.equal(selectAdTape(tuesday, [], istStamp("2026-09-29", 18, 0)).length, 1);
  assert.equal(selectAdTape([], tuesday, istStamp("2026-09-30", 8, 30))[0].advance, 1380);
  assert.deepEqual(selectAdTape([], tuesday, istStamp("2026-09-30", 9, 15)), []);
  const wednesday = [{ t: istStamp("2026-09-30", 9, 16), advance: 400, decline: 200 }];
  assert.equal(selectAdTape(wednesday, tuesday, istStamp("2026-09-30", 9, 16))[0].advance, 400);
});

test("PCR sums nearest-expiry put and call open interest and does not invent missing values", () => {
  assert.deepEqual(putCallRatio([{ put_options: { market_data: { oi: 120 } }, call_options: { market_data: { oi: 80 } } }, { put_options: { market_data: { oi: 60 } }, call_options: { market_data: { oi: 40 } } }], "2026-10-01", "2026-09-29T10:00:00Z"), { value: 1.5, putOi: 180, callOi: 120, expiry: "2026-10-01", asOf: "2026-09-29T10:00:00Z" });
  assert.equal(putCallRatio([{ put_options: { market_data: { oi: 100 } } }], "2026-10-01", "now"), null);
  assert.equal(FLOW_WINDOWS.some(item => item.id === "1D"), false);
});

test("FII and DII ranges keep six months and one year", () => {
  const history = historyFlows([{ date: "29-Sep-2026", fii_net: "-9980.22", dii_net: "6952.71" }, { date: "14-Jan-2026", fii_net: "-6440", dii_net: "7353" }]);
  const merged = mergeFlows([{ date: "2026-09-29", label: "Tue 29 Sep", fii: -9980, dii: 6953 }], history);
  assert.equal(merged[0].date, "2026-09-29");
  assert.equal(merged.at(-1).date, "2026-01-14");
  const withIndex = withNifty(merged, [{ date: "2026-09-28", close: 24600 }, { date: "2026-09-29", close: 24720 }]);
  assert.equal(withIndex[0].nifty, 24720);
  assert.equal(Math.round(withIndex[0].niftyChange), 120);
  assert.equal(flowsInRange(withIndex, 1).length, 1);
  assert.equal(flowsInRange(withIndex, 372).length, 2);
});

test("the pulse route reads Moneycontrol breadth, VIX and FII/DII", async () => {
  const route = await readFile(new URL("../app/api/market/india-pulse/route.ts", import.meta.url), "utf8");
  const home = await readFile(new URL("../components/HomeWorkspace.tsx", import.meta.url), "utf8");
  const pulse = await readFile(new URL("../components/IndiaPulse.tsx", import.meta.url), "utf8");
  const dispatch = await readFile(new URL("../app/api/technical-alerts/dispatch/route.ts", import.meta.url), "utf8");
  assert.match(route, /pricefeed\/notapplicable\/inidicesindia\/in%3BIDXN/);
  assert.match(route, /fii_dii_activity\/homebody\.php/);
  assert.match(route, /recordNseAdTape/);
  assert.doesNotMatch(route, /heat-map-advance-decline-ratio-nse-bse/);
  assert.match(home, /desktopTab === 'breadth' && <div className="home-breadth-section">\s*<IndiaPulse showGauges={false}\/>\s*<SectorHeat/);
  assert.match(home, /<HomeDerivatives onOpenStock={onOpenStock} onOpenInstrument={onOpenInstrument}\/>/);
  assert.match(pulse, /NSE stock counts on/);
  assert.doesNotMatch(pulse, /Major indices/);
  assert.match(dispatch, /sampleNseAdTape/);
  assert.match(dispatch, /dispatchEma5ReversalAlerts/);
});

const chartRows = count => Array.from({ length: count }, (_, i) => ({ date: new Date(Date.UTC(2026, 0, i + 1)).toISOString().slice(0, 10), label: `Day ${i + 1}`, fii: -100 - i, dii: 200 + i, nifty: null, niftyChange: null }));

test("the last FII/DII bar is one reported day rather than the final two-day bucket", () => {
  const rows = chartRows(22);
  const plotted = flowChartRows(rows, 6);
  assert.equal(plotted.length, 6);
  assert.deepEqual(plotted.at(-1), rows.at(-1));
  assert.equal(plotted.at(-1).label, "Day 22");
  assert.equal(plotted.at(-2).date, rows.at(-2).date);
  assert.equal(new Set(plotted.map(row => row.date)).size, plotted.length);
});

test("flow grouping preserves every cash total while reserving the latest day at each chart width", () => {
  for (const limit of [6, 24]) for (const count of [7, 14, 22, 25, 64, 260]) {
    const rows = chartRows(count), plotted = flowChartRows(rows, limit);
    assert.ok(plotted.length <= limit);
    assert.deepEqual(plotted.at(-1), rows.at(-1));
    for (const key of ["fii", "dii"]) assert.equal(plotted.reduce((sum, row) => sum + row[key], 0), rows.reduce((sum, row) => sum + row[key], 0));
  }
  const daily = chartRows(6);
  assert.deepEqual(flowChartRows(daily, 6), daily);
  assert.deepEqual(flowChartRows([], 6), []);
});


test('breadth history survives short instance snapshots without mixing sessions or drawing across gaps', async () => {
  const { mergeAdSamples, adLinePath } = await import('../lib/india-pulse.ts');
  const t = Date.parse('2026-10-12T04:00:00Z');
  const p = (dt, advance = 1000) => ({ t: t + dt, advance, decline: 500 });
  const merged = mergeAdSamples([p(0), p(60000)], [p(60000, 1100), p(600000)]);
  assert.deepEqual(merged, [p(0), p(60000, 1100), p(600000)]);
  assert.deepEqual(mergeAdSamples(merged, []), merged);
  assert.deepEqual(mergeAdSamples(merged, [p(86400000)]), [p(86400000)]);
  const path = adLinePath(merged, 'advance', n => (n - t) / 60000, n => n);
  assert.equal(path, 'M0.0,1000.0 L1.0,1100.0 M10.0,1000.0');
});
