import React, { useState } from 'react'

export default function AiAssistant({
  symbol, tf, onAnnotate,
}:{
  symbol:string; tf:string;
  onAnnotate?:(levels:{level:number; type:'support'|'resistance'}[])=>void;
}){
  const [prompt, setPrompt] = useState('What is the current trend and nearest support/resistance?')
  const [loading, setLoading] = useState(false)
  const [text, setText] = useState('')
  const [raw, setRaw] = useState<any>(null)

  const ask = async () => {
    setLoading(true); setText(''); setRaw(null)
    try{
      const res = await fetch('/api/ai/analyze', {
        method:'POST',
        headers:{'Content-Type':'application/json'},
        body: JSON.stringify({ symbol, tf, prompt })
      })
      if (res.ok){
        const j = await res.json()
        setText(j.text || '')
        setRaw(j.summary || null)
      } else {
        setText('Error from server.')
      }
    } catch(e:any){
      setText('Request failed: ' + String(e?.message||e))
    } finally {
      setLoading(false)
    }
  }

  return (
    <div>
      <div style={{display:'flex', gap:8, marginBottom:8}}>
        <input value={prompt} onChange={e=>setPrompt(e.target.value)}
               className="input" style={{flex:1}} />
        <button onClick={ask}
                style={{border:'1px solid rgba(212,175,55,.4)',borderRadius:8,background:'rgba(212,175,55,.1)',color:'#e7e7e7',padding:'8px 12px'}}>
          {loading ? 'Analyzing…' : 'Ask'}
        </button>
      </div>

      {!text && <div style={{opacity:.7, fontSize:12}}>Try: "Show support/resistance", "Trend & momentum", "One-sentence outlook".</div>}

      {text && (
        <div style={{whiteSpace:'pre-wrap', border:'1px solid rgba(255,255,255,.12)', padding:'10px', borderRadius:10, background:'rgba(255,255,255,.03)'}}>
          {text}
        </div>
      )}

      <div style={{display:'flex', gap:8, marginTop:8}}>
        <button
          onClick={()=> raw?.sr && onAnnotate && onAnnotate(raw.sr)}
          style={{border:'1px solid rgba(140,233,154,.5)',borderRadius:8,background:'rgba(140,233,154,.1)',color:'#e7e7e7',padding:'6px 10px'}}
        >
          Annotate chart
        </button>
        <button
          onClick={()=> onAnnotate && onAnnotate([])}
          style={{border:'1px solid rgba(255,99,132,.4)',borderRadius:8,background:'rgba(255,99,132,.1)',color:'#ff6b6b',padding:'6px 10px'}}
        >
          Clear
        </button>
      </div>

      {raw && (
        <div style={{marginTop:8, fontSize:12, opacity:.85}}>
          <strong>Context</strong>: last={raw?.last?.c?.toFixed?.(4)} · trend={raw?.trend} · momentum={raw?.momentum} ·
          RSI={Number(raw?.rsi||0).toFixed(1)} · MACD hist={Number(raw?.macd?.hist||0).toFixed(4)}
        </div>
      )}
    </div>
  )
}
