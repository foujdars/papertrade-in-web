import assert from "node:assert/strict";
import test from "node:test";
import { readFile } from "node:fs/promises";
import vm from "node:vm";
import { indiaClock, quietTime, notificationPreferences, automaticEmaAllowed, reviewNotice } from "../lib/notification-policy.ts";

const at = time => Date.parse("2026-09-14T" + time + "+05:30");
test("the notification clock uses IST", () => {
  assert.deepEqual(indiaClock(at("09:05:00")), {day:"2026-09-14",minutes:545,weekday:1});
});
test("quiet hours cover 9 pm through 7:59 am IST", () => {
  for (const time of ["21:00:00","23:59:59","00:00:00","07:59:59"]) assert.equal(quietTime(at(time)),true);
  for (const time of ["08:00:00","20:59:59"]) assert.equal(quietTime(at(time)),false);
});
test("reviews require today's trades and the chosen evening window", () => {
  assert.ok(reviewNotice(2,"2026-09-14",at("17:15:00")));
  assert.equal(reviewNotice(0,"2026-09-14",at("17:15:00")),null);
  assert.equal(reviewNotice(2,"2026-09-13",at("17:15:00")),null);
  assert.equal(reviewNotice(2,"2026-09-14",at("18:00:00")),null);
});
test("preferences honor opt-outs and bound pauses", () => {
  const defaults=notificationPreferences(null);
  assert.equal(defaults.hideAmounts,false);
  assert.equal(defaults.reviews,true);
  assert.equal(defaults.practice,true);
  const prefs=notificationPreferences({trades:false,pausedUntil:Infinity});
  assert.equal(prefs.trades,false);assert.equal(prefs.pausedUntil,0);
});

async function workerHarness(preferences) {
  const handlers={}, data=new Map([["preferences",preferences]]), shown=[], messages=[];
  let visible=false;
  const indexedDB={open:()=>{const request={};queueMicrotask(()=>{request.result={
    close(){},
    transaction(){
      const tx={};let pending=0;
      const complete=()=>setTimeout(()=>{if(!pending)tx.oncomplete?.();},0);
      tx.objectStore=()=>({
        put(value,key){data.set(key,value);complete();},
        get(key){pending++;const read={};queueMicrotask(()=>{read.result=data.get(key);read.onsuccess?.();pending--;complete();});return read;},
      });return tx;
    },
  };request.onsuccess?.();});return request;}};
  const self={
    addEventListener:(kind,callback)=>handlers[kind]=callback,
    clients:{matchAll:async()=>visible?[{visibilityState:"visible",postMessage:message=>messages.push(message)}]:[],openWindow:async()=>{}},
    registration:{showNotification:async(title,options)=>shown.push({title,...options})},
    location:{origin:"https://www.papertrade.site"},
  };
  vm.runInNewContext(await readFile(new URL("../public/notifications-sw.js",import.meta.url),"utf8"),{self,indexedDB,Date,Intl,URL});
  return {shown,messages,setPreferences:async preferences=>{
    let task;handlers.message({data:{type:"preferences",preferences},waitUntil:promise=>{task=promise;}});await task;
  },setVisible:value=>{visible=value;},push:async(notice)=>{
    let task;handlers.push({data:{json:()=>({data:notice})},waitUntil:promise=>{task=promise;}});await task;
  }};
}
const push=changes=>({id:"one",title:"Trade update",body:"Test",kind:"trade",url:"/?screen=pnl",expiresAt:String(Date.now()+60000),silent:"false",...changes});
test("Analysis push opens the correct screen and honors its own switch", async () => {
  const notice = push({ kind: 'analysis', title: '📊 Fresh Analysis data is ready!', url: '/?screen=fundamentals' });
  const worker = await workerHarness({ analysis: true });
  await worker.push(notice); assert.equal(worker.shown[0].data.url, '/?screen=fundamentals');
  const disabled = await workerHarness({ analysis: false });
  await disabled.push(notice); assert.equal(disabled.shown.length, 0);
  const visible = await workerHarness({ analysis: true }); visible.setVisible(true);
  await visible.push(notice); assert.equal(visible.messages.length, 1); assert.equal(visible.shown.length, 0);
});

