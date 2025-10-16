import React, { useMemo, useState } from 'react';

/**
 * Forward pricing:
 * - Continuous dividend yield q:     F = S * exp((r - q)*T)
 * - Discrete dividends D_i < T:      F = (S - PV(divs)) * exp(r*T)
 */
export default function ForwardPricer(){
  const [S, setS]   = useState(100);
  const [r, setR]   = useState(0.02);
  const [T, setT]   = useState(1);
  const [q, setQ]   = useState(0.00);
  const [mode, setMode] = useState<'continuous'|'discrete'>('continuous');

  // for discrete: CSV like "0.5@0.25, 0.5@0.75" meaning 0.5 paid at 0.25yr and 0.5 at 0.75yr
  const [divs, setDivs] = useState('0.5@0.25, 0.5@0.75');

  const out = useMemo(()=>{
    if (S<=0||T<=0) return null;

    if (mode==='continuous') {
      const F = S * Math.exp((r - q)*T);
      return { F, detail: `F = S * e^{(r - q)T}` };
    } else {
      const items = parseDivs(divs).filter(d => d.t < T && d.t >= 0);
      const pv = items.reduce((acc,d) => acc + d.amount*Math.exp(-r*d.t), 0);
      const F = (S - pv) * Math.exp(r*T);
      return { F, detail: `F = (S - PV[divs]) * e^{rT} , PV=${pv.toFixed(6)}` };
    }
  }, [S,r,T,q,mode,divs]);

  return (
    <div>
      <h3 style={title}>Forward Pricer</h3>
      <p style={sub}>Choose continuous yield (<code>q</code>) or discrete dividends.</p>

      <div style={grid}>
        <L>Spot S</L><I type="number" step="0.01" value={S} onChange={e=>setS(Number(e.target.value)||0)}/>
        <L>Rate r</L><I type="number" step="0.0001" value={r} onChange={e=>setR(Number(e.target.value)||0)}/>
        <L>Maturity T (yrs)</L><I type="number" step="0.01" value={T} onChange={e=>setT(Number(e.target.value)||0)}/>
        <L>Mode</L>
        <select value={mode} onChange={e=>setMode(e.target.value as any)} style={sel}>
          <option value="continuous">Continuous yield (q)</option>
          <option value="discrete">Discrete dividends</option>
        </select>

        {mode==='continuous' ? (
          <>
            <L>Dividend yield q</L><I type="number" step="0.0001" value={q} onChange={e=>setQ(Number(e.target.value)||0)}/>
          </>
        ) : (
          <>
            <L>Dividends (CSV)</L>
            <textarea value={divs} onChange={e=>setDivs(e.target.value)} rows={3} style={ta}
              placeholder='Format: amount@time, amount@time  e.g. 1.2@0.4, 0.8@0.9' />
          </>
        )}
      </div>

      {!out ? <div style={{opacity:.8,marginTop:10}}>Enter valid inputs.</div> : (
        <div style={box}>
          <div>Forward <b>F = {fmt(out.F)}</b></div>
          <div style={{opacity:.85, fontSize:12, marginTop:4}}>{out.detail}</div>
      </div>
      )}
    </div>
  );
}

function parseDivs(csv:string){ // returns [{amount,t}]
  return csv.split(',')
    .map(s => s.trim())
    .filter(Boolean)
    .map(tok => {
      const [a,b] = tok.split('@').map(x=>x.trim());
      return { amount: Number(a), t: Number(b) };
    })
    .filter(x => Number.isFinite(x.amount) && Number.isFinite(x.t));
}

const title={margin:'6px 0 2px', color:'#ffd700'} as React.CSSProperties;
const sub={opacity:.75, marginBottom:10} as React.CSSProperties;
const grid={display:'grid', gridTemplateColumns:'180px 1fr', gap:8, maxWidth:700} as React.CSSProperties;
const L = (p:any)=><div style={{alignSelf:'center', opacity:.9}} {...p}/>;
const I = (p:any)=><input {...p} style={inp}/>;
const sel: React.CSSProperties = { borderRadius:8, border:'1px solid rgba(255,255,255,.2)', background:'rgba(0,0,0,.2)', color:'#e7e7e7', padding:'6px 8px' };
const ta: React.CSSProperties = { ...sel, width:'100%', resize:'vertical' };
const box={marginTop:10, padding:10, border:'1px solid rgba(255,255,255,.15)', borderRadius:10} as React.CSSProperties;
const inp: React.CSSProperties = {
  borderRadius:8, border:'1px solid rgba(255,255,255,.2)',
  background:'rgba(0,0,0,.2)', color:'#e7e7e7', padding:'6px 8px'
};
const fmt=(x:number)=>Number(x).toFixed(6);
