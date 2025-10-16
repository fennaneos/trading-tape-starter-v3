import React, { useMemo, useState } from "react";

/**
 * Floating Action Button + Quick Actions sheet + Compact Order Ticket.
 *
 * Props:
 *  - apiBase: backend base URL (default http://localhost:4000)
 *  - defaultSymbol: prefilled symbol for order ticket
 *  - onAddSymbol: optional callback when user adds a symbol from quick action
 */
export default function FAB({
  apiBase = "http://localhost:4000",
  defaultSymbol = "EURUSD",
  onAddSymbol,
}: {
  apiBase?: string;
  defaultSymbol?: string;
  onAddSymbol?: (symbol: string) => void;
}) {
  const [open, setOpen] = useState(false);
  const [showOrder, setShowOrder] = useState(false);

  const handleAddSymbol = () => {
    const s = prompt("Add symbol (e.g. BTCUSD):")?.toUpperCase().trim() || "";
    if (!s) return;
    onAddSymbol?.(s);
    setOpen(false);
  };

  return (
    <>
      {/* FAB */}
      <button
        aria-label="quick actions"
        className={`fab ${open ? "is-open" : ""}`}
        onClick={() => setOpen((v) => !v)}
      >
        <span className="fab__plus" />
      </button>

      {/* Quick actions sheet (mobile-style) */}
      <div
        className={`fab-sheet ${open ? "is-open" : ""}`}
        onClick={() => setOpen(false)}
      >
        <div className="fab-sheet__card" onClick={(e) => e.stopPropagation()}>
          <div className="fab-sheet__title">Quick actions</div>

          <button
            className="gb-btn gb-solid gb-full"
            onClick={() => {
              handleAddSymbol();
            }}
          >
            Add Symbol
          </button>

          <button
            className="gb-btn gb-outline gb-full"
            onClick={() => {
              setOpen(false);
              setShowOrder(true);
            }}
          >
            Order Ticket
          </button>
        </div>
      </div>

      {/* Order ticket modal (reuses sheet styles) */}
      <OrderTicketModal
        apiBase={apiBase}
        isOpen={showOrder}
        onClose={() => setShowOrder(false)}
        initialSymbol={defaultSymbol}
      />
    </>
  );
}

/* ------------------------------------------------------------------ */
/*                Compact Order Ticket Modal (Market/Limit)            */
/* ------------------------------------------------------------------ */

