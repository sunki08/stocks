// Shared helpers for talking to Yahoo Finance from the server side (no CORS issues here).
const UA = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0 Safari/537.36";
let session = { cookie: "", crumb: "", at: 0 };

export function cleanSymbols(raw) {
  return [...new Set(String(raw || "").split(",").map(s => s.trim().toUpperCase())
    .filter(s => /^[A-Z0-9&\-\.\^]{1,25}$/.test(s)))].slice(0, 120);
}

async function getSession(force = false) {
  if (!force && session.crumb && Date.now() - session.at < 30 * 60 * 1000) return session;
  const r = await fetch("https://fc.yahoo.com", { headers: { "User-Agent": UA }, redirect: "manual" });
  const raw = typeof r.headers.getSetCookie === "function" ? r.headers.getSetCookie() : [r.headers.get("set-cookie") || ""];
  const cookie = raw.map(c => c.split(";")[0]).filter(Boolean).join("; ");
  const c = await fetch("https://query2.finance.yahoo.com/v1/test/getcrumb", { headers: { "User-Agent": UA, cookie } });
  const crumb = (await c.text()).trim();
  if (!c.ok || !crumb || crumb.includes("<")) throw new Error("crumb failed");
  session = { cookie, crumb, at: Date.now() };
  return session;
}

// Fast path: ONE request for all symbols (price, 52W, market cap, P/E, EPS, volumes, DMAs)
export async function batchQuotes(symbols) {
  const out = {};
  for (let i = 0; i < symbols.length; i += 50) {
    const chunk = symbols.slice(i, i + 50);
    let data;
    for (let attempt = 0; attempt < 2; attempt++) {
      const s = await getSession(attempt > 0);
      const url = `https://query2.finance.yahoo.com/v7/finance/quote?symbols=${encodeURIComponent(chunk.join(","))}&crumb=${encodeURIComponent(s.crumb)}`;
      const r = await fetch(url, { headers: { "User-Agent": UA, cookie: s.cookie } });
      if (r.ok) { data = await r.json(); break; }
    }
    if (!data) throw new Error("quote endpoint failed");
    for (const q of data?.quoteResponse?.result || []) {
      out[q.symbol] = {
        name: q.shortName || q.longName || q.symbol,
        price: q.regularMarketPrice, prevClose: q.regularMarketPreviousClose,
        changePct: q.regularMarketChangePercent, high: q.regularMarketDayHigh, low: q.regularMarketDayLow,
        volume: q.regularMarketVolume, avgVolume: q.averageDailyVolume10Day || q.averageDailyVolume3Month,
        high52: q.fiftyTwoWeekHigh, low52: q.fiftyTwoWeekLow, marketCap: q.marketCap,
        pe: q.trailingPE, eps: q.epsTrailingTwelveMonths,
        dma50: q.fiftyDayAverage, dma200: q.twoHundredDayAverage, time: q.regularMarketTime,
      };
    }
  }
  return out;
}

export async function chart(symbol, range = "1d", interval = "1d") {
  const url = `https://query1.finance.yahoo.com/v8/finance/chart/${encodeURIComponent(symbol)}?range=${range}&interval=${interval}`;
  const r = await fetch(url, { headers: { "User-Agent": UA } });
  if (!r.ok) throw new Error(`chart ${symbol} ${r.status}`);
  const j = await r.json();
  return j?.chart?.result?.[0];
}

// Run async jobs with limited parallelism
export async function pool(items, size, fn) {
  const res = new Array(items.length); let k = 0;
  await Promise.all(Array.from({ length: Math.min(size, items.length) }, async () => {
    while (k < items.length) { const i = k++; try { res[i] = await fn(items[i]); } catch { res[i] = null; } }
  }));
  return res;
}

// Fallback path: per-symbol chart meta (no market cap / P/E, but price + 52W still work)
export async function chartQuotes(symbols) {
  const out = {};
  const res = await pool(symbols, 10, s => chart(s, "1d", "1d"));
  res.forEach((r, i) => {
    const m = r?.meta; if (!m) return;
    const prev = m.chartPreviousClose ?? m.previousClose;
    out[symbols[i]] = {
      name: m.shortName || m.longName || symbols[i], price: m.regularMarketPrice, prevClose: prev,
      changePct: prev ? (m.regularMarketPrice / prev - 1) * 100 : null,
      high: m.regularMarketDayHigh, low: m.regularMarketDayLow, volume: m.regularMarketVolume,
      high52: m.fiftyTwoWeekHigh, low52: m.fiftyTwoWeekLow, time: m.regularMarketTime,
    };
  });
  return out;
}

export function json(body, maxAge) {
  return new Response(JSON.stringify(body), {
    headers: {
      "content-type": "application/json",
      "cache-control": "no-store",
      "netlify-cdn-cache-control": `public, s-maxage=${maxAge}, stale-while-revalidate=${maxAge}`,
    },
  });
}
