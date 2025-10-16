import React from "react";
import { NavLink } from "react-router-dom";

/** Mobile-only bottom tab bar (shows under ~760px) */
export default function MobileTabBar({
  alerts = 0,
  portfolioNotes = 0,
}: {
  alerts?: number;          // e.g., AI alerts / signals
  portfolioNotes?: number;  // e.g., tasks/notes/badges for portfolio
}) {
  return (
    <nav className="tabbar">
      <NavLink to="/" end className="tabbar__item">
        <IconChart />
        <span>Charts</span>
        {alerts > 0 && <span className="tabbar__badge">{alerts}</span>}
      </NavLink>

      <NavLink to="/finance" className="tabbar__item">
        <IconBook />
        <span>Finance</span>
      </NavLink>

      <NavLink to="/portfolio" className="tabbar__item">
        <IconPortfolio />
        <span>Portfolio</span>
        {portfolioNotes > 0 && (
          <span className="tabbar__badge">{portfolioNotes}</span>
        )}
      </NavLink>
    </nav>
  );
}

/* ---- tiny inline icons ---- */
function IconChart() {
  return (
    <svg width="22" height="22" viewBox="0 0 24 24" fill="none">
      <path d="M4 19V5" stroke="currentColor" strokeWidth="1.5" />
      <path d="M9 19V9" stroke="currentColor" strokeWidth="1.5" />
      <path d="M14 19V12" stroke="currentColor" strokeWidth="1.5" />
      <path d="M19 19V7" stroke="currentColor" strokeWidth="1.5" />
    </svg>
  );
}
function IconBook() {
  return (
    <svg width="22" height="22" viewBox="0 0 24 24" fill="none">
      <path d="M5 4h10a3 3 0 0 1 3 3v11H8a3 3 0 0 0-3 3V4z" stroke="currentColor" strokeWidth="1.5"/>
      <path d="M8 4v13a3 3 0 0 0-3 3" stroke="currentColor" strokeWidth="1.5"/>
    </svg>
  );
}
function IconPortfolio() {
  return (
    <svg width="22" height="22" viewBox="0 0 24 24" fill="none">
      <rect x="3" y="7" width="18" height="12" rx="2" stroke="currentColor" strokeWidth="1.5"/>
      <path d="M9 7V6a2 2 0 0 1 2-2h2a2 2 0 0 1 2 2v1" stroke="currentColor" strokeWidth="1.5"/>
      <path d="M3 12h18" stroke="currentColor" strokeWidth="1.5"/>
    </svg>
  );
}
