import { useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { motion, useScroll, useSpring } from "motion/react";
import Logo from "../ui/Logo";
import Button from "../ui/Button";
import AddSiteButton from "../ui/AddSiteButton";
import { getTurmaColor } from "../ui/FilterBar";
import "./Header.css";

const NAV_ITEMS = [
  { label: "Início", to: "/" },
  { label: "Projetos", to: "/#projetos" },
  { label: "Sobre", to: "/sobre" },
];

const IS_MAC =
  typeof navigator !== "undefined" &&
  /Mac|iPhone|iPad|iPod/i.test(navigator.platform || navigator.userAgent);

function Header({ onOpenCommandPalette }) {
  const [menuOpen, setMenuOpen] = useState(false);
  const [searchParams] = useSearchParams();
  const { scrollYProgress } = useScroll();
  const scaleX = useSpring(scrollYProgress, {
    stiffness: 280,
    damping: 34,
    restDelta: 0.001,
  });

  const turmaParam = searchParams.get("turma");
  const progressColor = turmaParam ? getTurmaColor(turmaParam) : "var(--color-teal)";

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
                  <Link to={item.to} className="header__link" onClick={closeMenu}>
                    {item.label}
                  </Link>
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
            <Button to="/#projetos" variant="primary" onClick={closeMenu}>
              Explorar projetos
            </Button>
          </div>
        </div>
      </div>

      <motion.div
        className="header__progress"
        aria-hidden="true"
        style={{
          scaleX,
          "--progress-color": progressColor,
        }}
      />
    </header>
  );
}

export default Header;