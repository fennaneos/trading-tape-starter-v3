// web/src/App.tsx
import React, { useEffect, useState } from 'react';
import { BrowserRouter, Routes, Route, Link, Navigate } from 'react-router-dom';

import MiniChartPro from './components/MiniChartPro';
import AiAssistant from './components/AiAssistant';
import Portfolio from './pages/Portfolio';

import ProGate from './components/ProGate';
import ProUpgradePanel from './components/ProUpgradePanel';

// Configure API base (create web/.env.local with VITE_API_BASE=http://localhost:4000 if needed)
const API_BASE = (import.meta as any).env?.VITE_API_BASE ?? 'http://localhost:4000';

type WItem = { symbol: string; name?: string };

export default function App() {
  return (
    <BrowserRouter>
      {/* Top nav */}
      <div style={{display:'flex',gap:12,alignItems:'center',padding:'10px 12px',borderBottom:'1px solid rgba(255,255,255,0.08)'}}>
        <img src="https://dummyimage.com/28x28/222/fff&text=¥" width={28} height={28} style={{borderRadius:8}}/>
        <div style={{fontWeight:700,color:'#ffd700'}}>Trading Core</div>
        <div style={{flex:1}}/>
        <Link to="/" style={{color:'#ffd700', textDecoration:'none'}}>Charts</Link>
        <Link to="/portfolio" style={{color:'#ffd700', textDecoration:'none'}}>Portfolio</Link>
      </div>

      <Routes>
        <Route path="/" element={<Dashboard apiBase={API_BASE} />} />
        <Route path="/portfolio" element={<Portfolio />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </BrowserRouter>
  );
}

/** ---------------- Dashboard page (watchlist + chart + AI + Pro panel) ---------------- */
function Dashboard({apiBase}:{apiBase:string}) {
  const [list, setList] = useState<WItem[]>([]);
  const [symbol, setSymbol] = useState<string>('EURUSD');
  const [tf, setTf] = useState<'1m'|'5m'|'15m'|'1h'|'4h'|'1d'>('1m');
  const [mode, setMode] = useState<'candles'|'line'|'both'>('both');

  const [showVolume, setShowVolume] = useState(true);
  const [rsiPane, setRsiPane] = useState(false);
  const [macdPane, setMacdPane] = useState(false);
  const [emaFast, setEmaFast] = useState(12);
  const [emaSlow, setEmaSlow] = useState(26);
  const [showBB, setShowBB] = useState(false);
  const [bbPeriod, setBbPeriod] = useState(20);
  const [bbK, setBbK] = useState(2);

  const [annotations, setAnnotations] =
    useState<{level:number; type:'support'|'resistance'}[]>([]);

  // Load user watchlist at mount
  useEffect(() => {
    (async () => {
      try {
        const res = await fetch(`${apiBase}/api/user/watchlist`, { cache: 'no-store' });
        if (res.ok) {
          const arr = await res.json();
          setList(arr);
          if (arr.length) setSymbol(arr[0].symbol);
        }
      } catch (e) {
        console.error(e);
      }
    })();
  }, [apiBase]);

  const onAdd = async (s: string) => {
    s = s.toUpperCase().replace(/\s+/g, '');
    if (!s) return;
    try {
      const res = await fetch(`${apiBase}/api/user/watchlist`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ symbol: s, name: s }),
      });
      if (res.ok) {
        const j = await res.json();
        setList(j.watchlist);
        if (!symbol) setSymbol(s);
      }
    } catch (e) {
      console.error(e);
    }
  };

  const onDel = async (s: string) => {
    try {
      const res = await fetch(`${apiBase}/api/user/watchlist/` + encodeURIComponent(s), { method: 'DELETE' });
      if (res.ok) {
        const j = await res.json();
        setList(j.watchlist);
        if (symbol === s && j.watchlist.length) setSymbol(j.watchlist[0].symbol);
      }
    } catch (e) {
      console.error(e);
    }
  };

  // Only one of RSI/MACD
  const toggleRSI = (v: boolean) => { setRsiPane(v); if (v) setMacdPane(false); };
  const toggleMACD = (v: boolean) => { setMacdPane(v); if (v) setRsiPane(false); };

  // Clear annotations when symbol or timeframe changes
  useEffect(() => { setAnnotations([]); }, [symbol, tf]);

  return (
    <div className="app" style={{padding: 12}}>
      <div className="grid" style={{
        display: 'grid',
        gridTemplateColumns: '280px 1fr 360px',
        gap: 12,
        alignItems: 'start'
      }}>
        {/* Watchlist */}
        <div className="panel" style={panelStyle}>
          <div className="panelHeader" style={panelHeader}>Watchlist</div>
          <div className="panelBody">
            {list.map(it => (
              <div className="item" key={it.symbol} style={{
                display:'flex', alignItems:'center', justifyContent:'space-between', marginBottom:8
              }}>
                <div style={{display:'flex',alignItems:'center',gap:8}}>
                  <button
                    onClick={() => setSymbol(it.symbol)}
                    style={btnSecondary}
                  >
                    {it.symbol}
                  </button>
                  <span className="badge" style={badge}>
                    {it.name || it.symbol}
                  </span>
                </div>
                <button onClick={() => onDel(it.symbol)} style={btnDanger}>Remove</button>
              </div>
            ))}
            <div className="inputRow" style={{display:'flex', gap:8, marginTop:10}}>
              <input className="input" placeholder="Add symbol (e.g. BTCUSD)" id="symIn"
                     style={inputStyle}/>
              <button
                onClick={() => {
                  const el = document.getElementById('symIn') as HTMLInputElement;
                  onAdd(el.value);
                  if (el) el.value = '';
                }}
                style={btnGold}
              >
                Add
              </button>
            </div>
          </div>
        </div>

        {/* Chart */}
        <div className="panel" style={panelStyle}>
          <div className="panelHeader" style={panelHeader}>Chart</div>
          <div className="panelBody">
            <div className="controls" style={controlsRow}>
              <select value={symbol} onChange={e => setSymbol(e.target.value as any)} style={selectStyle}>
                {list.map(it => <option key={it.symbol} value={it.symbol}>{it.symbol}</option>)}
                {!list.length && <option value="EURUSD">EURUSD</option>}
              </select>
              <select value={tf} onChange={e => setTf(e.target.value as any)} style={selectStyle}>
                {['1m','5m','15m','1h','4h','1d'].map(t => <option key={t} value={t}>{t}</option>)}
              </select>
              <select value={mode} onChange={e => setMode(e.target.value as any)} style={selectStyle}>
                {['both','candles','line'].map(m => <option key={m} value={m}>{m}</option>)}
              </select>

              <label style={toggleLbl}><input type="checkbox" checked={showVolume} disabled={rsiPane||macdPane} onChange={e=>setShowVolume(e.target.checked)} /> Volume</label>

              {/* Lock premium toggles with a small inline gate */}
              <ProGate reason="Unlock RSI, MACD and Bollinger Bands. Get deeper market structure.">
                <div style={{display:'flex', alignItems:'center', gap:8, flexWrap:'wrap'}}>
                  <label style={toggleLbl}><input type="checkbox" checked={rsiPane} onChange={e=>toggleRSI(e.target.checked)} /> RSI Pane</label>
                  <label style={toggleLbl}><input type="checkbox" checked={macdPane} onChange={e=>toggleMACD(e.target.checked)} /> MACD Pane</label>

                  <span>EMA Fast</span>
                  <input className="num" type="number" style={numStyle} value={emaFast} onChange={e => setEmaFast(parseInt(e.target.value || '0') || 0)} />
                  <span>EMA Slow</span>
                  <input className="num" type="number" style={numStyle} value={emaSlow} onChange={e => setEmaSlow(parseInt(e.target.value || '0') || 0)} />

                  <label style={toggleLbl}><input type="checkbox" checked={showBB} onChange={e=>setShowBB(e.target.checked)} /> Bollinger</label>
                  <span>BB Period</span>
                  <input className="num" type="number" style={{...numStyle, width:60}} value={bbPeriod} onChange={e => setBbPeriod(parseInt(e.target.value || '20') || 20)} />
                  <span>k</span>
                  <input className="num" type="number" style={{...numStyle, width:50}} value={bbK} onChange={e => setBbK(parseFloat(e.target.value || '2') || 2)} />
                </div>
              </ProGate>
            </div>

            <MiniChartPro
              symbol={symbol}
              tf={tf}
              mode={mode}
              showVolume={showVolume}
              rsiPane={rsiPane}
              macdPane={macdPane}
              emaFast={emaFast}
              emaSlow={emaSlow}
              showBB={showBB}
              bbPeriod={bbPeriod}
              bbK={bbK}
              annotations={annotations}
            />

            <hr className="sep" style={{border:'none', borderTop:'1px solid rgba(255,255,255,0.08)', margin:'10px 0'}}/>
            <div style={{opacity:.8,fontSize:12}}>
              Tip: run server with <code>USE_BINANCE=true</code> to get live BTC/ETH candles.
            </div>
          </div>
        </div>

        {/* Right column: AI + Upgrade */}
        <div style={{display:'flex', flexDirection:'column', gap:12}}>
          <div className="panel" style={panelStyle}>
            <div className="panelHeader" style={panelHeader}>AI Market Assistant</div>
            <div className="panelBody">
              {/* Make the AI assistant a Pro feature */}
              <ProGate reason="AI insights, trend classification, and automated chart annotations.">
                <AiAssistant symbol={symbol} tf={tf} onAnnotate={setAnnotations} />
              </ProGate>
              <div style={{opacity:.65, fontSize:12, marginTop:6}}>
                Set <code>OPENAI_API_KEY</code> on the server to use LLM; otherwise a rule-based summary is returned.
              </div>
            </div>
          </div>

          {/* Pro Upgrade card */}
          <ProUpgradePanel />
        </div>
      </div>
    </div>
  );
}

