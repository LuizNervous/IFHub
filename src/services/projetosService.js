import { supabase } from "../lib/supabase";

const VISITOR_ID_KEY = "ifhub_visitor_id";
const CACHE_TTL_MS = 60_000;

const cache = {
  projetos: { data: null, expiresAt: 0, inflight: null },
  turmas: { data: null, expiresAt: 0, inflight: null },
  tecnologias: { data: null, expiresAt: 0, inflight: null },
  estatisticas: { data: null, expiresAt: 0, inflight: null },
  curtidas: { data: null, expiresAt: 0, inflight: null },
};

function withCache(slot, fetcher, { force = false } = {}) {
  const now = Date.now();
  if (!force && slot.data !== null && now < slot.expiresAt) {
    return Promise.resolve(slot.data);
  }
  if (!force && slot.inflight) {
    return slot.inflight;
  }

  const promise = fetcher()
    .then((result) => {
      slot.data = result;
      slot.expiresAt = Date.now() + CACHE_TTL_MS;
      slot.inflight = null;
      return result;
    })
    .catch((err) => {
      slot.inflight = null;
      throw err;
    });

  slot.inflight = promise;
  return promise;
}

export function invalidarCacheProjetos() {
  Object.values(cache).forEach((slot) => {
    slot.data = null;
    slot.expiresAt = 0;
    slot.inflight = null;
  });
}

function obterVisitanteId() {
  try {
    let id = localStorage.getItem(VISITOR_ID_KEY);
    if (!id) {
      id =
        typeof crypto !== "undefined" && crypto.randomUUID
          ? crypto.randomUUID()
          : `${Date.now()}-${Math.random().toString(36).slice(2, 12)}`;
      localStorage.setItem(VISITOR_ID_KEY, id);
    }
    return id;
  } catch {
    return null;
  }
}

// Converte o formato do banco para o formato que seus componentes já usam
function paraProjeto(row) {
  return {
    id: row.id,
    title: row.titulo,
    description: row.descricao,
    course: row.curso,
    turma: row.turmas.nome,
    image: row.imagem_url,
    url: row.site_url,
    repoUrl: row.repo_url,
    advisor: row.orientador,
    likes: row.likes ?? 0,
    tags: row.projeto_tecnologias.map((pt) => pt.tecnologias.nome),
    members: row.integrantes.map((i) => ({ name: i.nome, role: i.funcao })),
    highlights: row.destaques.map((d) => d.texto),
  };
}

export async function listarProjetos(options = {}) {
  const lista = await withCache(
    cache.projetos,
    async () => {
      const { data, error } = await supabase
        .from("projetos")
        .select(`
          *,
          turmas ( nome ),
          integrantes ( nome, funcao ),
          destaques ( texto ),
          projeto_tecnologias ( tecnologias ( nome ) )
        `)
        .order("criado_em", { ascending: false });

      if (error) throw error;
      return data.map(paraProjeto);
    },
    options
  );
  return lista.map((item) => ({ ...item }));
}

export async function listarTurmas(options = {}) {
  const lista = await withCache(
    cache.turmas,
    async () => {
      const { data, error } = await supabase
        .from("turmas")
        .select("nome")
        .order("nome");

      if (error) throw error;
      return data.map((t) => t.nome);
    },
    options
  );
  return [...lista];
}
export async function obterEstatisticas(options = {}) {
  return withCache(
    cache.estatisticas,
    async () => {
      const [projetos, turmas, tecnologias, integrantes] = await Promise.all([
        supabase.from("projetos").select("turmas ( nome )", { count: "exact" }),
        supabase.from("turmas").select("*", { count: "exact", head: true }),
        supabase.from("projeto_tecnologias").select("tecnologia_id"),
        supabase.from("integrantes").select("*", { count: "exact", head: true }),
      ]);

      const erro = projetos.error || turmas.error || tecnologias.error || integrantes.error;
      if (erro) throw erro;

      const contagemTurmas = new Map();
      (projetos.data || []).forEach((row) => {
        const nome = row.turmas?.nome;
        if (nome) {
          contagemTurmas.set(nome, (contagemTurmas.get(nome) || 0) + 1);
        }
      });

      const porTurma = Array.from(contagemTurmas.entries())
        .sort((a, b) => a[0].localeCompare(b[0]))
        .map(([turma, total]) => ({ turma, total }));

      return {
        projetos: projetos.count,
        turmas: turmas.count,
        // Set remove repetidos: conta tecnologias distintas em uso
        tecnologias: new Set(tecnologias.data.map((t) => t.tecnologia_id)).size,
        integrantes: integrantes.count,
        porTurma,
      };
    },
    options
  );
}
export async function listarTecnologias(options = {}) {
  const lista = await withCache(
    cache.tecnologias,
    async () => {
      const { data, error } = await supabase
        .from("tecnologias")
        .select("nome")
        .order("nome");

      if (error) throw error;
      return data.map((t) => t.nome);
    },
    options
  );
  return [...lista];
}

export async function listarCurtidasVisitante(options = {}) {
  const visitanteId = obterVisitanteId();
  if (!visitanteId) return [];

  const lista = await withCache(
    cache.curtidas,
    async () => {
      const { data, error } = await supabase.rpc("listar_curtidas_visitante", {
        p_visitante_id: visitanteId,
      });

      if (error) throw error;
      return Array.isArray(data) ? data : [];
    },
    options
  );
  return [...lista];
}

export async function alternarCurtida(projetoId) {
  const visitanteId = obterVisitanteId();
  if (!visitanteId) {
    throw new Error("Não foi possível identificar o visitante para registrar a curtida.");
  }

  const { data, error } = await supabase.rpc("alternar_curtida", {
    p_projeto_id: projetoId,
    p_visitante_id: visitanteId,
  });

  if (error) throw error;

  // Mantém o cache em memória sincronizado entre Home (órbita) e /projetos
  if (cache.projetos.data && data && typeof data.likes === "number") {
    cache.projetos.data = cache.projetos.data.map((p) =>
      p.id === projetoId ? { ...p, likes: data.likes } : p
    );
  }
  if (cache.curtidas.data && data && typeof data.liked === "boolean") {
    const nextSet = new Set(cache.curtidas.data);
    if (data.liked) nextSet.add(projetoId);
    else nextSet.delete(projetoId);
    cache.curtidas.data = Array.from(nextSet);
  }

  return data;
}