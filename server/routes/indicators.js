import express from 'express';
import { mockCandles } from '../providers/mock.js';
import { binanceCandles } from '../providers/binance.js';
import { sma, ema, macd, rsi, bollinger, atr } from '../engine/indicators.js';
const USE_BINANCE = process.env.USE_BINANCE === 'true';
const router = express.Router();
router.get('/', async (req,res)=>{
  const symbol=String(req.query.symbol||'BTCUSD');
  const tf=String(req.query.tf||'1m');
  const set=String(req.query.set||'ema12,ema26,macd').split(',').map(s=>s.trim()).filter(Boolean);
  const limit=Math.min(1000, Math.max(50, parseInt(String(req.query.limit||'300'),10)||300));
  let candles;
  try{
    if(USE_BINANCE && /BTCUSD|ETHUSD/i.test(symbol)) candles = await binanceCandles(symbol, tf, limit);
    else candles = mockCandles(symbol, tf, limit);
  }catch(e){ return res.status(500).json({error:'candles_failed', details:String(e)}) }
  const closes=candles.map(c=>c.c); const out={}
  for(const item of set){
    const m=item.toLowerCase()
    if(m.startsWith('sma')){ const p=parseInt(m.replace('sma',''),10)||20; out['sma'+p]=sma(closes,p) }
    else if(m.startsWith('ema')){ const p=parseInt(m.replace('ema',''),10)||20; out['ema'+p]=ema(closes,p) }
    else if(m==='macd'){ out.macd=macd(closes) }
    else if(m.startsWith('rsi')){ const p=parseInt(m.replace('rsi',''),10)||14; out['rsi'+p]=rsi(closes,p) }
    else if(m.startsWith('bbands')||m.startsWith('bb')){ const p=parseInt(m.replace(/bbands|bb/g,''),10)||20; out['bb'+p]=bollinger(closes,p,2) }
    else if(m.startsWith('atr')){ const p=parseInt(m.replace('atr',''),10)||14; out['atr'+p]=atr(candles,p) }
  }
  res.json({ candles, indicators: out })
});
export default router;
