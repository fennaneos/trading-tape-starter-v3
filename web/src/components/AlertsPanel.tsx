import React, { useEffect, useMemo, useState } from 'react';

const API = (import.meta as any).env?.VITE_API_BASE ?? 'http://localhost:4000';

type Sub = { symbol: string; tf: string };
type CheckOut = { symbol:string; tf:string; signal:'buy'|'sell'|'hold'|'none'; price:number; t:number; fast:number; slow:number };

export default function AlertsPanel() {
  const [subs, setSubs] = useState<Sub[]>([]);
  const [symbol, setSymbol] = useState('EURUSD');
  const [tf, setTf] = useState<'1m'|'5m'|'15m'|'1h'|'4h'|'1d'>('1m');
  const [latest, setLatest] = useState<Record<string, CheckOut>>({}); // key = symbol|tf
  const key = (s:string, t:string)=> `${s}|${t}`;

  // load subs
  useEffect(() => {
    (async () => {
      try {
        const r = await fetch(`${API}/api/alerts/subs`, { cache:'no-store' });
        if (r.ok) {
          const j = await r.json();
          setSubs(j.subs || []);
        }
      } catch {}
    })();
  }, []);

  // poll signals for each sub
  useEffect(() => {
    let alive = true;
    async function poll() {
      for (const s of subs) {
        try {
          const r = await fetch(`${API}/api/alerts/check?symbol=${encodeURIComponent(s.symbol)}&tf=${encodeURIComponent(s.tf)}`);
          if (r.ok) {
            const j: CheckOut = await r.json();
            if (!alive) return;
            setLatest(prev => ({ ...prev, [key(s.symbol, s.tf)]: j }));
          }
        } catch {}
      }
    }
    poll();
    const id = setInterval(poll, 15000); // 15s
    return () => { alive = false; clearInterval(id); };
  }, [subs]);

  const onAdd = async () => {
    const s = symbol.toUpperCase().replace(/\s+/g,'');
    if (!s) return;
    const r = await fetch(`${API}/api/alerts/subs`, {
      method:'POST',
      headers:{'Content-Type':'application/json'},
      body: JSON.stringify({ symbol: s, tf })
    });
    if (r.ok) {
      const j = await r.json();
      setSubs(j.subs || []);
    }
  };
  const onDel = async (s:Sub) => {
    const r = await fetch(`${API}/api/alerts/subs/${encodeURIComponent(s.symbol)}/${encodeURIComponent(s.tf)}`, { method:'DELETE' });
    if (r.ok) {
      const j = await r.json();
      setSubs(j.subs || []);
    }
  };

  return (
    <div style={{
      background:'rgba(255,255,255,0.03)',
      border:'1px solid rgba(212,175,55,0.25)',
      borderRadius:12,
      padding:12
    }}>
      <div style={{color:'#d4af37', fontWeight:700, marginBottom:8}}>AI Alerts</div>

      {/* Add form */}
      <div style={{display:'flex', gap:8, marginBottom:10}}>
        <input placeholder="Symbol (e.g. BTCUSD)" value={symbol}
               onChange={e=>setSymbol(e.target.value)}
               style={inp}/>
        <select value={tf} onChange={e=>setTf(e.target.value as any)} style={sel}>
          {['1m','5m','15m','1h','4h','1d'].map(t=> <option key={t} value={t}>{t}</option>)}
        </select>
        <button onClick={onAdd} style={btnGold}>Subscribe</button>
      </div>

      {/* List */}
      {!subs.length && <div style={{opacity:.7}}>No alert subscriptions yet.</div>}
      {subs.map(s => {
        const j = latest[key(s.symbol, s.tf)];
        const color =
          j?.signal === 'buy' ? '#22c55e' :
          j?.signal === 'sell' ? '#ef4444' : '#e5e7eb';

        return (
          <div key={key(s.symbol, s.tf)} style={{
            display:'flex', alignItems:'center', justifyContent:'space-between',
            padding:'8px 10px', border:'1px solid rgba(255,255,255,0.08)', borderRadius:10, marginBottom:8
          }}>
            <div style={{display:'flex', flexDirection:'column'}}>
              <div style={{display:'flex', gap:8, alignItems:'baseline'}}>
                <b style={{letterSpacing:.3}}>{s.symbol}</b>
                <span style={{opacity:.8,fontSize:12}}>{s.tf}</span>
              </div>
              <div style={{fontSize:12, color:color}}>
                {j ? `Signal: ${j.signal.toUpperCase()} @ ${j.price?.toFixed?.(5) ?? j.price}` : '…checking'}
              </div>
            </div>
            <div style={{display:'flex', gap:8}}>
              <button onClick={()=>onDel(s)} style={btnGhost}>Remove</button>
              <button onClick={async ()=>{
                const r=await fetch(`${API}/api/alerts/check?symbol=${encodeURIComponent(s.symbol)}&tf=${encodeURIComponent(s.tf)}`);
                if(r.ok){ const jj = await r.json(); setLatest(prev => ({...prev, [key(s.symbol, s.tf)]: jj})); }
              }} style={btnSecondary}>Check now</button>
            </div>
          </div>
        );
      })}
      <div style={{opacity:.65, fontSize:12, marginTop:6}}>
        Signals: simple EMA({12},{26}) crossovers for now. We’ll add RSI/MACD rules and notifications next.
      </div>
    </div>
  );
}

const btnGold: React.CSSProperties = {
  border:'1px solid rgba(212,175,55,.4)', borderRadius:10,
  background:'rgba(212,175,55,.12)', color:'#ffd700',
  padding:'8px 12px', cursor:'pointer'
};
const btnGhost: React.CSSProperties = {
  border:'1px solid rgba(255,255,255,.2)', borderRadius:10,
  background:'transparent', color:'#e7e7e7',
  padding:'8px 12px', cursor:'pointer'
};
const btnSecondary: React.CSSProperties = {
  border:'1px solid rgba(255,255,255,.2)', borderRadius:10,
  background:'rgba(255,255,255,.06)', color:'#e7e7e7',
  padding:'8px 12px', cursor:'pointer'
};
const inp: React.CSSProperties = {
  flex:1, borderRadius:8, border:'1px solid rgba(255,255,255,0.2)',
  background:'rgba(0,0,0,0.2)', color:'#e7e7e7', padding:'8px 10px'
};
const sel: React.CSSProperties = {
  borderRadius:8, border:'1px solid rgba(255,255,255,0.2)',
  background:'rgba(0,0,0,0.2)', color:'#e7e7e7', padding:'8px 10px'
};
