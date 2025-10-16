import React, { useState } from "react";
import { Link, NavLink } from "react-router-dom";
import GoldButton from "./GoldButton";

export default function NavBar() {
  const [open, setOpen] = useState(false);

  return (
    <header className="nav">
      <div className="nav__inner">
        <Link to="/" className="brand">
          <span className="brand__logo">¥</span>
          <span className="brand__text">Trading&nbsp;Core</span>
        </Link>

        <nav className={`nav__links ${open ? "is-open" : ""}`}>
          <NavLink to="/" end className="nav__link">
            Charts
          </NavLink>
          <NavLink to="/finance" className="nav__link">
            Finance
          </NavLink>
          <NavLink to="/portfolio" className="nav__link">
            Portfolio
          </NavLink>

          <div className="nav__cta">
            <GoldButton size="sm">Unlock Pro</GoldButton>
          </div>
        </nav>

        <button
          className="hamburger"
          aria-label="toggle menu"
          onClick={() => setOpen((v) => !v)}
        >
          <span />
          <span />
          <span />
        </button>
      </div>
    </header>
  );
}
