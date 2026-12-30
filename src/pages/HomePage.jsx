import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Navigate, useLocation } from "react-router-dom";
import {
  alternarCurtida,
  listarCurtidasVisitante,
  listarProjetos,
  listarTurmas,
} from "../services/projetosService";
import { projects as fallbackProjects, TURMAS as fallbackTurmas } from "../data/sites";
import { playLike } from "../utils/labSound";
import { usePageTitle } from "../hooks/usePageTitle";
import Hero from "../componets/Hero/Hero";
import VitrineOrbital from "../componets/Vitrine/VitrineOrbital";
import HomeExplore from "../componets/Home/HomeExplore";

function hasLegacyCatalogParams(search, hash) {
  if (hash === "#projetos") return true;
  if (!search) return false;
  const params = new URLSearchParams(search);
  return (
    params.has("projeto") ||
    params.has("turma") ||
    params.has("tech") ||
    params.has("q")
  );
}

function HomePage() {
  usePageTitle("");
  const location = useLocation();
  const shouldRedirectToCatalog = hasLegacyCatalogParams(
    location.search,
    location.hash
  );

  const [projects, setProjects] = useState([]);
  const [turmas, setTurmas] = useState([]);
  const [likedIds, setLikedIds] = useState(() => new Set());
  const [status, setStatus] = useState("loading");

  const pendingLikesRef = useRef(new Set());
  const usingFallbackRef = useRef(false);

  useEffect(() => {
    if (shouldRedirectToCatalog) return undefined;
    let cancelado = false;

    async function carregar() {
      try {
        const [listaProjetos, listaTurmas, curtidas] = await Promise.all([
          listarProjetos(),
          listarTurmas(),
          listarCurtidasVisitante().catch(() => []),
        ]);
        if (cancelado) return;

        usingFallbackRef.current = false;
        setProjects(Array.isArray(listaProjetos) ? listaProjetos : []);
        setTurmas(Array.isArray(listaTurmas) ? listaTurmas : []);
        setLikedIds(new Set(curtidas));
        setStatus("ready");
      } catch (err) {
        if (cancelado) return;
        if (import.meta.env.DEV) {
          console.warn("Home usando dados locais em desenvolvimento:", err);
          usingFallbackRef.current = true;
          setProjects(fallbackProjects);
          setTurmas(fallbackTurmas);
          setStatus("ready");
        } else {
          console.error("Erro ao carregar dados da home:", err);
          setStatus("error");
        }
      }
    }

    carregar();
    return () => {
      cancelado = true;
    };
  }, [shouldRedirectToCatalog]);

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
          p.id === projectId
            ? { ...p, likes: Math.max(0, (p.likes ?? 0) + delta) }
            : p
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
            p.id === projectId
              ? { ...p, likes: Math.max(0, (p.likes ?? 0) - delta) }
              : p
          )
        );
      } finally {
        pendingLikesRef.current.delete(projectId);
      }
    },
    [likedIds]
  );

  const summary = useMemo(() => {
    if (status !== "ready") return null;
    const techs = new Set();
    const porTurmaMap = new Map();

    projects.forEach((p) => {
      if (p.turma) porTurmaMap.set(p.turma, (porTurmaMap.get(p.turma) || 0) + 1);
      (p.tags || []).forEach((t) => techs.add(t));
    });

    const porTurma = Array.from(porTurmaMap.entries())
      .sort((a, b) => a[0].localeCompare(b[0]))
      .map(([turma, total]) => ({ turma, total }));

    return {
      projetos: projects.length,
      turmas: Math.max(turmas.length, porTurma.length),
      tecnologias: techs.size,
      porTurma,
    };
  }, [status, projects, turmas]);

  // Preserva compatibilidade com links antigos (/?projeto=X, /?turma=IIW25, /#projetos)
  if (shouldRedirectToCatalog) {
    return <Navigate to={`/projetos${location.search}`} replace />;
  }

  return (
    <>
      <Hero stats={summary} />
      <VitrineOrbital
        projects={projects}
        status={status}
        totalCatalogCount={projects.length}
        likedIds={likedIds}
        onToggleLike={handleToggleLike}
      />
      <HomeExplore
        turmas={turmas}
        porTurma={summary?.porTurma || []}
        totalProjetos={projects.length}
        status={status}
      />
    </>
  );
}

export default HomePage;
