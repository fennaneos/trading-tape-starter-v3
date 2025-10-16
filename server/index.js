// server/index.js
// Trading Core / Tape Server — unified ESM entrypoint

import express from 'express';
import cors from 'cors';
import path from 'path';
import { fileURLToPath } from 'url';
import ordersRoute from './routes/orders.js';
import { getNetPositions } from './db.js';

// Your ESM route files (as you already have them)
import quotesRoute from './routes/quotes.js';
import candlesRoute from './routes/candles.js';
import indicatorsRoute from './routes/indicators.js';
import userRoute from './routes/user.js';
import aiRoute from './routes/ai.js';
import strategyRoute from './routes/strategy.js';

// Compatibility loader for CommonJS modules (orders/db/portfolio)
import { createRequire } from 'module';
const require = createRequire(import.meta.url);

// If your orders/db/portfolio files are ESM, you can switch to `import` later.
//const ordersRoute = require('./routes/orders');     // CJS export (module.exports = router)
//const { getNetPositions } = require('./db');        // from db.js (better-sqlite3 helpers)
// server/index.js (top)
import {
  DEFAULT_PORTFOLIO,
  getCandlesLocal,
  lastClose,
  simpleReturnsFromCandles,
  corrMatrix,
  historicalVaR,
} from './portfolio.js';


// ---- Env / globals ----
const PORT = Number(process.env.PORT || 4000);
const ORIGIN = process.env.CORS_ORIGIN || '*';
const USE_BINANCE = String(process.env.USE_BINANCE || 'false').toLowerCase() === 'true';

// Node 18+ has global fetch; no need for node-fetch.
const app = express();

// ---- Middleware ----
app.use(cors({ origin: ORIGIN, credentials: false }));
app.use(express.json({ limit: '1mb' }));

// Simple request logger
app.use((req, _res, next) => {
  if (!req.path.startsWith('/api/health')) {
    console.log(`${new Date().toISOString()}  ${req.method} ${req.url}`);
  }
  next();
});

// ---- Root landing (single, non-duplicated) ----
app.get('/', (_req, res) => {
  res.type('html').send(`
    <style>
      body{font-family:system-ui,Segoe UI,Roboto;background:#0b0f14;color:#e7e7e7;padding:24px}
      code{background:#111;padding:2px 6px;border-radius:6px}
      a{color:#d4af37}
      .box{border:1px solid rgba(212,175,55,.25); border-radius:12px; padding:14px; margin:12px 0; background:rgba(255,255,255,.03);}
      h2{color:#ffde70}
      .muted{opacity:.7}
    </style>
    <h2>Trading Core Server ✅</h2>
    <div class="box">
      <p>Quotes: <a href="/api/quotes?symbols=EURUSD,SPX,BTCUSD"><code>/api/quotes?symbols=EURUSD,SPX,BTCUSD</code></a></p>
      <p>Candles: <a href="/api/candles?symbol=BTCUSD&tf=1m&limit=240"><code>/api/candles?symbol=BTCUSD&tf=1m&limit=240</code></a></p>
      <p>Indicators: <a href="/api/indicators?symbol=BTCUSD&tf=1m&set=ema12,ema26,macd,rsi14,bbands20,atr14"><code>/api/indicators?symbol=BTCUSD&tf=1m&set=ema12,ema26,macd,rsi14,bbands20,atr14</code></a></p>
      <p>Watchlist: <a href="/api/user/watchlist"><code>/api/user/watchlist</code></a></p>
      <p>AI: <code>POST /api/ai/analyze</code></p>
      <p>Strategy: <code>POST /api/strategy/run</code></p>
      <p>Binance adapter: <b>${USE_BINANCE ? 'ENABLED' : 'DISABLED'}</b></p>
    </div>
    <div class="box">
      <p><b>Orders</b></p>
      <ul>
        <li>Preview: <code>POST /api/orders/preview</code></li>
        <li>Place: <code>POST /api/orders/place</code></li>
        <li>List: <code>GET /api/orders?limit=200</code></li>
        <li>Detail: <code>GET /api/orders/&lt;id&gt;</code></li>
        <li>Positions: <code>GET /api/positions</code></li>
      </ul>
    </div>
    <div class="box">
      <p><b>Portfolio</b></p>
      <ul>
        <li>Valuation & PnL: <code>GET /api/portfolio</code></li>
        <li>Correlation: <code>GET /api/portfolio/correlation?tf=1h&limit=200&symbols=BTCUSD,EURUSD,SPX</code></li>
        <li>VaR: <code>GET /api/portfolio/var?tf=1h&limit=200&cl=0.99</code></li>
      </ul>
    </div>
    <div class="muted">Frontend dev: typically <code>http://localhost:5173</code> (set CORS with <code>CORS_ORIGIN</code> if needed)</div>
  `);
});

