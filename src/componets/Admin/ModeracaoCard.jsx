import { useState } from "react";
import SafeImage from "../ui/SafeImage";
import Tag from "../ui/Tag";
import FormField from "../ui/FormField";
import { getTurmaColor } from "../../utils/turmaColors";
import { getTechColor } from "../../data/technologies";
import { isSafeUrl } from "../../utils/isSafeUrl";

const formatarData = (iso) =>
  iso ? new Date(iso).toLocaleString("pt-BR", { dateStyle: "short", timeStyle: "short" }) : "—";

// Um link enviado por um visitante. Mostramos o endereço COMPLETO (o admin precisa ver para onde vai),
// só como link se o protocolo for http/https, e sempre em nova aba sem dar acesso à nossa janela.
function LinkSeguro({ url }) {
  if (!url) return <span className="mod-muted">—</span>;
  if (!isSafeUrl(url)) return <span className="mod-aviso">Endereço inválido (não abra)</span>;
  return (
    <a href={url} className="mod-link" target="_blank" rel="noopener noreferrer" title={url}>
      <span className="mod-link__texto">{url}</span>
      <span aria-hidden="true"> ↗</span>
      <span className="visually-hidden"> (abre em nova aba)</span>
    </a>
  );
}

// Um projeto para revisar e gerenciar. Todo texto vem de visitantes: o React escapa tudo (nunca usamos
// dangerouslySetInnerHTML), então um "<script>" digitado por alguém aparece como texto simples.
function ModeracaoCard({ projeto, onModerar, onEditar, onDeletar }) {
  const [modo, setModo] = useState("inicio"); // "inicio" | "aprovar" | "rejeitar" | "excluir"
  const [motivo, setMotivo] = useState("");
  const [ocupado, setOcupado] = useState(false);
  const [erro, setErro] = useState("");

  const turma = projeto.turmas?.nome ?? "—";
  const cor = getTurmaColor(turma);
  const sub = Array.isArray(projeto.projeto_submissoes) ? projeto.projeto_submissoes[0] : projeto.projeto_submissoes;
  const tecnologias = (projeto.projeto_tecnologias ?? []).map((pt) => pt.tecnologias?.nome).filter(Boolean);
  const pendente = projeto.status === "pendente";

  async function executar(acao) {
    if (ocupado) return;
    if (acao === "rejeitar" && motivo.trim().length < 3) {
      setErro("Escreva o motivo da rejeição (mínimo 3 caracteres).");
      return;
    }
    setOcupado(true);
    setErro("");
    try {
      await onModerar(projeto.id, acao, acao === "rejeitar" ? motivo.trim() : null);
      // sucesso: o card sai da lista e este componente é desmontado
    } catch (e) {
      setErro(e.message);
      setOcupado(false);
    }
  }

  async function executarExclusao() {
    if (ocupado) return;
    setOcupado(true);
    setErro("");
    try {
      await onDeletar(projeto.id);
      // sucesso: o card sai da lista e este componente é desmontado
    } catch (e) {
      setErro(e.message);
      setOcupado(false);
    }
  }

  return (
    <article className="mod-card" style={{ "--turma-color": cor }}>
      <div className="mod-card__media">
        <SafeImage
          src={projeto.imagem_url}
          alt={`Print da tela inicial de ${projeto.titulo}`}
          loading="lazy"
          fallback={<span className="mod-card__sem-imagem">Sem imagem</span>}
        />
        <span className="mod-card__turma">
          <span className="mod-card__turma-ponto" aria-hidden="true" />
          {turma}
        </span>
      </div>

      <div className="mod-card__body">
        <div className="mod-card__meta-top">
          <p className="mod-card__data">
            Enviado em <time dateTime={projeto.criado_em}>{formatarData(projeto.criado_em)}</time>
            {projeto.curso ? ` · ${projeto.curso}` : ""}
          </p>
          {projeto.status === "aprovado" && typeof projeto.likes === "number" && (
            <span className="mod-card__likes" title="Curtidas recebidas">
              <svg width="13" height="13" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
                <path d="M12 21.35l-1.45-1.32C5.4 15.36 2 12.28 2 8.5 2 5.42 4.42 3 7.5 3c1.74 0 3.41.81 4.5 2.09C13.09 3.81 14.76 3 16.5 3 19.58 3 22 5.42 22 8.5c0 3.78-3.4 6.86-8.55 11.54L12 21.35z" />
              </svg>
              {projeto.likes}
            </span>
          )}
        </div>

        <h2 className="mod-card__title">{projeto.titulo}</h2>
        <p className="mod-card__desc">{projeto.descricao}</p>

        <dl className="mod-meta">
          <div className="mod-meta__linha">
            <dt>Site</dt>
            <dd><LinkSeguro url={projeto.site_url} /></dd>
          </div>
          <div className="mod-meta__linha">
            <dt>Repositório</dt>
            <dd><LinkSeguro url={projeto.repo_url} /></dd>
          </div>
          {projeto.orientador && (
            <div className="mod-meta__linha">
              <dt>Orientador</dt>
              <dd>{projeto.orientador}</dd>
            </div>
          )}
          <div className="mod-meta__linha">
            <dt>Contato</dt>
            <dd>{sub?.email_contato ?? "—"}</dd>
          </div>
          <div className="mod-meta__linha">
            <dt>Equipe</dt>
            <dd>
              {(projeto.integrantes ?? []).length === 0
                ? "—"
                : projeto.integrantes.map((i) => (i.funcao ? `${i.nome} (${i.funcao})` : i.nome)).join(" · ")}
            </dd>
          </div>
        </dl>

        {tecnologias.length > 0 && (
          <ul className="mod-tags" aria-label="Tecnologias">
            {tecnologias.map((t) => (
              <li key={t}><Tag color={getTechColor(t)}>{t}</Tag></li>
            ))}
          </ul>
        )}

        {(projeto.destaques ?? []).length > 0 && (
          <ul className="mod-destaques">
            {projeto.destaques.map((d, i) => (
              <li key={i}>{d.texto}</li>
            ))}
          </ul>
        )}

        {!pendente && (
          <p className="mod-revisao">
            {projeto.status === "aprovado" ? "Aprovado" : "Rejeitado"} em {formatarData(projeto.revisado_em)}
            {projeto.status === "rejeitado" && sub?.motivo_rejeicao && (
              <>
                <br />
                <span className="mod-revisao__motivo">Motivo: {sub.motivo_rejeicao}</span>
              </>
            )}
          </p>
        )}

        <div className="mod-acoes">
          {modo === "inicio" && (
            <div className="mod-acoes__barra">
              {pendente && (
                <div className="mod-acoes__grupo">
                  <button
                    type="button"
                    className="mod-btn mod-btn--aprovar"
                    onClick={() => { setModo("aprovar"); setErro(""); }}
                  >
                    Aprovar
                  </button>
                  <button
                    type="button"
                    className="mod-btn mod-btn--rejeitar"
                    onClick={() => { setModo("rejeitar"); setErro(""); }}
                  >
                    Rejeitar
                  </button>
                </div>
              )}

              <div className="mod-acoes__grupo mod-acoes__grupo--gestao">
                <button
                  type="button"
                  className="mod-btn mod-btn--editar"
                  onClick={() => onEditar(projeto)}
                >
                  <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                    <path d="M12 20h9" />
                    <path d="M16.376 3.622a1 1 0 0 1 3.002 3.002L7.368 18.635a2 2 0 0 1-.855.506l-2.872.838a.5.5 0 0 1-.62-.62l.838-2.872a2 2 0 0 1 .506-.854z" />
                  </svg>
                  Editar
                </button>
                <button
                  type="button"
                  className="mod-btn mod-btn--excluir"
                  onClick={() => { setModo("excluir"); setErro(""); }}
                >
                  <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                    <path d="M3 6h18" />
                    <path d="M19 6v14c0 1-1 2-2 2H7c-1 0-2-1-2-2V6" />
                    <path d="M8 6V4c0-1 1-2 2-2h4c1 0 2 1 2 2v2" />
                    <line x1="10" x2="10" y1="11" y2="17" />
                    <line x1="14" x2="14" y1="11" y2="17" />
                  </svg>
                  Excluir
                </button>
              </div>
            </div>
          )}

          {pendente && modo === "aprovar" && (
            <div className="mod-confirma" role="group" aria-label="Confirmar aprovação">
              <p className="mod-confirma__texto">Publicar este projeto no site agora?</p>
              <div className="mod-confirma__botoes">
                <button type="button" className="mod-btn mod-btn--aprovar" disabled={ocupado} onClick={() => executar("aprovar")}>
                  {ocupado ? "Publicando…" : "Sim, publicar"}
                </button>
                <button type="button" className="mod-btn mod-btn--neutro" disabled={ocupado} onClick={() => { setModo("inicio"); setErro(""); }}>
                  Cancelar
                </button>
              </div>
            </div>
          )}

          {pendente && modo === "rejeitar" && (
            <div className="mod-confirma" role="group" aria-label="Confirmar rejeição">
              <FormField
                id={`motivo-${projeto.id}`}
                as="textarea"
                label="Motivo da rejeição"
                required
                counter
                maxLength={500}
                rows={3}
                value={motivo}
                hint="Fica registrado só para os administradores. Não aparece no site."
                onChange={(e) => { setMotivo(e.target.value); setErro(""); }}
              />
              <div className="mod-confirma__botoes">
                <button type="button" className="mod-btn mod-btn--rejeitar" disabled={ocupado} onClick={() => executar("rejeitar")}>
                  {ocupado ? "Rejeitando…" : "Confirmar rejeição"}
                </button>
                <button type="button" className="mod-btn mod-btn--neutro" disabled={ocupado} onClick={() => { setModo("inicio"); setErro(""); }}>
                  Cancelar
                </button>
              </div>
            </div>
          )}

          {modo === "excluir" && (
            <div className="mod-confirma mod-confirma--perigo" role="group" aria-label="Confirmar exclusão permanente">
              <p className="mod-confirma__texto">
                Excluir permanentemente <strong>“{projeto.titulo}”</strong>?
              </p>
              <p className="mod-confirma__aviso">
                Esta ação não pode ser desfeita. O projeto, seus integrantes, destaques, curtidas e a imagem de capa serão apagados.
              </p>
              <div className="mod-confirma__botoes">
                <button
                  type="button"
                  className="mod-btn mod-btn--excluir-solido"
                  disabled={ocupado}
                  onClick={executarExclusao}
                >
                  {ocupado ? "Excluindo…" : "Sim, excluir projeto"}
                </button>
                <button
                  type="button"
                  className="mod-btn mod-btn--neutro"
                  disabled={ocupado}
                  onClick={() => { setModo("inicio"); setErro(""); }}
                >
                  Cancelar
                </button>
              </div>
            </div>
          )}

          {erro && <p className="admin-alert admin-alert--erro" role="alert">{erro}</p>}
        </div>
      </div>
    </article>
  );
}

export default ModeracaoCard;
