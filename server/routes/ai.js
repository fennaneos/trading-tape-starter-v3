import express from 'express';
import fetch from 'node-fetch';
import { mockCandles } from '../providers/mock.js';
import { binanceCandles } from '../providers/binance.js';
import { ema, rsi, bollinger, macd } from '../engine/indicators.js';

const USE_BINANCE = process.env.USE_BINANCE === 'true';
const OPENAI_API_KEY = process.env.OPENAI_API_KEY || '';

const router = express.Router();

function summarize(candles) {
  if (!candles?.length) return {trend:'flat', momentum:'neutral', sr:[], last:null};
  const closes = candles.map(c=>c.c);
  const last = candles[candles.length-1];
  // Simple slope via linear regression on last 50 closes
  const n = Math.min(50, closes.length);
  const xs = Array.from({length:n}, (_,i)=>i);
  const ys = closes.slice(-n);
  const xbar = xs.reduce((a,b)=>a+b,0)/n;
  const ybar = ys.reduce((a,b)=>a+b,0)/n;
  let num=0, den=0;
  for (let i=0;i<n;i++){ num += (xs[i]-xbar)*(ys[i]-ybar); den += (xs[i]-xbar)**2 }
  const slope = den ? (num/den) : 0;
  const ema12 = ema(closes,12), ema26 = ema(closes,26);
  const rsi14 = rsi(closes,14);
  const bb20 = bollinger(closes,20,2);
  const macdObj = macd(closes,12,26,9);
  const trend =
    slope > 0.02* (ybar||1) ? 'strong up' :
    slope > 0 ? 'up' :
    slope < -0.02* (ybar||1) ? 'strong down' :
    slope < 0 ? 'down' : 'flat';
  const momentum = (rsi14[rsi14.length-1]||50) > 60 ? 'bullish' : (rsi14[rsi14.length-1]||50) < 40 ? 'bearish' : 'neutral';
  // crude SR using recent local extrema
  const sr = [];
  const L = Math.min(200, closes.length-2);
  for (let i=candles.length-L; i<candles.length-1; i++){
    if (i<=0) continue;
    const a=candles[i-1], b=candles[i], c=candles[i+1];
    if (b.h > a.h && b.h > c.h) sr.push({type:'resistance', level:+b.h.toFixed(5)});
    if (b.l < a.l && b.l < c.l) sr.push({type:'support', level:+b.l.toFixed(5)});
  }
  // take top 3 near last price
  sr.sort((p,q)=> Math.abs(p.level-last.c)-Math.abs(q.level-last.c));
  const dedup=[]; for (const x of sr){ if (!dedup.some(y=>Math.abs(y.level-x.level)<(last.c*0.002))) dedup.push(x); if (dedup.length>=6) break; }
  return {
    last,
    trend,
    momentum,
    ema: {fast: ema12[ema12.length-1], slow: ema26[ema26.length-1]},
    rsi: rsi14[rsi14.length-1],
    bb: {upper: bb20.upper?.[bb20.upper?.length-1], lower: bb20.lower?.[bb20.lower?.length-1]},
    macd: {macd: macdObj.macd?.[macdObj.macd?.length-1], signal: macdObj.signal?.[macdObj.signal?.length-1], hist: macdObj.hist?.[macdObj.hist?.length-1]},
    sr: dedup
  };
}

router.post('/analyze', async (req, res) => {
  try{
    const { symbol='BTCUSD', tf='1m', prompt='' } = req.body || {};
    let candles;
    try {
      if (USE_BINANCE && /BTCUSD|ETHUSD/i.test(symbol)) {
        candles = await binanceCandles(symbol, tf, 240);
      } else {
        candles = mockCandles(symbol, tf, 240);
      }
    } catch(e){ candles = mockCandles(symbol, tf, 240) }

    const summary = summarize(candles);

    // If OPENAI key, enrich with LLM answer
    if (OPENAI_API_KEY) {
      const sys = `You are an expert trading assistant. Use the given numeric context to answer succinctly for intraday decisions. Avoid hallucinations.`;
      const ctx = {
        symbol, tf,
        last: summary.last,
        trend: summary.trend,
        momentum: summary.momentum,
        ema: summary.ema,
        rsi: summary.rsi,
        bb: summary.bb,
        macd: summary.macd,
        sr: summary.sr
      };
      const userMsg = prompt && String(prompt).trim().length ? prompt : `What is the current trend and nearby support/resistance?`;
      const body = {
        model: 'gpt-4o-mini',
        messages: [
          { role: 'system', content: sys },
          { role: 'user', content: `Context:\n${JSON.stringify(ctx)}\n\nQuestion:\n${userMsg}` }
        ],
        temperature: 0.3
      };
      try{
        const r = await fetch('https://api.openai.com/v1/chat/completions', {
          method: 'POST',
          headers: { 'Authorization': `Bearer ${OPENAI_API_KEY}`, 'Content-Type':'application/json' },
          body: JSON.stringify(body)
        });
        if (r.ok) {
          const j = await r.json();
          const text = j?.choices?.[0]?.message?.content || '';
          return res.json({ ok:true, symbol, tf, text, summary });
        }
      }catch(err){
        // fallthrough
      }
    }

    // Fallback rule-based response (no OpenAI)
    const s = summary;
    const dir = s.trend.replace('strong ','') || 'flat';
    const emaBias = (s.ema.fast||0) > (s.ema.slow||0) ? 'above' : 'below';
    const srLines = s.sr.map(x=>`- ${x.type.titleCase?.()||x.type}: ${x.level}`).join('\n') || '- (no clear levels)';
    const txt = [
      `**${symbol} (${tf}) — quick take:**`,
      `Trend: **${s.trend}**, momentum **${s.momentum}**. Price is **${emaBias}** EMA(26).`,
      `RSI ~ ${Number(s.rsi||0).toFixed(1)}; MACD hist ~ ${Number(s.macd?.hist||0).toFixed(4)}.`,
      `Nearby levels:`,
      s.sr.slice(0,6).map(x=>`• ${x.type === 'support' ? '🟢' : '🔴'} ${x.level}`).join('  '),
      ``
    ].join('\n');
    return res.json({ ok:true, symbol, tf, text: txt, summary });
  }catch(e){
    return res.status(500).json({ ok:false, error:'ai_analyze_failed', details: String(e) })
  }
});

export default router;
