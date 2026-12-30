import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useLocation, useNavigate, useSearchParams } from "react-router-dom";
import { AnimatePresence, LayoutGroup, motion, useReducedMotion } from "motion/react";
import {
  alternarCurtida,
  listarCurtidasVisitante,
  listarProjetos,
  listarTurmas,
} from "../../services/projetosService";
import { getTechColor } from "../../data/technologies";
import { getTurmaColor } from "../../utils/turmaColors";
import { IFPR_CAMPUS_URL } from "../../data/links";
import FilterBar from "../ui/FilterBar";
import AddSiteButton from "../ui/AddSiteButton";
import Tag from "../ui/Tag";
import RollingNumber from "../ui/RollingNumber";
import ProjetoCard from "./ProjetoCard";
import ProjetoIndexList from "./ProjetoIndexList";
import ProjetoModal from "./ProjetoModal";
import AddSiteCard from "./AddSiteCard";
import { playLike, playScanStep, playTick, playWinChime } from "../../utils/labSound";
import { useMediaQuery } from "../../hooks/useMediaQuery";
import "./ProjetosSection.css";
import { projects as fallbackProjects, TURMAS as fallbackTurmas } from "../../data/sites";

const ALL = "Todos";
const SORT_RECENT = "recentes";
const SORT_LIKES = "curtidos";
const VIEW_GRID = "grid";
const VIEW_INDEX = "index";
const VIEW_MODE_STORAGE_KEY = "ifhub_view_mode";
const SKELETON_ITEMS = [0, 1, 2];

function lerModoVisualizacaoSalvo() {
  try {
    const salvo = localStorage.getItem(VIEW_MODE_STORAGE_KEY);
    return salvo === VIEW_INDEX ? VIEW_INDEX : VIEW_GRID;
  } catch {
    return VIEW_GRID;
  }
}
const GRID_LAYOUT_ID_PREFIX = "acervo";
const TITLE_WORDS = ["Acervo", "de", "Projetos"];
const REVEAL_EASE = [0.22, 1, 0.36, 1];

const GRID_LAYOUT_SPRING = {
  type: "spring",
  stiffness: 360,
  damping: 32,
  mass: 0.85,
};

// Curva desacelerada da roleta visual no botão "Sortear" (em ms acumulados)
const ROULETTE_STEP_DELAYS = [0, 140, 300, 490, 720, 1000, 1340, 1750];
const ROULETTE_WINNER_HOLD_MS = 550;

const SORT_PILL_SPRING = {
  type: "spring",
  stiffness: 420,
  damping: 34,
  mass: 0.8,
};

function normalizar(texto = "") {
  return String(texto)
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase();
}

function ProjetoCardSkeleton() {
  return (
    <div className="project-skeleton" aria-hidden="true">
      <div className="project-skeleton__cover">
        <span className="project-skeleton__pattern" />
        <span className="project-skeleton__badge" />
      </div>
      <div className="project-skeleton__body">
        <span className="project-skeleton__line project-skeleton__line--meta" />
        <span className="project-skeleton__line project-skeleton__line--title" />
        <span className="project-skeleton__line" />
        <span className="project-skeleton__line project-skeleton__line--short" />
        <div className="project-skeleton__tags">
          <span className="project-skeleton__pill" />
          <span className="project-skeleton__pill project-skeleton__pill--wide" />
          <span className="project-skeleton__pill" />
        </div>
        <div className="project-skeleton__footer">
          <span className="project-skeleton__avatars" />
          <span className="project-skeleton__like" />
        </div>
      </div>
    </div>
  );
}

