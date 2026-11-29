export type NotificationPreferences = { analysis: boolean; trades: boolean; reviews: boolean; practice: boolean; sessions: boolean; ema21: boolean; ema5: boolean; hideAmounts: boolean; pausedUntil: number };
export const DEFAULT_NOTIFICATION_PREFERENCES: NotificationPreferences = { analysis: true, trades: true, reviews: true, practice: true, sessions: true, ema21: true, ema5: true, hideAmounts: false, pausedUntil: 0 };
export type PushNotice = { id: string; title: string; body: string; url: string; kind: "analysis" | "portfolio" | "practice" | "trade" | "session"; expiresAt: number; silent: boolean };
export function automaticEmaAllowed(id: string, preferences: NotificationPreferences) {
  return !(id.startsWith("ema21-") && !preferences.ema21) && !(id.startsWith("ema5-") && !preferences.ema5);
}
const SHADE_LIMIT = 42;
export function shadeChoice(emoji: string, options: string[]) {
  const prefix = `${emoji} `;
  const text = options.find(option => option && prefix.length + option.length <= SHADE_LIMIT) ?? options.find(Boolean) ?? "";
  if (prefix.length + text.length <= SHADE_LIMIT) return prefix + text;
  return `${prefix}${text.slice(0, Math.max(0, SHADE_LIMIT - prefix.length - 1)).trimEnd()}…`;
}
export function formatAlertPrice(price: number) {
  const rounded = Math.round(price * 100) / 100;
  return Number.isInteger(rounded) ? String(rounded) : rounded.toFixed(2);
}
export const priceHitTitle = (symbol: string, price?: number) => shadeChoice("💰", [Number.isFinite(price) && price! > 0 ? `${symbol} hit ₹${formatAlertPrice(price!)}` : "", `${symbol} hit your price`].filter(Boolean));
export const fillTitle = (symbol: string, price: number) => shadeChoice("✅", [`${symbol} filled at ₹${formatAlertPrice(price)}`, `${symbol} order filled`]);
export const setupTitle = (symbol: string, timeframe?: string) => shadeChoice("📈", [timeframe ? `${symbol} ${timeframe} setup confirmed` : "", `${symbol} setup confirmed`].filter(Boolean));
export const emaTitle = (symbol: string, timeframe?: string) => shadeChoice("📈", [timeframe ? `${symbol} ${timeframe} touched 21 EMA` : "", `${symbol} touched 21 EMA`].filter(Boolean));
export const divergenceTitle = (symbol: string, timeframe?: string) => shadeChoice("⚡", [timeframe ? `${symbol} ${timeframe} divergence` : "", `${symbol} divergence`].filter(Boolean));
export const levelHitTitle = (symbol: string) => shadeChoice("💰", [`${symbol} hit your level`]);
export function notificationPreferences(value: unknown): NotificationPreferences {
  const input = value && typeof value === "object" ? value as Record<string, unknown> : {};
  return Object.fromEntries(Object.entries(DEFAULT_NOTIFICATION_PREFERENCES).map(([key, fallback]) => [key, key === "pausedUntil" ? typeof input[key] === "number" && Number.isFinite(input[key]) ? Math.max(0, Math.min(input[key] as number, Date.now() + 7 * 86400000)) : 0 : typeof input[key] === "boolean" ? input[key] : fallback])) as NotificationPreferences;
}
export function alertTime(now: number) {
  return new Intl.DateTimeFormat("en-IN", { day: "2-digit", month: "short", hour: "2-digit", minute: "2-digit", hourCycle: "h23", timeZone: "Asia/Kolkata" }).format(now) + " IST";
}
export function indiaClock(now: number) {
  const shifted = new Date(now + 330 * 60000);
  return { day: shifted.toISOString().slice(0, 10), minutes: shifted.getUTCHours() * 60 + shifted.getUTCMinutes(), weekday: shifted.getUTCDay() };
}
export function quietTime(now: number) { const { minutes } = indiaClock(now); return minutes >= 1260 || minutes < 480; }
export function reviewNotice(count: number, date: string, now: number): PushNotice | null {
  const { day, minutes, weekday } = indiaClock(now);
  if (date !== day || count < 1 || minutes < 1035 || minutes >= 1045 || weekday === 0 || weekday === 6) return null;
  return { id: `review-${day}`, kind: "portfolio", title: shadeChoice("✨", [`${count} paper trade${count === 1 ? "" : "s"} to review`, `${count} trades to review`]), body: "Your trading day, ready to revisit 🙂 Open P&L to review your entries, exits and lessons.", url: "/?screen=pnl", expiresAt: now + 30 * 60000, silent: false };
}
