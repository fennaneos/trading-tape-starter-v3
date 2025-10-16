import React, { useMemo, useState } from 'react';

/**
 * Risk-based position sizing:
 * - inputs: account, risk%, entry, stop, (optional) contract multiplier
 * - outputs: size (units/contracts), $ risk, R-multiple targets
 */
export default function PositionSizer(){
  const [account, setAccount] = useState(10000);
  const [riskPct, setRiskPct] = useState(1);
  const [entry, setEntry] = useState(100);
  const [stop, setStop] = useState(95);
  const [mult, setMult] = useState(1); // futures/CFD multiplier if any

  const out = useMemo(()=>{
    const risk$ = account * (riskPct/100);
    const perUnitRisk = Math.abs(entry - stop) * mult;
    const qty = perUnitRisk > 0 ? Math.floor(risk$ / perUnitRisk) : 0;
    const rTargets = [1,2,3,4].map(R => entry + Math.sign(entry-stop) * R * Math.abs(entry-stop));
    return { risk$, perUnitRisk, qty, rTargets };
  }, [account, riskPct, entry, stop, mult]);

  return (
    <div>
      <h3 style={h3}>Position Sizer</h3>
      <p style={help}>Risk a fixed % of capital to compute position size and R-multiple targets.</p>
      <div style={grid}>
        <L>Account ($)</L><I type="number" value={account} onChange={e=>setAccount(Number(e.target.value)||0)} />
        <L>Risk %</L>     <I type="number" value={riskPct} onChange={e=>setRiskPct(Number(e.target.value)||0)} />
        <L>Entry</L>      <I type="number" value={entry} onChange={e=>setEntry(Number(e.target.value)||0)} />
        <L>Stop</L>       <I type="number" value={stop} onChange={e=>setStop(Number(e.target.value)||0)} />
        <L>Multiplier</L> <I type="number" value={mult} onChange={e=>setMult(Number(e.target.value)||1)} />
      </div>

      <div style={box}>
        <div>Risk $: <b>${out.risk$.toFixed(2)}</b></div>
        <div>Risk per unit: <b>${out.perUnitRisk.toFixed(4)}</b></div>
        <div>Size: <b>{out.qty}</b> {out.qty ? 'units/contracts' : ''}</div>
      </div>

      <h4 style={h4}>Targets (R-multiples)</h4>
      <div style={{display:'flex',gap:8,flexWrap:'wrap'}}>
        {out.rTargets.map((p,i)=>(
          <div key={i} style={pill}>R{i+1}: <b style={{marginLeft:6}}>{fmt(p)}</b></div>
        ))}
      </div>
    </div>
  );
}

const h3={margin:'6px 0 2px', color:'#ffd700'} as React.CSSProperties;
const h4={margin:'12px 0 6px', color:'#e7e7e7'} as React.CSSProperties;
const help={opacity:.75, marginBottom:10} as React.CSSProperties;
const grid={display:'grid', gridTemplateColumns:'140px 1fr', gap:8, maxWidth:520} as React.CSSProperties;
const L = (p:any)=><div style={{alignSelf:'center', opacity:.9}} {...p}/>;
const I = (p:any)=><input {...p} style={inp}/>;
const box={marginTop:10, padding:10, border:'1px solid rgba(255,255,255,.15)', borderRadius:10} as React.CSSProperties;
const pill={border:'1px solid rgba(212,175,55,.35)', borderRadius:10, padding:'6px 10px', background:'rgba(212,175,55,.08)'} as React.CSSProperties;
const inp: React.CSSProperties = {
  borderRadius:8, border:'1px solid rgba(255,255,255,.2)',
  background:'rgba(0,0,0,.2)', color:'#e7e7e7', padding:'6px 8px'
};
const fmt=(x:number)=>Number(x).toFixed(4);
