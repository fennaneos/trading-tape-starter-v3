// server/risk.js (ESM)

export const DEFAULTS = {
  maxOrderNotionalUSD: 250000,
  maxQtyPerOrder: 1_000_000,
  minQty: 0.0001,
  maxLeverage: 50,
};

export function estimateUSDNotional(symbol, price, qty) {
  // naive: treat anything ending in USD as USD-quoted
  if (/USD$/i.test(symbol)) return price * qty;
  // extend here for non-USD bases (EURUSD, USDJPY, XAUUSD, etc.)
  return price * qty;
}

export function checkOrderRisk({ symbol, side, type, qty, estPrice }, cfg = DEFAULTS) {
  if (!qty || qty < cfg.minQty) {
    return { ok: false, reason: `Qty too small (min ${cfg.minQty}).` };
  }
  if (qty > cfg.maxQtyPerOrder) {
    return { ok: false, reason: `Qty exceeds per-order limit (${cfg.maxQtyPerOrder}).` };
  }
  const notional = estimateUSDNotional(symbol, estPrice, qty);
  if (notional > cfg.maxOrderNotionalUSD) {
    return {
      ok: false,
      reason: `Notional $${notional.toFixed(2)} exceeds limit $${cfg.maxOrderNotionalUSD}.`,
    };
  }
  return { ok: true };
}
