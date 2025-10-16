// server/routes/strategy.js
import express from 'express';
import { mockCandles } from '../providers/mock.js';
import { binanceCandles } from '../providers/binance.js';
import { ema, rsi, macd } from '../engine/indicators.js';

const USE_BINANCE = process.env.USE_BINANCE === 'true';
const router = express.Router();

// ---- helpers ---------------------------------------------------
function getCandles(symbol, tf, limit=500) {
  if (USE_BINANCE && /^(BTCUSD|ETHUSD)$/i.test(symbol)) {
    return binanceCandles(symbol, tf, Math.min(limit, 1000));
  }
  return Promise.resolve(mockCandles(symbol, tf, Math.min(limit, 1000)));
}

function buildSignals(candles) {
  const closes = candles.map(c => c.c);
  const rsi14 = rsi(closes, 14);
  const { macd: M, signal: S, hist: H } = macd(closes, 12, 26, 9);
  const ema12 = ema(closes, 12);
  const ema26 = ema(closes, 26);

  // Our house rules (simple & explainable):
  // 1) Bias: EMA12 > EMA26 (bull), EMA12 < EMA26 (bear)
  // 2) Trigger: MACD histogram crosses 0 in the direction of the bias
  // 3) Filter: avoid RSI > 70 for longs and RSI < 30 for shorts
  // Exit (for backtest): opposite signal or stop/TP (simple opposite for now)

  const out = [];
  for (let i = 1; i < candles.length; i++) {
    const b = candles[i-1], c = candles[i];
    const biasUp = ema12[i] > ema26[i];
    const biasDn = ema12[i] < ema26[i];
    const crossUp = H[i-1] <= 0 && H[i] > 0;
    const crossDn = H[i-1] >= 0 && H[i] < 0;
    const rsiOkLong = (rsi14[i] || 50) <= 70;
    const rsiOkShort = (rsi14[i] || 50) >= 30;

    let signal = 'hold';
    if (biasUp && crossUp && rsiOkLong) signal = 'buy';
    if (biasDn && crossDn && rsiOkShort) signal = 'sell';

    out.push({ t: c.t, price: c.c, signal });
  }
  return out;
}

function backtest(candles, feeBps=1.5) {
  // very simple 1x, long/short flip model with opposite-signal exit
  // fee applied on entry + exit
  const fees = feeBps / 10000;
  const sigs = buildSignals(candles);
  let pos = 0;      // +1 long, -1 short, 0 flat
  let entry = 0;
  let equity = 1.0;
  let peak = 1.0;
  let maxDD = 0.0;
  let wins=0, trades=0;
  const curve = [{ t: candles[0].t, eq: equity }];

  for (let i = 0; i < sigs.length; i++) {
    const { t, price, signal } = sigs[i];

    if (pos === 0) {
      if (signal === 'buy') {
        pos = 1; entry = price * (1 + fees);
        trades++;
      } else if (signal === 'sell') {
        pos = -1; entry = price * (1 - fees);
        trades++;
      }
    } else if (pos === 1) {
      if (signal === 'sell') {
        const exit = price * (1 - fees);
        const pnl = (exit - entry) / entry;
        equity *= (1 + pnl);
        if (pnl > 0) wins++;
        pos = -1; entry = price * (1 - fees);
        trades++;
      }
    } else if (pos === -1) {
      if (signal === 'buy') {
        const exit = price * (1 + fees);
        const pnl = (entry - exit) / entry;
        equity *= (1 + pnl);
        if (pnl > 0) wins++;
        pos = 1; entry = price * (1 + fees);
        trades++;
      }
    }
    peak = Math.max(peak, equity);
    maxDD = Math.max(maxDD, (peak - equity) / peak);
    curve.push({ t, eq: equity });
  }

  // Close any open position at last price (mark-to-market)
  if (pos !== 0) {
    const last = sigs[sigs.length-1];
    const price = last?.price ?? candles[candles.length-1].c;
    if (pos === 1) {
      const exit = price * (1 - fees);
      const pnl = (exit - entry) / entry;
      equity *= (1 + pnl);
      if (pnl > 0) wins++;
    } else {
      const exit = price * (1 + fees);
      const pnl = (entry - exit) / entry;
      equity *= (1 + pnl);
      if (pnl > 0) wins++;
    }
    peak = Math.max(peak, equity);
    maxDD = Math.max(maxDD, (peak - equity) / peak);
  }

  return {
    trades,
    winrate: trades ? +(wins*100/trades).toFixed(2) : 0,
    equityEnd: +equity.toFixed(4),
    maxDD: +(maxDD*100).toFixed(2),
    curve,
    signals: sigs,
  };
}

// ---- routes ----------------------------------------------------
router.get('/signal', async (req, res) => {
  try {
    const { symbol='BTCUSD', tf='1m', limit='500' } = req.query;
    const candles = await getCandles(String(symbol), String(tf), Number(limit)||500);
    const signals = buildSignals(candles);
    res.json({ ok:true, symbol, tf, signals });
  } catch (e) {
    res.status(500).json({ ok:false, error:'strategy_signal_failed', details:String(e) });
  }
});

router.post('/backtest', async (req, res) => {
  try {
    const { symbol='BTCUSD', tf='1m', limit=1000, feeBps=1.5 } = req.body || {};
    const candles = await getCandles(String(symbol), String(tf), Number(limit)||1000);
    const report = backtest(candles, Number(feeBps)||0);
    res.json({ ok:true, symbol, tf, ...report });
  } catch (e) {
    res.status(500).json({ ok:false, error:'strategy_backtest_failed', details:String(e) });
  }
});

export default router;
