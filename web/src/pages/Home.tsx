import React from "react";

export default function Home() {
  return (
    <div style={{padding:24}}>
      <h2 style={{color:"#ffd700", marginTop:0}}>Home</h2>
      <p>Replace this with your MiniChartPro + AI assistant grid when ready.</p>
      <ul>
        <li>Server candles: <code>/api/candles?symbol=BTCUSD&tf=1m&limit=120</code></li>
        <li>Server quotes: <code>/api/quotes?symbols=EURUSD,SPX,BTCUSD</code></li>
      </ul>
    </div>
  );
}
