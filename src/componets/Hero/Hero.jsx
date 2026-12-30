import { useState, useEffect, useCallback, useRef } from "react";
import { Link } from "react-router-dom";
import { motion, useScroll, useTransform } from "motion/react";
import { useMediaQuery } from "../../hooks/useMediaQuery";
import { IFPR_CAMPUS_URL } from "../../data/links";
import Button from "../ui/Button";
import RollingNumber from "../ui/RollingNumber";
import GridGlow from "./GridGlow";
import "./Hero.css";

const CHARS = "01#$%&*<>/_+=";
const SUBTITLE_TEXT = "Repositório de todos os sites e projetos do curso de Informática";
const EASTER_EGG_HOVERS = 6;

const SECRET_MESSAGES = [
  "Modo Laboratório desbloqueado · feito à base de café, Ctrl+Z e deploy às 23h59",
  "Compilou de primeira? Desconfie — mas já pode cadastrar no IFHub",
  "Turma após turma, transformando horas de laboratório em código vivo",
];

function Hero({ stats = null }) {
  const prefersReducedMotion = useMediaQuery("(prefers-reduced-motion: reduce)");
  const [text, setText] = useState(SUBTITLE_TEXT);
  const [easterEggActive, setEasterEggActive] = useState(false);
  const [secretIndex, setSecretIndex] = useState(0);
  const [celebrationTick, setCelebrationTick] = useState(0);

  const heroRef = useRef(null);
  const hoverCountRef = useRef(0);
  const scrambleCleanupRef = useRef(null);

  const { scrollYProgress } = useScroll({
    target: heroRef,
    offset: ["start start", "end start"],
  });

  const contentY = useTransform(scrollYProgress, [0, 1], [0, 56]);
  const contentScale = useTransform(scrollYProgress, [0, 1], [1, 0.93]);
  const contentOpacity = useTransform(scrollYProgress, [0, 0.85], [1, 0.15]);
  const cueOpacity = useTransform(scrollYProgress, [0, 0.22], [1, 0]);

  const handleScrollToVitrine = () => {
    const target = document.getElementById("vitrine");
    if (!target) return;
    target.scrollIntoView({
      behavior: prefersReducedMotion ? "auto" : "smooth",
      block: "start",
    });
  };

  const runScramble = useCallback(
    (targetText, duration = 1400) => {
      if (scrambleCleanupRef.current) {
        scrambleCleanupRef.current();
        scrambleCleanupRef.current = null;
      }

      if (prefersReducedMotion) {
        return undefined;
      }

      let frameId;
      const startTime = performance.now();

      const update = (now) => {
        const progress = Math.min(1, (now - startTime) / duration);
        const revealCount = Math.floor(progress * targetText.length);

        let output = "";
        for (let i = 0; i < targetText.length; i++) {
          if (targetText[i] === " ") {
            output += " ";
          } else if (i < revealCount) {
            output += targetText[i];
          } else {
            output += CHARS[Math.floor(Math.random() * CHARS.length)];
          }
        }

        setText(output);
        if (progress < 1) {
          frameId = requestAnimationFrame(update);
        } else {
          scrambleCleanupRef.current = null;
        }
      };

      frameId = requestAnimationFrame(update);
      const cleanup = () => cancelAnimationFrame(frameId);
      scrambleCleanupRef.current = cleanup;
      return cleanup;
    },
    [prefersReducedMotion]
  );

  useEffect(() => {
    if (prefersReducedMotion) return undefined;
    const cleanup = runScramble(SUBTITLE_TEXT, 1600);
    return () => {
      cleanup?.();
      if (scrambleCleanupRef.current) {
        scrambleCleanupRef.current();
        scrambleCleanupRef.current = null;
      }
    };
  }, [prefersReducedMotion, runScramble]);

  const handleSubtitleEnter = () => {
    if (easterEggActive) {
      const nextIndex = (secretIndex + 1) % SECRET_MESSAGES.length;
      setSecretIndex(nextIndex);
      setCelebrationTick((n) => n + 1);
      runScramble(SECRET_MESSAGES[nextIndex], 950);
      return;
    }

    hoverCountRef.current += 1;

    if (hoverCountRef.current >= EASTER_EGG_HOVERS) {
      setEasterEggActive(true);
      setSecretIndex(0);
      setCelebrationTick((n) => n + 1);
      runScramble(SECRET_MESSAGES[0], 1100);
      return;
    }

    runScramble(SUBTITLE_TEXT, 1200);
  };

  const handleTriggerWave = () => {
    const nextIndex = (secretIndex + 1) % SECRET_MESSAGES.length;
    setSecretIndex(nextIndex);
    setCelebrationTick((n) => n + 1);
    runScramble(SECRET_MESSAGES[nextIndex], 900);
  };

  const handleResetEasterEgg = () => {
    hoverCountRef.current = 0;
    setEasterEggActive(false);
    setSecretIndex(0);
    runScramble(SUBTITLE_TEXT, 900);
  };

  // Permite ativar/alternar o Modo Laboratório via Palete de Comandos (Ctrl+K)
  useEffect(() => {
    const handleLabEvent = () => {
      hoverCountRef.current = EASTER_EGG_HOVERS;
      setEasterEggActive(true);
      setSecretIndex((prev) => {
        const next = (prev + 1) % SECRET_MESSAGES.length;
        runScramble(SECRET_MESSAGES[next], 950);
        return next;
      });
      setCelebrationTick((n) => n + 1);
    };

    window.addEventListener("ifhub:lab-mode", handleLabEvent);
    return () => window.removeEventListener("ifhub:lab-mode", handleLabEvent);
  }, [runScramble]);

  const currentTarget = easterEggActive ? SECRET_MESSAGES[secretIndex] : SUBTITLE_TEXT;
  const subtitleDisplay = prefersReducedMotion ? currentTarget : text;

  return (
    <section
      id="inicio"
      ref={heroRef}
      className={`hero ${easterEggActive ? "hero--lab-mode" : ""}`}
      aria-labelledby="hero-title"
    >
      <div className="hero__grid" aria-hidden="true" />
      <GridGlow celebrationTick={celebrationTick} rainbowMode={easterEggActive} />

      <motion.div
        className="hero__content"
        style={
          prefersReducedMotion
            ? undefined
            : { y: contentY, scale: contentScale, opacity: contentOpacity }
        }
      >
        <h1 id="hero-title" className="hero__title">
          IF<span className="hero__title-accent">Hub</span>
        </h1>

        <p className="hero__subtitle">
          <span
            className={`hero__subtitle-trigger ${easterEggActive ? "is-unlocked" : ""}`}
            onMouseEnter={handleSubtitleEnter}
            title={
              prefersReducedMotion
                ? undefined
                : easterEggActive
                  ? "Passe o mouse para outra mensagem do laboratório"
                  : "Passe o mouse para descodificar novamente"
            }
          >
            {subtitleDisplay}
          </span>
          <br />
          <a
            href={IFPR_CAMPUS_URL}
            target="_blank"
            rel="noopener noreferrer"
            className="hero__campus-link"
          >
            Campus Assis Chateaubriand · PR
          </a>
        </p>

        <div className="hero__actions">
          <Button to="/projetos" variant="primary" magnetic>
            Explorar acervo
          </Button>
          <Button to="/adicionar-site" variant="ghost" magnetic>
            Cadastrar projeto
          </Button>
        </div>

        <div className="hero__metrics" aria-label="Resumo do acervo">
          {stats ? (
            <Link to="/projetos" className="hero__metrics-pill">
              <span className="hero__metric">
                <strong>
                  <RollingNumber value={stats.projetos} />
                </strong>{" "}
                {stats.projetos === 1 ? "projeto" : "projetos"}
              </span>
              <span className="hero__metric-sep" aria-hidden="true">·</span>
              <span className="hero__metric">
                <strong>
                  <RollingNumber value={stats.turmas} />
                </strong>{" "}
                {stats.turmas === 1 ? "turma" : "turmas"}
              </span>
              <span className="hero__metric-sep" aria-hidden="true">·</span>
              <span className="hero__metric">
                <strong>
                  <RollingNumber value={stats.tecnologias} />
                </strong>{" "}
                {stats.tecnologias === 1 ? "tecnologia" : "tecnologias"}
              </span>
            </Link>
          ) : (
            <span className="hero__metrics-placeholder" aria-hidden="true" />
          )}
        </div>

        {easterEggActive && (
          <div className="hero__secret" role="status" aria-live="polite">
            <span className="hero__secret-prompt" aria-hidden="true">&gt;_</span>
            <span className="hero__secret-text">
              modo laboratório · todas as turmas no grid
            </span>
            <div className="hero__secret-actions">
              <button
                type="button"
                className="hero__secret-btn"
                onClick={handleTriggerWave}
              >
                Nova onda
              </button>
              <button
                type="button"
                className="hero__secret-btn hero__secret-btn--muted"
                onClick={handleResetEasterEgg}
              >
                Voltar ao normal
              </button>
            </div>
          </div>
        )}
      </motion.div>

      <motion.button
        type="button"
        className="hero__scroll-cue"
        style={prefersReducedMotion ? undefined : { opacity: cueOpacity }}
        onClick={handleScrollToVitrine}
        aria-label="Rolar para a vitrine de projetos em órbita"
      >
        <span>Destaques em órbita</span>
        <span className="hero__scroll-arrow" aria-hidden="true">↓</span>
      </motion.button>
    </section>
  );
}

export default Hero;
