import { useEffect, useRef, useState } from "react";
import { enviarProjeto } from "../services/api";
import { prepararImagem } from "../utils/prepararImagem";
import { LIMITES, MSG_PRECISA_LINK, montarPayload, validarProjeto } from "../utils/validateProjeto";

const DRAFT_STORAGE_KEY = "ifhub_rascunho_projeto_v1";

// Cada linha de uma lista dinâmica precisa de um id ESTÁVEL para o React usar como `key`.
// (Usar o índice como key bagunça os campos quando removemos uma linha do meio.)
let proximoId = 1;
const novoId = () => proximoId++;
const novoIntegrante = (nome = "", funcao = "") => ({ id: novoId(), nome, funcao });
const novoDestaque = (texto = "") => ({ id: novoId(), texto });

function valoresIniciais() {
  return {
    titulo: "",
    descricao: "",
    turma: "",
    orientador: "",
    site_url: "",
    repo_url: "",
    tecnologias: [],
    integrantes: [novoIntegrante()],
    destaques: [],
    imagem: null, // { base64, previewUrl, nome, tamanho, enquadramento, temSobraVertical }
    email_contato: "",
    hp: "", // "honeypot": campo-isca escondido. Humanos nunca preenchem.
  };
}

function temConteudoRascunho(v) {
  if (!v) return false;
  return Boolean(
    v.titulo?.trim() ||
      v.descricao?.trim() ||
      v.turma?.trim() ||
      v.orientador?.trim() ||
      v.site_url?.trim() ||
      v.repo_url?.trim() ||
      v.email_contato?.trim() ||
      (v.tecnologias?.length ?? 0) > 0 ||
      (v.integrantes || []).some((m) => m.nome?.trim() || m.funcao?.trim()) ||
      (v.destaques || []).some((d) => d.texto?.trim()),
  );
}

function lerRascunhoSalvo() {
  try {
    const raw = localStorage.getItem(DRAFT_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== "object") return null;

    const integrantesSalvos = Array.isArray(parsed.integrantes)
      ? parsed.integrantes
          .slice(0, LIMITES.integrantes.max)
          .map((m) =>
            novoIntegrante(
              typeof m?.nome === "string" ? m.nome : "",
              typeof m?.funcao === "string" ? m.funcao : "",
            ),
          )
      : [];

    const destaquesSalvos = Array.isArray(parsed.destaques)
      ? parsed.destaques
          .slice(0, LIMITES.destaques.max)
          .map((d) => novoDestaque(typeof d?.texto === "string" ? d.texto : ""))
      : [];

    const restaurado = {
      ...valoresIniciais(),
      titulo: typeof parsed.titulo === "string" ? parsed.titulo : "",
      descricao: typeof parsed.descricao === "string" ? parsed.descricao : "",
      turma: typeof parsed.turma === "string" ? parsed.turma : "",
      orientador: typeof parsed.orientador === "string" ? parsed.orientador : "",
      site_url: typeof parsed.site_url === "string" ? parsed.site_url : "",
      repo_url: typeof parsed.repo_url === "string" ? parsed.repo_url : "",
      email_contato: typeof parsed.email_contato === "string" ? parsed.email_contato : "",
      tecnologias: Array.isArray(parsed.tecnologias)
        ? parsed.tecnologias.filter((t) => typeof t === "string").slice(0, LIMITES.tecnologias.max)
        : [],
      integrantes: integrantesSalvos.length > 0 ? integrantesSalvos : [novoIntegrante()],
      destaques: destaquesSalvos,
    };

    if (!temConteudoRascunho(restaurado)) return null;
    return restaurado;
  } catch {
    return null;
  }
}

function gravarRascunho(valores) {
  try {
    if (!temConteudoRascunho(valores)) {
      localStorage.removeItem(DRAFT_STORAGE_KEY);
      return;
    }

    const dados = {
      titulo: valores.titulo,
      descricao: valores.descricao,
      turma: valores.turma,
      orientador: valores.orientador,
      site_url: valores.site_url,
      repo_url: valores.repo_url,
      email_contato: valores.email_contato,
      tecnologias: valores.tecnologias,
      integrantes: valores.integrantes.map((m) => ({ nome: m.nome, funcao: m.funcao })),
      destaques: valores.destaques.map((d) => ({ texto: d.texto })),
      salvoEm: Date.now(),
    };
    localStorage.setItem(DRAFT_STORAGE_KEY, JSON.stringify(dados));
  } catch {
    // storage desabilitado ou cheio: segue funcionando normalmente sem persistência
  }
}

function removerRascunhoSalvo() {
  try {
    localStorage.removeItem(DRAFT_STORAGE_KEY);
  } catch {
    // ignora
  }
}

