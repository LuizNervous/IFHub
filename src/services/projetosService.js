import { supabase } from "../lib/supabase";

const VISITOR_ID_KEY = "ifhub_visitor_id";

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

export async function listarProjetos() {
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
}

export async function listarTurmas() {
  const { data, error } = await supabase
    .from("turmas")
    .select("nome")
    .order("nome");

  if (error) throw error;
  return data.map((t) => t.nome);
}
export async function obterEstatisticas() {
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
}
export async function listarTecnologias() {
  const { data, error } = await supabase
    .from("tecnologias")
    .select("nome")
    .order("nome");

  if (error) throw error;
  return data.map((t) => t.nome);
}

export async function listarCurtidasVisitante() {
  const visitanteId = obterVisitanteId();
  if (!visitanteId) return [];

  const { data, error } = await supabase.rpc("listar_curtidas_visitante", {
    p_visitante_id: visitanteId,
  });

  if (error) throw error;
  return Array.isArray(data) ? data : [];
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
  return data;
}