import fetch from 'node-fetch';
function mapSym(s){const b=s.toUpperCase().replace('/','');return b.endsWith('USD')?b.replace('USD','USDT'):b+'USDT';}
export async function binanceQuotes(symbols){const out=[];for(const s of symbols){const m=mapSym(s);try{const res=await fetch(`https://api.binance.com/api/v3/ticker/24hr?symbol=${m}`);if(!res.ok)continue;const j=await res.json();out.push({symbol:s,price:+j.lastPrice,change:+j.priceChange,changePct:+j.priceChangePercent,time:Date.now()});}catch{}}return out;}
const TF={'1m':'1m','5m':'5m','15m':'15m','1h':'1h','4h':'4h','1d':'1d'};
export async function binanceCandles(symbol,tf='1m',limit=240){const m=mapSym(symbol);const it=TF[tf]||'1m';const url=`https://api.binance.com/api/v3/klines?symbol=${m}&interval=${it}&limit=${Math.min(limit,1000)}`;const res=await fetch(url);if(!res.ok)throw new Error('binance_klines_failed');const arr=await res.json();return arr.map(k=>({t:k[0],o:+k[1],h:+k[2],l:+k[3],c:+k[4],v:+k[5]}));}
