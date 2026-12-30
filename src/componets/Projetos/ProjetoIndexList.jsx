import { useRef, useState } from "react";
import { AnimatePresence, motion, useMotionValue, useReducedMotion, useSpring } from "motion/react";
import SafeImage from "../ui/SafeImage";
import Tag from "../ui/Tag";
import LikeButton from "../ui/LikeButton";
import { getTurmaColor } from "../../utils/turmaColors";
import { getTechColor } from "../../data/technologies";
import "./ProjetoIndexList.css";

const FLOAT_SPRING = { stiffness: 260, damping: 24, mass: 0.55 };
const TILT_SPRING = { stiffness: 220, damping: 22 };
const PREVIEW_WIDTH = 272;
const PREVIEW_HEIGHT = 186;

function normalizar(texto = "") {
  return String(texto)
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase();
}

function ProjetoIndexList({
  projects,
  likedIds,
  onToggleLike,
  onOpenDetails,
  onSelectTag,
  activeTag = "",
  roulette,
  isRouletteRunning = false,
  hoveredTechNorm = "",
  registerRowNode,
}) {
  const prefersReducedMotion = useReducedMotion();
  const [hoveredProject, setHoveredProject] = useState(null);
  const lastXRef = useRef(0);

  const rawX = useMotionValue(-400);
  const rawY = useMotionValue(-400);
  const rawRotate = useMotionValue(0);

  const springX = useSpring(rawX, FLOAT_SPRING);
  const springY = useSpring(rawY, FLOAT_SPRING);
  const springRotate = useSpring(rawRotate, TILT_SPRING);

  const activeTagNorm = normalizar(activeTag);

  const updateFloatPosition = (event) => {
    if (prefersReducedMotion || event.pointerType === "touch") return;
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    const offsetX = 24;
    const offsetY = 20;

    const targetX =
      event.clientX + offsetX + PREVIEW_WIDTH > vw - 16
        ? event.clientX - PREVIEW_WIDTH - offsetX
        : event.clientX + offsetX;

    const targetY = Math.max(
      84,
      Math.min(vh - PREVIEW_HEIGHT - 16, event.clientY - PREVIEW_HEIGHT * 0.45 + offsetY)
    );

    const dx = event.clientX - lastXRef.current;
    lastXRef.current = event.clientX;

    rawX.set(targetX);
    rawY.set(targetY);
    rawRotate.set(Math.max(-5, Math.min(5, dx * 0.25)));
  };

  const handleRowPointerEnter = (project, event) => {
    if (event.pointerType === "touch") return;
    lastXRef.current = event.clientX;
    updateFloatPosition(event);
    setHoveredProject(project);
  };

  const handleListPointerLeave = () => {
    setHoveredProject(null);
    rawRotate.set(0);
  };

  return (
    <div
      className={`projects-index ${isRouletteRunning ? "is-roulette-active" : ""}`}
      onPointerLeave={handleListPointerLeave}
    >
      <ul className="projects-index__list">
        <AnimatePresence mode="popLayout">
          {projects.map((project, index) => {
            const turmaColor = getTurmaColor(project.turma);
            const rouletteStatus =
              roulette?.activeId === project.id ? roulette.phase : null;
            const techPreviewState =
              hoveredTechNorm && !isRouletteRunning
                ? (project.tags || []).some((t) => normalizar(t) === hoveredTechNorm)
                  ? "match"
                  : "dimmed"
                : null;
            const visibleTags = (project.tags || []).slice(0, 3);
            const rowDelay = prefersReducedMotion ? 0 : (index % 6) * 0.045;

            return (
              <motion.li
                key={project.id}
                ref={(node) => registerRowNode?.(project.id, node)}
                layout="position"
                initial={prefersReducedMotion ? { opacity: 1 } : { opacity: 0, y: 20 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true, amount: 0.1 }}
                exit={{ opacity: 0, y: -6, transition: { duration: 0.16 } }}
                transition={{
                  layout: { type: "spring", stiffness: 380, damping: 34 },
                  opacity: { duration: 0.36, delay: rowDelay, ease: [0.22, 1, 0.36, 1] },
                  y: { duration: 0.42, delay: rowDelay, ease: [0.22, 1, 0.36, 1] },
                }}
                className="projects-index__item"
                style={{ "--row-accent": turmaColor }}
                data-roulette={rouletteStatus || undefined}
                data-tech-preview={techPreviewState || undefined}
                onPointerEnter={(e) => handleRowPointerEnter(project, e)}
                onPointerMove={updateFloatPosition}
              >
                <div
                  className="projects-index__row"
                  onClick={() => onOpenDetails(project)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" || e.key === " ") {
                      e.preventDefault();
                      onOpenDetails(project);
                    }
                  }}
                  role="button"
                  tabIndex={0}
                  aria-label={`Abrir detalhes do projeto ${project.title}`}
                >
                  <span className="projects-index__turma">
                    <span className="projects-index__dot" aria-hidden="true" />
                    {project.turma}
                  </span>

                  <div className="projects-index__main">
                    <h3 className="projects-index__title">{project.title}</h3>
                    <p className="projects-index__desc">{project.description}</p>
                  </div>

                  <ul
                    className="projects-index__tags"
                    aria-label="Tecnologias"
                    onClick={(e) => e.stopPropagation()}
                  >
                    {visibleTags.map((tag) => {
                      const isSelected = Boolean(
                        activeTagNorm && normalizar(tag) === activeTagNorm
                      );
                      return (
                        <li key={tag}>
                          <Tag
                            color={getTechColor(tag)}
                            active={isSelected}
                            onClick={onSelectTag ? () => onSelectTag(tag) : undefined}
                          >
                            {tag}
                          </Tag>
                        </li>
                      );
                    })}
                  </ul>

                  <div
                    className="projects-index__right"
                    onClick={(e) => e.stopPropagation()}
                  >
                    <LikeButton
                      count={project.likes ?? 0}
                      liked={likedIds.has(project.id)}
                      onToggle={() => onToggleLike(project.id)}
                      subject={project.title}
                    />
                    <span className="projects-index__arrow" aria-hidden="true">
                      →
                    </span>
                  </div>
                </div>
              </motion.li>
            );
          })}
        </AnimatePresence>
      </ul>

      {/* Preview flutuante com física de mola que acompanha o cursor no desktop */}
      {!prefersReducedMotion && (
        <AnimatePresence>
          {hoveredProject && (
            <motion.div
              className="projects-index__float"
              aria-hidden="true"
              style={{
                x: springX,
                y: springY,
                rotate: springRotate,
                "--float-accent": getTurmaColor(hoveredProject.turma),
              }}
              initial={{ opacity: 0, scale: 0.9 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.92 }}
              transition={{ duration: 0.16, ease: [0.22, 1, 0.36, 1] }}
            >
              <div className="projects-index__float-cover">
                <SafeImage
                  src={hoveredProject.image}
                  alt=""
                  className="projects-index__float-img"
                  fallback={
                    <span className="projects-index__float-initial">
                      {hoveredProject.title.charAt(0)}
                    </span>
                  }
                />
              </div>
              <div className="projects-index__float-meta">
                <span className="projects-index__float-turma">
                  {hoveredProject.turma}
                </span>
                <span className="projects-index__float-title">
                  {hoveredProject.title}
                </span>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      )}
    </div>
  );
}

export default ProjetoIndexList;
