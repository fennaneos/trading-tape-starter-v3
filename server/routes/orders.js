// server/routes/orders.js
import express from 'express';
import { insertOrder, listOrdersLight, getOrderById, getNetPositions } from '../db.js';
import { checkOrderRisk } from '../risk.js';

const router = express.Router();

/** fallback price if no live feed used */
function pseudoLast(symbol) {
  let h = 0;
  for (let i = 0; i < symbol.length; i++) h = (h * 31 + symbol.charCodeAt(i)) >>> 0;
  const base = 50 + (h % 100);
  const t = Date.now() / 60000;
  const wiggle = Math.sin((h % 7) + t) * (base * 0.015);
  return +(base + wiggle).toFixed(5);
}

function makePreview({ symbol, side, type, qty, price, tp, sl }) {
  const isMarket = type === 'market';
  const px = isMarket ? pseudoLast(symbol) : Number(price) || pseudoLast(symbol);
  const slip = isMarket ? Math.max(px * 0.0001, 0.0005) : 0;
  const estPrice = +(px + (side === 'buy' ? slip : -slip)).toFixed(6);
  const notional = +(estPrice * qty).toFixed(6);
  const fee = +Math.max(0.5, notional * 0.0006).toFixed(6);

  const out = {
    symbol,
    side,
    type,
    qty,
    estPrice,
    notional,
    fee,
    ts: Date.now(),
    source: 'server',
  };
  if (tp !== undefined) out.tp = Number(tp);
  if (sl !== undefined) out.sl = Number(sl);
  return out;
}

// POST /api/orders/preview
router.post('/preview', (req, res) => {
  try {
    const { symbol, side, type, qty, price, tp, sl } = req.body || {};
    if (!symbol || !side || !type || !qty) {
      return res.status(400).json({ error: 'Missing required fields (symbol, side, type, qty).' });
    }
    if (type === 'limit' && (price === undefined || Number(price) <= 0)) {
      return res.status(400).json({ error: 'Limit orders require a positive price.' });
    }

    const pv = makePreview({
      symbol: String(symbol).toUpperCase(),
      side,
      type,
      qty: Number(qty),
      price,
      tp,
      sl,
    });

    const risk = checkOrderRisk({
      symbol: pv.symbol,
      side: pv.side,
      type: pv.type,
      qty: pv.qty,
      estPrice: pv.estPrice,
    });

    if (!risk.ok) {
      return res.status(400).json({ error: `Risk rejected: ${risk.reason}`, preview: pv });
    }

    return res.json(pv);
  } catch (e) {
    console.error('preview error', e);
    return res.status(500).json({ error: 'Preview failed.' });
  }
});

// POST /api/orders/place
router.post('/place', (req, res) => {
  try {
    const p = req.body || {};
    if (!p || !p.symbol || !p.side || !p.type || !p.qty || !p.estPrice) {
      return res.status(400).json({ error: 'Invalid order payload.' });
    }
    const risk = checkOrderRisk({
      symbol: p.symbol,
      side: p.side,
      type: p.type,
      qty: Number(p.qty),
      estPrice: Number(p.estPrice),
    });
    if (!risk.ok) {
      return res.status(400).json({ error: `Risk rejected: ${risk.reason}` });
    }

    const id = `ORD-${Date.now().toString(36).toUpperCase()}-${Math.floor(Math.random()*1e4)
      .toString()
      .padStart(4, '0')}`;

    const row = {
      id,
      symbol: String(p.symbol).toUpperCase(),
      side: p.side,
      type: p.type,
      qty: Number(p.qty),
      price: Number(p.estPrice),
      notional: Number(p.notional ?? p.estPrice * p.qty),
      fee: Number(p.fee ?? 0),
      tp: p.tp !== undefined ? Number(p.tp) : null,
      sl: p.sl !== undefined ? Number(p.sl) : null,
      status: 'accepted',
      ts: Date.now(),
    };

    insertOrder.run(row);
    return res.json({ orderId: id, status: row.status, ts: row.ts });
  } catch (e) {
    console.error('place error', e);
    return res.status(500).json({ error: 'Placement failed.' });
  }
});

// GET /api/orders
router.get('/', (req, res) => {
  const limit = Math.min(Number(req.query.limit || 200), 1000);
  const rows = listOrdersLight.all({ limit });
  res.json(rows);
});

// GET /api/orders/:id
router.get('/:id', (req, res) => {
  const row = getOrderById.get(req.params.id);
  if (!row) return res.status(404).json({ error: 'Not found' });
  res.json(row);
});

// (Optional) positions through this router (not needed if you already expose /api/positions in index.js)
// router.get('/../positions', (_req, res) => res.json(getNetPositions.all()));

export default router;
