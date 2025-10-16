// web/src/pages/Portfolio.tsx
import React, { useEffect, useState } from 'react';

const API_BASE = (import.meta as any).env?.VITE_API_BASE ?? 'http://localhost:4000';

export default function Portfolio() {
  const [equity, setEquity] = useState<number | null>(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    (async () => {
      try {
        setLoading(true);
        const r = await fetch(`${API_BASE}/api/portfolio`);
        if (r.ok) {
          const j = await r.json();
          setEquity(j?.equity ?? null);
        }
      } finally {
        setLoading(false);
      }
    })();
  }, []);

  return (
    <div className="app" style={{ padding: 16 }}>
      <h2 style={{ color: '#ffd700', marginTop: 0 }}>Portfolio</h2>
      {loading ? (
        <div>Loading…</div>
      ) : (
        <div
          className="panel"
          style={{
            background: 'rgba(255,255,255,0.03)',
            border: '1px solid rgba(212,175,55,0.25)',
            borderRadius: 12,
            padding: 12,
          }}
        >
          <div style={{ color: '#d4af37', fontWeight: 700, marginBottom: 8 }}>Account</div>
          <div>Equity: {equity == null ? <em>n/a</em> : `$${equity.toFixed(2)}`}</div>
        </div>
      )}
    </div>
  );
}