// ---- Core APIs (your ESM routes) ----
app.use('/api/quotes', quotesRoute);
app.use('/api/candles', candlesRoute);
app.use('/api/indicators', indicatorsRoute);
app.use('/api/user', userRoute);
app.use('/api/ai', aiRoute);
app.use('/api/strategy', strategyRoute);

app.use('/api/orders', ordersRoute);

app.get('/api/positions', (_req, res) => {
  try {
    const rows = getNetPositions.all();
    res.json(rows);
  } catch (e) {
    console.error('positions error', e);
    res.status(500).json({ error: 'positions_failed' });
  }
});

// ---- Orders (SQLite + risk) & positions ----
app.use('/api/orders', ordersRoute);
app.get('/api/positions', (_req, res) => {
  try {
    const rows = getNetPositions.all();
    res.json(rows);
  } catch (e) {
    console.error('positions error', e);
    res.status(500).json({ error: 'positions_failed' });
  }
});

// ---- Plan stub: user/me (simple) ----
app.get('/api/user/me', (_req, res) => {
  res.json({ userId: 'u_demo', plan: process.env.DEFAULT_PLAN || 'free' });
});

// ---- Alerts (in-memory demo) ----
const alertsStore = { subs: [] }; // {symbol, tf}

// quick EMA helper
function ema(arr, period) {
  if (!arr?.length || period <= 0) return [];
  const k = 2 / (period + 1);
  const out = new Array(arr.length);
  out[0] = arr[0];
  for (let i = 1; i < arr.length; i++) out[i] = arr[i] * k + out[i - 1] * (1 - k);
  return out;
}

// helper to get candles by calling our own API (no hidden "providers" dependency)
async function getCandlesFor(symbol, tf = '1m', limit = 200) {
  const url = `http://localhost:${PORT}/api/candles?symbol=${encodeURIComponent(symbol)}&tf=${encodeURIComponent(tf)}&limit=${limit}`;
  const r = await fetch(url, { cache: 'no-store' });
  if (!r.ok) throw new Error(`candles fetch failed: ${r.status}`);
  return await r.json(); // expected: [{t,o,h,l,c,v}, ...]
}

// list subs
app.get('/api/alerts/subs', (_req, res) => {
  res.json({ subs: alertsStore.subs });
});

// add sub
app.post('/api/alerts/subs', (req, res) => {
  const { symbol, tf } = req.body || {};
  if (!symbol || !tf) return res.status(400).json({ error: 'symbol and tf required' });
  const sym = String(symbol).toUpperCase();
  if (!alertsStore.subs.find(s => s.symbol === sym && s.tf === tf)) {
    alertsStore.subs.push({ symbol: sym, tf });
  }
  res.json({ ok: true, subs: alertsStore.subs });
});

// delete sub
app.delete('/api/alerts/subs/:symbol/:tf', (req, res) => {
  const { symbol, tf } = req.params;
  const sym = String(symbol).toUpperCase();
  alertsStore.subs = alertsStore.subs.filter(s => !(s.symbol === sym && s.tf === tf));
  res.json({ ok: true, subs: alertsStore.subs });
});

// compute latest EMA-crossover signal
app.get('/api/alerts/check', async (req, res) => {
  try {
    const symbol = String(req.query.symbol || '').toUpperCase();
    const tf = String(req.query.tf || '1m');
    const fast = Number(req.query.fast || 12);
    const slow = Number(req.query.slow || 26);

    if (!symbol) return res.status(400).json({ error: 'symbol required' });

    const candles = await getCandlesFor(symbol, tf, 500);
    if (!candles?.length) return res.json({ symbol, tf, signal: 'none' });

    const closes = candles.map(c => c.c);
    const f = ema(closes, fast);
    const s = ema(closes, slow);

    const n = closes.length;
    const prevCross = Math.sign(f[n - 2] - s[n - 2]);
    const currCross = Math.sign(f[n - 1] - s[n - 1]);

    let signal = 'hold';
    if (prevCross <= 0 && currCross > 0) signal = 'buy';
    else if (prevCross >= 0 && currCross < 0) signal = 'sell';

    res.json({
      symbol, tf, signal,
      price: closes[n - 1],
      fast, slow,
      t: candles[n - 1].t,
    });
  } catch (e) {
    console.error(e);
    res.status(500).json({ error: 'failed_to_compute_signal' });
  }
});

