import React, { useEffect, useMemo, useRef, useState } from 'react'



// -------- helpers (client-side indicators) ----------
function ema(values:number[], period:number){
  const k=2/(period+1); let p:number|undefined;
  return values.map((v,i)=>{ if(i===0||p===undefined){p=v;return v} p=(v-p)*k+p; return p })
}
function sma(values:number[], period:number){
  const out:number[]=[]; let sum=0;
  for(let i=0;i<values.length;i++){
    sum+=values[i]; if(i>=period) sum-=values[i-period];
    out.push(i>=period-1? sum/period : NaN)
  }
  return out
}
function rsi(values:number[], period=14){
  if(!values.length) return [];
  const g:number[]=[], l:number[]=[];
  for(let i=1;i<values.length;i++){ const d=values[i]-values[i-1]; g.push(Math.max(0,d)); l.push(Math.max(0,-d)) }
  const eg=ema(g,period), el=ema(l,period); const out=[50];
  for(let i=1;i<values.length;i++){ const rs=(el[i-1]||0)===0?100:(eg[i-1]||0)/(el[i-1]||1e-9); out.push(100-(100/(1+rs))) }
  return out
}
function macd(values:number[], fast=12, slow=26, signal=9){
  const ef=ema(values,fast), es=ema(values,slow);
  const m=ef.map((v,i)=>v-(es[i]??v));
  const sig=ema(m,signal); const hist=m.map((v,i)=>v-(sig[i]??0));
  return { macd:m, signal:sig, hist }
}
function bbands(values:number[], period=20, k=2){
  const m=sma(values,period);
  const mid:number[]=[], up:number[]=[], lo:number[]=[];
  for(let i=0;i<values.length;i++){
    const md=m[i];
    if(!Number.isFinite(md)){ mid.push(NaN); up.push(NaN); lo.push(NaN); continue; }
    let s2=0; for(let j=i-period+1;j<=i;j++){ const d=values[j]-md; s2+=d*d }
    const sd=Math.sqrt(s2/period); mid.push(md); up.push(md+k*sd); lo.push(md-k*sd);
  }
  return { mid, up, lo }
}

type Mode = 'candles' | 'line' | 'both';
type Signal = { t:number; price:number; signal:'buy'|'sell'|'hold' };


// --- Types (unique names to avoid collisions) ---
type Candle = { t:number; o:number; h:number; l:number; c:number; v:number };
type ChartMode = 'candles' | 'line' | 'both';
type StrategySignal = { t:number; price:number; signal:'buy'|'sell'|'hold' };



export interface MiniChartProProps {
  symbol: string;
  tf?: string;
  width?: number;
  height?: number;
  mode?: ChartMode;
  showVolume?: boolean;
  emaFast?: number;
  emaSlow?: number;
  rsiPane?: boolean;
  rsiPeriod?: number;
  macdPane?: boolean;
  showBB?: boolean;
  bbPeriod?: number;
  bbK?: number;
  crosshair?: boolean;
  annotations?: { level:number; type:'support'|'resistance' }[];
  signals?: StrategySignal[];
}

