import express from 'express';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const DATA = path.resolve(__dirname, '..', 'data', 'store.json');
function readStore(){ try{ return JSON.parse(fs.readFileSync(DATA,'utf8')) }catch{ return {watchlist:[{symbol:'EURUSD',name:'EUR/USD'},{symbol:'USDJPY',name:'USD/JPY'},{symbol:'XAUUSD',name:'Gold'},{symbol:'UKOIL',name:'Brent'},{symbol:'SPX',name:'S&P 500'},{symbol:'NDX',name:'Nasdaq 100'},{symbol:'BTCUSD',name:'BTC/USD'},{symbol:'ETHUSD',name:'ETH/USD'}]} } }
function writeStore(o){ try{ fs.writeFileSync(DATA, JSON.stringify(o,null,2), 'utf8') }catch{} }
const router=express.Router();
router.get('/watchlist', (_req,res)=> res.json(readStore().watchlist||[]) );
router.post('/watchlist', (req,res)=>{ const {symbol,name}=req.body||{}; if(!symbol) return res.status(400).json({error:'missing_symbol'}); const s=readStore(); const exists=(s.watchlist||[]).some(x=>String(x.symbol).toUpperCase()===String(symbol).toUpperCase()); if(!exists){ s.watchlist=s.watchlist||[]; s.watchlist.push({symbol, name:name||symbol}); writeStore(s) } res.json({ok:true, watchlist:s.watchlist}) });
router.delete('/watchlist/:symbol', (req,res)=>{ const sym=String(req.params.symbol||'').toUpperCase(); const s=readStore(); s.watchlist=(s.watchlist||[]).filter(x=>String(x.symbol).toUpperCase()!==sym); writeStore(s); res.json({ok:true, watchlist:s.watchlist}) });
export default router;
