import { useCallback, useEffect, useId, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { useLocation, useNavigate } from "react-router-dom";
import { AnimatePresence, motion } from "motion/react";
import { listarProjetos, listarTurmas } from "../../services/projetosService";
import { projects as fallbackProjects, TURMAS as fallbackTurmas } from "../../data/sites";
import { getTurmaColor } from "../../utils/turmaColors";
import { getTechColor } from "../../data/technologies";
import { isLabSoundEnabled, subscribeLabSound, toggleLabSound } from "../../utils/labSound";
import "./CommandPalette.css";

const HIGHLIGHT_SPRING = {
  type: "spring",
  stiffness: 540,
  damping: 38,
  mass: 0.7,
};

function normalizar(texto = "") {
  return String(texto)
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase();
}

function CommandPalette({ open, onClose }) {
  const navigate = useNavigate();
  const location = useLocation();
  const inputRef = useRef(null);
  const previousFocusRef = useRef(null);
  const listId = useId();

  const [query, setQuery] = useState("");
  const [activeIndex, setActiveIndex] = useState(0);
  const [projects, setProjects] = useState([]);
  const [turmas, setTurmas] = useState([]);
  const [loaded, setLoaded] = useState(false);
  const [loading, setLoading] = useState(false);
  const [soundOn, setSoundOn] = useState(() => isLabSoundEnabled());

  useEffect(() => subscribeLabSound(setSoundOn), []);

  // Carrega o catálogo sob demanda na primeira abertura da palete
  useEffect(() => {
    if (!open || loaded) return undefined;
    let cancelado = false;

    const carregar = async () => {
      setLoading(true);
      try {
        const [listaProjetos, listaTurmas] = await Promise.all([
          listarProjetos(),
          listarTurmas(),
        ]);
        if (cancelado) return;
        setProjects(Array.isArray(listaProjetos) ? listaProjetos : []);
        setTurmas(Array.isArray(listaTurmas) ? listaTurmas : []);
        setLoaded(true);
      } catch {
        if (cancelado) return;
        if (import.meta.env.DEV) {
          setProjects(fallbackProjects);
          setTurmas(fallbackTurmas);
        }
        setLoaded(true);
      } finally {
        if (!cancelado) setLoading(false);
      }
    };

    carregar();
    return () => {
      cancelado = true;
    };
  }, [open, loaded]);

  // Foco automático e restauração ao abrir/fechar
  useEffect(() => {
    if (!open) return undefined;

    previousFocusRef.current = document.activeElement;
    const frame = requestAnimationFrame(() => {
      inputRef.current?.focus({ preventScroll: true });
    });

    return () => {
      cancelAnimationFrame(frame);
      const prev = previousFocusRef.current;
      if (prev && typeof prev.focus === "function" && document.contains(prev)) {
        prev.focus({ preventScroll: true });
      }
    };
  }, [open]);

  const handleClose = useCallback(() => {
    setQuery("");
    setActiveIndex(0);
    onClose?.();
  }, [onClose]);

  const triggerShuffleFromAnywhere = useCallback(() => {
    handleClose();
    if (location.pathname !== "/projetos") {
      navigate("/projetos", { state: { autoShuffle: true } });
    } else {
      window.dispatchEvent(new CustomEvent("ifhub:shuffle-project"));
    }
  }, [handleClose, location.pathname, navigate]);

  const triggerLabMode = useCallback(() => {
    handleClose();
    if (location.pathname !== "/") {
      navigate("/");
      window.setTimeout(() => {
        window.scrollTo({ top: 0, behavior: "smooth" });
        window.dispatchEvent(new CustomEvent("ifhub:lab-mode"));
      }, 220);
    } else {
      window.scrollTo({ top: 0, behavior: "smooth" });
      window.setTimeout(() => {
        window.dispatchEvent(new CustomEvent("ifhub:lab-mode"));
      }, 140);
    }
  }, [handleClose, location.pathname, navigate]);

  const techList = useMemo(() => {
    const counts = new Map();
    projects.forEach((p) => {
      (p.tags || []).forEach((tag) => {
        counts.set(tag, (counts.get(tag) || 0) + 1);
      });
    });
    return Array.from(counts.entries())
      .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
      .map(([name, count]) => ({ name, count }));
  }, [projects]);

  const sections = useMemo(() => {
    const termo = normalizar(query.trim());

    const quickActions = [
      {
        id: "action-catalog",
        group: "Ações rápidas",
        title: "Abrir acervo completo de projetos",
        subtitle: "Filtrar por turma, tecnologia ou pesquisar tudo",
        badge: "/projetos",
        color: "var(--color-sky)",
        keywords: "projetos acervo estante explorar todos catalogo",
        onSelect: () => {
          handleClose();
          navigate("/projetos");
        },
      },
      {
        id: "action-shuffle",
        group: "Ações rápidas",
        title: "Sortear um projeto da estante",
        subtitle: "Ativa a roleta visual no acervo",
        badge: "Roleta",
        color: "var(--color-teal)",
        keywords: "sortear aleatorio roleta descobrir shuffle",
        onSelect: triggerShuffleFromAnywhere,
      },
      {
        id: "action-add",
        group: "Ações rápidas",
        title: "Cadastrar novo projeto",
        subtitle: "Enviar site ou sistema para o IFHub",
        badge: "/adicionar-site",
        color: "var(--color-green)",
        keywords: "adicionar cadastrar enviar novo site projeto",
        onSelect: () => {
          handleClose();
          navigate("/adicionar-site");
        },
      },
      {
        id: "action-book",
        group: "Ações rápidas",
        title: "Abrir o livro do IFHub",
        subtitle: "História, números e como o acervo funciona",
        badge: "/sobre",
        color: "var(--color-sky)",
        keywords: "sobre livro historia numeros criador",
        onSelect: () => {
          handleClose();
          navigate("/sobre");
        },
      },
      {
        id: "action-lab",
        group: "Ações rápidas",
        title: "Ativar Modo Laboratório",
        subtitle: "Easter egg da grade com todas as turmas",
        badge: ">_ lab",
        color: "#a855f7",
        keywords: "modo laboratorio easter egg segredo grid rainbow",
        onSelect: triggerLabMode,
      },
      {
        id: "action-sound",
        group: "Ações rápidas",
        title: soundOn ? "Silenciar som de laboratório" : "Ativar som de laboratório",
        subtitle: "Feedback tátil sutil em páginas, curtidas e sorteio",
        badge: soundOn ? "Ligado" : "Mudo",
        color: "#f59e0b",
        keywords: "som audio mudo volume sound feedback",
        onSelect: () => {
          setSoundOn(toggleLabSound());
          handleClose();
        },
      },
    ];

    const matchedProjects = projects
      .filter((p) => {
        if (!termo) return true;
        const haystack = [
          p.title,
          p.description,
          p.turma,
          p.advisor,
          ...(p.tags || []),
          ...(p.members || []).flatMap((m) => [m.name, m.role]),
        ]
          .filter(Boolean)
          .join(" ");
        return normalizar(haystack).includes(termo);
      })
      .slice(0, termo ? 8 : 5)
      .map((p) => ({
        id: `project-${p.id}`,
        group: "Projetos",
        title: p.title,
        subtitle: (p.tags || []).slice(0, 3).join(" · ") || p.course,
        badge: p.turma,
        color: getTurmaColor(p.turma),
        onSelect: () => {
          handleClose();
          navigate(`/projetos?projeto=${encodeURIComponent(p.id)}`);
        },
      }));

    const matchedActions = quickActions.filter((action) => {
      if (!termo) return true;
      return normalizar(`${action.title} ${action.subtitle} ${action.keywords}`).includes(termo);
    });

    const matchedTurmas = turmas
      .filter((t) => !termo || normalizar(`turma ${t}`).includes(termo))
      .map((t) => ({
        id: `turma-${t}`,
        group: "Turmas",
        title: `Filtrar turma ${t}`,
        subtitle: "Ver todos os projetos desta turma na estante",
        badge: t,
        color: getTurmaColor(t),
        onSelect: () => {
          handleClose();
          navigate(`/projetos?turma=${encodeURIComponent(t)}`);
        },
      }));

    const matchedTechs = techList
      .filter((t) => !termo || normalizar(t.name).includes(termo))
      .slice(0, termo ? 6 : 4)
      .map((t) => ({
        id: `tech-${t.name}`,
        group: "Tecnologias",
        title: t.name,
        subtitle: `${t.count} ${t.count === 1 ? "projeto" : "projetos"} no acervo`,
        badge: "Tech",
        color: getTechColor(t.name),
        onSelect: () => {
          handleClose();
          navigate(`/projetos?tech=${encodeURIComponent(t.name)}`);
        },
      }));

    const groups = [];
    if (matchedProjects.length > 0) {
      groups.push({ label: "Projetos", items: matchedProjects });
    }
    if (matchedActions.length > 0) {
      groups.push({ label: "Ações rápidas", items: matchedActions });
    }
    if (matchedTurmas.length > 0) {
      groups.push({ label: "Turmas", items: matchedTurmas });
    }
    if (matchedTechs.length > 0) {
      groups.push({ label: "Tecnologias", items: matchedTechs });
    }

    return groups;
  }, [
    query,
    projects,
    turmas,
    techList,
    handleClose,
    navigate,
    triggerShuffleFromAnywhere,
    triggerLabMode,
    soundOn,
  ]);

  const flatItems = useMemo(
    () => sections.flatMap((section) => section.items),
    [sections]
  );

  const safeActiveIndex =
    flatItems.length === 0 ? -1 : Math.min(activeIndex, flatItems.length - 1);

  const activeItem = safeActiveIndex >= 0 ? flatItems[safeActiveIndex] : null;

  useEffect(() => {
    if (!open || !activeItem) return;
    document.getElementById(`cmdk-opt-${activeItem.id}`)?.scrollIntoView({ block: "nearest" });
  }, [open, activeItem]);

  const handleKeyDown = (event) => {
    if (event.key === "Escape") {
      event.preventDefault();
      handleClose();
      return;
    }

    if (flatItems.length === 0) return;

    if (event.key === "ArrowDown") {
      event.preventDefault();
      setActiveIndex((prev) => (prev + 1) % flatItems.length);
    } else if (event.key === "ArrowUp") {
      event.preventDefault();
      setActiveIndex((prev) => (prev - 1 + flatItems.length) % flatItems.length);
    } else if (event.key === "Enter" && activeItem) {
      event.preventDefault();
      activeItem.onSelect();
    }
  };

  let runningIndex = -1;

  const content = (
    <AnimatePresence>
      {open && (
        <motion.div
          className="cmdk"
          role="dialog"
          aria-modal="true"
          aria-label="Busca rápida e comandos do IFHub"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.16 }}
          onKeyDown={handleKeyDown}
        >
          <div
            className="cmdk__backdrop"
            aria-hidden="true"
            onClick={handleClose}
          />

          <motion.div
            className="cmdk__panel"
            initial={{ opacity: 0, y: -14, scale: 0.97 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -10, scale: 0.97 }}
            transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
          >
            <div className="cmdk__input-wrap">
              <svg
                className="cmdk__search-icon"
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
                <circle cx="11" cy="11" r="8" />
                <path d="m21 21-4.3-4.3" />
              </svg>

              <input
                ref={inputRef}
                type="search"
                className="cmdk__input"
                role="combobox"
                aria-expanded="true"
                aria-controls={listId}
                aria-activedescendant={activeItem ? `cmdk-opt-${activeItem.id}` : undefined}
                placeholder="Buscar projetos, alunos, tecnologias ou comandos…"
                value={query}
                onChange={(event) => {
                  setQuery(event.target.value);
                  setActiveIndex(0);
                }}
              />

              <button
                type="button"
                className="cmdk__esc"
                onClick={handleClose}
                aria-label="Fechar busca rápida"
              >
                ESC
              </button>
            </div>

            <div id={listId} className="cmdk__results" role="listbox">
              {loading && projects.length === 0 ? (
                <p className="cmdk__status">Carregando acervo…</p>
              ) : sections.length === 0 ? (
                <div className="cmdk__empty">
                  <p className="cmdk__empty-title">Nada encontrado para “{query.trim()}”</p>
                  <p className="cmdk__empty-text">
                    Tente o nome de um projeto, uma turma (ex.: IIW25) ou uma tecnologia.
                  </p>
                </div>
              ) : (
                sections.map((section) => (
                  <div key={section.label} className="cmdk__group">
                    <p className="cmdk__group-label">{section.label}</p>
                    <ul className="cmdk__list">
                      {section.items.map((item) => {
                        runningIndex += 1;
                        const itemIndex = runningIndex;
                        const isSelected = itemIndex === safeActiveIndex;

                        return (
                          <li key={item.id}>
                            <button
                              id={`cmdk-opt-${item.id}`}
                              type="button"
                              role="option"
                              aria-selected={isSelected}
                              className={`cmdk__item ${isSelected ? "is-selected" : ""}`}
                              style={{ "--item-accent": item.color }}
                              onMouseEnter={() => setActiveIndex(itemIndex)}
                              onClick={item.onSelect}
                            >
                              {isSelected && (
                                <motion.span
                                  layoutId="cmdk-active-bg"
                                  className="cmdk__item-bg"
                                  transition={HIGHLIGHT_SPRING}
                                  aria-hidden="true"
                                />
                              )}
                              <span className="cmdk__item-dot" aria-hidden="true" />
                              <span className="cmdk__item-copy">
                                <span className="cmdk__item-title">{item.title}</span>
                                {item.subtitle && (
                                  <span className="cmdk__item-sub">{item.subtitle}</span>
                                )}
                              </span>
                              {item.badge && (
                                <span className="cmdk__item-badge">{item.badge}</span>
                              )}
                            </button>
                          </li>
                        );
                      })}
                    </ul>
                  </div>
                ))
              )}
            </div>

            <footer className="cmdk__footer" aria-hidden="true">
              <span>
                <kbd>↑</kbd> <kbd>↓</kbd> navegar
              </span>
              <span>
                <kbd>Enter</kbd> abrir
              </span>
              <span>
                <kbd>Esc</kbd> fechar
              </span>
            </footer>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );

  if (typeof document === "undefined") {
    return content;
  }

  return createPortal(content, document.body);
}

export default CommandPalette;
