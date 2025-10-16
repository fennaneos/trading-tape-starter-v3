import React, { useMemo, useState } from 'react';

// Standard normal pdf/cdf
const phi = (x:number)=> Math.exp(-0.5*x*x)/Math.sqrt(2*Math.PI);
const cnd = (x:number)=>{
  // Abramowitz-Stegun approximation
  const k = 1 / (1 + 0.2316419*Math.abs(x));
  const a1=0.319381530,a2=-0.356563782,a3=1.781477937,a4=-1.821255978,a5=1.330274429;
  const m = 1 - phi(x)*(a1*k + a2*k**2 + a3*k**3 + a4*k**4 + a5*k**5);
  return x>=0 ? m : 1-m;
};

export default function OptionGreeks(){
  const [S, setS]     = useState(100);
  const [K, setK]     = useState(100);
  const [T, setT]     = useState(1);      // years
  const [r, setR]     = useState(0.02);   // risk-free
  const [q, setQ]     = useState(0.00);   // dividend yield
  const [vol, setVol] = useState(0.20);   // sigma

  const out = useMemo(()=>{
    if (S<=0||K<=0||T<=0||vol<=0) return null;
    const sqrtT = Math.sqrt(T);
    const d1 = (Math.log(S/K) + (r - q + 0.5*vol*vol)*T) / (vol*sqrtT);
    const d2 = d1 - vol*sqrtT;

    const Nd1 = cnd(d1), Nd2 = cnd(d2);
    const Nmd1 = cnd(-d1), Nmd2 = cnd(-d2);

    const discR = Math.exp(-r*T);
    const discQ = Math.exp(-q*T);

    const call = S*discQ*Nd1 - K*discR*Nd2;
    const put  = K*discR*Nmd2 - S*discQ*Nmd1;

    const deltaC = discQ*Nd1;
    const deltaP = discQ*(Nd1-1);
    const gamma  = discQ*phi(d1)/(S*vol*sqrtT);
    const vega   = S*discQ*phi(d1)*sqrtT;              // per 1.00 vol (multiply by .01 for 1 vol point)
    const thetaC = -(S*discQ*phi(d1)*vol)/(2*sqrtT) - r*K*discR*Nd2 + q*S*discQ*Nd1;
    const thetaP = -(S*discQ*phi(d1)*vol)/(2*sqrtT) + r*K*discR*Nmd2 - q*S*discQ*Nmd1;
    const rhoC   =  K*T*discR*Nd2;
    const rhoP   = -K*T*discR*Nmd2;

    return { call, put, deltaC, deltaP, gamma, vega, thetaC, thetaP, rhoC, rhoP };
  }, [S,K,T,r,q,vol]);

  return (
    <div>
      <h3 style={title}>Black-Scholes Pricer & Greeks</h3>
      <p style={sub}>Supports continuous dividend yield <code>q</code>.</p>

      <div style={grid}>
        <L>Spot S</L><I type="number" step="0.01" value={S} onChange={e=>setS(Number(e.target.value)||0)}/>
        <L>Strike K</L><I type="number" step="0.01" value={K} onChange={e=>setK(Number(e.target.value)||0)}/>
        <L>Maturity T (yrs)</L><I type="number" step="0.01" value={T} onChange={e=>setT(Number(e.target.value)||0)}/>
        <L>Rate r</L><I type="number" step="0.0001" value={r} onChange={e=>setR(Number(e.target.value)||0)}/>
        <L>Div Yield q</L><I type="number" step="0.0001" value={q} onChange={e=>setQ(Number(e.target.value)||0)}/>
        <L>Vol σ</L><I type="number" step="0.0001" value={vol} onChange={e=>setVol(Number(e.target.value)||0)}/>
      </div>

      {!out ? <div style={{opacity:.8,marginTop:10}}>Enter positive inputs.</div> : (
        <div style={cards}>
          <div style={card}>
            <h4 style={h4}>Prices</h4>
            <Row k="Call" v={out.call}/>
            <Row k="Put"  v={out.put}/>
          </div>
          <div style={card}>
            <h4 style={h4}>Greeks</h4>
            <Row k="Delta (C)" v={out.deltaC}/>
            <Row k="Delta (P)" v={out.deltaP}/>
            <Row k="Gamma" v={out.gamma}/>
            <Row k="Vega (per 1.00 σ)" v={out.vega}/>
            <Row k="Theta (C)" v={out.thetaC}/>
            <Row k="Theta (P)" v={out.thetaP}/>
            <Row k="Rho (C)" v={out.rhoC}/>
            <Row k="Rho (P)" v={out.rhoP}/>
          </div>
        </div>
      )}
    </div>
  );
}

const Row = ({k,v}:{k:string; v:number}) => (
  <div style={{display:'flex',justifyContent:'space-between',margin:'4px 0'}}>
    <span>{k}</span><b>{fmt(v)}</b>
  </div>
);

const title={margin:'6px 0 2px', color:'#ffd700'} as React.CSSProperties;
const sub={opacity:.75, marginBottom:10} as React.CSSProperties;
const grid={display:'grid', gridTemplateColumns:'160px 1fr', gap:8, maxWidth:600} as React.CSSProperties;
const cards={display:'grid', gridTemplateColumns:'1fr 1fr', gap:12, marginTop:12} as React.CSSProperties;
const card={border:'1px solid rgba(255,255,255,.15)', borderRadius:10, padding:10} as React.CSSProperties;
const h4={margin:'0 0 6px'} as React.CSSProperties;
const L = (p:any)=><div style={{alignSelf:'center', opacity:.9}} {...p}/>;
const I = (p:any)=><input {...p} style={inp}/>;
const inp: React.CSSProperties = {
  borderRadius:8, border:'1px solid rgba(255,255,255,.2)',
  background:'rgba(0,0,0,.2)', color:'#e7e7e7', padding:'6px 8px'
};
const fmt=(x:number)=>Number(x).toFixed(6);
