import { cleanSymbols, chart, pool, json } from "../lib/yahoo.mjs";

// GET /api/history?s=...  → ~1 year of daily closes + volumes (used for DMA, RSI, avg volume)
export default async (req) => {
  const symbols = cleanSymbols(new URL(req.url).searchParams.get("s"));
  if (!symbols.length) return json({ error: "no symbols" }, 1);
  const res = await pool(symbols, 8, s => chart(s, "1y", "1d"));
  const history = {};
  res.forEach((r, i) => {
    if (!r?.timestamp) return;
    const q = r.indicators?.quote?.[0] || {};
    const rows = r.timestamp.map((t, k) => [t, q.close?.[k], q.volume?.[k]]).filter(x => x[1] != null);
    history[symbols[i]] = { t: rows.map(x => x[0]), c: rows.map(x => +x[1].toFixed(2)), v: rows.map(x => x[2] || 0) };
  });
  return json({ history }, 3600);
};

export const config = { path: "/api/history" };
