import { useState } from "react";
import { NavLink } from "react-router-dom";
import Logo from "../ui/Logo";
import AddSiteButton from "../ui/AddSiteButton";
import "./Header.css";

const NAV_ITEMS = [
  { label: "Início", to: "/", end: true },
  { label: "Projetos", to: "/projetos" },
  { label: "Sobre", to: "/sobre" },
];

const IS_MAC =
  typeof navigator !== "undefined" &&
  /Mac|iPhone|iPad|iPod/i.test(navigator.platform || navigator.userAgent);

function Header({ onOpenCommandPalette }) {
  const [menuOpen, setMenuOpen] = useState(false);

  const closeMenu = () => setMenuOpen(false);

  const handleOpenSearch = () => {
    closeMenu();
    onOpenCommandPalette?.();
  };

  return (
    <header className="header">
      <div className="header__container">
        <Logo />

        <div className="header__mobile-controls">
          {onOpenCommandPalette && (
            <button
              type="button"
              className="header__cmdk header__cmdk--mobile"
              onClick={handleOpenSearch}
              aria-label="Abrir busca rápida (Ctrl+K)"
              title="Busca rápida (Ctrl+K)"
            >
              <svg
                width="16"
                height="16"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
                aria-hidden="true"
              >
                <circle cx="11" cy="11" r="8" />
                <path d="m21 21-4.3-4.3" />
              </svg>
            </button>
          )}

          <button
            type="button"
            className="header__toggle"
            aria-expanded={menuOpen}
            aria-controls="main-nav"
            aria-label={menuOpen ? "Fechar menu" : "Abrir menu"}
            onClick={() => setMenuOpen(!menuOpen)}
          >
            <span className="header__toggle-bar" />
            <span className="header__toggle-bar" />
            <span className="header__toggle-bar" />
          </button>
        </div>

        <div id="main-nav" className={`header__menu ${menuOpen ? "is-open" : ""}`}>
          <nav aria-label="Navegação principal">
            <ul className="header__list">
              {NAV_ITEMS.map((item) => (
                <li key={item.to}>
                  <NavLink
                    to={item.to}
                    end={item.end}
                    className={({ isActive }) =>
                      `header__link ${isActive ? "is-active" : ""}`
                    }
                    onClick={closeMenu}
                  >
                    {item.label}
                  </NavLink>
                </li>
              ))}
            </ul>
          </nav>

          <div className="header__actions">
            {onOpenCommandPalette && (
              <button
                type="button"
                className="header__cmdk header__cmdk--desktop"
                onClick={handleOpenSearch}
                aria-label="Abrir busca rápida e comandos"
                title="Busca rápida e comandos (Ctrl+K)"
              >
                <svg
                  width="15"
                  height="15"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  aria-hidden="true"
                >
                  <circle cx="11" cy="11" r="8" />
                  <path d="m21 21-4.3-4.3" />
                </svg>
                <span className="header__cmdk-text">Buscar</span>
                <kbd className="header__cmdk-kbd">{IS_MAC ? "⌘K" : "Ctrl K"}</kbd>
              </button>
            )}
            <AddSiteButton onClick={closeMenu} />
          </div>
        </div>
      </div>
    </header>
  );
}

export default Header;