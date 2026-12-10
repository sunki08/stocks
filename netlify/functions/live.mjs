import { cleanSymbols, batchQuotes, chartQuotes, json } from "../lib/yahoo.mjs";

// GET /api/live?s=RELIANCE.NS,TCS.NS  → latest quote for every symbol
export default async (req) => {
  const symbols = cleanSymbols(new URL(req.url).searchParams.get("s"));
  if (!symbols.length) return json({ error: "no symbols" }, 1);
  let quotes = {}, source = "quote";
  try { quotes = await batchQuotes(symbols); } catch { quotes = {}; }
  const missing = symbols.filter(s => !quotes[s]);
  if (missing.length) {
    source = Object.keys(quotes).length ? "mixed" : "chart";
    Object.assign(quotes, await chartQuotes(missing));
  }
  return json({ quotes, source, serverTime: Date.now() }, 5);
};

export const config = { path: "/api/live" };
