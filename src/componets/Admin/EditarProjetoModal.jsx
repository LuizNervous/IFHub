import { useEffect, useId, useMemo, useRef, useState } from "react";
import FormField from "../ui/FormField";
import Button from "../ui/Button";
import SafeImage from "../ui/SafeImage";
import TecnologiasPicker from "../AdicionarSite/TecnologiasPicker";
import MembrosFieldset from "../AdicionarSite/MembrosFieldset";
import DestaquesFieldset from "../AdicionarSite/DestaquesFieldset";
import ImagemUpload from "../AdicionarSite/ImagemUpload";
import { prepararImagem } from "../../utils/prepararImagem";
import {
  LIMITES,
  MSG_PRECISA_LINK,
  montarPayloadEdicao,
  validarProjetoAdmin,
} from "../../utils/validateProjeto";
import "../AdicionarSite/AdicionarSite.css";

let proximoId = 1;
const novoId = () => proximoId++;
const novoIntegrante = (nome = "", funcao = "") => ({ id: novoId(), nome, funcao });
const novoDestaque = (texto = "") => ({ id: novoId(), texto });

const OPCOES_STATUS = [
  { id: "pendente", rotulo: "Pendente", cor: "var(--color-sky)" },
  { id: "aprovado", rotulo: "Aprovado", cor: "var(--color-green)" },
  { id: "rejeitado", rotulo: "Rejeitado", cor: "#f87171" },
];

function estadoInicialDoProjeto(projeto) {
  const sub = Array.isArray(projeto.projeto_submissoes)
    ? projeto.projeto_submissoes[0]
    : projeto.projeto_submissoes;

  const integrantes = (projeto.integrantes ?? []).map((i) =>
    novoIntegrante(i.nome ?? "", i.funcao ?? ""),
  );

  const destaques = (projeto.destaques ?? []).map((d) => novoDestaque(d.texto ?? ""));

  const tecnologias = (projeto.projeto_tecnologias ?? [])
    .map((pt) => pt.tecnologias?.nome)
    .filter(Boolean);

  return {
    titulo: projeto.titulo ?? "",
    descricao: projeto.descricao ?? "",
    curso: projeto.curso ?? "Informática",
    turma: projeto.turmas?.nome ?? "",
    orientador: projeto.orientador ?? "",
    site_url: projeto.site_url ?? "",
    repo_url: projeto.repo_url ?? "",
    imagem_url_atual: projeto.imagem_url ?? "",
    novaImagem: null,
    tecnologias,
    integrantes: integrantes.length > 0 ? integrantes : [novoIntegrante()],
    destaques,
    status: projeto.status ?? "pendente",
    motivo_rejeicao: sub?.motivo_rejeicao ?? "",
    email_contato: sub?.email_contato ?? "",
  };
}

function focarPrimeiroErro(container) {
  requestAnimationFrame(() => {
    container?.querySelector('[aria-invalid="true"], [data-invalid="true"]')?.focus();
  });
}

