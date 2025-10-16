import express from 'express';
import { mockCandles } from '../providers/mock.js';
import { binanceCandles } from '../providers/binance.js';
const USE_BINANCE = process.env.USE_BINANCE === 'true';
const router = express.Router();
router.get('/', async (req,res)=>{
  const symbol=String(req.query.symbol||'BTCUSD');
  const tf=String(req.query.tf||'1m');
  const limit=Math.min(1000, Math.max(10, parseInt(String(req.query.limit||'240'),10)||240));
  try{
    if(USE_BINANCE && /BTCUSD|ETHUSD/i.test(symbol)) res.json(await binanceCandles(symbol, tf, limit));
    else res.json(mockCandles(symbol, tf, limit));
  }catch(e){ res.status(500).json({error:'candles_failed', details:String(e)})}
});
export default router;
