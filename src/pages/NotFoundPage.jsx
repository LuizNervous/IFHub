import { useCallback, useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { motion, useReducedMotion } from "motion/react";
import { usePageTitle } from "../hooks/usePageTitle";
import GridGlow from "../componets/Hero/GridGlow";
import Button from "../componets/ui/Button";
import { playTick } from "../utils/labSound";
import "./NotFoundPage.css";

const CODE_CHARS = ["4", "0", "4"];
const LAB_GLYPHS = "01#$<>/?*";

function NotFoundPage() {
  usePageTitle("Página não encontrada");
  const navigate = useNavigate();
  const prefersReducedMotion = useReducedMotion();
  const [digits, setDigits] = useState(CODE_CHARS);
  const [pulseTick, setPulseTick] = useState(0);
  const timersRef = useRef([]);

  useEffect(() => {
    return () => {
      timersRef.current.forEach((id) => clearTimeout(id));
      timersRef.current = [];
    };
  }, []);

  const scrambleDigit = useCallback(
    (index) => {
      if (prefersReducedMotion) return;
      playTick();
      const target = CODE_CHARS[index];
      let step = 0;

      const run = () => {
        step += 1;
        if (step >= 5) {
          setDigits((prev) => prev.map((d, i) => (i === index ? target : d)));
          return;
        }
        const glyph = LAB_GLYPHS[Math.floor(Math.random() * LAB_GLYPHS.length)];
        setDigits((prev) => prev.map((d, i) => (i === index ? glyph : d)));
        const id = window.setTimeout(run, 55);
        timersRef.current.push(id);
      };

      run();
    },
    [prefersReducedMotion]
  );

  const handleDiscoverRandom = () => {
    playTick();
    setPulseTick((n) => n + 1);
    navigate("/projetos", { state: { autoShuffle: true } });
  };

  return (
    <section className="not-found" aria-labelledby="not-found-title">
      <div className="not-found__grid" aria-hidden="true" />
      <GridGlow celebrationTick={pulseTick} />

      <motion.div
        className="not-found__card"
        initial={{ opacity: 0, y: 18, scale: 0.97 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        transition={{ duration: 0.42, ease: [0.22, 1, 0.36, 1] }}
      >
        <p className="not-found__code" aria-hidden="true">
          {digits.map((digit, index) => (
            <motion.span
              key={index}
              className="not-found__digit"
              whileHover={prefersReducedMotion ? undefined : { y: -8, scale: 1.08 }}
              transition={{ type: "spring", stiffness: 420, damping: 20 }}
              onMouseEnter={() => scrambleDigit(index)}
            >
              {digit}
            </motion.span>
          ))}
        </p>

        <p className="not-found__kicker">Ficha fora do acervo</p>
        <h1 id="not-found-title" className="not-found__title">
          Esta página ainda não foi escrita
        </h1>
        <p className="not-found__text">
          O endereço que você abriu não existe na estante do IFHub — pode ter sido
          movido ou digitado com alguma letra trocada.
        </p>

        <div className="not-found__actions">
          <Button to="/projetos" variant="primary" magnetic>
            Voltar ao acervo
          </Button>
          <Button variant="ghost" onClick={handleDiscoverRandom}>
            Sortear um projeto
          </Button>
          <Button to="/sobre" variant="ghost">
            Abrir o livro
          </Button>
        </div>
      </motion.div>
    </section>
  );
}

export default NotFoundPage;
