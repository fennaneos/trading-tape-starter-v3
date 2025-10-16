// server/portfolio.js (ESM)

//
// --- Demo portfolio (you can edit freely) ---
export const DEFAULT_PORTFOLIO = {
  accountId: 'acct_demo_1',
  baseCurrency: 'USD',
  cash: 12500,
  holdings: [
    { symbol: 'BTCUSD', qty: 0.5,   avgPrice: 62000 },
    { symbol: 'ETHUSD', qty: 2.0,   avgPrice: 3000  },
    { symbol: 'EURUSD', qty: 10000, avgPrice: 1.085 },
    { symbol: 'SPX',    qty: 1.5,   avgPrice: 5200  },
  ],
};

//
// --- Data helpers (call your own server) ---
// pass Node’s fetch from the caller (Node18+ has global fetch)
export async function getCandlesLocal(fetchFn, symbol, tf = '1h', limit = 200, host = `http://localhost:${process.env.PORT || 4000}`) {
  const url = `${host}/api/candles?symbol=${encodeURIComponent(symbol)}&tf=${encodeURIComponent(tf)}&limit=${limit}`;
  const r = await fetchFn(url, { cache: 'no-store' });
  if (!r.ok) throw new Error(`candles fetch failed: ${r.status}`);
  const arr = await r.json();
  // Expect shape: [{t,o,h,l,c,v}, ...]
  return Array.isArray(arr) ? arr : [];
}

export function lastClose(candles) {
  if (!candles?.length) return undefined;
  return Number(candles[candles.length - 1]?.c);
}

export function simpleReturnsFromCandles(candles) {
  if (!candles || candles.length < 2) return [];
  const out = [];
  for (let i = 1; i < candles.length; i++) {
    const p0 = Number(candles[i - 1].c);
    const p1 = Number(candles[i].c);
    if (p0 > 0 && Number.isFinite(p0) && Number.isFinite(p1)) {
      out.push(p1 / p0 - 1);
    }
  }
  return out;
}

//
// --- Stats helpers / correlation ---
function mean(a) {
  if (!a?.length) return 0;
  return a.reduce((s, x) => s + x, 0) / a.length;
}
function variance(a, m = mean(a)) {
  if (!a?.length) return 0;
  let s = 0;
  for (const x of a) s += (x - m) ** 2;
  return s / a.length;
}
function stdev(a) {
  return Math.sqrt(variance(a));
}
function covariance(a, b) {
  const n = Math.min(a?.length || 0, b?.length || 0);
  if (n === 0) return 0;
  const ma = mean(a.slice(-n));
  const mb = mean(b.slice(-n));
  let s = 0;
  for (let i = 0; i < n; i++) {
    s += (a[a.length - n + i] - ma) * (b[b.length - n + i] - mb);
  }
  return s / n;
}

/**
 * corrMatrix({SYMA: number[], SYMB: number[], ...})
 * -> { keys: string[], matrix: number[][] }
 */
export function corrMatrix(seriesMap) {
  const keys = Object.keys(seriesMap);
  const stdevs = keys.map(k => stdev(seriesMap[k]));
  const matrix = keys.map((_ri, i) =>
    keys.map((_cj, j) => {
      const cov = covariance(seriesMap[keys[i]], seriesMap[keys[j]]);
      const denom = (stdevs[i] || 1e-12) * (stdevs[j] || 1e-12);
      return cov / denom;
    }),
  );
  return { keys, matrix };
}

//
// --- Historical VaR (simple percentile, 1 - cl) ---
// Returns a *positive* fraction (e.g. 0.03 = 3% VaR) for convenience.
export function historicalVaR(returnsSeries, cl = 0.99) {
  const rets = (returnsSeries || []).filter(Number.isFinite).slice().sort((a, b) => a - b);
  if (!rets.length) return 0;
  // Percentile for the loss tail: alpha = 1 - cl (e.g., 0.01 for 99%)
  const alpha = Math.max(0, Math.min(1, 1 - cl));
  const idx = Math.max(0, Math.min(rets.length - 1, Math.floor(alpha * (rets.length - 1))));
  const q = rets[idx];          // This is typically negative for losses
  return Math.max(0, -q);       // Return a positive VaR fraction
}
