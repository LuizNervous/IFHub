import { supabase } from "../lib/supabase";

const BUCKET = "projetos";
const SUPABASE_URL = (import.meta.env.VITE_SUPABASE_URL ?? "").replace(/\/+$/, "");
const PREFIXO_BUCKET = `${SUPABASE_URL}/storage/v1/object/public/${BUCKET}/`;

/**
 * Extrai o caminho do arquivo dentro do bucket `projetos` apenas se a URL
 * pertencer ao projeto Supabase configurado. Retorna null para URLs externas.
 */
export function extrairCaminhoStorage(imagemUrl) {
  if (!imagemUrl || !SUPABASE_URL || !imagemUrl.startsWith(PREFIXO_BUCKET)) return null;
  const caminho = imagemUrl.slice(PREFIXO_BUCKET.length).split(/[?#]/)[0];
  if (!caminho || caminho.includes("..")) return null;
  return decodeURIComponent(caminho);
}

function traduzirErroAdmin(error) {
  if (!error) return "Não foi possível concluir a operação. Tente novamente.";
  if (error.code === "23505") {
    return "Já existe outro projeto cadastrado com esse link de site ou repositório.";
  }

  const mapa = {
    NAO_AUTORIZADO: "Sua sessão não tem permissão de administrador (ou MFA expirado). Saia e entre de novo.",
    PROJETO_NAO_ENCONTRADO: "Este projeto não foi encontrado (talvez já tenha sido excluído). Atualize a lista.",
    TURMA_INVALIDA: "A turma selecionada não é válida.",
    TECNOLOGIA_INVALIDA: "Uma ou mais tecnologias selecionadas não são válidas.",
    MOTIVO_OBRIGATORIO: "Informe o motivo da rejeição para definir o status como rejeitado.",
    STATUS_INVALIDO: "Status inválido.",
    PAYLOAD_INVALIDO: "Os dados enviados são inválidos. Confira os campos e tente novamente.",
  };

  return mapa[error.message] ?? "Não foi possível concluir a operação. Tente novamente.";
}

async function removerImagemSilenciosamente(imagemUrl) {
  const caminho = extrairCaminhoStorage(imagemUrl);
  if (!caminho) return;
  try {
    await supabase.storage.from(BUCKET).remove([caminho]);
  } catch {
    // limpeza best-effort: não interrompe o fluxo principal
  }
}

/**
 * Edita todas as informações de um projeto de forma atômica via RPC `editar_projeto`.
 * Se houver nova imagem, faz upload antes do RPC; faz rollback em caso de erro no banco
 * e apaga a imagem antiga do Storage após o commit.
 */
export async function editarProjetoAdmin(projetoId, payload, novaImagemBlob = null) {
  let caminhoNovo = null;
  let imagemUrlFinal = payload.imagem_url;

  if (novaImagemBlob) {
    const nomeArquivo = `${crypto.randomUUID()}.jpg`;
    const { error: erroUpload } = await supabase.storage.from(BUCKET).upload(nomeArquivo, novaImagemBlob, {
      contentType: "image/jpeg",
      upsert: false,
      cacheControl: "31536000",
    });

    if (erroUpload) {
      throw new Error("Não foi possível enviar a nova imagem. Verifique sua conexão e tente novamente.");
    }

    caminhoNovo = nomeArquivo;
    imagemUrlFinal = supabase.storage.from(BUCKET).getPublicUrl(nomeArquivo).data.publicUrl;
  }

  const { data, error } = await supabase.rpc("editar_projeto", {
    p_projeto_id: projetoId,
    p: { ...payload, imagem_url: imagemUrlFinal },
  });

  if (error) {
    // Rollback no Storage: não deixa imagem órfã se o banco recusar a edição
    if (caminhoNovo) {
      try {
        await supabase.storage.from(BUCKET).remove([caminhoNovo]);
      } catch {
        // ignora erro secundário de limpeza
      }
    }
    throw new Error(traduzirErroAdmin(error));
  }

  // Se trocou a imagem, remove a antiga do bucket
  const imagemAnterior = data?.imagem_anterior;
  if (caminhoNovo && imagemAnterior && imagemAnterior !== imagemUrlFinal) {
    await removerImagemSilenciosamente(imagemAnterior);
  }

  return data;
}

/**
 * Deleta permanentemente um projeto via RPC `deletar_projeto` (CASCADE nas tabelas filhas)
 * e limpa a imagem correspondente do bucket `projetos`.
 */
export async function deletarProjetoAdmin(projetoId) {
  const { data, error } = await supabase.rpc("deletar_projeto", {
    p_projeto_id: projetoId,
  });

  if (error) {
    throw new Error(traduzirErroAdmin(error));
  }

  if (data?.imagem_url) {
    await removerImagemSilenciosamente(data.imagem_url);
  }

  return data;
}
