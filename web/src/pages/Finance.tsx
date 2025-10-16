import React, { useState } from 'react';
import PositionSizer from '../components/PositionSizer';
import OptionGreeks from '../components/OptionGreeks';
import ForwardPricer from '../components/ForwardPricer';

export default function Finance() {
  const [tab, setTab] = useState<'size'|'bs'|'fwd'>('size');

  return (
    <div style={{padding:12}}>
      <div style={{display:'flex',gap:10,marginBottom:12}}>
        <button onClick={()=>setTab('size')} style={tabBtn(tab==='size')}>Position Sizer</button>
        <button onClick={()=>setTab('bs')}   style={tabBtn(tab==='bs')}>Option Pricer & Greeks</button>
        <button onClick={()=>setTab('fwd')}  style={tabBtn(tab==='fwd')}>Forward Pricer</button>
      </div>

      <div style={panel}>
        {tab==='size' && <PositionSizer />}
        {tab==='bs'   && <OptionGreeks />}
        {tab==='fwd'  && <ForwardPricer />}
      </div>
    </div>
  );
}

const panel: React.CSSProperties = {
  background:'rgba(255,255,255,0.03)',
  border:'1px solid rgba(212,175,55,0.25)',
  borderRadius:12, padding:12
};
const tabBtn = (active:boolean): React.CSSProperties => ({
  border:'1px solid rgba(212,175,55,'+(active?'.6':'.25')+')',
  background: active ? 'rgba(212,175,55,.12)' : 'transparent',
  color:'#ffd700', borderRadius:10, padding:'8px 12px', cursor:'pointer'
});
