// server/db.js
const path = require('path');
const fs = require('fs');
const Database = require('better-sqlite3');

// ensure data dir exists
const dataDir = path.join(__dirname, '..', 'data');
if (!fs.existsSync(dataDir)) fs.mkdirSync(dataDir, { recursive: true });

const dbPath = path.join(dataDir, 'trading.db');
const db = new Database(dbPath);

// pragmas for speed + safety
db.pragma('journal_mode = WAL');
db.pragma('synchronous = NORMAL');

// bootstrap schema
db.exec(`
CREATE TABLE IF NOT EXISTS orders (
  id TEXT PRIMARY KEY,
  symbol TEXT NOT NULL,
  side TEXT CHECK(side IN ('buy','sell')) NOT NULL,
  type TEXT CHECK(type IN ('market','limit')) NOT NULL,
  qty REAL NOT NULL,
  price REAL NOT NULL,
  notional REAL NOT NULL,
  fee REAL NOT NULL,
  tp REAL,
  sl REAL,
  status TEXT NOT NULL,
  ts INTEGER NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_orders_symbol_ts ON orders(symbol, ts);

CREATE TABLE IF NOT EXISTS trades (
  id TEXT PRIMARY KEY,
  orderId TEXT NOT NULL,
  symbol TEXT NOT NULL,
  side TEXT CHECK(side IN ('buy','sell')) NOT NULL,
  qty REAL NOT NULL,
  price REAL NOT NULL,
  ts INTEGER NOT NULL,
  FOREIGN KEY(orderId) REFERENCES orders(id)
);

CREATE INDEX IF NOT EXISTS idx_trades_symbol_ts ON trades(symbol, ts);
`);

module.exports = {
  db,
  insertOrder: db.prepare(`
    INSERT INTO orders (id, symbol, side, type, qty, price, notional, fee, tp, sl, status, ts)
    VALUES (@id, @symbol, @side, @type, @qty, @price, @notional, @fee, @tp, @sl, @status, @ts)
  `),
  listOrdersLight: db.prepare(`
    SELECT id as orderId, symbol, side, type, qty, price, status, ts
    FROM orders ORDER BY ts DESC LIMIT @limit
  `),
  getOrderById: db.prepare(`SELECT * FROM orders WHERE id = ?`),

  // positions = sum(buys) - sum(sells)
  getNetPositions: db.prepare(`
    SELECT symbol,
      SUM(CASE WHEN side='buy' THEN qty ELSE -qty END) AS netQty,
      SUM(notional) AS grossNotional,
      COUNT(*) as orders
    FROM orders
    WHERE status='accepted'
    GROUP BY symbol
    HAVING ABS(netQty) > 0
    ORDER BY ABS(netQty) DESC
  `),
};