/* ---------------- small inline styles ---------------- */
const panelStyle: React.CSSProperties = {
  background: 'rgba(255,255,255,0.03)',
  border: '1px solid rgba(212,175,55,0.25)',
  borderRadius: 12,
  padding: 12,
};
const panelHeader: React.CSSProperties = {
  color: '#d4af37',
  fontWeight: 700,
  marginBottom: 8,
};
const btnSecondary: React.CSSProperties = {
  border: '1px solid rgba(212,175,55,.25)',
  borderRadius: 8,
  background: 'transparent',
  color: '#e7e7e7',
  padding: '6px 10px',
  cursor: 'pointer',
};
const btnDanger: React.CSSProperties = {
  border: '1px solid rgba(255,99,132,.3)',
  borderRadius: 8,
  background: 'transparent',
  color: '#ff6b6b',
  padding: '4px 8px',
  cursor: 'pointer',
};
const btnGold: React.CSSProperties = {
  border: '1px solid rgba(212,175,55,.4)',
  borderRadius: 8,
  background: 'rgba(212,175,55,.1)',
  color: '#e7e7e7',
  padding: '8px 12px',
  cursor: 'pointer',
};
const inputStyle: React.CSSProperties = {
  flex: 1,
  borderRadius: 8,
  border: '1px solid rgba(255,255,255,0.2)',
  background: 'rgba(0,0,0,0.2)',
  color: '#e7e7e7',
  padding: '8px 10px',
};
const controlsRow: React.CSSProperties = {
  display:'flex',
  flexDirection:'column',
  gap:8,
  alignItems:'stretch',
  marginBottom:12
};
const selectStyle: React.CSSProperties = {
  borderRadius: 8,
  border: '1px solid rgba(255,255,255,0.2)',
  background: 'rgba(0,0,0,0.2)',
  color: '#e7e7e7',
  padding: '6px 8px'
};
const toggleLbl: React.CSSProperties = { display:'inline-flex', alignItems:'center', gap:6 };
const numStyle: React.CSSProperties = {
  width: 70,
  borderRadius: 8,
  border: '1px solid rgba(255,255,255,0.2)',
  background: 'rgba(0,0,0,0.2)',
  color: '#e7e7e7',
  padding: '6px 8px'
};
const badge: React.CSSProperties = {
  fontSize: 12,
  lineHeight: 1,
  padding: '4px 8px',
  borderRadius: 8,
  border: '1px solid rgba(212,175,55,0.4)',
  background: 'rgba(212,175,55,0.15)',
  color: '#ffd700',
};
