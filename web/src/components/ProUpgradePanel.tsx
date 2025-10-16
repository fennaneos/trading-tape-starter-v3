// web/src/components/ProUpgradePanel.tsx
import React from 'react';

export default function ProUpgradePanel() {
  return (
    <div
      className="panel"
      style={{
        background: 'rgba(255,255,255,0.03)',
        border: '1px solid rgba(212,175,55,0.25)',
        borderRadius: 12,
        padding: 12,
      }}
    >
      <div style={{ color: '#d4af37', fontWeight: 700, marginBottom: 8 }}>Upgrade</div>
      <div style={{ display: 'grid', gap: 8, fontSize: 14 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', opacity: 0.8 }}>
          <span>Current plan</span>
          <strong>FREE</strong>
        </div>
        <ul style={{ margin: 0, paddingLeft: 16, lineHeight: 1.5 }}>
          <li>AI Trade Signals &amp; Alerts</li>
          <li>Backtesting &amp; Strategy Builder</li>
          <li>Portfolio Risk (VaR, Correlation)</li>
          <li>Premium Indicators (BB, MACD, multi-pane)</li>
          <li>Education bundle + Coach</li>
        </ul>
        <button
          className="gb-btn gb-solid"
          style={{
            border: '1px solid rgba(212,175,55,.4)',
            borderRadius: 8,
            background: 'rgba(212,175,55,.1)',
            color: '#e7e7e7',
            padding: '8px 12px',
            cursor: 'pointer',
          }}
        >
          Unlock Pro
        </button>
        <div style={{ opacity: 0.55, fontSize: 12 }}>
          7-day free trial. Cancel anytime. Not financial advice.
        </div>
      </div>
    </div>
  );
}
