import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { listarProjetos } from "../../services/projetosService";
import { projects as fallbackProjects } from "../../data/sites";
import SafeImage from "../ui/SafeImage";
import { getTurmaColor } from "../../utils/turmaColors";
import ProjetoModal from "../Projetos/ProjetoModal";
import { isSafeUrl } from "../../utils/isSafeUrl";
import { playOrbitSelect } from "../../utils/labSound";
import SoundWaveToggle from "./SoundWaveToggle";
import { getRelativeOffset, useOrbitCarousel } from "./useOrbitCarousel";
import "./VitrineOrbital.css";

const MAX_ORBIT_PROJECTS = 8;

// Seleciona uma curadoria diversa de até 8 projetos para a vitrine orbital:
// prioriza o mais curtido no destaque e intercala turmas diferentes para dar voz ao campus todo.
function curarProjetosVitrine(lista, limite = MAX_ORBIT_PROJECTS) {
  if (!Array.isArray(lista) || lista.length <= limite) {
    return Array.isArray(lista) ? lista : [];
  }

  const escolhidos = [];
  const usados = new Set();

  const maisCurtido = [...lista].sort((a, b) => (b.likes ?? 0) - (a.likes ?? 0))[0];
  if (maisCurtido) {
    escolhidos.push(maisCurtido);
    usados.add(maisCurtido.id);
  }

  // Agrupa o restante por turma (mantendo ordem de mais recentes / curtidos)
  const porTurma = new Map();
  for (const projeto of lista) {
    if (usados.has(projeto.id)) continue;
    const chave = projeto.turma || "Geral";
    if (!porTurma.has(chave)) porTurma.set(chave, []);
    porTurma.get(chave).push(projeto);
  }

  const filas = Array.from(porTurma.values());
  let houveAdicao = true;
  while (escolhidos.length < limite && houveAdicao) {
    houveAdicao = false;
    for (const fila of filas) {
      if (escolhidos.length >= limite) break;
      const proximo = fila.shift();
      if (proximo && !usados.has(proximo.id)) {
        escolhidos.push(proximo);
        usados.add(proximo.id);
        houveAdicao = true;
      }
    }
  }

  return escolhidos;
}