test("background worker honors pause, drops expired payloads and deduplicates", async () => {
  const paused=await workerHarness({pausedUntil:Date.now()+60000});
  await paused.push(push());assert.equal(paused.shown.length,0);
  const open=await workerHarness(undefined);
  await open.push(push());assert.equal(open.shown.length,1);
  const worker=await workerHarness({});
  await worker.push(push({expiresAt:"0"}));assert.equal(worker.shown.length,0);
  await worker.push(push());await worker.push(push());assert.equal(worker.shown.length,1);
  assert.equal(worker.shown[0].data.url,"/?screen=pnl");
  assert.ok(worker.shown[0].icon.includes("v=1.22"));
});
test("visible app receives inbox events without an extra OS alert, and unsafe links are rejected", async () => {
  const worker=await workerHarness({});
  worker.setVisible(true);await worker.push(push());
  assert.equal(worker.shown.length,0);assert.equal(worker.messages.length,1);
  worker.setVisible(false);await worker.push(push({id:"two",url:"https://evil.example"}));
  assert.equal(worker.shown[0].data.url,"/");
});
test("closed-app technical notifications stay on without a category opt-in, hide amounts and keep safe chart links", async () => {
  const disabled = await workerHarness({ trades: false });
  await disabled.push(push({ kind: 'trade', title: 'RELIANCE hit ₹500', body: '' })); assert.equal(disabled.shown.length, 1);
  const worker = await workerHarness({ trades: true, hideAmounts: true });
  await worker.push(push({ kind: 'trade', title: 'RELIANCE hit ₹500', body: 'Close ₹500', url: '/?symbol=RELIANCE&timeframe=5m' }));
  assert.equal(worker.shown.length, 1); assert.doesNotMatch(worker.shown[0].title, /500/); assert.doesNotMatch(worker.shown[0].body ?? "", /500/);
  assert.equal(worker.shown[0].data.url, '/?symbol=RELIANCE&timeframe=5m');
  await worker.push(push({ id: 'unsafe', kind: 'trade', url: '/?symbol=X&timeframe=5m&redirect=https://evil.example' }));
  assert.equal(worker.shown[1].data.url, '/');
});

test("session opens stay audible overnight even without a separate sessions opt-in", async () => {
  const on = await workerHarness({});
  await on.push(push({ kind: "session", id: "session-london-2026-01-06", title: "🟢 London open · 13:30–22:30 IST" }));
  assert.equal(on.shown.length, 1);
  assert.equal(on.shown[0].silent, false);
  assert.equal(on.shown[0].sound, "/papertrade-tu.wav");
});

test("browser push configuration rejects placeholders and requires Firebase-shaped public IDs", async () => {
  const route=await readFile(new URL("../app/api/notifications/config/route.ts",import.meta.url),"utf8");
  assert.match(route,/\^AIza/);
  assert.match(route,/messagingSenderId.*\\d\{6,20\}/s);
  assert.match(route,/appId.*web:/s);
  assert.match(route,/projectId === firebaseProjectId\(\)/);
  assert.match(route,/!authDomain\.includes\("YOUR_"\)/);
});


test("EMA opt-outs are independent, default on for existing devices, and preserve custom alerts", () => {
  for (const preferences of [null, {}, {ema21:"false",ema5:0}]) {
    assert.equal(notificationPreferences(preferences).ema21,true);
    assert.equal(notificationPreferences(preferences).ema5,true);
  }
  const p=notificationPreferences({ema21:false,ema5:true});
  assert.equal(automaticEmaAllowed("ema21-BTCUSD-5m-bullish-1",p),false);
  assert.equal(automaticEmaAllowed("ema5-BTCUSD-5m-1",p),true);
  assert.equal(automaticEmaAllowed("global-custom-ema21-entry-bullish",p),true);
  assert.equal(automaticEmaAllowed("session-london-2026-09-14",p),true);
});
test("worker applies independent EMA switches before deduplication and visible inbox delivery",async()=>{
  const worker=await workerHarness({ema21:false,ema5:true});
  const ema21=push({id:"ema21-BTCUSD-5m-bullish-1",kind:"session"});
  const ema5=push({id:"ema5-BTCUSD-5m-1",kind:"session"});
  await worker.push(ema21);await worker.push(ema5);
  assert.equal(worker.shown.length,1);assert.equal(worker.shown[0].tag,ema5.id);
  await worker.setPreferences({ema21:true,ema5:false});
  await worker.push(ema21);assert.equal(worker.shown.length,2,"disabled alerts were not marked seen");
  worker.setVisible(true);
  await worker.push({...ema5,id:"ema5-BTCUSD-15m-2"});assert.equal(worker.messages.length,0);
  await worker.push({...ema21,id:"ema21-ETHUSD-15m-bearish-2"});assert.equal(worker.messages.length,1);
  const defaults=await workerHarness({});await defaults.push(ema21);await defaults.push(ema5);assert.equal(defaults.shown.length,2);
});
test("retired notification kinds are rejected in the background and foreground", async () => {
  const worker = await workerHarness({});
  for (const kind of ["ipo", "allotment"]) await worker.push(push({kind}));
  worker.setVisible(true);
  for (const kind of ["ipo", "allotment"]) await worker.push(push({kind}));
  assert.equal(worker.shown.length, 0);
  assert.equal(worker.messages.length, 0);
});
