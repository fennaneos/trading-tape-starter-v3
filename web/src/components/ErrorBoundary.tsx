import React from "react";

type State = { hasError: boolean; error?: any };

export default class ErrorBoundary extends React.Component<
  React.PropsWithChildren,
  State
> {
  state: State = { hasError: false };

  static getDerivedStateFromError(error: any) {
    return { hasError: true, error };
  }

  componentDidCatch(error: any, info: any) {
    console.error("ErrorBoundary caught:", error, info);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div style={{
          padding: 16, margin: 16,
          border: "1px solid rgba(212,175,55,.35)",
          borderRadius: 12,
          background: "linear-gradient(180deg, rgba(255,255,255,.02), rgba(255,255,255,0))",
          color: "#e7e7e7"
        }}>
          <div style={{
            padding: "8px 10px",
            borderBottom: "1px solid rgba(212,175,55,.35)",
            color: "#d4af37", fontWeight: 700, marginBottom: 8,
            background: "rgba(10,14,20,.5)"
          }}>
            Something went wrong
          </div>
          <pre style={{
            whiteSpace: "pre-wrap",
            background: "#0b0f14",
            border: "1px solid rgba(255,255,255,.08)",
            borderRadius: 8,
            padding: 12,
            overflow: "auto"
          }}>
            {String(this.state.error)}
          </pre>
        </div>
      );
    }
    return this.props.children;
  }
}
