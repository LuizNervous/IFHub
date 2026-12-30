import { memo, useCallback, useEffect, useRef, useState } from "react";
import { AnimatePresence, motion, useInView, useReducedMotion } from "motion/react";
import Tag from "../ui/Tag";
import Button from "../ui/Button";
import SafeImage from "../ui/SafeImage";
import LikeButton from "../ui/LikeButton";
import { getTurmaColor } from "../../utils/turmaColors";
import ProjetoModal from "./ProjetoModal";
import { getTechColor } from "../../data/technologies";
import { getInitials } from "../../utils/getInitials";
import { isSafeUrl } from "../../utils/isSafeUrl";
import "./ProjetoCard.css";

const MAX_TAGS = 3;
const MAX_AVATARS = 3;

const SHARED_CARD_SPRING = {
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

function ProjetoCard({
  project,
  liked = false,
  onToggleLike,
  onOpenDetails,
  isModalOpen = false,
  onSelectTag,
  activeTag = "",
  featured = false,
  featuredLabel = "",
  layoutIdPrefix = "",
  rouletteStatus = null,
  techPreviewState = null,
  revealOnScroll = false,
  revealDelay = 0,
}) {
  const {
    id, title, description, course, turma, image, url, repoUrl,
    tags = [], members = [], likes = 0,
  } = project;

  const [localDetailsOpen, setLocalDetailsOpen] = useState(false);
  const revealRef = useRef(null);
  const cardRef = useRef(null);
  const prefersReducedMotion = useReducedMotion();
  const inView = useInView(revealRef, {
    once: true,
    amount: "some",
    margin: "0px 0px -20px 0px",
  });
  const isRevealed = !revealOnScroll || Boolean(prefersReducedMotion) || inView;
  const tiltRef = useRef({
    frameId: null,
    rect: null,
    targetX: 0,
    targetY: 0,
    currentX: 0,
    currentY: 0,
    targetRx: 0,
    targetRy: 0,
    currentRx: 0,
    currentRy: 0,
  });

  const controlledModal = typeof onOpenDetails === "function";
  const sharedLayoutId =
    layoutIdPrefix && id != null ? `${layoutIdPrefix}-card-${id}` : undefined;

  const hasSite = url && isSafeUrl(url);
  const hasRepo = repoUrl && isSafeUrl(repoUrl);

  const turmaColor = getTurmaColor(turma);
  const accent = turmaColor || (tags[0] ? getTechColor(tags[0]) : undefined);
  const maxTags = featured ? 4 : MAX_TAGS;
  const visibleTags = tags.slice(0, maxTags);
  const hiddenTagsCount = tags.length - visibleTags.length;
  const visibleMembers = members.slice(0, MAX_AVATARS);
  const activeTagNorm = normalizar(activeTag);

  const stopTiltLoop = useCallback(() => {
    const state = tiltRef.current;
    if (state.frameId !== null) {
      cancelAnimationFrame(state.frameId);
      state.frameId = null;
    }
    state.rect = null;
  }, []);

  useEffect(() => stopTiltLoop, [stopTiltLoop]);

  const startTiltLoop = useCallback(() => {
    const state = tiltRef.current;
    if (state.frameId !== null) return;

    const step = () => {
      const card = cardRef.current;
      if (!card) {
        state.frameId = null;
        return;
      }

      const ease = 0.22;
      state.currentX += (state.targetX - state.currentX) * ease;
      state.currentY += (state.targetY - state.currentY) * ease;
      state.currentRx += (state.targetRx - state.currentRx) * ease;
      state.currentRy += (state.targetRy - state.currentRy) * ease;

      card.style.setProperty("--mouse-x", `${state.currentX.toFixed(1)}px`);
      card.style.setProperty("--mouse-y", `${state.currentY.toFixed(1)}px`);
      card.style.setProperty("--rotate-x", `${state.currentRx.toFixed(2)}deg`);
      card.style.setProperty("--rotate-y", `${state.currentRy.toFixed(2)}deg`);

      const remaining =
        Math.abs(state.targetX - state.currentX) +
        Math.abs(state.targetY - state.currentY) +
        Math.abs(state.targetRx - state.currentRx) +
        Math.abs(state.targetRy - state.currentRy);

      state.frameId = remaining > 0.08 ? requestAnimationFrame(step) : null;
    };

    state.frameId = requestAnimationFrame(step);
  }, []);

  const handlePointerEnter = (e) => {
    if (e.pointerType !== "mouse" || isModalOpen || rouletteStatus) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

    const card = e.currentTarget;
    const rect = card.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;

    const state = tiltRef.current;
    state.rect = rect;
    state.currentX = x;
    state.currentY = y;
    state.targetX = x;
    state.targetY = y;
    state.currentRx = 0;
    state.currentRy = 0;

    card.style.setProperty("--mouse-x", `${x.toFixed(1)}px`);
    card.style.setProperty("--mouse-y", `${y.toFixed(1)}px`);
    card.dataset.active = "true";
  };

  const handlePointerMove = (e) => {
    if (e.pointerType !== "mouse" || isModalOpen || rouletteStatus) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

    const card = e.currentTarget;
    const state = tiltRef.current;
    const rect = state.rect || card.getBoundingClientRect();
    state.rect = rect;

    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;
    const centerX = rect.width / 2 || 1;
    const centerY = rect.height / 2 || 1;
    const maxTilt = featured ? 1.6 : 4.2;

    state.targetX = x;
    state.targetY = y;
    state.targetRx = ((y - centerY) / centerY) * -maxTilt;
    state.targetRy = ((x - centerX) / centerX) * maxTilt;

    if (card.dataset.active !== "true") {
      card.dataset.active = "true";
    }
    startTiltLoop();
  };

  const handlePointerLeave = (e) => {
    stopTiltLoop();
    const card = e.currentTarget;
    card.style.setProperty("--rotate-x", "0deg");
    card.style.setProperty("--rotate-y", "0deg");
    card.dataset.active = "false";
  };

  const openModal = () => {
    stopTiltLoop();
    const card = cardRef.current;
    if (card) {
      card.style.setProperty("--rotate-x", "0deg");
      card.style.setProperty("--rotate-y", "0deg");
      card.dataset.active = "false";
    }

    if (controlledModal) {
      onOpenDetails(project);
      return;
    }

    setLocalDetailsOpen(true);
  };

  const closeLocalModal = () => {
    setLocalDetailsOpen(false);
  };

  const handleToggleLike = () => {
    onToggleLike?.(id);
  };

  return (
    <>
      <motion.div
        className="project-card__frame"
        layoutId={sharedLayoutId}
        transition={SHARED_CARD_SPRING}
        style={{ borderRadius: 18 }}
      >
        <div
          ref={revealRef}
          className={`project-card__reveal ${revealOnScroll ? "project-card__reveal--scroll" : ""}`}
          data-revealed={isRevealed ? "true" : "false"}
          style={revealOnScroll ? { "--reveal-delay": `${revealDelay}s` } : undefined}
        >
        <article
          ref={cardRef}
          className={`project-card ${featured ? "project-card--featured" : ""}`}
          data-active="false"
          data-roulette={rouletteStatus || undefined}
          data-tech-preview={techPreviewState || undefined}
          onPointerEnter={handlePointerEnter}
          onPointerMove={handlePointerMove}
          onPointerLeave={handlePointerLeave}
          style={{
            "--card-accent": accent,
            "--turma-badge-color": turmaColor,
          }}
        >
        <div className="project-card__glow" aria-hidden="true" />

        <div className="project-card__cover">
          <div className="project-card__cover-curtain">
            <div className="project-card__cover-media">
              <SafeImage
                src={image}
                alt={`Captura de tela do projeto ${title}`}
                loading="lazy"
                className="project-card__image"
                fallback={
                  <>
                    <span className="project-card__pattern" aria-hidden="true" />
                    <span className="project-card__initial" aria-hidden="true">
                      {title.charAt(0)}
                    </span>
                  </>
                }
              />
            </div>
          </div>

          <span className="project-card__badge">
            <span className="project-card__badge-dot" aria-hidden="true" />
            <span className="visually-hidden">Turma </span>
            {turma}
          </span>
        </div>

        <div className="project-card__body">
          <div className="project-card__meta-row">
            <p className="project-card__meta">{course}</p>
            {featured && featuredLabel && (
              <span className="project-card__featured-pill">
                <svg
                  width="12"
                  height="12"
                  viewBox="0 0 24 24"
                  fill="currentColor"
                  aria-hidden="true"
                >
                  <path d="M12 2 14.9 8.6 22 9.3 16.6 14 18.2 21 12 17.3 5.8 21 7.4 14 2 9.3 9.1 8.6 12 2Z" />
                </svg>
                {featuredLabel}
              </span>
            )}
          </div>

          <h3 className="project-card__title">
            {hasSite ? (
              <a
                href={url}
                className="project-card__link-area"
                target="_blank"
                rel="noopener noreferrer"
              >
                {title}
                <span className="project-card__arrow" aria-hidden="true">↗</span>
                <span className="visually-hidden"> (abre em nova aba)</span>
              </a>
            ) : (
              title
            )}
          </h3>

          <p className="project-card__description">{description}</p>

          <ul className="project-card__tags" aria-label="Tecnologias utilizadas">
            {visibleTags.map((tag) => {
              const isSelected = Boolean(activeTagNorm && normalizar(tag) === activeTagNorm);
              return (
                <li key={tag}>
                  <Tag
                    color={getTechColor(tag)}
                    active={isSelected}
                    onClick={onSelectTag ? () => onSelectTag(tag) : undefined}
                    title={
                      onSelectTag
                        ? isSelected
                          ? `Remover filtro ${tag}`
                          : `Filtrar acervo por ${tag}`
                        : undefined
                    }
                  >
                    {tag}
                  </Tag>
                </li>
              );
            })}
            {hiddenTagsCount > 0 && (
              <li>
                <span
                  className="project-card__more"
                  aria-label={`e mais ${hiddenTagsCount} tecnologias`}
                >
                  +{hiddenTagsCount}
                </span>
              </li>
            )}
          </ul>

          <div className="project-card__footer">
            <div className="project-card__row">
              {members.length > 0 ? (
                <div className="project-card__team">
                  <ul
                    className="project-card__avatars"
                    aria-label="Integrantes do projeto"
                  >
                    {visibleMembers.map((member) => {
                      const label = member.role
                        ? `${member.name} — ${member.role}`
                        : member.name;
                      return (
                        <li key={member.name} className="project-card__avatar-item">
                          <button
                            type="button"
                            className="project-card__avatar"
                            aria-label={`${label}. Ver ficha completa`}
                            onClick={openModal}
                          >
                            <span aria-hidden="true">{getInitials(member.name)}</span>
                          </button>
                          <span className="project-card__tooltip" aria-hidden="true">
                            <strong>{member.name}</strong>
                            {member.role && <span>{member.role}</span>}
                          </span>
                        </li>
                      );
                    })}
                  </ul>
                  <span className="project-card__team-text">
                    {members.length} {members.length === 1 ? "integrante" : "integrantes"}
                  </span>
                </div>
              ) : (
                <span />
              )}

              <LikeButton
                count={likes}
                liked={liked}
                onToggle={onToggleLike ? handleToggleLike : undefined}
                subject={title}
              />
            </div>

            <div className="project-card__actions">
              <Button
                variant="ghost"
                size="md"
                className="project-card__action project-card__action--details"
                aria-haspopup="dialog"
                onClick={openModal}
              >
                <span className="project-card__liquid" aria-hidden="true" />
                <span className="project-card__action-label">Saiba mais</span>
                <span className="project-card__arrow-track" aria-hidden="true">
                  <span className="project-card__arrow-glyph project-card__arrow-glyph--primary">
                    →
                  </span>
                  <span className="project-card__arrow-glyph project-card__arrow-glyph--secondary">
                    →
                  </span>
                </span>
                <span className="visually-hidden"> sobre {title}</span>
              </Button>

              {hasRepo && (
                <a
                  href={repoUrl}
                  className="project-card__action project-card__link"
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  <span className="project-card__hud project-card__hud--tl" aria-hidden="true" />
                  <span className="project-card__hud project-card__hud--tr" aria-hidden="true" />
                  <span className="project-card__hud project-card__hud--bl" aria-hidden="true" />
                  <span className="project-card__hud project-card__hud--br" aria-hidden="true" />
                  <svg
                    className="project-card__code-icon"
                    width="18"
                    height="18"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    aria-hidden="true"
                  >
                    <polyline className="project-card__code-left" points="8 6 2 12 8 18" />
                    <line className="project-card__code-slash" x1="13.5" y1="5" x2="10.5" y2="19" />
                    <polyline className="project-card__code-right" points="16 18 22 12 16 6" />
                  </svg>
                  <span className="project-card__action-label">Código</span>
                  <span className="visually-hidden">
                    {" "}de {title} (abre em nova aba)
                  </span>
                </a>
              )}
            </div>
          </div>
        </div>
        </article>
        </div>
      </motion.div>

      <AnimatePresence>
        {!controlledModal && localDetailsOpen && (
          <ProjetoModal
            key="local-project-modal"
            project={project}
            onClose={closeLocalModal}
            liked={liked}
            onToggleLike={handleToggleLike}
            onSelectTag={onSelectTag}
            activeTag={activeTag}
          />
        )}
      </AnimatePresence>
    </>
  );
}

export default memo(ProjetoCard);
