import { useEffect, useState } from "react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import "./RollingNumber.css";

const DIGITS = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9];

const WHEEL_SPRING = {
  type: "spring",
  stiffness: 260,
  damping: 26,
  mass: 0.72,
};

function DigitWheel({ digit }) {
  return (
    <motion.span
      className="rolling-number__slot"
      initial={{ opacity: 0, width: 0 }}
      animate={{ opacity: 1, width: "auto" }}
      exit={{ opacity: 0, width: 0 }}
      transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
      aria-hidden="true"
    >
      <span className="rolling-number__spacer">0</span>
      <motion.span
        className="rolling-number__wheel"
        initial={{ y: `${-digit * 10}%` }}
        animate={{ y: `${-digit * 10}%` }}
        transition={WHEEL_SPRING}
      >
        {DIGITS.map((n) => (
          <span key={n} className="rolling-number__digit">
            {n}
          </span>
        ))}
      </motion.span>
    </motion.span>
  );
}

/**
 * Contador numérico estilo odômetro com física de mola (Motion).
 * - value: número a exibir
 * - locale: formatação regional (padrão "pt-BR")
 * - active: se false (ex.: página do livro fechada), mantém 0 até ativar
 * - delayMs: atraso opcional antes de rolar ao ativar (útil após virada de página)
 */
function RollingNumber({
  value = 0,
  locale = "pt-BR",
  className = "",
  active = true,
  delayMs = 0,
}) {
  const prefersReducedMotion = useReducedMotion();
  const safeValue = Number.isFinite(Number(value)) ? Math.max(0, Math.round(Number(value))) : 0;
  const [revealed, setRevealed] = useState(() => active && delayMs === 0);
  const [prevActive, setPrevActive] = useState(active);

  if (active !== prevActive) {
    setPrevActive(active);
    if (!active) {
      setRevealed(false);
    } else if (delayMs <= 0) {
      setRevealed(true);
    }
  }

  useEffect(() => {
    if (!active || revealed) {
      return undefined;
    }

    if (prefersReducedMotion || delayMs <= 0) {
      const frame = requestAnimationFrame(() => setRevealed(true));
      return () => cancelAnimationFrame(frame);
    }

    const timer = setTimeout(() => setRevealed(true), delayMs);
    return () => clearTimeout(timer);
  }, [active, delayMs, prefersReducedMotion, revealed]);

  const effectiveValue = prefersReducedMotion ? safeValue : active && revealed ? safeValue : 0;
  const formattedTarget = safeValue.toLocaleString(locale);
  const formattedDisplay = effectiveValue.toLocaleString(locale);

  if (prefersReducedMotion) {
    return (
      <span className={`rolling-number ${className}`.trim()}>
        {formattedTarget}
      </span>
    );
  }

  const chars = Array.from(formattedDisplay);

  return (
    <span className={`rolling-number ${className}`.trim()}>
      <span className="visually-hidden">{formattedTarget}</span>
      <span className="rolling-number__track" aria-hidden="true">
        <AnimatePresence initial={false}>
          {chars.map((char, index) => {
            const placeFromRight = chars.length - 1 - index;
            if (char >= "0" && char <= "9") {
              return <DigitWheel key={`d-${placeFromRight}`} digit={Number(char)} />;
            }
            return (
              <motion.span
                key={`s-${placeFromRight}-${char}`}
                className="rolling-number__sep"
                initial={{ opacity: 0, width: 0 }}
                animate={{ opacity: 1, width: "auto" }}
                exit={{ opacity: 0, width: 0 }}
                transition={{ duration: 0.2 }}
              >
                {char}
              </motion.span>
            );
          })}
        </AnimatePresence>
      </span>
    </span>
  );
}

export default RollingNumber;
