import { useCallback, useRef, useState } from "react";
import { useMediaQuery } from "../../hooks/useMediaQuery";
import { IFPR_CAMPUS_URL } from "../../data/links";
import { playPageFlip } from "../../utils/labSound";
import Pagina from "./Pagina";
import {
  Sumario,
  FolhaRosto,
  CapOQueE,
  CapCriador,
  CapMantenedores,
  CapNumeros,
  CapComoFunciona,
  PaginaFinal,
} from "./Paginas";
import "./Sobre.css";

// Cada folha tem uma frente (página direita) e um verso (página esquerda).
// Guardamos COMPONENTES na lista: o React os desenha com <leaf.Front />.
const LEAVES = [
  { id: "folha-1", Front: FolhaRosto, frontNumber: null, Back: CapOQueE, backNumber: 2 },
  { id: "folha-2", Front: CapCriador, frontNumber: 3, Back: CapMantenedores, backNumber: 4 },
  { id: "folha-3", Front: CapNumeros, frontNumber: 5, Back: CapComoFunciona, backNumber: 6 },
];

const LAST_SPREAD = LEAVES.length; // 3: com 3 folhas viradas, chegamos ao fim
const DRAG_ACTIVATE_PX = 10;

// "spread" = em qual par de páginas o sumário deve nos levar
const CHAPTERS = [
  { numeral: "I", title: "O que é o IFHub?", page: 2, spread: 1 },
  { numeral: "II", title: "Quem criou", page: 3, spread: 1 },
  { numeral: "III", title: "Quem mantém", page: 4, spread: 2 },
  { numeral: "IV", title: "Em números", page: 5, spread: 2 },
  { numeral: "V", title: "Como funciona", page: 6, spread: 3 },
];

