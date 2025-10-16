import express from 'express';
import { mockQuotes } from '../providers/mock.js';
import { binanceQuotes } from '../providers/binance.js';
const USE_BINANCE = process.env.USE_BINANCE === 'true';
const router = express.Router();
router.get('/', async (req,res)=>{
  const raw=String(req.query.symbols||''); const symbols=raw.split(',').map(s=>s.trim()).filter(Boolean);
  if(!symbols.length) return res.json([]);
  const mock = mockQuotes(symbols); let bin=[];
  if(USE_BINANCE){ const crypto=symbols.filter(s=>/BTC|ETH|SOL|USDT|USDC|ADA|XRP/i.test(s)); try{bin=await binanceQuotes(crypto)}catch{} }
  const by=new Map(mock.map(q=>[q.symbol,q])); for(const q of bin) by.set(q.symbol,q);
  res.json(symbols.map(s=>by.get(s)).filter(Boolean));
});
export default router;