// ---- Portfolio endpoints ----
// Valuation & PnL
app.get('/api/portfolio', async (_req, res) => {
  try {
    const pf = JSON.parse(JSON.stringify(DEFAULT_PORTFOLIO));
    const outHoldings = [];

    for (const h of pf.holdings) {
      const candles = await getCandlesLocal(fetch, h.symbol, '1h', 200);
      const mkt = lastClose(candles);
      const marketPrice = mkt ?? h.avgPrice;
      const value = h.qty * marketPrice;
      const pnl = h.qty * (marketPrice - h.avgPrice);
      outHoldings.push({
        symbol: h.symbol,
        qty: h.qty,
        avgPrice: h.avgPrice,
        marketPrice,
        value,
        pnl,
      });
    }

    const equity = pf.cash + outHoldings.reduce((s, x) => s + x.value, 0);

    res.json({
      accountId: pf.accountId,
      baseCurrency: pf.baseCurrency,
      cash: pf.cash,
      equity,
      holdings: outHoldings,
      updatedAt: Date.now(),
    });
  } catch (e) {
    console.error(e);
    res.status(500).json({ error: 'portfolio_failed' });
  }
});

// Correlation matrix
app.get('/api/portfolio/correlation', async (req, res) => {
  try {
    const tf = req.query.tf || '1h';
    const limit = Number(req.query.limit || 200);
    let symbols = (req.query.symbols || '')
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);

    if (symbols.length === 0) {
      symbols = DEFAULT_PORTFOLIO.holdings.map((h) => h.symbol);
    }

    const seriesMap = {};
    for (const s of symbols) {
      const candles = await getCandlesLocal(fetch, s, tf, limit);
      seriesMap[s] = simpleReturnsFromCandles(candles);
    }
    const { keys, matrix } = corrMatrix(seriesMap);
    res.json({ symbols: keys, matrix, tf, limit });
  } catch (e) {
    console.error(e);
    res.status(500).json({ error: 'correlation_failed' });
  }
});

// Historical VaR
app.get('/api/portfolio/var', async (req, res) => {
  try {
    const tf = req.query.tf || '1h';
    const limit = Number(req.query.limit || 200);
    const cl = Number(req.query.cl || 0.99);

    const symbols = DEFAULT_PORTFOLIO.holdings.map((h) => h.symbol);
    const retsMap = {};
    const lastPx = {};
    for (const s of symbols) {
      const cs = await getCandlesLocal(fetch, s, tf, limit);
      retsMap[s] = simpleReturnsFromCandles(cs);
      lastPx[s] = lastClose(cs) ?? 0;
    }

    const values = DEFAULT_PORTFOLIO.holdings.map(
      (h) => h.qty * (lastPx[h.symbol] || h.avgPrice),
    );
    const total = values.reduce((a, b) => a + b, 0) || 1;
    const weights = DEFAULT_PORTFOLIO.holdings.map((_, i) => values[i] / total);

    const L = Math.min(...Object.values(retsMap).map((arr) => arr.length || 0));
    const portRets = [];
    for (let t = 0; t < L; t++) {
      let r = 0;
      for (let i = 0; i < symbols.length; i++) {
        const s = symbols[i];
        r += (weights[i] || 0) * (retsMap[s][t] || 0);
      }
      portRets.push(r);
    }

    const varPct = historicalVaR(portRets, cl);
    res.json({ tf, limit, cl, varPct });
  } catch (e) {
    console.error(e);
    res.status(500).json({ error: 'var_failed' });
  }
});

// ---- Health & 404 guard ----
app.get('/api/health', (_req, res) => res.json({ ok: true, ts: Date.now() }));
app.use('/api', (_req, res) => res.status(404).json({ error: 'Not found' }));

// ---- Start ----
app.listen(PORT, () => {
  console.log(`✅ Server http://localhost:${PORT}`);
  console.log(`CORS     : ${ORIGIN}`);
  console.log(`Binance  : ${USE_BINANCE ? 'ENABLED' : 'DISABLED'}`);
});
