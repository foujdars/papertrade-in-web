import { createHash, timingSafeEqual } from "node:crypto";
import { pushConfigured, pushServices, sendPush } from "@/lib/push-admin";
import { indiaClock, notificationPreferences, reviewNotice, shadeChoice, type PushNotice } from "@/lib/notification-policy";
import { sessionOpenNotice } from "@/lib/market-sessions";
import { type VolumeShockerDevice, deliverVolumeShockerAlerts } from "@/lib/volume-shocker-server";
import { deliverAnalysisUpdates } from "@/lib/analysis-update-server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 60;
const hash = (value: string) => createHash("sha256").update(value).digest("hex");

export async function GET(request: Request) {
  const secret = process.env.NOTIFICATION_CRON_SECRET || "", provided = request.headers.get("authorization") || "";
  if (secret.length < 32 || !pushConfigured()) return Response.json({ error: "Notification service is not configured." }, { status: 503 });
  const expected = `Bearer ${secret}`;
  if (Buffer.byteLength(provided) !== Buffer.byteLength(expected) || !timingSafeEqual(Buffer.from(provided), Buffer.from(expected))) return Response.json({ error: "Unauthorized" }, { status: 401 });
  const { db, messaging, FieldPath } = await pushServices(), lock = db.doc("notificationSystem/dispatchLock"), now = Date.now();
  const lease = await db.runTransaction(async tx => { const saved = await tx.get(lock); if ((saved.data()?.until || 0) > now) return false; tx.set(lock, { until: now + 65000 }); return true; });
  if (!lease) return Response.json({ ok: true, busy: true });
  let sent = 0;
  const shockerDevices: VolumeShockerDevice[] = [];
  try {
    const clock = indiaClock(now);
    const { day } = clock;
    const opened = sessionOpenNotice(now);
    const events = opened ? [opened] : [];
    const refs = events.map(event => db.collection("notificationOutbox").doc(hash(event.id)));
    await db.runTransaction(async tx => {
      const existing = await Promise.all(refs.map(ref => tx.get(ref)));
      events.forEach((event,index) => { if (!existing[index].exists) tx.create(refs[index], { notice: event, status: "pending", createdAt: now, expiresAt: new Date(now + 7 * 86400000) }); });
    });
    const queued = await db.collection("notificationOutbox").where("status","==","pending").limit(50).get();
    for (const doc of queued.docs) {
      const notice = doc.data().notice as PushNotice;
      if (notice?.kind !== "session" || notice.expiresAt <= Date.now()) { await doc.ref.update({status:"expired"}); continue; }
      // An ambiguous network outcome is not blindly resent. Device IDs also dedupe.
      await doc.ref.update({ status: "sending", attemptedAt: Date.now() });
      try {
        await sendPush(notice, { topic: "papertrade-sessions-v1" });
        await doc.ref.update({ status:"sent" }); sent++;
      } catch { await doc.ref.update({status:"needs-review"}); }
    }
    // Rotate the device page so opt-in summaries do not depend on opening the app.
    const cursorRef = db.doc("notificationSystem/deviceCursor"), cursor = (await cursorRef.get()).data()?.after;
    let query = db.collection("notificationDevices").orderBy(FieldPath.documentId()).limit(250);
    if (cursor) query = query.startAfter(cursor);
    const devices = await query.get();
    let analysisReady = true;
    try { sent += await deliverAnalysisUpdates(db, devices.docs, now); }
    catch { analysisReady = false; }
    for (const device of devices.docs) {
      const data = device.data(), preferences = notificationPreferences(data.preferences);
      if (now - data.lastActive > 90 * 86400000) {
        const result = await messaging.unsubscribeFromTopic(data.token, "papertrade-sessions-v1");
        if (result.failureCount) throw new Error("Device cleanup failed");
        await device.ref.delete(); continue;
      }
      if (preferences.pausedUntil > now) continue;
      if (Array.isArray(data.shockerWatch) && data.shockerWatch.length && typeof data.token === "string") {
        shockerDevices.push({ token: data.token, watch: data.shockerWatch, sent: data.shockerSent, ref: device.ref });
      }
      if (data.preferences?.pausedUntil > 0 && data.preferences.pausedUntil <= now) {
        const result = await messaging.subscribeToTopic(data.token, "papertrade-sessions-v1");
        if (result.failureCount) throw new Error("Could not resume notifications");
        await device.ref.update({ "preferences.pausedUntil": 0, "preferences.sessions": true, "preferences.trades": true, "preferences.reviews": true, "preferences.practice": true, "preferences.hideAmounts": false });
      }
      let notice = reviewNotice(data.reviewCount, data.reviewDate, now);
      if (!notice && clock.weekday === 0 && clock.minutes >= 1080 && clock.minutes < 1090 && now-data.lastActive >= 3*86400000) notice = { id:`practice-${day}`,kind:"practice",title:shadeChoice("🎯", ["Ready for a little chart practice?"]),body:"Build your confidence, one candle at a time 🙂 Open your trade reviews and try a replay.",url:"/?screen=pnl",expiresAt:now+30*60000,silent:false };
      if (!notice || data.lastNotice === notice.id || now-data.lastActive < 10*60000) continue;
      // Claim before sending, preventing repeated notifications on overlapping runs.
      await device.ref.update({lastNotice:notice.id});
      try { await sendPush(notice,{token:data.token}); sent++; }
      catch(error) { if ((error as {code?:string}).code === "messaging/registration-token-not-registered") await device.ref.delete(); }
    }
    await cursorRef.set({after:devices.size===250 ? devices.docs.at(-1)!.id : null});
    try { sent += await deliverVolumeShockerAlerts(db, shockerDevices, now); }
    catch { /* A volume-shocker scan must not fail session delivery. */ }
    await db.doc("notificationSystem/health").set({ lastRun: Date.now(), ok: analysisReady, sent });
    return Response.json({ok:true,sent}, {headers:{"Cache-Control":"no-store"}});
  } catch { await db.doc("notificationSystem/health").set({ lastRun: Date.now(), ok: false }); return Response.json({error:"Notification dispatch could not complete. Check service configuration."},{status:503}); }
  finally { await lock.set({until:0}); }
}