function VitrineOrbital({
  projects: externalProjects = null,
  status: externalStatus = null,
  totalCatalogCount = null,
  likedIds = null,
  onToggleLike = null,
}) {
  const prefersReducedMotion = Boolean(useReducedMotion());
  const navigate = useNavigate();
  const [internalProjects, setInternalProjects] = useState([]);
  const [internalStatus, setInternalStatus] = useState("loading");
  const [modalProjectId, setModalProjectId] = useState(null);
  const [modalNavDirection, setModalNavDirection] = useState("none");
  const [isInView, setIsInView] = useState(true);
  const [isTabVisible, setIsTabVisible] = useState(
    () => typeof document === "undefined" || document.visibilityState === "visible"
  );
  const [isHovered, setIsHovered] = useState(false);
  const [isFocusWithin, setIsFocusWithin] = useState(false);

  const sectionRef = useRef(null);
  const bladeRefs = useRef([]);
  const pointerShiftRef = useRef(0);
  const latestPosRef = useRef(0);
  const resumeTimerRef = useRef(null);

  const isControlled = Array.isArray(externalProjects);
  const rawProjects = isControlled ? externalProjects : internalProjects;
  const status = externalStatus ?? internalStatus;

  const projects = useMemo(
    () => curarProjetosVitrine(rawProjects, MAX_ORBIT_PROJECTS),
    [rawProjects]
  );

  const count = projects.length;
  const totalCount = totalCatalogCount ?? rawProjects.length;
  const isCuratedSubset = totalCount > count;
  const isModalOpen = modalProjectId !== null;

  useEffect(() => {
    if (isControlled) return undefined;
    let cancelado = false;

    async function carregar() {
      try {
        const lista = await listarProjetos();
        if (cancelado) return;
        setInternalProjects(Array.isArray(lista) ? lista : []);
        setInternalStatus("ready");
      } catch (err) {
        if (cancelado) return;
        if (import.meta.env.DEV) {
          console.warn("Vitrine orbital usando dados locais em desenvolvimento:", err);
          setInternalProjects(fallbackProjects);
          setInternalStatus("ready");
        } else {
          console.error("Erro ao carregar projetos na vitrine:", err);
          setInternalStatus("error");
        }
      }
    }

    carregar();
    return () => {
      cancelado = true;
    };
  }, [isControlled]);

  // Pausa automaticamente quando a seção sai da tela ou a aba fica em segundo plano
  useEffect(() => {
    const el = sectionRef.current;
    if (!el || status !== "ready") return undefined;

    const observer = new IntersectionObserver(
      ([entry]) => setIsInView(Boolean(entry?.isIntersecting)),
      { threshold: 0.45 }
    );
    observer.observe(el);

    const handleVisibility = () => {
      setIsTabVisible(document.visibilityState === "visible");
    };
    document.addEventListener("visibilitychange", handleVisibility);

    return () => {
      observer.disconnect();
      document.removeEventListener("visibilitychange", handleVisibility);
    };
  }, [status]);

  useEffect(() => {
    return () => {
      if (resumeTimerRef.current) clearTimeout(resumeTimerRef.current);
    };
  }, []);

  const paintBlades = useCallback(
    (pos, _vel, meta) => {
      latestPosRef.current = pos;
      const total = meta?.count ?? count;
      const isLoop = meta?.infinite ?? total >= 5;
      const vw = typeof window !== "undefined" ? window.innerWidth : 1280;
      const isCompact = vw < 760;
      const baseGap = isCompact ? 172 : Math.min(280, vw * 0.22);

      for (let i = 0; i < total; i++) {
        const el = bladeRefs.current[i];
        if (!el) continue;

        const offset = getRelativeOffset(i, pos, total, isLoop);
        const abs = Math.abs(offset);
        const maxVisible = isCompact ? 2.4 : 3.5;

        if (abs > maxVisible) {
          el.style.opacity = "0";
          el.style.pointerEvents = "none";
          el.style.visibility = "hidden";
          continue;
        }

        // Arco orbital elegante com lâminas inclinadas em perspectiva 3D
        const sign = Math.sign(offset);
        const x =
          sign === 0
            ? 0
            : sign * (Math.min(abs, 1) * baseGap * 1.18 + Math.max(0, abs - 1) * baseGap * 0.56);
        const y = Math.pow(abs, 1.45) * (isCompact ? 16 : 24);
        const z = -Math.pow(abs, 1.08) * (isCompact ? 105 : 145);
        const rotateY = -sign * Math.min(58, Math.pow(abs, 0.88) * 48);
        const rotateZ = offset * 1.8;
        const scale = Math.max(0.72, 1.02 - abs * 0.09);
        const focus = Math.max(0, 1 - abs * 1.3);
        const opacity = Math.max(0, 1 - Math.max(0, abs - 2.15) * 0.8);
        const sheenX = 50 + offset * 28 + pointerShiftRef.current * 14;

        el.style.visibility = "visible";
        el.style.pointerEvents = "auto";
        el.style.opacity = opacity.toFixed(3);
        el.style.zIndex = String(Math.round(60 - abs * 10));
        el.style.transform = `translate3d(${x.toFixed(1)}px, ${y.toFixed(1)}px, ${z.toFixed(1)}px) rotateY(${rotateY.toFixed(1)}deg) rotateZ(${rotateZ.toFixed(2)}deg) scale(${scale.toFixed(3)})`;
        el.style.setProperty("--blade-focus", focus.toFixed(3));
        el.style.setProperty("--sheen-x", `${sheenX.toFixed(1)}%`);
      }
    },
    [count]
  );

  const shouldAutoPlay =
    status === "ready" &&
    count > 1 &&
    isInView &&
    isTabVisible &&
    !isHovered &&
    !isFocusWithin &&
    !isModalOpen &&
    !prefersReducedMotion;

  const { activeIndex, isDragging, didDragRef, stageProps, stepBy, goToIndex } =
    useOrbitCarousel({
      count,
      stepPx: 215,
      autoPlay: shouldAutoPlay,
      autoSpeed: 0.21,
      reducedMotion: prefersReducedMotion,
      onFrame: paintBlades,
    });

  useEffect(() => {
    const onResize = () =>
      paintBlades(latestPosRef.current, 0, { count, infinite: count >= 5 });
    window.addEventListener("resize", onResize);
    return () => window.removeEventListener("resize", onResize);
  }, [count, paintBlades]);

  const handleOpenProject = useCallback((project) => {
    if (!project?.id) return;
    playOrbitSelect();
    setModalNavDirection("none");
    setModalProjectId(project.id);
  }, []);

  const handleCloseModal = useCallback(() => {
    setModalNavDirection("none");
    setModalProjectId(null);
  }, []);

  const handleSelectTagFromModal = useCallback(
    (tech) => {
      setModalProjectId(null);
      navigate(`/projetos?tech=${encodeURIComponent(tech)}`);
    },
    [navigate]
  );

  const handleSelectPersonFromModal = useCallback(
    (personName) => {
      setModalProjectId(null);
      navigate(`/projetos?q=${encodeURIComponent(personName)}`);
    },
    [navigate]
  );

  const modalProject = useMemo(() => {
    if (modalProjectId == null) return null;
    return projects.find((p) => p.id === modalProjectId) || null;
  }, [projects, modalProjectId]);

  const activeModalIndex = useMemo(() => {
    if (!modalProject) return -1;
    return projects.findIndex((p) => p.id === modalProject.id);
  }, [modalProject, projects]);

  const navigateModal = useCallback(
    (step) => {
      if (projects.length <= 1 || activeModalIndex < 0) return;
      const nextIndex = (activeModalIndex + step + projects.length) % projects.length;
      const target = projects[nextIndex];
      if (!target) return;
      setModalNavDirection(step > 0 ? "next" : "prev");
      setModalProjectId(target.id);
      goToIndex(nextIndex);
    },
    [projects, activeModalIndex, goToIndex]
  );

  const prevModalProject =
    projects.length > 1 && activeModalIndex >= 0
      ? projects[(activeModalIndex - 1 + projects.length) % projects.length]
      : null;

  const nextModalProject =
    projects.length > 1 && activeModalIndex >= 0
      ? projects[(activeModalIndex + 1) % projects.length]
      : null;

  const handleCardPointerEnter = (event) => {
    if (event.pointerType === "touch") return;
    if (resumeTimerRef.current) {
      clearTimeout(resumeTimerRef.current);
      resumeTimerRef.current = null;
    }
    setIsHovered(true);
  };

  const handleCardPointerLeave = (event) => {
    if (event.pointerType === "touch") return;
    if (event.relatedTarget?.closest?.(".orbit-blade")) return;
    pointerShiftRef.current = 0;
    paintBlades(latestPosRef.current, 0, { count, infinite: count >= 5 });
    if (resumeTimerRef.current) clearTimeout(resumeTimerRef.current);
    resumeTimerRef.current = window.setTimeout(() => {
      setIsHovered(false);
    }, 220);
  };

  const handleStageMouseMove = (event) => {
    if (prefersReducedMotion || event.pointerType === "touch") return;
    const rect = event.currentTarget.getBoundingClientRect();
    pointerShiftRef.current =
      ((event.clientX - rect.left) / Math.max(1, rect.width) - 0.5) * 2;
    if (!isDragging) {
      paintBlades(latestPosRef.current, 0, { count, infinite: count >= 5 });
    }
  };

  const handleBladeClick = (index, project) => {
    if (didDragRef.current) return;
    if (index === activeIndex) {
      handleOpenProject(project);
    } else {
      goToIndex(index);
    }
  };

  if (status === "error") return null;

  if (status === "loading") {
    return (
      <section
        id="vitrine"
        className="vitrine-orbital vitrine-orbital--loading"
        aria-busy="true"
        aria-label="Carregando vitrine de projetos"
      >
        <div className="vitrine-orbital__loader" />
      </section>
    );
  }

  const activeProject = projects[activeIndex] || projects[0];
  if (!activeProject) return null;

  const activeColor = getTurmaColor(activeProject.turma);
  const hasSite = activeProject.url && isSafeUrl(activeProject.url);
  const isPaused = isHovered || isFocusWithin || isDragging || isModalOpen;

  return (
    <section
      id="vitrine"
      ref={sectionRef}
      className={`vitrine-orbital ${isDragging ? "is-dragging" : ""} ${isPaused ? "is-paused" : ""}`}
      style={{ "--active-accent": activeColor }}
      aria-label="Vitrine interativa de projetos em destaque do IFHub"
    >
      <div className="vitrine-orbital__ambient" aria-hidden="true" />
      <div className="vitrine-orbital__grid" aria-hidden="true" />

      <div
        className="vitrine-orbital__inner"
        onFocusCapture={(e) => {
          if (e.target.matches?.(":focus-visible")) {
            setIsFocusWithin(true);
          }
        }}
        onBlurCapture={(e) => {
          if (!e.currentTarget.contains(e.relatedTarget)) {
            setIsFocusWithin(false);
          }
        }}
      >
        <div className="vitrine-orbital__topbar">
          <div className="vitrine-orbital__topbar-left">
            <span className="vitrine-orbital__kicker">
              {isCuratedSubset ? "Destaques na estante" : "Vitrine do campus"}
            </span>
            <span className="vitrine-orbital__topbar-sep" aria-hidden="true">·</span>
            <span className="vitrine-orbital__status">
              <span className="vitrine-orbital__status-dot" aria-hidden="true" />
              <span>
                {isPaused || prefersReducedMotion ? "Controle livre" : "Em órbita"}
              </span>
            </span>
          </div>
          <SoundWaveToggle compact />
        </div>

        <div className="vitrine-orbital__readout">
          <AnimatePresence mode="wait">
            <motion.div
              key={activeProject.id}
              className="vitrine-orbital__meta"
              initial={prefersReducedMotion ? { opacity: 1 } : { opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, y: -8 }}
              transition={{ duration: 0.24, ease: [0.22, 1, 0.36, 1] }}
            >
              <span className="vitrine-orbital__turma">
                <span className="vitrine-orbital__turma-dot" aria-hidden="true" />
                {activeProject.turma}
              </span>
              <h2 className="vitrine-orbital__title">{activeProject.title}</h2>
              <p className="vitrine-orbital__desc">{activeProject.description}</p>
              <div className="vitrine-orbital__actions">
                {hasSite && (
                  <a
                    href={activeProject.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="vitrine-orbital__btn vitrine-orbital__btn--primary"
                  >
                    <span className="vitrine-orbital__liquid" aria-hidden="true" />
                    <span className="vitrine-orbital__btn-label">Abrir site</span>
                    <span className="vitrine-orbital__arrow-track vitrine-orbital__arrow-track--diag" aria-hidden="true">
                      <span className="vitrine-orbital__arrow-glyph vitrine-orbital__arrow-glyph--primary">↗</span>
                      <span className="vitrine-orbital__arrow-glyph vitrine-orbital__arrow-glyph--secondary">↗</span>
                    </span>
                    <span className="visually-hidden"> (abre em nova aba)</span>
                  </a>
                )}
                <button
                  type="button"
                  data-no-drag="true"
                  className="vitrine-orbital__btn vitrine-orbital__btn--ghost"
                  onClick={() => handleOpenProject(activeProject)}
                >
                  <span className="vitrine-orbital__btn-label">Ver ficha completa</span>
                  <span className="vitrine-orbital__ghost-arrow" aria-hidden="true">→</span>
                </button>
              </div>
            </motion.div>
          </AnimatePresence>
        </div>

        <div
          {...stageProps}
          className="vitrine-orbital__stage"
          role="region"
          aria-roledescription="carrossel"
          aria-label="Carrossel de projetos em destaque do IFHub — passe o mouse para pausar e arraste para navegar"
          tabIndex={0}
          onPointerMove={(e) => {
            stageProps.onPointerMove(e);
            handleStageMouseMove(e);
          }}
        >
          {projects.map((project, index) => {
            const turmaColor = getTurmaColor(project.turma);
            const isCenter = index === activeIndex;

            return (
              <button
                key={project.id}
                ref={(node) => {
                  bladeRefs.current[index] = node;
                }}
                type="button"
                className={`orbit-blade ${isCenter ? "is-center" : ""}`}
                style={{ "--blade-accent": turmaColor }}
                aria-label={
                  isCenter
                    ? `${project.title} (${project.turma}) — abrir ficha completa`
                    : `Centralizar ${project.title} (${project.turma})`
                }
                aria-current={isCenter ? "true" : undefined}
                onPointerEnter={handleCardPointerEnter}
                onPointerLeave={handleCardPointerLeave}
                onClick={() => handleBladeClick(index, project)}
              >
                <span className="orbit-blade__spine orbit-blade__spine--left" aria-hidden="true" />
                <span className="orbit-blade__spine orbit-blade__spine--right" aria-hidden="true" />
                <span className="orbit-blade__glass">
                  <SafeImage
                    src={project.image}
                    alt=""
                    loading="lazy"
                    className="orbit-blade__img"
                    fallback={
                      <span className="orbit-blade__fallback" aria-hidden="true">
                        <span>{project.title.charAt(0)}</span>
                      </span>
                    }
                  />
                  <span className="orbit-blade__refraction" aria-hidden="true" />
                  <span className="orbit-blade__badge" aria-hidden="true">
                    {project.turma}
                  </span>
                </span>
              </button>
            );
          })}
        </div>

        <div className="vitrine-orbital__footer">
          <div className="vitrine-orbital__controls">
            <button
              type="button"
              data-no-drag="true"
              className="vitrine-orbital__nav-btn vitrine-orbital__nav-btn--prev"
              onClick={() => stepBy(-1)}
              disabled={count <= 1}
              aria-label="Projeto anterior"
            >
              <span className="vitrine-orbital__nav-track" aria-hidden="true">
                <span className="vitrine-orbital__nav-glyph vitrine-orbital__nav-glyph--primary">←</span>
                <span className="vitrine-orbital__nav-glyph vitrine-orbital__nav-glyph--secondary">←</span>
              </span>
            </button>

            <span className="vitrine-orbital__pill">
              <strong>{String(activeIndex + 1).padStart(2, "0")}</strong>
              <span className="vitrine-orbital__pill-sep">/</span>
              <span>{String(count).padStart(2, "0")}</span>
              <span className="vitrine-orbital__pill-hint">· Arraste ou use ← →</span>
            </span>

            <button
              type="button"
              data-no-drag="true"
              className="vitrine-orbital__nav-btn vitrine-orbital__nav-btn--next"
              onClick={() => stepBy(1)}
              disabled={count <= 1}
              aria-label="Próximo projeto"
            >
              <span className="vitrine-orbital__nav-track" aria-hidden="true">
                <span className="vitrine-orbital__nav-glyph vitrine-orbital__nav-glyph--primary">→</span>
                <span className="vitrine-orbital__nav-glyph vitrine-orbital__nav-glyph--secondary">→</span>
              </span>
            </button>
          </div>

          <Link to="/projetos" className="vitrine-orbital__all-link">
            <span>
              {totalCount > 1
                ? `Ver todos os ${totalCount} projetos no acervo`
                : "Explorar acervo completo"}
            </span>
            <span className="vitrine-orbital__all-arrow" aria-hidden="true">→</span>
          </Link>
        </div>
      </div>

      <AnimatePresence>
        {modalProject && (
          <ProjetoModal
            key="vitrine-modal"
            project={modalProject}
            onClose={handleCloseModal}
            liked={likedIds ? likedIds.has(modalProject.id) : false}
            onToggleLike={
              onToggleLike ? () => onToggleLike(modalProject.id) : undefined
            }
            onSelectTag={handleSelectTagFromModal}
            onSelectPerson={handleSelectPersonFromModal}
            onPrev={projects.length > 1 ? () => navigateModal(-1) : undefined}
            onNext={projects.length > 1 ? () => navigateModal(1) : undefined}
            prevTitle={prevModalProject?.title}
            nextTitle={nextModalProject?.title}
            currentIndex={activeModalIndex}
            totalCount={projects.length}
            navDirection={modalNavDirection}
          />
        )}
      </AnimatePresence>
    </section>
  );
}

export default VitrineOrbital;
