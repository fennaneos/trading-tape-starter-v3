import React from "react";

/**
 * Simple heatmap component used for correlation matrices.
 * Pass props: symbols = ['EURUSD','BTCUSD',...], data = [[1,0.7,...],[0.7,1,...],...]
 */
export const HeatmapChart = ({
  symbols,
  data,
}: {
  symbols: string[];
  data: number[][];
}) => {
  const cellSize = 40;

  return (
    <div
      style={{
        display: "grid",
        gridTemplateColumns: `repeat(${symbols.length + 1}, ${cellSize}px)`,
        fontSize: 12,
        userSelect: "none",
      }}
    >
      {/* top header row */}
      <div></div>
      {symbols.map((s) => (
        <div key={s} style={{ textAlign: "center" }}>
          {s}
        </div>
      ))}

      {/* rows */}
      {symbols.map((rowSym, i) => (
        <React.Fragment key={rowSym}>
          <div>{rowSym}</div>
          {symbols.map((_, j) => (
            <div
              key={`${i}-${j}`}
              style={{
                width: cellSize,
                height: cellSize,
                background: colorScale(data[i][j]),
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                color: "#fff",
              }}
            >
              {data[i][j].toFixed(2)}
            </div>
          ))}
        </React.Fragment>
      ))}
    </div>
  );
};

function colorScale(v: number) {
  const g = Math.round(255 * v);
  const r = Math.round(255 * (1 - v));
  return `rgb(${r},${g},100)`;
}
