import { useCallback, useEffect, useId, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { AnimatePresence, motion } from "motion/react";
import Tag from "../ui/Tag";
import Button from "../ui/Button";
import LikeButton from "../ui/LikeButton";
import { getTechColor } from "../../data/technologies";
import { isSafeUrl } from "../../utils/isSafeUrl";
import { isSafeImageSrc } from "../../utils/isSafeImageSrc";
import { getInitials } from "../../utils/getInitials";
import { playSuccess } from "../../utils/labSound";
import "./ProjetoModal.css";

const DRAG_ACTIVATE_PX = 12;
const DRAG_THRESHOLD_PX = 96;
const DRAG_FLICK_PX = 42;
const DRAG_FLICK_VELOCITY = 0.42;
const EXIT_DURATION_MS = 170;

const SHARED_MODAL_SPRING = {
  type: "spring",
  stiffness: 340,
  damping: 32,
  mass: 0.9,
};

function normalizar(texto = "") {
  return String(texto)
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase();
}

function rubberBand(dx, limit = 260) {
  const abs = Math.abs(dx);
  if (abs <= limit) return dx;
  const extra = (abs - limit) * 0.28;
  return Math.sign(dx) * (limit + extra);
}

async function copiarTexto(texto) {
  if (navigator.clipboard?.writeText) {
    await navigator.clipboard.writeText(texto);
    return;
  }

  const input = document.createElement("textarea");
  input.value = texto;
  input.setAttribute("readonly", "");
  input.style.position = "fixed";
  input.style.opacity = "0";
  document.body.appendChild(input);
  input.select();
  document.execCommand("copy");
  document.body.removeChild(input);
}

function ProjetoModal({
  project,
  onClose,
  liked,
  onToggleLike,
  onSelectTag,
  onSelectPerson,
  activeTag = "",
  onPrev,
  onNext,
  prevTitle,
  nextTitle,
  currentIndex,
  totalCount,
  navDirection = "none",
  layoutIdPrefix = "",
  canSharedReturn = false,
}) {
  const shellRef = useRef(null);
  const cardRef = useRef(null);
  const previousFocusRef = useRef(null);
  const copyTimerRef = useRef(null);
  const exitTimerRef = useRef(null);
  const snapTimerRef = useRef(null);
  const suppressBackdropRef = useRef(false);
  const pointerDownOnBackdropRef = useRef(false);
  const dragRef = useRef(null);
  const titleId = useId();

  const {
    id, title, description, course, turma, tags = [],
    image, url, repoUrl, advisor, likes = 0,
    members = [], highlights = [],
  } = project;

  const [prevProjectId, setPrevProjectId] = useState(id);
  const [imageFailed, setImageFailed] = useState(false);
  const [copied, setCopied] = useState(false);
  const [isDragging, setIsDragging] = useState(false);
  const [isSnapping, setIsSnapping] = useState(false);
  const [hasInteracted, setHasInteracted] = useState(false);
  const [dragIntent, setDragIntent] = useState(null); // "next" | "prev" | null
  const [exitDir, setExitDir] = useState(null); // "next" | "prev" | null

  if (id !== prevProjectId) {
    setPrevProjectId(id);
    setImageFailed(false);
    setCopied(false);
    setExitDir(null);
    setDragIntent(null);
    setIsDragging(false);
    setIsSnapping(false);
    setHasInteracted(false);
  }

  const hasSite = url && isSafeUrl(url);
  const hasRepo = repoUrl && isSafeUrl(repoUrl);
  const showImage = isSafeImageSrc(image) && !imageFailed;
  const activeTagNorm = normalizar(activeTag);
  const canBrowse = Boolean(onPrev && onNext && totalCount > 1);
  const sharedLayoutId =
    canSharedReturn && navDirection === "none" && layoutIdPrefix && id != null
      ? `${layoutIdPrefix}-card-${id}`
      : undefined;

  const resetDragCssVars = useCallback(() => {
    const card = cardRef.current;
    if (!card) return;
    card.style.removeProperty("--drag-x");
    card.style.removeProperty("--drag-rot");
    card.style.removeProperty("--drag-scale");
    card.style.removeProperty("--drag-opacity");
  }, []);

  // Salva e restaura foco para acessibilidade ao abrir/fechar o modal
  useEffect(() => {
    previousFocusRef.current = document.activeElement;
    shellRef.current?.focus({ preventScroll: true });

    return () => {
      if (copyTimerRef.current) clearTimeout(copyTimerRef.current);
      if (exitTimerRef.current) clearTimeout(exitTimerRef.current);
      if (snapTimerRef.current) clearTimeout(snapTimerRef.current);
      const prev = previousFocusRef.current;
      if (prev && typeof prev.focus === "function" && document.contains(prev)) {
        prev.focus({ preventScroll: true });
      }
    };
  }, []);

  // Ao trocar de projeto dentro do modal, volta o scroll interno para o topo e limpa vars de arraste.
  useEffect(() => {
    resetDragCssVars();
    if (cardRef.current) {
      cardRef.current.scrollTop = 0;
    }
  }, [id, resetDragCssVars]);

  const requestClose = useCallback(() => {
    onClose?.();
  }, [onClose]);

  const triggerNavigate = useCallback(
    (direction) => {
      if (!canBrowse) return;
      const go = direction === "next" ? onNext : onPrev;
      if (!go) return;

      if (exitTimerRef.current) {
        clearTimeout(exitTimerRef.current);
        exitTimerRef.current = null;
      }
      if (snapTimerRef.current) {
        clearTimeout(snapTimerRef.current);
        snapTimerRef.current = null;
      }

      const prefersReduced =
        typeof window !== "undefined" &&
        window.matchMedia("(prefers-reduced-motion: reduce)").matches;

      setIsDragging(false);
      setIsSnapping(false);
      setDragIntent(null);

      if (prefersReduced) {
        resetDragCssVars();
        setExitDir(null);
        go();
        return;
      }

      setExitDir(direction);
      exitTimerRef.current = setTimeout(() => {
        exitTimerRef.current = null;
        resetDragCssVars();
        setExitDir(null);
        go();
      }, EXIT_DURATION_MS);
    },
    [canBrowse, onNext, onPrev, resetDragCssVars]
  );

  // Atalhos globais de teclado enquanto o modal estiver aberto (Esc, ←, →)
  useEffect(() => {
    const handleGlobalKeyDown = (event) => {
      if (event.key === "Escape") {
        event.preventDefault();
        requestClose();
        return;
      }

      if (!canBrowse || event.altKey || event.ctrlKey || event.metaKey) return;
      if (event.key === "ArrowLeft") {
        event.preventDefault();
        triggerNavigate("prev");
      } else if (event.key === "ArrowRight") {
        event.preventDefault();
        triggerNavigate("next");
      }
    };

    window.addEventListener("keydown", handleGlobalKeyDown);
    return () => window.removeEventListener("keydown", handleGlobalKeyDown);
  }, [canBrowse, requestClose, triggerNavigate]);

  const isBackdropTarget = (target) =>
    target === shellRef.current ||
    target?.classList?.contains("modal-shell__backdrop") ||
    target?.classList?.contains("modal-shell__stage") ||
    target?.classList?.contains("modal-shell__center");

  const handleShellPointerDown = (event) => {
    pointerDownOnBackdropRef.current = isBackdropTarget(event.target);
  };

  const handleBackdropClick = (event) => {
    const startedOnBackdrop = pointerDownOnBackdropRef.current;
    pointerDownOnBackdropRef.current = false;

    if (suppressBackdropRef.current) {
      suppressBackdropRef.current = false;
      return;
    }

    if (startedOnBackdrop && isBackdropTarget(event.target)) {
      requestClose();
    }
  };

  // ---------- Arrastar o modal para o lado (PC com mouse e mobile com toque) ----------
  const handlePointerDown = (event) => {
    if (!canBrowse || exitDir) return;
    if (event.pointerType === "mouse" && event.button !== 0) return;

    // Não interfere em cliques em botões, links, tags ou na barra de rolagem do card
    const target = event.target;
    if (target.closest?.("button, a, input, textarea, select, [role='button']")) return;

    const card = cardRef.current;
    if (card && event.pointerType === "mouse") {
      const rect = card.getBoundingClientRect();
      // Deixa os últimos 16px à direita livres para arrastar a barra de rolagem vertical
      if (event.clientX > rect.right - 16) return;
      // Impede seleção de texto/drag nativo do navegador de cancelar o arraste com o mouse
      event.preventDefault();
    }

    if (snapTimerRef.current) {
      clearTimeout(snapTimerRef.current);
      snapTimerRef.current = null;
      setIsSnapping(false);
    }

    dragRef.current = {
      pointerId: event.pointerId,
      startX: event.clientX,
      startY: event.clientY,
      lastX: event.clientX,
      lastTime: performance.now(),
      velocity: 0,
      dx: 0,
      lockedAxis: null,
    };

    if (event.pointerType === "mouse") {
      try {
        event.currentTarget.setPointerCapture(event.pointerId);
      } catch {
        // ignora se o navegador não suportar capture nesse estado
      }
    }
  };

  const handlePointerMove = (event) => {
    const state = dragRef.current;
    if (!state || state.pointerId !== event.pointerId) return;

    const rawDx = event.clientX - state.startX;
    const rawDy = event.clientY - state.startY;

    if (!state.lockedAxis) {
      if (Math.abs(rawDx) >= DRAG_ACTIVATE_PX && Math.abs(rawDx) > Math.abs(rawDy) * 1.2) {
        state.lockedAxis = "x";
        setIsDragging(true);
        setHasInteracted(true);
        window.getSelection?.()?.removeAllRanges();
        try {
          event.currentTarget.setPointerCapture(event.pointerId);
        } catch {
          // alguns navegadores não permitem capture em estados sintéticos
        }
      } else if (Math.abs(rawDy) >= 10 && Math.abs(rawDy) >= Math.abs(rawDx)) {
        state.lockedAxis = "y";
        return;
      } else {
        return;
      }
    }

    if (state.lockedAxis !== "x") return;

    const now = performance.now();
    const dt = Math.max(1, now - state.lastTime);
    state.velocity = (event.clientX - state.lastX) / dt;
    state.lastX = event.clientX;
    state.lastTime = now;
    state.dx = rawDx;

    const visualDx = rubberBand(rawDx);
    const rot = Math.max(-7, Math.min(7, visualDx * 0.024));
    const scale = 1 - Math.min(Math.abs(visualDx) / 1450, 0.055);
    const opacity = 1 - Math.min(Math.abs(visualDx) / 860, 0.28);

    const card = cardRef.current;
    if (card) {
      card.style.setProperty("--drag-x", `${visualDx.toFixed(1)}px`);
      card.style.setProperty("--drag-rot", `${rot.toFixed(2)}deg`);
      card.style.setProperty("--drag-scale", scale.toFixed(4));
      card.style.setProperty("--drag-opacity", opacity.toFixed(3));
    }

    const nextIntent =
      rawDx >= DRAG_THRESHOLD_PX ? "next" : rawDx <= -DRAG_THRESHOLD_PX ? "prev" : null;
    setDragIntent((prev) => (prev === nextIntent ? prev : nextIntent));
  };

  const finishDrag = (event, cancelled = false) => {
    const state = dragRef.current;
    if (!state || state.pointerId !== event.pointerId) return;
    dragRef.current = null;

    if (event.currentTarget.hasPointerCapture?.(event.pointerId)) {
      try {
        event.currentTarget.releasePointerCapture(event.pointerId);
      } catch {
        // ignora
      }
    }

    if (state.lockedAxis !== "x") return;

    // Impede que soltar o mouse fora do card feche o modal por acidente
    suppressBackdropRef.current = true;
    setTimeout(() => {
      suppressBackdropRef.current = false;
    }, 90);

    const { dx, velocity } = state;
    // Puxar para a direita -> vai para o modal da direita (Próximo)
    // Puxar para a esquerda -> vai para o modal da esquerda (Anterior)
    const goNext =
      !cancelled && (dx >= DRAG_THRESHOLD_PX || (dx >= DRAG_FLICK_PX && velocity >= DRAG_FLICK_VELOCITY));
    const goPrev =
      !cancelled && (dx <= -DRAG_THRESHOLD_PX || (dx <= -DRAG_FLICK_PX && velocity <= -DRAG_FLICK_VELOCITY));

    if (goNext) {
      triggerNavigate("next");
      return;
    }

    if (goPrev) {
      triggerNavigate("prev");
      return;
    }

    // Não passou do ponto de troca: volta com mola suave para o centro
    setIsDragging(false);
    setDragIntent(null);
    setIsSnapping(true);
    resetDragCssVars();
    snapTimerRef.current = setTimeout(() => {
      snapTimerRef.current = null;
      setIsSnapping(false);
    }, 360);
  };

  const handleCopyShareLink = async () => {
    if (id == null) return;
    const shareUrl = `${window.location.origin}/projetos?projeto=${encodeURIComponent(id)}`;
    try {
      await copiarTexto(shareUrl);
      playSuccess();
      setCopied(true);
      if (copyTimerRef.current) clearTimeout(copyTimerRef.current);
      copyTimerRef.current = setTimeout(() => setCopied(false), 2200);
    } catch {
      setCopied(false);
    }
  };

  const handleTagClick = (tag) => {
    if (!onSelectTag) return;
    onSelectTag(tag);
  };

  const handlePersonClick = (name) => {
    if (!onSelectPerson || !name) return;
    onSelectPerson(name);
  };

  // Atualiza o título da aba enquanto a ficha do projeto está aberta
  useEffect(() => {
    if (!title) return undefined;
    const prevTitleDoc = document.title;
    document.title = `${title} · IFHub`;
    return () => {
      document.title = prevTitleDoc;
    };
  }, [title]);

  const canPlayEnter = !exitDir && !isDragging && !isSnapping && !hasInteracted;

  const cardClasses = [
    "modal",
    sharedLayoutId ? "modal--shared" : "",
    canBrowse ? "modal--draggable" : "",
    canPlayEnter && navDirection === "next" ? "is-entering-next" : "",
    canPlayEnter && navDirection === "prev" ? "is-entering-prev" : "",
    isDragging ? "is-dragging" : "",
    isSnapping ? "is-snapping" : "",
    exitDir ? `is-exiting-${exitDir}` : "",
  ]
    .filter(Boolean)
    .join(" ");

  const modalNode = (
    <motion.div
      ref={shellRef}
      role="dialog"
      aria-modal="true"
      aria-labelledby={titleId}
      tabIndex={-1}
      className="modal-shell"
      onPointerDown={handleShellPointerDown}
      onClick={handleBackdropClick}
    >
      <motion.div
        className="modal-shell__backdrop"
        aria-hidden="true"
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        transition={{ duration: 0.22, ease: "easeOut" }}
      />

      <div className="modal-shell__stage">
        {canBrowse && (
          <motion.button
            type="button"
            className={`modal-side-nav modal-side-nav--prev ${dragIntent === "prev" ? "is-armed" : ""}`}
            initial={{ opacity: 0, x: 12 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: 12, transition: { duration: 0.14 } }}
            transition={{ duration: 0.24, delay: 0.06, ease: [0.22, 1, 0.36, 1] }}
            onClick={() => triggerNavigate("prev")}
            aria-label={prevTitle ? `Projeto anterior: ${prevTitle}` : "Projeto anterior"}
          >
            <svg
              width="22"
              height="22"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2.1"
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden="true"
            >
              <path d="m15 18-6-6 6-6" />
            </svg>
            {prevTitle && (
              <span className="modal-side-nav__hint" aria-hidden="true">
                {prevTitle}
              </span>
            )}
          </motion.button>
        )}

        <div className="modal-shell__center">
          <motion.div
            className="modal-frame"
            layoutId={sharedLayoutId}
            transition={SHARED_MODAL_SPRING}
            initial={sharedLayoutId ? false : { opacity: 0, y: 18, scale: 0.965 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={
              sharedLayoutId
                ? { opacity: 1, transition: { duration: 0.28 } }
                : { opacity: 0, y: 12, scale: 0.96, transition: { duration: 0.18 } }
            }
            style={{ borderRadius: 20 }}
          >
            <div
              key={id ?? title}
              ref={cardRef}
              className={cardClasses}
              onPointerDown={handlePointerDown}
              onPointerMove={handlePointerMove}
              onPointerUp={(e) => finishDrag(e, false)}
              onPointerCancel={(e) => finishDrag(e, true)}
            >
            <div className="modal__content">
              <button
                type="button"
                className="modal__close"
                onClick={requestClose}
                aria-label="Fechar janela"
              >
                ×
              </button>

              {showImage && (
                <div className="modal__media">
                  <img
                    src={image}
                    alt=""
                    aria-hidden="true"
                    referrerPolicy="no-referrer"
                    draggable={false}
                    className="modal__media-blur"
                  />
                  <img
                    src={image}
                    alt={`Captura de tela do projeto ${title}`}
                    referrerPolicy="no-referrer"
                    draggable={false}
                    className="modal__media-image"
                    onError={() => setImageFailed(true)}
                  />
                </div>
              )}

              <div className="modal__body">
                <p className="modal__meta">
                  {course} · {turma}
                </p>
                <h2 id={titleId} className="modal__title">{title}</h2>
                <p className="modal__description">{description}</p>

                {members.length > 0 && (
                  <section className="modal__section">
                    <h3 className="modal__heading">Integrantes</h3>
                    <ul className="modal__members">
                      {members.map((member, index) => (
                        <li
                          key={member.name}
                          className="modal__member modal__stagger-item"
                          style={{ "--stagger-index": index }}
                        >
                          {onSelectPerson ? (
                            <button
                              type="button"
                              className="modal__member-btn"
                              onClick={() => handlePersonClick(member.name)}
                              title={`Ver projetos de ${member.name}`}
                            >
                              <span className="modal__avatar" aria-hidden="true">
                                {getInitials(member.name)}
                              </span>
                              <span className="modal__member-copy">
                                <span className="modal__member-name">{member.name}</span>
                                <span className="modal__member-role">{member.role}</span>
                              </span>
                              <span className="modal__member-arrow" aria-hidden="true">→</span>
                            </button>
                          ) : (
                            <>
                              <span className="modal__avatar" aria-hidden="true">
                                {getInitials(member.name)}
                              </span>
                              <span>
                                <span className="modal__member-name">{member.name}</span>
                                <span className="modal__member-role">{member.role}</span>
                              </span>
                            </>
                          )}
                        </li>
                      ))}
                    </ul>
                    {advisor && (
                      <p
                        className="modal__advisor modal__stagger-item"
                        style={{ "--stagger-index": members.length }}
                      >
                        Orientação:{" "}
                        {onSelectPerson ? (
                          <button
                            type="button"
                            className="modal__advisor-btn"
                            onClick={() => handlePersonClick(advisor)}
                            title={`Ver projetos orientados por ${advisor}`}
                          >
                            {advisor}
                          </button>
                        ) : (
                          <strong>{advisor}</strong>
                        )}
                      </p>
                    )}
                  </section>
                )}

                {highlights.length > 0 && (
                  <section className="modal__section">
                    <h3 className="modal__heading">Destaques</h3>
                    <ul className="modal__highlights">
                      {highlights.map((item, index) => (
                        <li
                          key={item}
                          className="modal__stagger-item"
                          style={{ "--stagger-index": members.length + 1 + index }}
                        >
                          {item}
                        </li>
                      ))}
                    </ul>
                  </section>
                )}

                <section className="modal__section">
                  <h3 className="modal__heading">Tecnologias</h3>
                  <ul className="modal__tags">
                    {tags.map((tag, index) => {
                      const isSelected = Boolean(activeTagNorm && normalizar(tag) === activeTagNorm);
                      return (
                        <li
                          key={tag}
                          className="modal__stagger-item"
                          style={{
                            "--stagger-index": members.length + highlights.length + 2 + index,
                          }}
                        >
                          <Tag
                            color={getTechColor(tag)}
                            active={isSelected}
                            onClick={onSelectTag ? () => handleTagClick(tag) : undefined}
                            title={onSelectTag ? `Ver projetos com ${tag}` : undefined}
                          >
                            {tag}
                          </Tag>
                        </li>
                      );
                    })}
                  </ul>
                </section>

                <div className="modal__actions">
                  {hasSite && (
                    <Button href={url} variant="primary" target="_blank" rel="noopener noreferrer">
                      Visitar projeto
                    </Button>
                  )}
                  {hasRepo && (
                    <Button href={repoUrl} variant="ghost" target="_blank" rel="noopener noreferrer">
                      Ver código
                    </Button>
                  )}
                  {id != null && (
                    <button
                      type="button"
                      className={`modal__share ${copied ? "is-copied" : ""}`}
                      onClick={handleCopyShareLink}
                    >
                      <AnimatePresence mode="wait" initial={false}>
                        {copied ? (
                          <motion.svg
                            key="share-check"
                            width="15"
                            height="15"
                            viewBox="0 0 24 24"
                            fill="none"
                            stroke="currentColor"
                            strokeWidth="2.3"
                            strokeLinecap="round"
                            strokeLinejoin="round"
                            aria-hidden="true"
                            initial={{ scale: 0.75, opacity: 0 }}
                            animate={{ scale: 1, opacity: 1 }}
                            exit={{ scale: 0.75, opacity: 0 }}
                            transition={{ duration: 0.16 }}
                          >
                            <motion.path
                              d="M20 6 9 17l-5-5"
                              initial={{ pathLength: 0 }}
                              animate={{ pathLength: 1 }}
                              transition={{ duration: 0.28, ease: [0.22, 1, 0.36, 1] }}
                            />
                          </motion.svg>
                        ) : (
                          <motion.svg
                            key="share-link"
                            width="15"
                            height="15"
                            viewBox="0 0 24 24"
                            fill="none"
                            stroke="currentColor"
                            strokeWidth="2"
                            strokeLinecap="round"
                            strokeLinejoin="round"
                            aria-hidden="true"
                            initial={{ scale: 0.8, opacity: 0 }}
                            animate={{ scale: 1, opacity: 1 }}
                            exit={{ scale: 0.8, opacity: 0 }}
                            transition={{ duration: 0.14 }}
                          >
                            <path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71" />
                            <path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71" />
                          </motion.svg>
                        )}
                      </AnimatePresence>
                      <span>{copied ? "Link copiado" : "Copiar link"}</span>
                    </button>
                  )}
                  <div className="modal__like">
                    <LikeButton
                      count={likes}
                      liked={liked}
                      onToggle={onToggleLike}
                      subject={title}
                    />
                  </div>
                </div>
              </div>

              {canBrowse && (
                <nav className="modal__mobile-pager" aria-label="Navegar entre projetos">
                  <button
                    type="button"
                    className="modal__mobile-btn"
                    onClick={() => triggerNavigate("prev")}
                    aria-label={prevTitle ? `Projeto anterior: ${prevTitle}` : "Projeto anterior"}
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
                      <path d="m15 18-6-6 6-6" />
                    </svg>
                    <span>Anterior</span>
                  </button>

                  <span className="modal__mobile-count">
                    {currentIndex + 1} / {totalCount}
                  </span>

                  <button
                    type="button"
                    className="modal__mobile-btn"
                    onClick={() => triggerNavigate("next")}
                    aria-label={nextTitle ? `Próximo projeto: ${nextTitle}` : "Próximo projeto"}
                  >
                    <span>Próximo</span>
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
                      <path d="m9 18 6-6-6-6" />
                    </svg>
                  </button>
                </nav>
              )}
            </div>
            </div>
          </motion.div>

          {canBrowse && (
            <motion.div
              className="modal-shell__caption"
              aria-live="polite"
              initial={{ opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: 6, transition: { duration: 0.14 } }}
              transition={{ duration: 0.24, delay: 0.08 }}
            >
              <span className="modal-shell__count">
                {currentIndex + 1} / {totalCount}
              </span>
              <span aria-hidden="true">·</span>
              <span className="modal-shell__tip">
                Arraste para o lado ou use ← →
              </span>
            </motion.div>
          )}
        </div>

        {canBrowse && (
          <motion.button
            type="button"
            className={`modal-side-nav modal-side-nav--next ${dragIntent === "next" ? "is-armed" : ""}`}
            initial={{ opacity: 0, x: -12 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: -12, transition: { duration: 0.14 } }}
            transition={{ duration: 0.24, delay: 0.06, ease: [0.22, 1, 0.36, 1] }}
            onClick={() => triggerNavigate("next")}
            aria-label={nextTitle ? `Próximo projeto: ${nextTitle}` : "Próximo projeto"}
          >
            <svg
              width="22"
              height="22"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2.1"
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden="true"
            >
              <path d="m9 18 6-6-6-6" />
            </svg>
            {nextTitle && (
              <span className="modal-side-nav__hint" aria-hidden="true">
                {nextTitle}
              </span>
            )}
          </motion.button>
        )}
      </div>

      <span className="visually-hidden" role="status" aria-live="polite">
        {copied ? `Link do projeto ${title} copiado para a área de transferência.` : ""}
      </span>
    </motion.div>
  );

  if (typeof document === "undefined") {
    return modalNode;
  }

  return createPortal(modalNode, document.body);
}

export default ProjetoModal;