function Sobre() {
  // O estado principal do livro: qual par de páginas está aberto (0 a 3)
  const [spread, setSpread] = useState(0);
  const [dragLeaf, setDragLeaf] = useState(null); // { index, direction, angle }
  const bookRef = useRef(null);
  const dragSessionRef = useRef(null);

  // true no celular/tablet pequeno: lá o livro vira uma lista de cards
  const isFlat = useMediaQuery("(max-width: 960px)");
  const prefersReducedMotion = useMediaQuery("(prefers-reduced-motion: reduce)");
  const isBook = !isFlat;

  // Garante que o número nunca saia do intervalo 0..LAST_SPREAD
  const goTo = useCallback((number) => {
    const clamped = Math.min(LAST_SPREAD, Math.max(0, number));
    setSpread((prev) => {
      if (prev !== clamped) playPageFlip();
      return clamped;
    });
  }, []);

  const next = useCallback(() => goTo(spread + 1), [goTo, spread]);
  const prev = useCallback(() => goTo(spread - 1), [goTo, spread]);

  // Setas do teclado. O evento "borbulha" dos elementos internos até a seção.
  const handleKeyDown = (event) => {
    if (!isBook || event.altKey || event.ctrlKey || event.metaKey) return;
    if (event.key === "ArrowRight") next();
    if (event.key === "ArrowLeft") prev();
  };

  // ---------- Folhear arrastando a página com mouse ou toque ----------
  const handleBookPointerDown = (event) => {
    if (!isBook || prefersReducedMotion) return;
    if (event.pointerType === "mouse" && event.button !== 0) return;

    const target = event.target;
    if (target.closest?.("a, button, input, textarea, select, [role='button']")) return;

    const bookEl = bookRef.current;
    if (!bookEl) return;

    const rect = bookEl.getBoundingClientRect();
    const relX = (event.clientX - rect.left) / rect.width;

    let direction = null;
    let index = -1;

    if (relX >= 0.5 && spread < LAST_SPREAD) {
      direction = "next";
      index = spread;
    } else if (relX < 0.5 && spread > 0) {
      direction = "prev";
      index = spread - 1;
    }

    if (!direction) return;

    dragSessionRef.current = {
      pointerId: event.pointerId,
      direction,
      index,
      startX: event.clientX,
      startY: event.clientY,
      lastX: event.clientX,
      lastTime: performance.now(),
      velocity: 0,
      pageWidth: Math.max(220, rect.width * 0.5),
      lockedAxis: null,
      angle: direction === "next" ? 0 : -180,
    };
  };

  const handleBookPointerMove = (event) => {
    const session = dragSessionRef.current;
    if (!session || session.pointerId !== event.pointerId) return;

    const dx = event.clientX - session.startX;
    const dy = event.clientY - session.startY;

    if (!session.lockedAxis) {
      if (Math.abs(dx) >= DRAG_ACTIVATE_PX && Math.abs(dx) > Math.abs(dy) * 1.15) {
        session.lockedAxis = "x";
        window.getSelection?.()?.removeAllRanges();
        try {
          event.currentTarget.setPointerCapture(event.pointerId);
        } catch {
          // ignora se pointer capture não estiver disponível
        }
      } else if (Math.abs(dy) >= 10 && Math.abs(dy) >= Math.abs(dx)) {
        session.lockedAxis = "y";
        return;
      } else {
        return;
      }
    }

    if (session.lockedAxis !== "x") return;

    const now = performance.now();
    const dt = Math.max(1, now - session.lastTime);
    session.velocity = (event.clientX - session.lastX) / dt;
    session.lastX = event.clientX;
    session.lastTime = now;

    const rawAngle =
      session.direction === "next"
        ? (dx / session.pageWidth) * 180
        : -180 + (dx / session.pageWidth) * 180;

    const angle = Math.max(-180, Math.min(0, rawAngle));
    session.angle = angle;

    setDragLeaf({
      index: session.index,
      direction: session.direction,
      angle,
    });
  };

  const finishBookDrag = (event, cancelled = false) => {
    const session = dragSessionRef.current;
    if (!session || session.pointerId !== event.pointerId) return;
    dragSessionRef.current = null;

    if (event.currentTarget.hasPointerCapture?.(event.pointerId)) {
      try {
        event.currentTarget.releasePointerCapture(event.pointerId);
      } catch {
        // ignora
      }
    }

    if (session.lockedAxis !== "x") return;

    const { direction, angle, velocity } = session;
    setDragLeaf(null);

    if (cancelled) return;

    if (direction === "next" && (angle <= -55 || velocity <= -0.36)) {
      goTo(spread + 1);
    } else if (direction === "prev" && (angle >= -125 || velocity >= 0.36)) {
      goTo(spread - 1);
    }
  };

  const foldIntensity = dragLeaf
    ? Math.sin((Math.abs(dragLeaf.angle) * Math.PI) / 180)
    : 0;

  return (
    <section
      id="sobre"
      className="sobre"
      aria-labelledby="sobre-title"
      onKeyDown={handleKeyDown}
    >
      <div className="sobre__container">
        <header className="sobre__header">
          <p className="sobre__eyebrow">
            <a
              href={IFPR_CAMPUS_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="sobre__eyebrow-link"
            >
              IFPR · Campus Assis Chateaubriand
            </a>
          </p>
          <h1 id="sobre-title" className="sobre__title">
            Um livro escrito pelos alunos
          </h1>
        </header>

        <div className="book-wrap">
          <div
            ref={bookRef}
            className={`book ${isBook && !prefersReducedMotion ? "book--draggable" : ""} ${dragLeaf ? "is-dragging-page" : ""}`}
            style={{ "--book-fold-intensity": foldIntensity.toFixed(3) }}
            onPointerDown={handleBookPointerDown}
            onPointerMove={handleBookPointerMove}
            onPointerUp={(e) => finishBookDrag(e, false)}
            onPointerCancel={(e) => finishBookDrag(e, true)}
          >
            {/* Página fixa da esquerda: só aparece com o livro "fechado" no início */}
            <div className="book__half book__half--left">
              <Pagina side="left" inactive={isBook && spread !== 0}>
                <Sumario chapters={CHAPTERS} onSelect={goTo} />
              </Pagina>
            </div>

            {/* As folhas: cada uma decide sozinha se já foi virada ou está sendo arrastada */}
            {LEAVES.map((leaf, i) => {
              const flipped = i < spread;
              const isDraggingThis = dragLeaf?.index === i;

              const leafStyle = isDraggingThis
                ? {
                    zIndex: LEAVES.length + 5,
                    transform: `rotateY(${dragLeaf.angle.toFixed(1)}deg)`,
                    "--fold-shadow": (foldIntensity * 0.52).toFixed(3),
                  }
                : {
                    zIndex: flipped ? i + 1 : LEAVES.length - i,
                  };

              return (
                <div
                  key={leaf.id}
                  className={[
                    "leaf",
                    flipped ? "is-flipped" : "",
                    i === spread ? "is-next" : "",     // próxima a virar
                    i === spread - 1 ? "is-prev" : "", // última virada
                    isDraggingThis ? "is-dragging" : "",
                  ].join(" ")}
                  style={leafStyle}
                >
                  <Pagina
                    side="right"
                    number={leaf.frontNumber}
                    inactive={isBook && i !== spread}
                  >
                    <leaf.Front isActive={!isBook || i === spread} />
                  </Pagina>

                  <Pagina
                    side="left"
                    number={leaf.backNumber}
                    inactive={isBook && i !== spread - 1}
                  >
                    <leaf.Back isActive={!isBook || i === spread - 1} />
                  </Pagina>

                  {isDraggingThis && <span className="leaf__shade" aria-hidden="true" />}
                </div>
              );
            })}

            {/* Página fixa da direita: revelada quando todas as folhas viram */}
            <div className="book__half book__half--right">
              <Pagina side="right" number={7} inactive={isBook && spread !== LAST_SPREAD}>
                <PaginaFinal onRestart={() => goTo(0)} />
              </Pagina>
            </div>
          </div>
        </div>

        {/* Controles (escondidos no celular pelo CSS) */}
        <div className="sobre__controls">
          <button
            type="button"
            className="sobre__nav sobre__nav--prev"
            disabled={spread === 0}
            onClick={prev}
          >
            <span aria-hidden="true">←</span> Anterior
          </button>

          <div className="sobre__dots" role="group" aria-label="Ir para um par de páginas">
            {Array.from({ length: LAST_SPREAD + 1 }, (_, n) => (
              <button
                key={n}
                type="button"
                className={`sobre__dot ${n === spread ? "is-active" : ""}`}
                aria-label={`Páginas ${n + 1} de ${LAST_SPREAD + 1}`}
                aria-current={n === spread ? "true" : undefined}
                onClick={() => goTo(n)}
              />
            ))}
          </div>

          <button
            type="button"
            className="sobre__nav sobre__nav--next"
            disabled={spread === LAST_SPREAD}
            onClick={next}
          >
            Próxima <span aria-hidden="true">→</span>
          </button>
        </div>

        {/* Avisa leitores de tela sempre que o par de páginas muda */}
        <p className="visually-hidden" role="status">
          Páginas {spread + 1} de {LAST_SPREAD + 1}
        </p>

        <p className="sobre__hint">
          Dica: arraste a página para folhear ou use as setas ← → do teclado
        </p>
      </div>
    </section>
  );
}

export default Sobre;