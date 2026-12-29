import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { IFPR_CAMPUS_URL } from "../../data/links";
import {
  isLabSoundEnabled,
  subscribeLabSound,
  toggleLabSound,
} from "../../utils/labSound";
import Logo from "../ui/Logo";
import "./Footer.css";

const FOOTER_LINKS = [
  { label: "Acervo", to: "/#projetos" },
  { label: "O livro do projeto", to: "/sobre" },
  { label: "Cadastrar projeto", to: "/adicionar-site" },
  { label: "Site do IFPR", href: IFPR_CAMPUS_URL },
];

function Footer() {
  const year = new Date().getFullYear();
  const [soundOn, setSoundOn] = useState(() => isLabSoundEnabled());

  useEffect(() => subscribeLabSound(setSoundOn), []);

  const handleToggleSound = () => {
    setSoundOn(toggleLabSound());
  };

  return (
    <footer className="footer">
      <div className="footer__container">
        <div className="footer__colophon">
          <div className="footer__brand">
            <Logo />
            <p className="footer__imprint">
              Acervo estudantil do curso de Informática ·{" "}
              <a
                href={IFPR_CAMPUS_URL}
                target="_blank"
                rel="noopener noreferrer"
                className="footer__inline-link"
              >
                IFPR Campus Assis Chateaubriand, PR
              </a>
              .
            </p>
          </div>

          <nav className="footer__nav" aria-label="Links do rodapé">
            <ul className="footer__list">
              {FOOTER_LINKS.map((item) => (
                <li key={item.to ?? item.href}>
                  {item.href ? (
                    <a
                      href={item.href}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="footer__link footer__link--external"
                    >
                      {item.label}
                      <span className="footer__link-ext" aria-hidden="true">↗</span>
                    </a>
                  ) : (
                    <Link to={item.to} className="footer__link">
                      {item.label}
                    </Link>
                  )}
                </li>
              ))}
            </ul>
          </nav>
        </div>

        <div className="footer__bottom">
          <p className="footer__note">
            Feito por alunos, mantido por alunos — cada turma deixa sua página na estante.
          </p>

          <div className="footer__meta">
            <button
              type="button"
              className={`footer__sound ${soundOn ? "is-on" : ""}`}
              aria-pressed={soundOn}
              onClick={handleToggleSound}
              title={
                soundOn
                  ? "Desativar sons sutis de interface"
                  : "Ativar sons sutis de interface (Modo Laboratório)"
              }
            >
              {soundOn ? (
                <svg
                  width="14"
                  height="14"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  aria-hidden="true"
                >
                  <polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5" />
                  <path d="M15.54 8.46a5 5 0 0 1 0 7.07" />
                  <path d="M19.07 4.93a10 10 0 0 1 0 14.14" />
                </svg>
              ) : (
                <svg
                  width="14"
                  height="14"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  aria-hidden="true"
                >
                  <polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5" />
                  <line x1="22" y1="9" x2="16" y2="15" />
                  <line x1="16" y1="9" x2="22" y2="15" />
                </svg>
              )}
              <span>Som {soundOn ? "ligado" : "mudo"}</span>
            </button>

            <p className="footer__copy">
              &copy; {year} IFHub · Projeto acadêmico
            </p>
          </div>
        </div>
      </div>
    </footer>
  );
}

export default Footer;