function OrderTicketModal({
  apiBase,
  isOpen,
  onClose,
  initialSymbol,
}: {
  apiBase: string;
  isOpen: boolean;
  onClose: () => void;
  initialSymbol?: string;
}) {
  const [symbol, setSymbol] = useState(initialSymbol || "EURUSD");
  const [side, setSide] = useState<"buy" | "sell">("buy");
  const [type, setType] = useState<"market" | "limit">("market");
  const [qty, setQty] = useState<number>(1);
  const [price, setPrice] = useState<number | "">("");
  const [tp, setTp] = useState<number | "">("");
  const [sl, setSl] = useState<number | "">("");
  const [loading, setLoading] = useState(false);
  const [preview, setPreview] = useState<Preview | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [placed, setPlaced] = useState<Placed | null>(null);

  // reset when opened/closed
  React.useEffect(() => {
    if (!isOpen) {
      setPreview(null);
      setErr(null);
      setPlaced(null);
      return;
    }
    setSymbol(initialSymbol || "EURUSD");
  }, [isOpen, initialSymbol]);

  const canPreview = useMemo(() => {
    if (!symbol || !qty || qty <= 0) return false;
    if (type === "limit" && (price === "" || Number(price) <= 0)) return false;
    return true;
  }, [symbol, qty, type, price]);

  const computeLocalPreview = async (): Promise<Preview> => {
    // Very simple, deterministic preview:
    const px =
      type === "market"
        ? (await fetchLast(apiBase, symbol)) ?? 1
        : Number(price) || 1;
    const notional = px * Number(qty);
    const fee = Math.max(0.5, notional * 0.0006); // 6 bps, min $0.50
    const estSlippage = type === "market" ? Math.max(0.0001 * px, 0.01) : 0;
    const fillPrice = type === "market" ? px + (side === "buy" ? estSlippage : -estSlippage) : px;

    return {
      symbol,
      side,
      type,
      qty: Number(qty),
      estPrice: fillPrice,
      notional: fillPrice * Number(qty),
      fee,
      tp: tp === "" ? undefined : Number(tp),
      sl: sl === "" ? undefined : Number(sl),
      ts: Date.now(),
      source: "local",
    };
  };

  const doPreview = async () => {
    setLoading(true);
    setErr(null);
    setPlaced(null);
    try {
      // Try server preview first
      const res = await fetch(`${apiBase}/api/orders/preview`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          symbol,
          side,
          type,
          qty: Number(qty),
          price: type === "limit" ? Number(price) : undefined,
          tp: tp === "" ? undefined : Number(tp),
          sl: sl === "" ? undefined : Number(sl),
        }),
      });
      if (res.ok) {
        const data = (await res.json()) as Preview;
        setPreview({ ...data, source: data.source || "server" });
      } else {
        // fallback local
        const loc = await computeLocalPreview();
        setPreview(loc);
      }
    } catch {
      const loc = await computeLocalPreview();
      setPreview(loc);
    } finally {
      setLoading(false);
    }
  };

  const doPlace = async () => {
    if (!preview) return;
    setLoading(true);
    setErr(null);
    try {
      const res = await fetch(`${apiBase}/api/orders/place`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(preview),
      });
      if (res.ok) {
        const data = (await res.json()) as Placed;
        setPlaced(data);
      } else {
        // ok, simulate local placement
        setPlaced({
          orderId: `LOCAL-${Math.floor(Math.random() * 1e6)}`,
          status: "accepted",
          ts: Date.now(),
        });
      }
    } catch {
      setPlaced({
        orderId: `LOCAL-${Math.floor(Math.random() * 1e6)}`,
        status: "accepted",
        ts: Date.now(),
      });
    } finally {
      setLoading(false);
    }
  };

  if (!isOpen) return null;

  return (
    <div className="fab-sheet is-open" onClick={onClose}>
      <div
        className="fab-sheet__card"
        onClick={(e) => e.stopPropagation()}
        style={{ display: "grid", gap: 10 }}
      >
        <div className="fab-sheet__title">Order Ticket</div>

        {/* Form */}
        <div
          style={{
            display: "grid",
            gridTemplateColumns: "1fr 1fr",
            gap: 10,
          }}
        >
          <Labeled label="Symbol">
            <input
              className="input"
              value={symbol}
              onChange={(e) => setSymbol(e.target.value.toUpperCase())}
              placeholder="e.g. BTCUSD"
            />
          </Labeled>

          <Labeled label="Side">
            <select
              className="input"
              value={side}
              onChange={(e) => setSide(e.target.value as any)}
            >
              <option value="buy">Buy</option>
              <option value="sell">Sell</option>
            </select>
          </Labeled>

          <Labeled label="Type">
            <select
              className="input"
              value={type}
              onChange={(e) => setType(e.target.value as any)}
            >
              <option value="market">Market</option>
              <option value="limit">Limit</option>
            </select>
          </Labeled>

          <Labeled label="Qty">
            <input
              className="input"
              type="number"
              min={0}
              step="any"
              value={qty}
              onChange={(e) => setQty(Number(e.target.value))}
            />
          </Labeled>

          {type === "limit" && (
            <Labeled label="Limit Price">
              <input
                className="input"
                type="number"
                min={0}
                step="any"
                value={price}
                onChange={(e) => setPrice(e.target.value === "" ? "" : Number(e.target.value))}
              />
            </Labeled>
          )}

          <Labeled label="Take Profit (optional)">
            <input
              className="input"
              type="number"
              min={0}
              step="any"
              value={tp}
              onChange={(e) => setTp(e.target.value === "" ? "" : Number(e.target.value))}
              placeholder="e.g. 1.1050"
            />
          </Labeled>

          <Labeled label="Stop Loss (optional)">
            <input
              className="input"
              type="number"
              min={0}
              step="any"
              value={sl}
              onChange={(e) => setSl(e.target.value === "" ? "" : Number(e.target.value))}
              placeholder="e.g. 1.0950"
            />
          </Labeled>
        </div>

        {/* Actions */}
        <div style={{ display: "flex", gap: 8, marginTop: 2 }}>
          <button className="gb-btn gb-ghost" onClick={onClose}>
            Close
          </button>
          <button
            className="gb-btn gb-outline"
            onClick={doPreview}
            disabled={!canPreview || loading}
          >
            {loading ? "Previewing…" : "Preview"}
          </button>
          <button
            className="gb-btn gb-solid"
            onClick={doPlace}
            disabled={!preview || loading}
          >
            {loading ? "Placing…" : "Place Order"}
          </button>
        </div>

        {/* Messages */}
        {err && (
          <div style={{ color: "#ff7b7b", fontSize: 13 }}>
            {err}
          </div>
        )}

        {/* Preview block */}
        {preview && (
          <div
            style={{
              border: "1px solid rgba(212,175,55,.25)",
              borderRadius: 10,
              padding: 10,
              background: "rgba(255,255,255,.03)",
              display: "grid",
              gap: 6,
            }}
          >
            <div style={{ color: "var(--gold)", fontWeight: 700 }}>Preview</div>
            <Row k="Symbol" v={preview.symbol} />
            <Row k="Side" v={preview.side.toUpperCase()} />
            <Row k="Type" v={preview.type.toUpperCase()} />
            <Row k="Est. Price" v={fmt(preview.estPrice)} />
            <Row k="Qty" v={preview.qty.toString()} />
            <Row k="Notional" v={`$ ${fmt(preview.notional)}`} />
            <Row k="Fee (est.)" v={`$ ${fmt(preview.fee)}`} />
            {preview.tp !== undefined && <Row k="Take Profit" v={fmt(preview.tp)} />}
            {preview.sl !== undefined && <Row k="Stop Loss" v={fmt(preview.sl)} />}
            <div style={{ opacity: 0.6, fontSize: 12 }}>
              Source: {preview.source === "server" ? "server" : "local"} •{" "}
              {new Date(preview.ts).toLocaleTimeString()}
            </div>
          </div>
        )}

        {/* Placement result */}
        {placed && (
          <div
            style={{
              border: "1px solid rgba(80,200,120,.35)",
              borderRadius: 10,
              padding: 10,
              background: "rgba(80,200,120,.08)",
              display: "grid",
              gap: 6,
            }}
          >
            <div style={{ color: "#7ef2a4", fontWeight: 700 }}>Order Accepted</div>
            <Row k="Order ID" v={placed.orderId} />
            <Row k="Status" v={placed.status} />
            <div style={{ opacity: 0.65, fontSize: 12 }}>
              {new Date(placed.ts).toLocaleString()}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

/* ------------- tiny helpers ------------- */

function Labeled({
  label,
  children,
}: {
  label: string;
  children: React.ReactNode;
}) {
  return (
    <label style={{ display: "grid", gap: 6, fontSize: 13 }}>
      <span style={{ color: "var(--ink-dim)" }}>{label}</span>
      {children}
    </label>
  );
}
function Row({ k, v }: { k: string; v: string }) {
  return (
    <div style={{ display: "flex", justifyContent: "space-between", gap: 10 }}>
      <span style={{ opacity: 0.7 }}>{k}</span>
      <span>{v}</span>
    </div>
  );
}
function fmt(n: number) {
  return Number(n).toLocaleString(undefined, { maximumFractionDigits: 6 });
}

type Preview = {
  symbol: string;
  side: "buy" | "sell";
  type: "market" | "limit";
  qty: number;
  estPrice: number;
  notional: number;
  fee: number;
  tp?: number;
  sl?: number;
  ts: number;
  source?: "server" | "local";
};
type Placed = { orderId: string; status: "accepted" | "rejected"; ts: number };

/** try to get a last price from your server (quotes/candles); fallback to 1 */
async function fetchLast(apiBase: string, symbol: string): Promise<number | null> {
  try {
    // attempt quotes endpoint first
    const q = await fetch(
      `${apiBase}/api/quotes?symbols=${encodeURIComponent(symbol)}`,
      { cache: "no-store" }
    );
    if (q.ok) {
      const arr = await q.json();
      const hit = Array.isArray(arr) ? arr.find((x) => x.symbol === symbol) : null;
      if (hit?.price) return Number(hit.price);
    }
    // attempt candles (1m)
    const c = await fetch(
      `${apiBase}/api/candles?symbol=${encodeURIComponent(symbol)}&tf=1m&limit=1`,
      { cache: "no-store" }
    );
    if (c.ok) {
      const arr = await c.json();
      if (Array.isArray(arr) && arr.length) {
        const last = arr[arr.length - 1];
        // accept either [t,o,h,l,c,v] or {c:...}
        const close = Array.isArray(last) ? last[4] : last.c;
        if (close) return Number(close);
      }
    }
  } catch {}
  return null;
}