function EditarProjetoModal({ projeto, opcoes, onSalvar, onClose }) {
  const dialogRef = useRef(null);
  const arquivoImagemRef = useRef(null);
  const previewAtualRef = useRef(null);
  const titleId = useId();
  const descId = useId();

  const [valores, setValores] = useState(() => estadoInicialDoProjeto(projeto));
  const [erros, setErros] = useState({});
  const [erroGeral, setErroGeral] = useState("");
  const [salvando, setSalvando] = useState(false);
  const [processandoImagem, setProcessandoImagem] = useState(false);
  const [trocandoImagem, setTrocandoImagem] = useState(false);
  const [sujo, setSujo] = useState(false);
  const [confirmarDescarte, setConfirmarDescarte] = useState(false);

  const carregandoOpcoes = opcoes.status === "loading";
  const semOpcoes = opcoes.status !== "ready";

  // Mantém referência do blob URL para revogar ao desmontar
  useEffect(() => {
    previewAtualRef.current = valores.novaImagem?.previewUrl ?? null;
  });
  useEffect(
    () => () => {
      if (previewAtualRef.current) URL.revokeObjectURL(previewAtualRef.current);
    },
    [],
  );

  useEffect(() => {
    const dialog = dialogRef.current;
    if (dialog && !dialog.open) dialog.showModal();
  }, []);

  const turmasDisponiveis = useMemo(() => {
    if (!valores.turma || opcoes.turmas.includes(valores.turma)) return opcoes.turmas;
    return [valores.turma, ...opcoes.turmas];
  }, [opcoes.turmas, valores.turma]);

  const solicitarFechamento = () => {
    if (salvando) return;
    if (sujo && !confirmarDescarte) {
      setConfirmarDescarte(true);
      return;
    }
    dialogRef.current?.close();
  };

  const handleCancelEvent = (evento) => {
    // Intercepta tecla Escape
    evento.preventDefault();
    solicitarFechamento();
  };

  const handleBackdropClick = (evento) => {
    if (evento.target === dialogRef.current) solicitarFechamento();
  };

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

  const validarAoSair = (chave) => {
    const mensagem = validarProjetoAdmin(valores)[chave];
    if (mensagem && mensagem !== MSG_PRECISA_LINK) {
      setErros((anterior) => ({ ...anterior, [chave]: mensagem }));
    } else {
      limparErro(chave);
    }
  };

  // ---------- setters ----------
  const setCampo = (campo, valor) => {
    setSujo(true);
    setConfirmarDescarte(false);
    setValores((anterior) => ({ ...anterior, [campo]: valor }));
    limparErro(campo);
    if (campo === "site_url" || campo === "repo_url") limparErro("site_url");
    if (campo === "status" && valor !== "rejeitado") limparErro("motivo_rejeicao");
  };

  const toggleTecnologia = (nome) => {
    setSujo(true);
    setConfirmarDescarte(false);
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
      if (valores.novaImagem?.previewUrl) URL.revokeObjectURL(valores.novaImagem.previewUrl);
      setSujo(true);
      setConfirmarDescarte(false);
      setValores((anterior) => ({ ...anterior, novaImagem: preparada }));
    } catch (erro) {
      setErros((anterior) => ({ ...anterior, imagem: erro.message }));
    } finally {
      setProcessandoImagem(false);
    }
  };

  const alterarEnquadramentoImagem = async (enquadramento) => {
    const arquivo = arquivoImagemRef.current;
    if (!arquivo || processandoImagem || valores.novaImagem?.enquadramento === enquadramento) return;
    await selecionarImagem(arquivo, enquadramento);
  };

  const cancelarTrocaImagem = () => {
    arquivoImagemRef.current = null;
    if (valores.novaImagem?.previewUrl) URL.revokeObjectURL(valores.novaImagem.previewUrl);
    setValores((anterior) => ({ ...anterior, novaImagem: null }));
    setTrocandoImagem(false);
    limparErro("imagem");
  };

  // ---------- integrantes ----------
  const adicionarIntegrante = () => {
    setSujo(true);
    setConfirmarDescarte(false);
    setValores((anterior) =>
      anterior.integrantes.length >= LIMITES.integrantes.max
        ? anterior
        : { ...anterior, integrantes: [...anterior.integrantes, novoIntegrante()] },
    );
  };

  const removerIntegrante = (id) => {
    setSujo(true);
    setConfirmarDescarte(false);
    setValores((anterior) =>
      anterior.integrantes.length <= LIMITES.integrantes.min
        ? anterior
        : { ...anterior, integrantes: anterior.integrantes.filter((m) => m.id !== id) },
    );
    limparErrosDe("integrantes");
  };

  const alterarIntegrante = (id, campo, valor) => {
    setSujo(true);
    setConfirmarDescarte(false);
    const indice = valores.integrantes.findIndex((m) => m.id === id);
    setValores((anterior) => ({
      ...anterior,
      integrantes: anterior.integrantes.map((m) => (m.id === id ? { ...m, [campo]: valor } : m)),
    }));
    limparErro(`integrantes.${indice}.${campo}`);
  };

  // ---------- destaques ----------
  const adicionarDestaque = () => {
    setSujo(true);
    setConfirmarDescarte(false);
    setValores((anterior) =>
      anterior.destaques.length >= LIMITES.destaques.max
        ? anterior
        : { ...anterior, destaques: [...anterior.destaques, novoDestaque()] },
    );
  };

  const removerDestaque = (id) => {
    setSujo(true);
    setConfirmarDescarte(false);
    setValores((anterior) => ({
      ...anterior,
      destaques: anterior.destaques.filter((d) => d.id !== id),
    }));
    limparErrosDe("destaques");
  };

  const alterarDestaque = (id, texto) => {
    setSujo(true);
    setConfirmarDescarte(false);
    const indice = valores.destaques.findIndex((d) => d.id === id);
    setValores((anterior) => ({
      ...anterior,
      destaques: anterior.destaques.map((d) => (d.id === id ? { ...d, texto } : d)),
    }));
    limparErro(`destaques.${indice}`);
  };

  // ---------- salvar ----------
  const handleSubmit = async (evento) => {
    evento.preventDefault();
    if (salvando || processandoImagem) return;

    setErroGeral("");

    const limpos = {
      ...valores,
      destaques: valores.destaques.filter((d) => d.texto.trim() !== ""),
    };
    setValores(limpos);

    const errosFront = validarProjetoAdmin(limpos);
    if (Object.keys(errosFront).length > 0) {
      setErros(errosFront);
      setErroGeral("Confira os campos destacados antes de salvar.");
      focarPrimeiroErro(dialogRef.current);
      return;
    }

    setErros({});
    setSalvando(true);

    try {
      const payload = montarPayloadEdicao(limpos, limpos.imagem_url_atual);
      await onSalvar(projeto.id, payload, limpos.novaImagem?.blob ?? null);
      setSujo(false);
      dialogRef.current?.close();
    } catch (erro) {
      setErroGeral(erro.message || "Não foi possível salvar as alterações.");
      setSalvando(false);
    }
  };

  const campo = (nome) => ({
    value: valores[nome],
    error: erros[nome],
    onChange: (evento) => setCampo(nome, evento.target.value),
    onBlur: () => validarAoSair(nome),
  });

  const statusAtualInfo = OPCOES_STATUS.find((s) => s.id === valores.status) ?? OPCOES_STATUS[0];

  return (
    <dialog
      ref={dialogRef}
      className="admin-modal"
      aria-labelledby={titleId}
      aria-describedby={descId}
      onClose={onClose}
      onCancel={handleCancelEvent}
      onClick={handleBackdropClick}
    >
      <div className="admin-modal__shell">
        <header className="admin-modal__header">
          <div className="admin-modal__heading">
            <div className="admin-modal__eyebrow-row">
              <span className="admin-modal__eyebrow">Editar projeto #{projeto.id}</span>
              <span
                className="admin-modal__status-pill"
                style={{ "--status-cor": statusAtualInfo.cor }}
              >
                <span className="admin-modal__status-dot" aria-hidden="true" />
                {statusAtualInfo.rotulo}
              </span>
            </div>
            <h2 id={titleId} className="admin-modal__title">
              {projeto.titulo}
            </h2>
            <p id={descId} className="admin-modal__subtitle">
              Altere qualquer informação do projeto. As mudanças são salvas de forma atômica.
            </p>
          </div>

          <button
            type="button"
            className="admin-modal__close"
            onClick={solicitarFechamento}
            disabled={salvando}
            aria-label="Fechar janela de edição"
          >
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d="M18 6 6 18" />
              <path d="m6 6 12 12" />
            </svg>
          </button>
        </header>

        <form id="admin-edit-form" className="admin-modal__body" onSubmit={handleSubmit} noValidate>
          {opcoes.status === "error" && (
            <p className="admin-alert admin-alert--erro" role="alert">
              Não foi possível carregar as listas de turmas e tecnologias. Recarregue a página para tentar novamente.
            </p>
          )}

          {/* 1. Informações básicas */}
          <section className="admin-modal__section" aria-labelledby="sec-basico">
            <h3 id="sec-basico" className="admin-modal__section-title">
              Informações básicas
            </h3>
            <div className="form-grid">
              <div className="form-grid__full">
                <FormField
                  id="edit-titulo"
                  label="Título do projeto"
                  required
                  counter
                  maxLength={LIMITES.titulo.max}
                  autoComplete="off"
                  {...campo("titulo")}
                />
              </div>

              <FormField
                id="edit-curso"
                label="Curso"
                required
                maxLength={LIMITES.curso.max}
                placeholder="Ex.: Informática"
                autoComplete="off"
                {...campo("curso")}
              />

              <FormField
                id="edit-turma"
                as="select"
                label="Turma"
                required
                disabled={semOpcoes}
                {...campo("turma")}
              >
                <option value="">{carregandoOpcoes ? "Carregando…" : "Selecione a turma"}</option>
                {turmasDisponiveis.map((turma) => (
                  <option key={turma} value={turma}>
                    {turma}
                  </option>
                ))}
              </FormField>

              <div className="form-grid__full">
                <FormField
                  id="edit-orientador"
                  label="Professor orientador"
                  optional
                  maxLength={LIMITES.orientador.max}
                  placeholder="Ex.: Prof. Carlos Almeida"
                  autoComplete="off"
                  {...campo("orientador")}
                />
              </div>

              <div className="form-grid__full">
                <FormField
                  id="edit-descricao"
                  as="textarea"
                  label="Descrição"
                  required
                  counter
                  maxLength={LIMITES.descricao.max}
                  rows={4}
                  hint={`Mínimo de ${LIMITES.descricao.min} caracteres.`}
                  {...campo("descricao")}
                />
              </div>
            </div>
          </section>

          {/* 2. Links */}
          <section className="admin-modal__section" aria-labelledby="sec-links">
            <h3 id="sec-links" className="admin-modal__section-title">
              Links do projeto
            </h3>
            <div className="form-grid">
              <FormField
                id="edit-site-url"
                type="url"
                inputMode="url"
                label="Link do site"
                placeholder="https://meu-projeto.vercel.app"
                autoComplete="off"
                {...campo("site_url")}
              />
              <FormField
                id="edit-repo-url"
                type="url"
                inputMode="url"
                label="Link do repositório"
                placeholder="https://github.com/usuario/projeto"
                autoComplete="off"
                {...campo("repo_url")}
              />
            </div>
          </section>

          {/* 3. Imagem de capa */}
          <section className="admin-modal__section" aria-labelledby="sec-imagem">
            <div className="admin-modal__section-head">
              <h3 id="sec-imagem" className="admin-modal__section-title">
                Imagem de capa
              </h3>
              {!trocandoImagem && valores.imagem_url_atual && (
                <button
                  type="button"
                  className="admin-inline-btn"
                  onClick={() => setTrocandoImagem(true)}
                >
                  Trocar imagem
                </button>
              )}
              {trocandoImagem && valores.imagem_url_atual && (
                <button
                  type="button"
                  className="admin-inline-btn"
                  disabled={processandoImagem}
                  onClick={cancelarTrocaImagem}
                >
                  Manter imagem atual
                </button>
              )}
            </div>

            {!trocandoImagem && valores.imagem_url_atual ? (
              <div className="admin-cover-current">
                <div className="admin-cover-current__frame">
                  <SafeImage
                    src={valores.imagem_url_atual}
                    alt={`Capa atual de ${valores.titulo || projeto.titulo}`}
                    fallback={<span className="mod-card__sem-imagem">Sem imagem</span>}
                  />
                </div>
                <p className="admin-cover-current__note">
                  A imagem atual será mantida. Clique em <strong>Trocar imagem</strong> para enviar uma nova capa (16:10 · 1280×800).
                </p>
              </div>
            ) : (
              <ImagemUpload
                imagem={valores.novaImagem}
                erro={erros.imagem}
                processando={processandoImagem}
                onSelecionar={selecionarImagem}
                onAlterarEnquadramento={alterarEnquadramentoImagem}
                onRemover={cancelarTrocaImagem}
              />
            )}
          </section>

          {/* 4. Tecnologias */}
          <section className="admin-modal__section" aria-labelledby="sec-tecnologias">
            <h3 id="sec-tecnologias" className="admin-modal__section-title">
              Tecnologias
            </h3>
            <TecnologiasPicker
              opcoes={opcoes.tecnologias}
              selecionadas={valores.tecnologias}
              onToggle={toggleTecnologia}
              erro={erros.tecnologias}
              carregando={carregandoOpcoes}
            />
          </section>

          {/* 5. Equipe */}
          <section className="admin-modal__section" aria-labelledby="sec-equipe">
            <h3 id="sec-equipe" className="admin-modal__section-title">
              Equipe
            </h3>
            <MembrosFieldset
              membros={valores.integrantes}
              erros={erros}
              onAdd={adicionarIntegrante}
              onRemove={removerIntegrante}
              onChange={alterarIntegrante}
              onBlur={validarAoSair}
            />
          </section>

          {/* 6. Destaques */}
          <section className="admin-modal__section" aria-labelledby="sec-destaques">
            <h3 id="sec-destaques" className="admin-modal__section-title">
              Destaques
            </h3>
            <DestaquesFieldset
              destaques={valores.destaques}
              erros={erros}
              onAdd={adicionarDestaque}
              onRemove={removerDestaque}
              onChange={alterarDestaque}
              onBlur={validarAoSair}
            />
          </section>

          {/* 7. Moderação e Contato */}
          <section className="admin-modal__section" aria-labelledby="sec-moderacao">
            <h3 id="sec-moderacao" className="admin-modal__section-title">
              Status e contato
            </h3>

            <div className="admin-status-picker">
              <span className="field__label">Status de publicação</span>
              <div className="admin-status-picker__group" role="radiogroup" aria-label="Status de publicação">
                {OPCOES_STATUS.map((opcao) => {
                  const ativo = valores.status === opcao.id;
                  return (
                    <button
                      key={opcao.id}
                      type="button"
                      role="radio"
                      aria-checked={ativo}
                      className={`admin-status-option ${ativo ? "is-active" : ""}`}
                      style={{ "--status-cor": opcao.cor }}
                      onClick={() => setCampo("status", opcao.id)}
                    >
                      <span className="admin-status-option__dot" aria-hidden="true" />
                      {opcao.rotulo}
                    </button>
                  );
                })}
              </div>
              {erros.status && <p className="field__error">{erros.status}</p>}
            </div>

            {valores.status === "rejeitado" && (
              <FormField
                id="edit-motivo-rejeicao"
                as="textarea"
                label="Motivo da rejeição"
                required
                counter
                maxLength={LIMITES.motivoRejeicao.max}
                rows={3}
                hint="Fica registrado apenas para os administradores. Não aparece no site público."
                {...campo("motivo_rejeicao")}
              />
            )}

            <FormField
              id="edit-email-contato"
              type="email"
              label="E-mail de contato"
              optional
              maxLength={LIMITES.email.max}
              placeholder="aluno@exemplo.com"
              autoComplete="off"
              hint="E-mail registrado na submissão do projeto. Nunca é exibido publicamente."
              {...campo("email_contato")}
            />
          </section>

          {erroGeral && (
            <p className="admin-alert admin-alert--erro" role="alert">
              {erroGeral}
            </p>
          )}
        </form>

        <footer className="admin-modal__footer">
          {confirmarDescarte ? (
            <div className="admin-modal__discard" role="alert">
              <span>Descartar as alterações não salvas?</span>
              <div className="admin-modal__footer-actions">
                <button
                  type="button"
                  className="mod-btn mod-btn--neutro"
                  onClick={() => setConfirmarDescarte(false)}
                >
                  Continuar editando
                </button>
                <button
                  type="button"
                  className="mod-btn mod-btn--excluir"
                  onClick={() => dialogRef.current?.close()}
                >
                  Descartar
                </button>
              </div>
            </div>
          ) : (
            <>
              <span className="admin-modal__dirty-hint" aria-live="polite">
                {sujo ? "Você tem alterações não salvas." : "Nenhuma alteração pendente."}
              </span>
              <div className="admin-modal__footer-actions">
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  disabled={salvando}
                  onClick={solicitarFechamento}
                >
                  Cancelar
                </Button>
                <Button
                  type="submit"
                  form="admin-edit-form"
                  variant="primary"
                  size="sm"
                  disabled={salvando || semOpcoes || processandoImagem}
                  aria-busy={salvando}
                >
                  {salvando ? (
                    <>
                      <span className="spinner" aria-hidden="true" />
                      Salvando…
                    </>
                  ) : (
                    "Salvar alterações"
                  )}
                </Button>
              </div>
            </>
          )}
        </footer>
      </div>
    </dialog>
  );
}

export default EditarProjetoModal;
