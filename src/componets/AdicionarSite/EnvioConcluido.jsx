import { useEffect, useRef } from "react";
import { motion, useReducedMotion } from "motion/react";
import { playSuccess } from "../../utils/labSound";
import Button from "../ui/Button";

// Partículas sutis na paleta oficial das turmas celebrando o envio
const BURST_PARTICLES = [
  { angle: -90, dist: 62, color: "#4ade80", size: 6, delay: 0.28 },
  { angle: -62, dist: 74, color: "#38bdf8", size: 5, delay: 0.3 },
  { angle: -32, dist: 68, color: "#14b8a6", size: 6, delay: 0.31 },
  { angle: -8, dist: 78, color: "#a855f7", size: 5, delay: 0.29 },
  { angle: 22, dist: 64, color: "#f59e0b", size: 5, delay: 0.33 },
  { angle: 50, dist: 72, color: "#4ade80", size: 6, delay: 0.32 },
  { angle: 78, dist: 58, color: "#38bdf8", size: 4, delay: 0.34 },
  { angle: 112, dist: 62, color: "#14b8a6", size: 5, delay: 0.3 },
  { angle: 145, dist: 74, color: "#a855f7", size: 6, delay: 0.29 },
  { angle: 175, dist: 68, color: "#f59e0b", size: 5, delay: 0.32 },
  { angle: 205, dist: 76, color: "#38bdf8", size: 6, delay: 0.31 },
  { angle: 235, dist: 66, color: "#4ade80", size: 5, delay: 0.28 },
];

// Tela mostrada depois que o servidor confirma o recebimento.
// Importante: dizemos "recebemos e vamos analisar", NUNCA "publicado".
function EnvioConcluido({ titulo, onNovoEnvio }) {
  const tituloRef = useRef(null);
  const prefersReducedMotion = useReducedMotion();

  // Ao aparecer: volta ao topo, toca o chime opcional e leva o foco ao título.
  useEffect(() => {
    window.scrollTo({ top: 0, behavior: "instant" });
    playSuccess();
    tituloRef.current?.focus();
  }, []);

  return (
    <section className="done" aria-labelledby="done-title">
      <motion.div
        className="done__card"
        initial={{ opacity: 0, y: 18, scale: 0.97 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        transition={{ duration: 0.42, ease: [0.22, 1, 0.36, 1] }}
      >
        <div className="done__badge-wrap">
          {!prefersReducedMotion && (
            <div className="done__burst" aria-hidden="true">
              {BURST_PARTICLES.map((p, index) => {
                const rad = (p.angle * Math.PI) / 180;
                const tx = Math.cos(rad) * p.dist;
                const ty = Math.sin(rad) * p.dist;
                return (
                  <motion.span
                    key={index}
                    className="done__particle"
                    style={{
                      width: p.size,
                      height: p.size,
                      background: p.color,
                      boxShadow: `0 0 10px ${p.color}`,
                    }}
                    initial={{ x: 0, y: 0, scale: 0, opacity: 0 }}
                    animate={{
                      x: tx,
                      y: ty,
                      scale: [0, 1.2, 0.4],
                      opacity: [0, 1, 0],
                    }}
                    transition={{
                      duration: 0.78,
                      delay: p.delay,
                      ease: [0.16, 1, 0.3, 1],
                    }}
                  />
                );
              })}
            </div>
          )}

          <svg className="done__icon" viewBox="0 0 52 52" aria-hidden="true">
            <motion.circle
              className="done__circle"
              cx="26"
              cy="26"
              r="23"
              initial={{ pathLength: 0, opacity: 0.4 }}
              animate={{ pathLength: 1, opacity: 1 }}
              transition={{ duration: 0.52, ease: [0.22, 1, 0.36, 1] }}
            />
            <motion.path
              className="done__check"
              d="M15 27l8 8 14-16"
              initial={{ pathLength: 0 }}
              animate={{ pathLength: 1 }}
              transition={{ duration: 0.36, delay: 0.32, ease: [0.22, 1, 0.36, 1] }}
            />
          </svg>
        </div>

        <h1 id="done-title" ref={tituloRef} tabIndex={-1} className="done__title">
          Projeto enviado!
        </h1>
        <p className="done__text">
          Recebemos <strong>{titulo.trim()}</strong>. Ele está <strong>aguardando aprovação</strong> de um
          administrador e ainda não aparece no site.
        </p>

        <ol className="done__timeline">
          <li className="is-done">
            <span aria-hidden="true">✓</span> Enviado
          </li>
          <li className="is-current" aria-current="step">
            <span aria-hidden="true">2</span> Em análise
          </li>
          <li>
            <span aria-hidden="true">3</span> Publicado
          </li>
        </ol>

        <div className="done__actions">
          <Button to="/" variant="primary">
            Voltar ao início
          </Button>
          <Button variant="ghost" onClick={onNovoEnvio}>
            Enviar outro projeto
          </Button>
        </div>
      </motion.div>
    </section>
  );
}

export default EnvioConcluido;