// --- Component ---
export default function MiniChartPro({
  symbol, tf = '1m', width = 760, height = 440, mode = 'both',
  showVolume = true, emaFast = 12, emaSlow = 26,
  rsiPane = false, rsiPeriod = 14,
  macdPane = false,
  showBB = false, bbPeriod = 20, bbK = 2,
  crosshair = true,
  annotations = [],
  signals = [],
}: MiniChartProProps) {

  const canvasRef = useRef<HTMLCanvasElement>(null)
  const [data, setData] = useState<Candle[]>([])
  const [hover, setHover] = useState<{i:number,x:number,y:number}|null>(null)

  useEffect(()=>{
    let alive = true
    const load = async ()=>{
      const res = await fetch(`/api/candles?symbol=${encodeURIComponent(symbol)}&tf=${tf}&limit=300`, {cache:'no-store'})
      if(res.ok){ const arr = await res.json(); if(alive) setData(arr) }
    }
    load(); const id = setInterval(load, 10_000)
    return ()=>{ alive=false; clearInterval(id) }
  }, [symbol, tf])

  const closes = useMemo(()=>data.map(d=>d.c),[data])
  const emaF = useMemo(()=> emaFast? ema(closes, emaFast):[], [closes, emaFast])
  const emaS = useMemo(()=> emaSlow? ema(closes, emaSlow):[], [closes, emaSlow])
  const rsiVals = useMemo(()=> rsiPane? rsi(closes, rsiPeriod):[], [closes, rsiPane, rsiPeriod])
  const macdVals = useMemo(()=> macdPane? macd(closes) : {macd:[], signal:[], hist:[]}, [closes, macdPane])
  const bb = useMemo(()=> showBB? bbands(closes, bbPeriod, bbK) : {mid:[], up:[], lo:[]}, [closes, showBB, bbPeriod, bbK])

  useEffect(()=>{
    const cvs = canvasRef.current; if(!cvs || !data.length) return
    const ctx = cvs.getContext('2d')!
    const dpr = window.devicePixelRatio || 1
    cvs.width=width*dpr; cvs.height=height*dpr; cvs.style.width=width+'px'; cvs.style.height=height+'px'; ctx.setTransform(dpr,0,0,dpr,0,0)

    // layout
    const padL=8,padR=8,padT=8,padB=12
    const haveAux = rsiPane || macdPane || showVolume
    const auxH = (rsiPane||macdPane) ? Math.round(height*0.30) : (showVolume? Math.round(height*0.20):0)
    const gapY = haveAux ? 6:0
    const priceTop=padT, priceH=height-padT-padB-auxH-gapY, priceBottom=priceTop+priceH
    const auxTop=priceBottom+gapY, W=width-padL-padR

    // bg
    ctx.fillStyle='#0b0f14'; ctx.fillRect(0,0,width,height)

    // price scale
    const highs=data.map(d=>d.h), lows=data.map(d=>d.l)
    const maxH=Math.max(...highs), minL=Math.min(...lows)
    const yPrice=(p:number)=> priceTop + (maxH-p)* (priceH/Math.max(1e-9, maxH-minL))
    const N=data.length, cw=Math.max(2, Math.floor(W/N)), x=(i:number)=> padL+i*cw+Math.max(0,(cw-4)/2), bw=Math.max(3,cw-2)

    // grid
    ctx.strokeStyle='rgba(255,255,255,0.06)'; ctx.lineWidth=1
    for(let i=0;i<=4;i++){ const yy=priceTop+(priceH/4)*i; ctx.beginPath(); ctx.moveTo(padL,yy); ctx.lineTo(width-padR,yy); ctx.stroke() }

    // aux pane(s)
    if(rsiPane){
      const yRSI=(v:number)=> auxTop + (100-v)/100 * auxH
      ctx.strokeStyle='rgba(255,255,255,0.08)'
      for(const lvl of [30,50,70]){ const y=yRSI(lvl); ctx.beginPath(); ctx.moveTo(padL,y); ctx.lineTo(width-padR,y); ctx.stroke() }
      ctx.strokeStyle='#74c0fc'; ctx.lineWidth=1.5; ctx.beginPath()
      for(let i=0;i<rsiVals.length;i++){ const xv=x(i)+bw/2, yv=yRSI(rsiVals[i]); if(i===0) ctx.moveTo(xv,yv); else ctx.lineTo(xv,yv) }
      ctx.stroke()
      ctx.fillStyle='#74c0fc'; ctx.font='12px system-ui'; const last=rsiVals[rsiVals.length-1]; if(Number.isFinite(last)) ctx.fillText(`RSI ${rsiPeriod}: ${last.toFixed(1)}`, padL+6, auxTop+14)
      ctx.strokeStyle='rgba(255,255,255,0.08)'; ctx.beginPath(); ctx.moveTo(padL, priceBottom+gapY/2); ctx.lineTo(width-padR, priceBottom+gapY/2); ctx.stroke()
    } else if (macdPane){
      const vals = macdVals
      const m = vals.macd.filter(Number.isFinite) as number[]
      const s = vals.signal.filter(Number.isFinite) as number[]
      const maxAbs = Math.max(1e-6, ...m.map(Math.abs), ...s.map(Math.abs))
      const yMACD=(v:number)=> auxTop + (1 - (v/(2*maxAbs) + 0.5)) * auxH
      ctx.strokeStyle='rgba(255,255,255,0.08)'; ctx.beginPath(); ctx.moveTo(padL, yMACD(0)); ctx.lineTo(width-padR, yMACD(0)); ctx.stroke()
      for(let i=0;i<N;i++){
        const h = vals.hist[i]; if (!Number.isFinite(h)) continue
        const up = h >= 0
        ctx.fillStyle=up? 'rgba(80,200,120,0.5)' : 'rgba(255,99,132,0.5)'
        const xv=x(i), y0=yMACD(0), y1=yMACD(h); const bh=Math.max(1, Math.abs(y1-y0))
        ctx.fillRect(xv, Math.min(y0,y1), bw, bh)
      }
      ctx.strokeStyle='#ffd43b'; ctx.lineWidth=1.4; ctx.beginPath()
      for(let i=0;i<N;i++){ const v=vals.macd[i]; if(!Number.isFinite(v)) continue; const xv=x(i)+bw/2, yv=yMACD(v); if(i===0) ctx.moveTo(xv,yv); else ctx.lineTo(xv,yv) } ctx.stroke()
      ctx.strokeStyle='#4dabf7'; ctx.lineWidth=1.2; ctx.beginPath()
      for(let i=0;i<N;i++){ const v=vals.signal[i]; if(!Number.isFinite(v)) continue; const xv=x(i)+bw/2, yv=yMACD(v); if(i===0) ctx.moveTo(xv,yv); else ctx.lineTo(xv,yv) } ctx.stroke()
      ctx.strokeStyle='rgba(255,255,255,0.08)'; ctx.beginPath(); ctx.moveTo(padL, priceBottom+gapY/2); ctx.lineTo(width-padR, priceBottom+gapY/2); ctx.stroke()
    } else if (showVolume){
      const vols=data.map(d=>d.v), vMax=Math.max(...vols)||1, yVol=(v:number)=> auxTop + (1-v/vMax)*auxH
      ctx.strokeStyle='rgba(255,255,255,0.05)'; ctx.beginPath(); ctx.moveTo(padL, auxTop+auxH*.5); ctx.lineTo(width-padR, auxTop+auxH*.5); ctx.stroke()
      for(let i=0;i<N;i++){ const d=data[i], xv=x(i); const up=d.c>=d.o; ctx.fillStyle= up? 'rgba(80,200,120,0.45)':'rgba(255,99,132,0.45)'; const bh=Math.max(1, auxH-(yVol(d.v)-auxTop)); ctx.fillRect(xv, auxTop+auxH-bh, bw, bh) }
      ctx.strokeStyle='rgba(255,255,255,0.08)'; ctx.beginPath(); ctx.moveTo(padL, priceBottom+gapY/2); ctx.lineTo(width-padR, priceBottom+gapY/2); ctx.stroke()
    }

    // main drawing
    const drawCandles=()=>{ for(let i=0;i<N;i++){ const d=data[i], xv=x(i), up=d.c>=d.o; ctx.strokeStyle= up?'rgba(80,200,120,0.9)':'rgba(255,99,132,0.9)'; ctx.beginPath(); ctx.moveTo(xv+bw/2, yPrice(d.h)); ctx.lineTo(xv+bw/2, yPrice(d.l)); ctx.stroke(); ctx.fillStyle= up?'rgba(80,200,120,0.9)':'rgba(255,99,132,0.9)'; const yO=yPrice(d.o), yC=yPrice(d.c), bh=Math.max(1, Math.abs(yO-yC)); ctx.fillRect(xv, Math.min(yO,yC), bw, bh)} }
    const drawLine=()=>{ ctx.strokeStyle='#d4af37'; ctx.lineWidth=1.5; ctx.beginPath(); for(let i=0;i<N;i++){ const d=data[i], xv=x(i)+bw/2, yv=yPrice(d.c); if(i===0) ctx.moveTo(xv,yv); else ctx.lineTo(xv,yv) } ctx.stroke() }

    if(mode==='candles') drawCandles(); else if(mode==='line') drawLine(); else { drawCandles(); drawLine() }

    // Bollinger bands
    if(showBB){
      ctx.strokeStyle='rgba(116,192,252,0.8)'; ctx.lineWidth=1
      const drawSeries=(series:number[])=>{ ctx.beginPath(); let first=true; for(let i=0;i<series.length;i++){ const v=series[i]; if(!Number.isFinite(v)) continue; const xv=x(i)+bw/2, yv=yPrice(v); if(first){ctx.moveTo(xv,yv); first=false}else ctx.lineTo(xv,yv) } ctx.stroke() }
      // @ts-ignore
      drawSeries((bb as any).up);
      // @ts-ignore
      drawSeries((bb as any).lo);
    }

    // EMAs
    const drawEMA=(series:number[], color:string)=>{ if(!series.length) return; ctx.strokeStyle=color; ctx.lineWidth=1.2; ctx.beginPath(); for(let i=0;i<series.length;i++){ const xv=x(i)+bw/2, yv=yPrice(series[i]); if(i===0) ctx.moveTo(xv,yv); else ctx.lineTo(xv,yv) } ctx.stroke() }
    if(emaFast) drawEMA(emaF, '#74c0fc'); if(emaSlow) drawEMA(emaS, '#ffa94d')

    // last price guide
    const last=data[data.length-1]; const yLast=yPrice(last.c); ctx.strokeStyle='rgba(212,175,55,0.6)'; ctx.setLineDash([6,6]); ctx.beginPath(); ctx.moveTo(padL,yLast); ctx.lineTo(width-padR,yLast); ctx.stroke(); ctx.setLineDash([]); ctx.fillStyle='#d4af37'; ctx.font='12px system-ui'; ctx.fillText(last.c.toFixed(4), width-padR-64, yLast-6)

    // legends
    ctx.fillStyle='#cfcfcf'; ctx.font='12px system-ui'; let lx=padL+6
    if(emaFast){ ctx.fillStyle='#74c0fc'; ctx.fillText(`EMA${emaFast}`, lx, priceTop+14); lx+=58 }
    if(emaSlow){ ctx.fillStyle='#ffa94d'; ctx.fillText(`EMA${emaSlow}`, lx, priceTop+14); lx+=64 }
    if(showBB){ ctx.fillStyle='#8ce99a'; ctx.fillText(`BB${bbPeriod}`, lx, priceTop+14) }

    // ---------- Strategy markers (buy/sell) ----------
    if (Array.isArray(signals) && signals.length){
      const times = data.map(d=>d.t)
      const findIndex = (t:number)=>{
        let lo=0, hi=times.length-1
        while (lo<hi){
          const mid=(lo+hi)>>1
          if (times[mid] < t) lo=mid+1; else hi=mid
        }
        return lo
      }
      for (const s of signals){
        if (s.signal === 'hold') continue
        const i = Math.max(0, Math.min(times.length-1, findIndex(s.t)))
        const xv = x(i)+bw/2
        const yv = yPrice(data[i].c)
        const up = s.signal==='buy'
        ctx.fillStyle = up ? 'rgba(80,200,120,0.95)' : 'rgba(255,99,132,0.95)'
        ctx.beginPath()
        if (up){
          ctx.moveTo(xv, yv+10); ctx.lineTo(xv-6, yv+22); ctx.lineTo(xv+6, yv+22)
        } else {
          ctx.moveTo(xv, yv-10); ctx.lineTo(xv-6, yv-22); ctx.lineTo(xv+6, yv-22)
        }
        ctx.closePath(); ctx.fill()
      }
    }

    // ---------- AI annotations (S/R lines) ----------
    if (Array.isArray(annotations) && annotations.length){
      for(const [idx, a] of annotations.entries()){
        if (!Number.isFinite(a?.level)) continue;
        const yA = yPrice(a.level)
        ctx.strokeStyle = a.type === 'support' ? 'rgba(80,200,120,0.7)' : 'rgba(255,99,132,0.7)'
        ctx.setLineDash([5,5])
        ctx.beginPath(); ctx.moveTo(padL, yA); ctx.lineTo(width-padR, yA); ctx.stroke()
        ctx.setLineDash([])
        const tag = (a.type==='support'?'S':'R') + (idx+1)
        const txt = `${tag} ${a.level.toFixed(4)}`
        const tw = ctx.measureText(txt).width + 10
        const bx = width - padR - tw
        const by = Math.max(priceTop+2, Math.min(priceBottom-18, yA-9))
        ctx.fillStyle='rgba(10,14,20,0.9)'; ctx.strokeStyle='rgba(255,255,255,0.25)'
        ctx.fillRect(bx, by, tw, 18); ctx.strokeRect(bx, by, tw, 18)
        ctx.fillStyle='#e7e7e7'; ctx.fillText(txt, bx+5, by+13)
      }
    }

    // Crosshair + tooltip
    if (crosshair && hover){
      const i = Math.max(0, Math.min(N-1, hover.i))
      const d = data[i]
      const xv = x(i)+bw/2
      ctx.strokeStyle='rgba(255,255,255,0.3)'; ctx.setLineDash([3,3])
      ctx.beginPath(); ctx.moveTo(xv, priceTop); ctx.lineTo(xv, priceBottom); ctx.stroke()
      ctx.beginPath(); ctx.moveTo(padL, hover.y); ctx.lineTo(width-padR, hover.y); ctx.stroke()
      ctx.setLineDash([])
      const tip = `O:${d.o.toFixed(4)} H:${d.h.toFixed(4)} L:${d.l.toFixed(4)} C:${d.c.toFixed(4)}`
      const w = ctx.measureText(tip).width + 12
      const boxX = Math.min(Math.max(padL, xv - w/2), width - padR - w)
      const boxY = priceTop + 6
      ctx.fillStyle='rgba(10,14,20,0.9)'; ctx.strokeStyle='rgba(212,175,55,0.5)'
      ctx.fillRect(boxX, boxY, w, 18); ctx.strokeRect(boxX, boxY, w, 18)
      ctx.fillStyle='#e7e7e7'; ctx.fillText(tip, boxX+6, boxY+13)
    }

    const onMove = (ev:MouseEvent)=>{
      const rect = cvs.getBoundingClientRect()
      const mx = ev.clientX - rect.left
      const my = ev.clientY - rect.top
      const i = Math.round((mx - padL) / Math.max(1, (W/Math.max(1,N))))
      setHover({i, x: mx, y: my})
    }
    const onLeave = ()=> setHover(null)
    cvs.addEventListener('mousemove', onMove)
    cvs.addEventListener('mouseleave', onLeave)
    return ()=>{ cvs.removeEventListener('mousemove', onMove); cvs.removeEventListener('mouseleave', onLeave) }
  }, [data, width, height, mode, showVolume, rsiPane, rsiPeriod, macdPane, showBB, bbPeriod, bbK, emaF, emaS, rsiVals, macdVals, bb, hover, annotations, signals, crosshair])

  return (
    <div style={{border:'1px solid rgba(212,175,55,0.25)', borderRadius:12, overflow:'hidden', background:'rgba(255,255,255,0.02)'}}>
      <div style={{padding:'8px 10px', fontWeight:700, color:'#d4af37', borderBottom:'1px solid rgba(212,175,55,0.2)', background:'rgba(10,14,20,0.5)'}}>
        {symbol} · {tf} · {mode}
        {rsiPane? ' + RSI' : macdPane? ' + MACD' : (showVolume? ' + vol' : '')}
        {showBB? ' + BB' : ''}
      </div>
      <div style={{padding:10}}>
        <canvas ref={canvasRef} width={width} height={height} />
      </div>
    </div>
  )
}