// Depois que os erros aparecem, leva o foco (e o leitor de tela) ao primeiro campo com problema.
function focarPrimeiroErro() {
  requestAnimationFrame(() => {
    document.querySelector('[aria-invalid="true"], [data-invalid="true"]')?.focus();
  });
}

export function useProjetoForm() {
  const estadoInicialRef = useRef(null);
  if (estadoInicialRef.current === null) {
    const rascunho = lerRascunhoSalvo();
    estadoInicialRef.current = {
      valores: rascunho || valoresIniciais(),
      restaurado: Boolean(rascunho),
    };
  }

  const [valores, setValores] = useState(() => estadoInicialRef.current.valores);
  const [rascunhoRestaurado, setRascunhoRestaurado] = useState(
    () => estadoInicialRef.current.restaurado,
  );
  const [erros, setErros] = useState({});
  const [status, setStatus] = useState("preenchendo"); // "preenchendo" | "enviando" | "enviado"
  const [erroGeral, setErroGeral] = useState("");
  const [abertoEm] = useState(() => Date.now()); // para o anti-robô medir o tempo de preenchimento
  const [processandoImagem, setProcessandoImagem] = useState(false);

  // Guarda o arquivo original em memória para permitir alternar recorte Topo/Centro sem reenviar.
  const arquivoImagemRef = useRef(null);

  // A prévia da imagem é um "blob:" que ocupa memória. Guardamos o endereço mais recente
  // para liberá-lo quando o usuário sair da página.
  const previewAtual = useRef(null);
  useEffect(() => {
    previewAtual.current = valores.imagem?.previewUrl ?? null;
  });
  useEffect(
    () => () => {
      if (previewAtual.current) URL.revokeObjectURL(previewAtual.current);
    },
    [],
  );

  // Auto-save silencioso do rascunho (campos de texto e listas) enquanto o aluno preenche.
  useEffect(() => {
    if (status !== "preenchendo") return;
    const timer = setTimeout(() => {
      gravarRascunho(valores);
    }, 350);
    return () => clearTimeout(timer);
  }, [valores, status]);

  const temRascunho = temConteudoRascunho(valores);

  // ---------- erros ----------
  const limparErro = (chave) =>
    setErros((anterior) => {
      if (!(chave in anterior)) return anterior;
      const novo = { ...anterior };
      delete novo[chave];
      return novo;
    });

  const limparErrosDe = (prefixo) =>
    setErros((anterior) => {
      const novo = {};
      for (const [chave, mensagem] of Object.entries(anterior)) {
        if (!chave.startsWith(prefixo)) novo[chave] = mensagem;
      }
      return novo;
    });

  // Ao sair de um campo, valida só ele. (Validar a cada tecla irrita; só no envio, esconde cedo demais.)
  const validarAoSair = (chave) => {
    const mensagem = validarProjeto(valores)[chave];
    // "informe um dos links" só aparece no envio, para não assustar quem vai preencher o outro link
    if (mensagem && mensagem !== MSG_PRECISA_LINK) {
      setErros((anterior) => ({ ...anterior, [chave]: mensagem }));
    } else {
      limparErro(chave);
    }
  };

  // ---------- campos simples ----------
  const setCampo = (campo, valor) => {
    setValores((anterior) => ({ ...anterior, [campo]: valor }));
    limparErro(campo);
    if (campo === "site_url" || campo === "repo_url") limparErro("site_url");
  };

  // ---------- tecnologias ----------
  const toggleTecnologia = (nome) => {
    setValores((anterior) => {
      const ja = anterior.tecnologias.includes(nome);
      if (ja) return { ...anterior, tecnologias: anterior.tecnologias.filter((t) => t !== nome) };
      if (anterior.tecnologias.length >= LIMITES.tecnologias.max) return anterior;
      return { ...anterior, tecnologias: [...anterior.tecnologias, nome] };
    });
    limparErro("tecnologias");
  };

  // ---------- imagem ----------
  const selecionarImagem = async (arquivo, enquadramento = "topo") => {
    if (processandoImagem) return;
    setProcessandoImagem(true);
    limparErro("imagem");
    try {
      const preparada = await prepararImagem(arquivo, { enquadramento });
      arquivoImagemRef.current = arquivo;
      if (valores.imagem?.previewUrl) URL.revokeObjectURL(valores.imagem.previewUrl);
      setValores((anterior) => ({ ...anterior, imagem: preparada }));
    } catch (erro) {
      // prepararImagem lança Errors com mensagens já amigáveis
      setErros((anterior) => ({ ...anterior, imagem: erro.message }));
    } finally {
      setProcessandoImagem(false);
    }
  };

  const alterarEnquadramentoImagem = async (enquadramento) => {
    const arquivo = arquivoImagemRef.current;
    if (!arquivo || processandoImagem || valores.imagem?.enquadramento === enquadramento) return;
    await selecionarImagem(arquivo, enquadramento);
  };

  const removerImagem = () => {
    arquivoImagemRef.current = null;
    if (valores.imagem?.previewUrl) URL.revokeObjectURL(valores.imagem.previewUrl);
    setValores((anterior) => ({ ...anterior, imagem: null }));
  };

  // ---------- integrantes ----------
  const adicionarIntegrante = () =>
    setValores((anterior) =>
      anterior.integrantes.length >= LIMITES.integrantes.max
        ? anterior
        : { ...anterior, integrantes: [...anterior.integrantes, novoIntegrante()] },
    );

  const removerIntegrante = (id) => {
    setValores((anterior) =>
      anterior.integrantes.length <= LIMITES.integrantes.min
        ? anterior
        : { ...anterior, integrantes: anterior.integrantes.filter((m) => m.id !== id) },
    );
    limparErrosDe("integrantes"); // os índices mudaram, então os erros antigos perdem o sentido
  };

  const alterarIntegrante = (id, campo, valor) => {
    const indice = valores.integrantes.findIndex((m) => m.id === id);
    setValores((anterior) => ({
      ...anterior,
      integrantes: anterior.integrantes.map((m) => (m.id === id ? { ...m, [campo]: valor } : m)),
    }));
    limparErro(`integrantes.${indice}.${campo}`);
  };

  // ---------- destaques ----------
  const adicionarDestaque = () =>
    setValores((anterior) =>
      anterior.destaques.length >= LIMITES.destaques.max
        ? anterior
        : { ...anterior, destaques: [...anterior.destaques, novoDestaque()] },
    );

  const removerDestaque = (id) => {
    setValores((anterior) => ({ ...anterior, destaques: anterior.destaques.filter((d) => d.id !== id) }));
    limparErrosDe("destaques");
  };

  const alterarDestaque = (id, texto) => {
    const indice = valores.destaques.findIndex((d) => d.id === id);
    setValores((anterior) => ({
      ...anterior,
      destaques: anterior.destaques.map((d) => (d.id === id ? { ...d, texto } : d)),
    }));
    limparErro(`destaques.${indice}`);
  };

  // ---------- envio ----------
  const enviar = async (evento) => {
    evento.preventDefault(); // impede o navegador de recarregar a página
    if (status === "enviando" || processandoImagem) return; // protege contra clique duplo

    setErroGeral("");

    // Destaques em branco são descartados ANTES de validar, para os índices
    // dos erros do servidor baterem com os das linhas na tela.
    const limpos = { ...valores, destaques: valores.destaques.filter((d) => d.texto.trim() !== "") };
    setValores(limpos);

    const errosFront = validarProjeto(limpos);
    if (Object.keys(errosFront).length > 0) {
      setErros(errosFront);
      setErroGeral("Confira os campos destacados antes de enviar.");
      focarPrimeiroErro();
      return;
    }

    setErros({});
    setStatus("enviando");

    const resultado = await enviarProjeto({
      projeto: montarPayload(limpos),
      email_contato: limpos.email_contato.trim(),
      imagem: limpos.imagem.base64,
      hp: limpos.hp,
      tempo_ms: Date.now() - abertoEm,
    });

    if (resultado.ok) {
      removerRascunhoSalvo();
      setRascunhoRestaurado(false);
      setStatus("enviado");
      return;
    }

    // O servidor recusou: mostramos os erros que ele apontou.
    setStatus("preenchendo");
    setErros(resultado.erros);
    setErroGeral(resultado.mensagem);
    if (Object.keys(resultado.erros).length > 0) focarPrimeiroErro();
  };

  const dispensarAvisoRascunho = () => setRascunhoRestaurado(false);

  const reiniciar = () => {
    removerRascunhoSalvo();
    arquivoImagemRef.current = null;
    if (valores.imagem?.previewUrl) URL.revokeObjectURL(valores.imagem.previewUrl);
    setValores(valoresIniciais());
    setRascunhoRestaurado(false);
    setErros({});
    setErroGeral("");
    setStatus("preenchendo");
  };

  return {
    valores,
    erros,
    status,
    erroGeral,
    processandoImagem,
    temRascunho,
    rascunhoRestaurado,
    dispensarAvisoRascunho,
    setCampo,
    validarAoSair,
    toggleTecnologia,
    selecionarImagem,
    alterarEnquadramentoImagem,
    removerImagem,
    adicionarIntegrante,
    removerIntegrante,
    alterarIntegrante,
    adicionarDestaque,
    removerDestaque,
    alterarDestaque,
    enviar,
    reiniciar,
  };
}
