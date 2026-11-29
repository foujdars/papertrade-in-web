import { loadMarketMovers } from "@/lib/market-movers-server";
import { boardQuotes, cryptoBoardScan, splitBoard, type BoardMetadata, type SearchBoard } from "@/lib/search-board";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type GlobalBoard = { board: SearchBoard; metadata: BoardMetadata };
let cache: { fetchedAt: number; board: SearchBoard } | undefined;
let pending: Promise<GlobalBoard> | undefined;
const DELAY_WARNING = "Scanner prices may be delayed; their exchange quote time is unavailable.";

async function cryptoBoard(): Promise<GlobalBoard> {
  const hit = cache;
  if (hit && Date.now() - hit.fetchedAt < 10_000) return { board: hit.board, metadata: { fetchedAt: new Date(hit.fetchedAt).toISOString(), status: "delayed", source: "tradingview", warning: DELAY_WARNING } };
  if (pending) return pending;
  pending = (async (): Promise<GlobalBoard> => {
    try {
      const response = await fetch("https://scanner.tradingview.com/crypto/scan", {
        method: "POST", cache: "no-store",
        headers: { "content-type": "application/json", "user-agent": "Mozilla/5.0 (compatible; PaperTrade/1.0)" },
        body: JSON.stringify(cryptoBoardScan()),
        signal: AbortSignal.timeout(8_000),
      });
      if (!response.ok) throw new Error("Market scan unavailable.");
      const payload = await response.json() as { data?: unknown };
      if (!Array.isArray(payload?.data)) throw new Error("Market scan unavailable.");
      const rows = boardQuotes(payload);
      if (payload.data.length && !rows.length) throw new Error("Market scan contains no usable quotes.");
      const fetchedAt = Date.now();
      const board = splitBoard(rows);
      cache = { fetchedAt, board };
      return { board, metadata: { fetchedAt: new Date(fetchedAt).toISOString(), status: "delayed", source: "tradingview", warning: DELAY_WARNING } };
    } catch {
      if (hit && Date.now() - hit.fetchedAt <= 10 * 60_000) return { board: hit.board, metadata: { fetchedAt: new Date(hit.fetchedAt).toISOString(), status: "stale", source: "tradingview", warning: "Refresh failed. Showing the last successful scanner snapshot." } };
      return { board: { gainers: [], losers: [] }, metadata: { fetchedAt: null, status: "unavailable", source: "tradingview", warning: "Market prices are unavailable. Please retry." } };
    }
  })().finally(() => { pending = undefined; });
  return pending;
}

export async function GET() {
  const [india, crypto] = await Promise.all([loadMarketMovers(true), cryptoBoard()]);
  const { lists, ok: indiaOk, ...indiaMetadata } = india;
  const ok = indiaOk || crypto.metadata.status !== "unavailable";
  const times = [india.fetchedAt, crypto.metadata.fetchedAt].filter((time): time is string => Boolean(time));
  return Response.json({
    ok, in: { gainers: lists.gainers ?? [], losers: lists.losers ?? [] }, crypto: crypto.board,
    fetchedAt: times.sort()[0] ?? null, metadata: { in: indiaMetadata, crypto: crypto.metadata },
  }, { status: ok ? 200 : 503, headers: { "Cache-Control": "no-store" } });
}