function ProjetosSection({ asPage = false }) {
  const prefersReducedMotion = useReducedMotion();
  const isThreeCols = useMediaQuery("(min-width: 1120px)");
  const isTwoCols = useMediaQuery("(min-width: 740px)");
  const gridCols = isThreeCols ? 3 : isTwoCols ? 2 : 1;
  const location = useLocation();
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const [projects, setProjects] = useState([]);
  const [turmas, setTurmas] = useState([]);
  const [likedIds, setLikedIds] = useState(() => new Set());
  const [status, setStatus] = useState("loading"); // "loading" | "error" | "ready"
  const [viewMode, setViewMode] = useState(lerModoVisualizacaoSalvo);
  const [reloadTick, setReloadTick] = useState(0);
  const [modalNavDirection, setModalNavDirection] = useState("none");
  const [roulette, setRoulette] = useState({ activeId: null, phase: "idle" }); // "idle" | "scanning" | "winner"
  const [techBarOpen, setTechBarOpen] = useState(false);
  const [hoveredTech, setHoveredTech] = useState("");

  const pendingLikesRef = useRef(new Set());
  const usingFallbackRef = useRef(false);
  const sectionRef = useRef(null);
  const cardNodesRef = useRef(new Map());
  const rouletteTimersRef = useRef([]);
  const initialScrollHandledRef = useRef(false);
  const autoShuffleHandledRef = useRef(false);
  const searchTimerRef = useRef(null);
  const [shuffleTick, setShuffleTick] = useState(0);

  const cancelRoulette = useCallback(() => {
    if (rouletteTimersRef.current.length > 0) {
      rouletteTimersRef.current.forEach((id) => clearTimeout(id));
      rouletteTimersRef.current = [];
    }
    setRoulette((prev) => (prev.phase === "idle" ? prev : { activeId: null, phase: "idle" }));
  }, []);

  const registerCardNode = useCallback((projectId, node) => {
    if (node) {
      cardNodesRef.current.set(projectId, node);
    } else {
      cardNodesRef.current.delete(projectId);
    }
  }, []);

  const turmaParam = searchParams.get("turma");
  const techParam = searchParams.get("tech") || "";
  const queryParam = searchParams.get("q") || "";
  const projetoParam = searchParams.get("projeto");
  const sortBy = searchParams.get("ordem") === SORT_LIKES ? SORT_LIKES : SORT_RECENT;

  const [searchInput, setSearchInput] = useState(queryParam);
  const [prevQueryParam, setPrevQueryParam] = useState(queryParam);

  if (queryParam !== prevQueryParam) {
    setPrevQueryParam(queryParam);
    setSearchInput(queryParam);
  }

  useEffect(() => {
    return () => {
      if (searchTimerRef.current) clearTimeout(searchTimerRef.current);
      rouletteTimersRef.current.forEach((id) => clearTimeout(id));
      rouletteTimersRef.current = [];
    };
  }, []);

  useEffect(() => {
    let cancelado = false;

    async function carregar() {
      const force = reloadTick > 0;
      try {
        const [listaProjetos, listaTurmas, curtidas] = await Promise.all([
          listarProjetos({ force }),
          listarTurmas({ force }),
          listarCurtidasVisitante({ force }).catch(() => []),
        ]);
        if (cancelado) return;

        usingFallbackRef.current = false;
        setProjects(Array.isArray(listaProjetos) ? listaProjetos : []);
        setLikedIds(new Set(curtidas));
        setTurmas(Array.isArray(listaTurmas) ? listaTurmas : []);
        setStatus("ready");
      } catch (err) {
        if (cancelado) return;
        if (import.meta.env.DEV) {
          console.warn("Erro ao buscar do banco em desenvolvimento, usando dados locais:", err);
          usingFallbackRef.current = true;
          setProjects(fallbackProjects);
          setTurmas(fallbackTurmas);
          setStatus("ready");
        } else {
          console.error("Erro ao carregar projetos:", err);
          setStatus("error");
        }
      }
    }

    carregar();
    return () => {
      cancelado = true;
    };
  }, [reloadTick]);

  const handleRetryLoad = () => {
    setStatus("loading");
    setReloadTick((n) => n + 1);
  };

  // Se o visitante entrou em uma âncora da home com filtro (modo embutido), rola até a estante.
  // Quando renderizada como página dedicada (/projetos), a estante já abre no topo.
  useEffect(() => {
    if (asPage || status !== "ready" || initialScrollHandledRef.current) return;
    initialScrollHandledRef.current = true;

    if ((turmaParam || techParam || queryParam) && !projetoParam) {
      sectionRef.current?.scrollIntoView({ behavior: "smooth" });
    }
  }, [asPage, status, turmaParam, techParam, queryParam, projetoParam]);

  const updateParams = useCallback(
    (mutator) => {
      setSearchParams(
        (prev) => {
          const next = new URLSearchParams(prev);
          mutator(next);
          return next;
        },
        { replace: true, state: { fromFilter: true } }
      );
    },
    [setSearchParams]
  );

  // Resolve a turma da URL de forma tolerante a maiúsculas/minúsculas
  const selectedTurma = useMemo(() => {
    if (!turmaParam) return ALL;
    const match = turmas.find((t) => normalizar(t) === normalizar(turmaParam));
    return match || ALL;
  }, [turmaParam, turmas]);

  const selectedTech = techParam.trim();
  const activeProject = useMemo(() => {
    if (!projetoParam) return null;
    return projects.find((p) => String(p.id) === String(projetoParam)) || null;
  }, [projects, projetoParam]);

  const handleToggleLike = useCallback(
    async (projectId) => {
      if (pendingLikesRef.current.has(projectId)) return;

      const wasLiked = likedIds.has(projectId);
      const nextLiked = !wasLiked;
      const delta = nextLiked ? 1 : -1;
      playLike(nextLiked);

      setLikedIds((prev) => {
        const next = new Set(prev);
        if (nextLiked) next.add(projectId);
        else next.delete(projectId);
        return next;
      });
      setProjects((prev) =>
        prev.map((p) =>
          p.id === projectId ? { ...p, likes: Math.max(0, (p.likes ?? 0) + delta) } : p
        )
      );

      if (usingFallbackRef.current) return;

      pendingLikesRef.current.add(projectId);
      try {
        const resultado = await alternarCurtida(projectId);
        setLikedIds((prev) => {
          const next = new Set(prev);
          if (resultado.liked) next.add(projectId);
          else next.delete(projectId);
          return next;
        });
        setProjects((prev) =>
          prev.map((p) =>
            p.id === projectId ? { ...p, likes: resultado.likes } : p
          )
        );
      } catch (err) {
        console.error("Erro ao curtir projeto:", err);
        setLikedIds((prev) => {
          const next = new Set(prev);
          if (wasLiked) next.add(projectId);
          else next.delete(projectId);
          return next;
        });
        setProjects((prev) =>
          prev.map((p) =>
            p.id === projectId ? { ...p, likes: Math.max(0, (p.likes ?? 0) - delta) } : p
          )
        );
      } finally {
        pendingLikesRef.current.delete(projectId);
      }
    },
    [likedIds]
  );

  const handleSelectTurma = (novaTurma) => {
    if (novaTurma === selectedTurma) return;
    playTick();
    cancelRoulette();
    updateParams((next) => {
      if (novaTurma === ALL) next.delete("turma");
      else next.set("turma", novaTurma);
    });
  };

  const handleSearchChange = (event) => {
    const valor = event.target.value;
    cancelRoulette();
    setSearchInput(valor);

    if (searchTimerRef.current) clearTimeout(searchTimerRef.current);
    searchTimerRef.current = setTimeout(() => {
      updateParams((next) => {
        if (valor.trim()) next.set("q", valor);
        else next.delete("q");
      });
    }, 150);
  };

  const handleClearSearch = () => {
    cancelRoulette();
    if (searchTimerRef.current) clearTimeout(searchTimerRef.current);
    setSearchInput("");
    updateParams((next) => next.delete("q"));
  };

  const handleSelectTech = useCallback(
    (tech) => {
      cancelRoulette();
      setHoveredTech("");
      updateParams((next) => {
        const current = next.get("tech") || "";
        if (normalizar(current) === normalizar(tech)) {
          next.delete("tech");
        } else {
          next.set("tech", tech);
        }
        next.delete("projeto");
      });
    },
    [cancelRoulette, updateParams]
  );

  const handleSelectPerson = useCallback(
    (personName) => {
      cancelRoulette();
      setHoveredTech("");
      if (searchTimerRef.current) clearTimeout(searchTimerRef.current);
      setSearchInput(personName);
      updateParams((next) => {
        next.delete("projeto");
        next.delete("turma");
        next.delete("tech");
        next.set("q", personName);
      });
    },
    [cancelRoulette, updateParams]
  );

  const handleClearAllFilters = () => {
    cancelRoulette();
    if (searchTimerRef.current) clearTimeout(searchTimerRef.current);
    setSearchInput("");
    updateParams((next) => {
      next.delete("turma");
      next.delete("tech");
      next.delete("q");
    });
  };

  const handleOpenProject = useCallback(
    (project) => {
      cancelRoulette();
      setModalNavDirection("none");
      updateParams((next) => {
        next.set("projeto", String(project.id));
      });
    },
    [cancelRoulette, updateParams]
  );

  const handleCloseModal = useCallback(() => {
    setModalNavDirection("none");
    updateParams((next) => {
      next.delete("projeto");
    });
  }, [updateParams]);

  const filterOptions = useMemo(() => [ALL, ...turmas], [turmas]);

  // Tecnologias presentes na seleção atual de turma, ordenadas por frequência
  const techStats = useMemo(() => {
    const counts = new Map();
    const baseProjects =
      selectedTurma === ALL
        ? projects
        : projects.filter((p) => p.turma === selectedTurma);

    baseProjects.forEach((project) => {
      (project.tags || []).forEach((tag) => {
        counts.set(tag, (counts.get(tag) || 0) + 1);
      });
    });

    return Array.from(counts.entries())
      .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
      .map(([name, total]) => ({ name, total }));
  }, [projects, selectedTurma]);

  const visibleProjects = useMemo(() => {
    const termo = normalizar(searchInput.trim());
    const techNorm = normalizar(selectedTech);

    const filtered = projects.filter((project) => {
      if (selectedTurma !== ALL && project.turma !== selectedTurma) {
        return false;
      }

      if (techNorm) {
        const hasTech = (project.tags || []).some((t) => normalizar(t) === techNorm);
        if (!hasTech) return false;
      }

      if (termo) {
        const haystack = [
          project.title,
          project.description,
          project.turma,
          project.advisor,
          ...(project.tags || []),
          ...(project.members || []).flatMap((m) => [m.name, m.role]),
        ]
          .filter(Boolean)
          .join(" ");

        if (!normalizar(haystack).includes(termo)) {
          return false;
        }
      }

      return true;
    });

    if (sortBy === SORT_LIKES) {
      return [...filtered].sort((a, b) => (b.likes ?? 0) - (a.likes ?? 0));
    }

    return filtered;
  }, [projects, selectedTurma, selectedTech, searchInput, sortBy]);

  const handleSelectSort = (nextSort) => {
    if (nextSort === sortBy) return;
    playTick();
    cancelRoulette();
    updateParams((next) => {
      if (nextSort === SORT_LIKES) next.set("ordem", SORT_LIKES);
      else next.delete("ordem");
    });
  };

  const handleSelectView = (nextView) => {
    if (nextView === viewMode) return;
    playTick();
    cancelRoulette();
    setViewMode(nextView);
    try {
      localStorage.setItem(VIEW_MODE_STORAGE_KEY, nextView);
    } catch {
      // ignora em navegação privada sem storage
    }
  };

  const count = visibleProjects.length;
  const totalCount = projects.length;
  const hasNarrowingFilter = Boolean(searchInput.trim() || selectedTech);
  const hasAnyFilter = hasNarrowingFilter || selectedTurma !== ALL;

  // Destaque editorial na grade: quando não há filtro estreito e existem ao menos 2 projetos,
  // promovemos o projeto mais curtido (ou o mais recente se todos estiverem com 0 curtidas)
  // para o topo ocupando 2 colunas em telas maiores.
  const { orderedProjects, featuredId, featuredLabel } = useMemo(() => {
    if (hasNarrowingFilter || visibleProjects.length < 2) {
      return { orderedProjects: visibleProjects, featuredId: null, featuredLabel: "" };
    }

    let best = visibleProjects[0];
    for (const candidate of visibleProjects) {
      if ((candidate.likes ?? 0) > (best.likes ?? 0)) {
        best = candidate;
      }
    }

    const byLikes = (best.likes ?? 0) > 0;
    const rest = visibleProjects.filter((p) => p.id !== best.id);

    return {
      orderedProjects: [best, ...rest],
      featuredId: best.id,
      featuredLabel: byLikes ? "Mais curtido" : "Em destaque",
    };
  }, [visibleProjects, hasNarrowingFilter]);

  const handleShuffle = useCallback(() => {
    if (orderedProjects.length === 0) return;
    cancelRoulette();
    setHoveredTech("");
    setShuffleTick((n) => n + 1);

    const pool =
      orderedProjects.length > 1 && activeProject
        ? orderedProjects.filter((p) => p.id !== activeProject.id)
        : orderedProjects;
    const winner = pool[Math.floor(Math.random() * pool.length)];
    if (!winner) return;

    // Movimento reduzido ou apenas 1 projeto visível: abre direto sem roleta
    if (prefersReducedMotion || orderedProjects.length <= 1) {
      handleOpenProject(winner);
      return;
    }

    // Monta sequência visual de varredura na grade que desacelera e pousa no vencedor
    const totalSteps = ROULETTE_STEP_DELAYS.length;
    const ids = orderedProjects.map((p) => p.id);
    const sequence = [];

    for (let step = 0; step < totalSteps - 1; step++) {
      const prevId = sequence[step - 1];
      const avoidWinner = step === totalSteps - 2;
      const candidates = ids.filter(
        (candidateId) =>
          candidateId !== prevId && (!avoidWinner || candidateId !== winner.id)
      );
      const source = candidates.length > 0 ? candidates : ids;
      sequence.push(source[Math.floor(Math.random() * source.length)]);
    }
    sequence.push(winner.id);

    const timers = [];
    sequence.forEach((stepId, index) => {
      const isFinal = index === sequence.length - 1;
      const timerId = window.setTimeout(() => {
        if (isFinal) playWinChime();
        else playScanStep(index);

        setRoulette({
          activeId: stepId,
          phase: isFinal ? "winner" : "scanning",
        });

        const activeNode = cardNodesRef.current.get(stepId);
        if (activeNode) {
          if (isFinal || index === 0 || index >= totalSteps - 3) {
            activeNode.scrollIntoView({ behavior: "smooth", block: "center" });
          } else {
            const rect = activeNode.getBoundingClientRect();
            const outOfComfortZone =
              rect.top < 96 || rect.bottom > window.innerHeight - 64;
            if (outOfComfortZone) {
              activeNode.scrollIntoView({ behavior: "smooth", block: "center" });
            }
          }
        }
      }, ROULETTE_STEP_DELAYS[index]);
      timers.push(timerId);
    });

    const openTimerId = window.setTimeout(() => {
      rouletteTimersRef.current = [];
      setRoulette({ activeId: null, phase: "idle" });
      setModalNavDirection("none");
      updateParams((next) => {
        next.set("projeto", String(winner.id));
      });
    }, ROULETTE_STEP_DELAYS[totalSteps - 1] + ROULETTE_WINNER_HOLD_MS);

    timers.push(openTimerId);
    rouletteTimersRef.current = timers;
  }, [
    orderedProjects,
    activeProject,
    cancelRoulette,
    prefersReducedMotion,
    handleOpenProject,
    updateParams,
  ]);

  // Permite disparar a roleta a partir da Palete de Comandos (Ctrl+K) ou página 404
  useEffect(() => {
    const handleExternalShuffle = () => {
      if (status !== "ready" || orderedProjects.length === 0) return;
      if (!asPage) {
        sectionRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
      }
      window.setTimeout(() => {
        handleShuffle();
      }, 120);
    };

    window.addEventListener("ifhub:shuffle-project", handleExternalShuffle);
    return () => window.removeEventListener("ifhub:shuffle-project", handleExternalShuffle);
  }, [asPage, status, orderedProjects.length, handleShuffle]);

  // Se chegou em /projetos via navegação pedindo sorteio (ex.: Ctrl+K ou 404), dispara assim que carregar
  useEffect(() => {
    if (!location.state?.autoShuffle) {
      autoShuffleHandledRef.current = false;
      return;
    }
    if (status !== "ready" || orderedProjects.length === 0 || autoShuffleHandledRef.current) {
      return;
    }
    autoShuffleHandledRef.current = true;
    navigate(`${location.pathname}${location.search}`, { replace: true, state: null });
    const timer = window.setTimeout(() => {
      handleShuffle();
    }, 140);
    return () => clearTimeout(timer);
  }, [location.state, location.pathname, location.search, navigate, status, orderedProjects.length, handleShuffle]);

  // Lista que o modal folheia com ← / → (acompanha exatamente a ordem visível na estante).
  const isActiveInVisibleGrid = useMemo(() => {
    if (!activeProject) return false;
    return orderedProjects.some((p) => p.id === activeProject.id);
  }, [activeProject, orderedProjects]);

  const modalList = useMemo(() => {
    if (!activeProject) return orderedProjects;
    return isActiveInVisibleGrid ? orderedProjects : projects;
  }, [activeProject, isActiveInVisibleGrid, orderedProjects, projects]);

  const activeModalIndex = useMemo(() => {
    if (!activeProject) return -1;
    return modalList.findIndex((p) => p.id === activeProject.id);
  }, [activeProject, modalList]);

  const navigateModal = useCallback(
    (step) => {
      if (modalList.length <= 1 || activeModalIndex < 0) return;
      const nextIndex = (activeModalIndex + step + modalList.length) % modalList.length;
      const target = modalList[nextIndex];
      if (!target) return;

      setModalNavDirection(step > 0 ? "next" : "prev");
      updateParams((next) => {
        next.set("projeto", String(target.id));
      });
    },
    [modalList, activeModalIndex, updateParams]
  );

  const prevModalProject =
    modalList.length > 1 && activeModalIndex >= 0
      ? modalList[(activeModalIndex - 1 + modalList.length) % modalList.length]
      : null;

  const nextModalProject =
    modalList.length > 1 && activeModalIndex >= 0
      ? modalList[(activeModalIndex + 1) % modalList.length]
      : null;

  const isRouletteRunning = roulette.phase !== "idle";
  const hoveredTechNorm = normalizar(hoveredTech);
  const HeadingTag = asPage ? "h1" : "h2";

  return (
    <LayoutGroup id="acervo-projetos">
      <section
        id="projetos"
        ref={sectionRef}
        className={`projects ${asPage ? "projects--page" : ""}`}
        aria-labelledby="projects-title"
      >
        <div className="projects__container">
          <motion.header
            className="projects__header"
            initial={prefersReducedMotion ? false : "hidden"}
            whileInView="visible"
            viewport={{ once: true, amount: 0.25 }}
          >
            {asPage && (
              <motion.p
                className="projects__eyebrow"
                variants={{
                  hidden: { opacity: 0, y: 10 },
                  visible: {
                    opacity: 1,
                    y: 0,
                    transition: { duration: 0.42, ease: REVEAL_EASE },
                  },
                }}
              >
                IFPR · Estante completa de Informática
              </motion.p>
            )}

            <div className="projects__heading-row">
              <HeadingTag id="projects-title" className="projects__title" aria-label="Acervo de Projetos">
                {TITLE_WORDS.map((word, index) => (
                  <span key={word} className="projects__title-mask" aria-hidden="true">
                    <motion.span
                      className="projects__title-word"
                      variants={{
                        hidden: { y: "112%", opacity: 0, filter: "blur(6px)" },
                        visible: {
                          y: "0%",
                          opacity: 1,
                          filter: "blur(0px)",
                          transition: {
                            duration: 0.64,
                            delay: index * 0.09,
                            ease: REVEAL_EASE,
                          },
                        },
                      }}
                    >
                      {word}
                    </motion.span>
                  </span>
                ))}
              </HeadingTag>
              <motion.p
                className="projects__catalog-meta"
                aria-live="polite"
                variants={{
                  hidden: { opacity: 0, x: -12 },
                  visible: {
                    opacity: 1,
                    x: 0,
                    transition: { duration: 0.48, delay: 0.24, ease: REVEAL_EASE },
                  },
                }}
              >
                {status === "ready" ? (
                  hasAnyFilter ? (
                    <>
                      <span>
                        <RollingNumber value={count} /> de <RollingNumber value={totalCount} />{" "}
                        {totalCount === 1 ? "trabalho" : "trabalhos"}
                      </span>
                    </>
                  ) : (
                    <>
                      <span>
                        <RollingNumber value={totalCount} />{" "}
                        {totalCount === 1 ? "trabalho" : "trabalhos"}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span>
                        <RollingNumber value={turmas.length} />{" "}
                        {turmas.length === 1 ? "turma" : "turmas"}
                      </span>
                    </>
                  )
                ) : (
                  <span className="projects__catalog-placeholder" aria-hidden="true">
                    Carregando catálogo
                  </span>
                )}
              </motion.p>
            </div>

            <motion.span
              className="projects__title-rule"
              aria-hidden="true"
              variants={{
                hidden: { scaleX: 0, opacity: 0 },
                visible: {
                  scaleX: 1,
                  opacity: 1,
                  transition: { duration: 0.72, delay: 0.16, ease: REVEAL_EASE },
                },
              }}
            />

            <motion.p
              className="projects__intro"
              variants={{
                hidden: { opacity: 0, y: 18 },
                visible: {
                  opacity: 1,
                  y: 0,
                  transition: { duration: 0.52, delay: 0.2, ease: REVEAL_EASE },
                },
              }}
            >
              Sites e sistemas criados pelos alunos do curso de Informática do{" "}
              <a
                href={IFPR_CAMPUS_URL}
                target="_blank"
                rel="noopener noreferrer"
                className="projects__intro-link"
              >
                IFPR Campus Assis Chateaubriand
              </a>
              , reunidos em uma estante aberta.
            </motion.p>

            {!asPage && (
              <motion.div
                className="projects__cta"
                variants={{
                  hidden: { opacity: 0, y: 18 },
                  visible: {
                    opacity: 1,
                    y: 0,
                    transition: { duration: 0.52, delay: 0.3, ease: REVEAL_EASE },
                  },
                }}
              >
                <AddSiteButton variant="large" />
                <span className="projects__cta-hint">
                  Leva poucos minutos · revisado antes de ir ao ar
                </span>
              </motion.div>
            )}
          </motion.header>

        <div className="projects__controls">
          <div className="projects__filter-row">
            <div className="projects__filter">
              <FilterBar
                label="Filtrar projetos por turma"
                options={filterOptions}
                value={selectedTurma}
                onChange={handleSelectTurma}
              />
            </div>

            {status === "ready" && techStats.length > 0 && (
              <button
                type="button"
                className={`projects__tech-toggle ${techBarOpen ? "is-open" : ""} ${selectedTech ? "has-active" : ""}`}
                aria-expanded={techBarOpen}
                aria-controls="acervo-tech-stack"
                onClick={() => {
                  setTechBarOpen((prev) => !prev);
                  setHoveredTech("");
                }}
                style={
                  selectedTech
                    ? { "--selected-tech-color": getTechColor(selectedTech) }
                    : undefined
                }
              >
                <svg
                  width="15"
                  height="15"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  aria-hidden="true"
                >
                  <polygon points="12 2 2 7 12 12 22 7 12 2" />
                  <polyline points="2 17 12 22 22 17" />
                  <polyline points="2 12 12 17 22 12" />
                </svg>
                <span>Tecnologias</span>
                <span className="projects__tech-badge">
                  {selectedTech || techStats.length}
                </span>
                <svg
                  className="projects__tech-chevron"
                  width="14"
                  height="14"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2.2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  aria-hidden="true"
                >
                  <path d="m6 9 6 6 6-6" />
                </svg>
              </button>
            )}
          </div>

          <AnimatePresence initial={false}>
            {techBarOpen && techStats.length > 0 && (
              <motion.div
                id="acervo-tech-stack"
                className="projects__tech-drawer"
                initial={{ height: 0, opacity: 0 }}
                animate={{ height: "auto", opacity: 1 }}
                exit={{ height: 0, opacity: 0 }}
                transition={{ duration: 0.26, ease: [0.22, 1, 0.36, 1] }}
              >
                <div
                  className="projects__tech-inner"
                  onMouseLeave={() => setHoveredTech("")}
                >
                  <div className="projects__tech-head">
                    <span className="projects__tech-title">
                      Stack do campus
                      {selectedTurma !== ALL ? ` · ${selectedTurma}` : ""}
                    </span>
                    <span className="projects__tech-tip">
                      Passe o mouse para destacar ou clique para filtrar
                    </span>
                  </div>
                  <ul className="projects__tech-list" aria-label="Tecnologias usadas nos projetos">
                    {techStats.map(({ name, total }) => {
                      const isSelected = Boolean(
                        selectedTech && normalizar(selectedTech) === normalizar(name)
                      );
                      return (
                        <li key={name}>
                          <button
                            type="button"
                            className={`projects__tech-chip ${isSelected ? "is-active" : ""}`}
                            style={{ "--tech-color": getTechColor(name) }}
                            aria-pressed={isSelected}
                            onMouseEnter={() => setHoveredTech(name)}
                            onFocus={() => setHoveredTech(name)}
                            onBlur={() => setHoveredTech("")}
                            onClick={() => handleSelectTech(name)}
                          >
                            <span className="projects__tech-dot" aria-hidden="true" />
                            <span>{name}</span>
                            <span className="projects__tech-count">{total}</span>
                          </button>
                        </li>
                      );
                    })}
                  </ul>
                </div>
              </motion.div>
            )}
          </AnimatePresence>

          <div className="projects__toolbar">
            <div className="projects__search">
              <svg
                className="projects__search-icon"
                width="17"
                height="17"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
                aria-hidden="true"
              >
                <circle cx="11" cy="11" r="8" />
                <path d="m21 21-4.3-4.3" />
              </svg>
              <input
                id="acervo-busca"
                name="q"
                type="search"
                className="projects__search-input"
                value={searchInput}
                onChange={handleSearchChange}
                placeholder="Buscar projeto, aluno ou tech…"
                aria-label="Buscar projetos por nome, integrante, orientador ou tecnologia"
              />
              {searchInput && (
                <button
                  type="button"
                  className="projects__search-clear"
                  aria-label="Limpar busca"
                  onClick={handleClearSearch}
                >
                  ×
                </button>
              )}
            </div>

            <div className="projects__toolbar-actions">
              <div
                className="projects__sort"
                role="group"
                aria-label="Ordenar projetos"
              >
                <button
                  type="button"
                  className={`projects__sort-btn ${sortBy === SORT_RECENT ? "is-active" : ""}`}
                  aria-pressed={sortBy === SORT_RECENT}
                  onClick={() => handleSelectSort(SORT_RECENT)}
                >
                  {sortBy === SORT_RECENT && (
                    <motion.span
                      layoutId="projects-sort-indicator"
                      className="projects__sort-indicator"
                      transition={SORT_PILL_SPRING}
                      aria-hidden="true"
                    />
                  )}
                  <span className="projects__sort-label">Recentes</span>
                </button>
                <button
                  type="button"
                  className={`projects__sort-btn ${sortBy === SORT_LIKES ? "is-active" : ""}`}
                  aria-pressed={sortBy === SORT_LIKES}
                  onClick={() => handleSelectSort(SORT_LIKES)}
                >
                  {sortBy === SORT_LIKES && (
                    <motion.span
                      layoutId="projects-sort-indicator"
                      className="projects__sort-indicator"
                      transition={SORT_PILL_SPRING}
                      aria-hidden="true"
                    />
                  )}
                  <span className="projects__sort-label">Mais curtidos</span>
                </button>
              </div>

              <div
                className="projects__view-toggle"
                role="group"
                aria-label="Modo de visualização do acervo"
              >
                <button
                  type="button"
                  className={`projects__view-btn ${viewMode === VIEW_GRID ? "is-active" : ""}`}
                  aria-pressed={viewMode === VIEW_GRID}
                  aria-label="Visualizar em grade"
                  title="Visualizar em grade"
                  onClick={() => handleSelectView(VIEW_GRID)}
                >
                  {viewMode === VIEW_GRID && (
                    <motion.span
                      layoutId="projects-view-indicator"
                      className="projects__sort-indicator"
                      transition={SORT_PILL_SPRING}
                      aria-hidden="true"
                    />
                  )}
                  <svg
                    className="projects__view-icon"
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
                    <rect x="3" y="3" width="7" height="7" rx="1.5" />
                    <rect x="14" y="3" width="7" height="7" rx="1.5" />
                    <rect x="3" y="14" width="7" height="7" rx="1.5" />
                    <rect x="14" y="14" width="7" height="7" rx="1.5" />
                  </svg>
                </button>

                <button
                  type="button"
                  className={`projects__view-btn ${viewMode === VIEW_INDEX ? "is-active" : ""}`}
                  aria-pressed={viewMode === VIEW_INDEX}
                  aria-label="Visualizar em índice compacto"
                  title="Visualizar em índice compacto"
                  onClick={() => handleSelectView(VIEW_INDEX)}
                >
                  {viewMode === VIEW_INDEX && (
                    <motion.span
                      layoutId="projects-view-indicator"
                      className="projects__sort-indicator"
                      transition={SORT_PILL_SPRING}
                      aria-hidden="true"
                    />
                  )}
                  <svg
                    className="projects__view-icon"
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
                    <line x1="8" y1="6" x2="21" y2="6" />
                    <line x1="8" y1="12" x2="21" y2="12" />
                    <line x1="8" y1="18" x2="21" y2="18" />
                    <circle cx="4" cy="6" r="1" fill="currentColor" />
                    <circle cx="4" cy="12" r="1" fill="currentColor" />
                    <circle cx="4" cy="18" r="1" fill="currentColor" />
                  </svg>
                </button>
              </div>

              <button
                type="button"
                className={`projects__shuffle ${isRouletteRunning ? "is-rolling" : ""}`}
                disabled={status !== "ready" || count === 0}
                aria-busy={isRouletteRunning}
                onClick={handleShuffle}
                title="Sortear um projeto aleatório desta seleção"
              >
                <svg
                  key={shuffleTick}
                  className={`projects__shuffle-icon ${shuffleTick > 0 ? "is-spinning" : ""}`}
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
                  <path d="M16 3h5v5" />
                  <path d="M4 20 21 3" />
                  <path d="M21 16v5h-5" />
                  <path d="M15 15l6 6" />
                  <path d="M4 4l5 5" />
                </svg>
                <span>Sortear</span>
              </button>
            </div>
          </div>

          {hasAnyFilter && (
            <div className="projects__active-filters" aria-label="Filtros ativos">
              <span className="projects__active-label">Filtros ativos:</span>
              {selectedTurma !== ALL && (
                <Tag
                  color={getTurmaColor(selectedTurma)}
                  active
                  onClick={() => handleSelectTurma(ALL)}
                  title={`Remover filtro da turma ${selectedTurma}`}
                >
                  {selectedTurma}
                  <span className="projects__tag-x" aria-hidden="true">×</span>
                </Tag>
              )}
              {selectedTech && (
                <Tag
                  color={getTechColor(selectedTech)}
                  active
                  onClick={() => handleSelectTech(selectedTech)}
                  title={`Remover filtro ${selectedTech}`}
                >
                  {selectedTech}
                  <span className="projects__tag-x" aria-hidden="true">×</span>
                </Tag>
              )}
              {searchInput.trim() && (
                <Tag
                  color="var(--color-sky)"
                  active
                  onClick={handleClearSearch}
                  title={`Remover busca "${searchInput.trim()}"`}
                >
                  “{searchInput.trim()}”
                  <span className="projects__tag-x" aria-hidden="true">×</span>
                </Tag>
              )}
              <button
                type="button"
                className="projects__reset-link"
                onClick={handleClearAllFilters}
              >
                Limpar filtros
              </button>
            </div>
          )}
        </div>

        {status === "ready" && (
          <p className="visually-hidden" role="status">
            {count} {count === 1 ? "projeto exibido" : "projetos exibidos"}
          </p>
        )}

        {status === "loading" && (
          <ul
            className="projects__grid"
            aria-busy="true"
            aria-label="Carregando projetos"
          >
            {SKELETON_ITEMS.map((item) => (
              <li key={item}>
                <ProjetoCardSkeleton />
              </li>
            ))}
          </ul>
        )}

        {status === "error" && (
          <div className="projects__empty" role="alert">
            <p className="projects__empty-title">
              Não foi possível carregar o acervo agora
            </p>
            <p className="projects__empty-text">
              Verifique sua conexão e tente novamente em alguns segundos.
            </p>
            <button
              type="button"
              className="projects__clear-btn"
              onClick={handleRetryLoad}
            >
              Tentar novamente
            </button>
          </div>
        )}

        {status === "ready" &&
          (count === 0 ? (
            <div className="projects__empty">
              {hasNarrowingFilter ? (
                <>
                  <p className="projects__empty-title">
                    Nenhum projeto encontrado para essa combinação
                  </p>
                  <p className="projects__empty-text">
                    Tente outro termo de busca ou remova os filtros ativos para
                    voltar a ver a estante completa.
                  </p>
                  <button
                    type="button"
                    className="projects__clear-btn"
                    onClick={handleClearAllFilters}
                  >
                    Limpar busca e filtros
                  </button>
                </>
              ) : (
                <>
                  <p className="projects__empty-title">
                    {selectedTurma === ALL
                      ? "Nenhum projeto cadastrado ainda."
                      : `Nenhum projeto da turma ${selectedTurma} cadastrado ainda.`}
                  </p>
                  <AddSiteButton variant="large">Seja o primeiro a adicionar</AddSiteButton>
                </>
              )}
            </div>
          ) : viewMode === VIEW_INDEX ? (
            <ProjetoIndexList
              projects={orderedProjects}
              likedIds={likedIds}
              onToggleLike={handleToggleLike}
              onOpenDetails={handleOpenProject}
              onSelectTag={handleSelectTech}
              activeTag={selectedTech}
              roulette={roulette}
              isRouletteRunning={isRouletteRunning}
              hoveredTechNorm={hoveredTechNorm}
              registerRowNode={registerCardNode}
            />
          ) : (
            <ul className={`projects__grid ${isRouletteRunning ? "is-roulette-active" : ""}`}>
              <AnimatePresence mode="popLayout">
                {orderedProjects.map((project, index) => {
                  const isFeatured = project.id === featuredId;
                  const rouletteStatus =
                    roulette.activeId === project.id ? roulette.phase : null;
                  const techPreviewState =
                    hoveredTechNorm && !isRouletteRunning
                      ? (project.tags || []).some((t) => normalizar(t) === hoveredTechNorm)
                        ? "match"
                        : "dimmed"
                      : null;
                  const gridIndex = featuredId && !isFeatured ? index - 1 : index;
                  const revealDelay =
                    prefersReducedMotion || isFeatured || gridCols <= 1
                      ? 0
                      : (gridIndex % gridCols) * 0.055;
                  return (
                    <motion.li
                      key={project.id}
                      ref={(node) => registerCardNode(project.id, node)}
                      layout="position"
                      exit={{
                        opacity: 0,
                        scale: 0.96,
                        transition: { duration: 0.18, ease: [0.4, 0, 1, 1] },
                      }}
                      transition={{
                        layout: GRID_LAYOUT_SPRING,
                      }}
                      className={`projects__grid-item ${isFeatured ? "projects__grid-item--featured" : ""}`}
                    >
                      <ProjetoCard
                        project={project}
                        liked={likedIds.has(project.id)}
                        onToggleLike={handleToggleLike}
                        onOpenDetails={handleOpenProject}
                        isModalOpen={activeProject?.id === project.id}
                        onSelectTag={handleSelectTech}
                        activeTag={selectedTech}
                        featured={isFeatured}
                        featuredLabel={isFeatured ? featuredLabel : ""}
                        layoutIdPrefix={GRID_LAYOUT_ID_PREFIX}
                        rouletteStatus={rouletteStatus}
                        techPreviewState={techPreviewState}
                        revealOnScroll
                        revealDelay={revealDelay}
                      />
                    </motion.li>
                  );
                })}

                {!hasNarrowingFilter && (
                  <motion.li
                    key="__add-site-card__"
                    layout="position"
                    exit={{ opacity: 0, scale: 0.96, transition: { duration: 0.16 } }}
                    transition={{
                      layout: GRID_LAYOUT_SPRING,
                    }}
                    className="projects__grid-item"
                  >
                    <AddSiteCard
                      revealOnScroll
                      revealDelay={
                        prefersReducedMotion || gridCols <= 1
                          ? 0
                          : ((featuredId ? orderedProjects.length - 1 : orderedProjects.length) %
                              gridCols) *
                            0.055
                      }
                    />
                  </motion.li>
                )}
              </AnimatePresence>
            </ul>
          ))}
        </div>

        <AnimatePresence>
          {activeProject && (
            <ProjetoModal
              key="acervo-modal"
              project={activeProject}
              onClose={handleCloseModal}
              liked={likedIds.has(activeProject.id)}
              onToggleLike={() => handleToggleLike(activeProject.id)}
              onSelectTag={handleSelectTech}
              onSelectPerson={handleSelectPerson}
              activeTag={selectedTech}
              onPrev={modalList.length > 1 ? () => navigateModal(-1) : undefined}
              onNext={modalList.length > 1 ? () => navigateModal(1) : undefined}
              prevTitle={prevModalProject?.title}
              nextTitle={nextModalProject?.title}
              currentIndex={activeModalIndex}
              totalCount={modalList.length}
              navDirection={modalNavDirection}
              layoutIdPrefix={viewMode === VIEW_GRID ? GRID_LAYOUT_ID_PREFIX : ""}
              canSharedReturn={viewMode === VIEW_GRID && isActiveInVisibleGrid}
            />
          )}
        </AnimatePresence>
      </section>
    </LayoutGroup>
  );
}

export default ProjetosSection;
