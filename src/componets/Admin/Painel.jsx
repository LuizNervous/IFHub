import { useEffect, useMemo, useRef, useState } from "react";
import Logo from "../ui/Logo";
import Button from "../ui/Button";
import ModeracaoCard from "./ModeracaoCard";
import EditarProjetoModal from "./EditarProjetoModal";
import { usePainel } from "../../hooks/usePainel";
import { useOpcoesProjeto } from "../../hooks/useOpcoesProjeto";
import { usePageTitle } from "../../hooks/usePageTitle";

function normalizarBusca(texto = "") {
  return String(texto)
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase();
}

// As três "gavetas" do painel. Cada uma é também um botão-aba com o contador.
const ABAS = [
  { id: "pendente", rotulo: "Pendentes", cor: "var(--color-sky)" },
  { id: "aprovado", rotulo: "Aprovados", cor: "var(--color-green)" },
  { id: "rejeitado", rotulo: "Rejeitados", cor: "#f87171" },
];

const VAZIO = {
  pendente: "Nenhum projeto aguardando revisão. Está tudo em dia.",
  aprovado: "Nenhum projeto aprovado ainda.",
  rejeitado: "Nenhum projeto rejeitado.",
};

// Só é montado quando o AuthGuard confirma "admin": os dados nem são pedidos antes disso.
function Painel({ usuario, onSair }) {
  usePageTitle("Painel Administrativo");
  const [aba, setAba] = useState("pendente");
  const [busca, setBusca] = useState("");
  const [projetoEditando, setProjetoEditando] = useState(null);
  const [avisoSucesso, setAvisoSucesso] = useState("");
  const timerAvisoRef = useRef(null);

  const { projetos, carga, contagens, carregar, moderar, editar, deletar } = usePainel(aba);
  const opcoes = useOpcoesProjeto();

  const projetosFiltrados = useMemo(() => {
    const termo = normalizarBusca(busca.trim());
    if (!termo) return projetos;
    return projetos.filter((p) => {
      const texto = [
        p.titulo,
        p.descricao,
        p.orientador,
        p.turmas?.nome,
        ...(p.integrantes || []).flatMap((i) => [i.nome, i.funcao]),
        ...(p.projeto_tecnologias || []).map((pt) => pt.tecnologias?.nome),
      ]
        .filter(Boolean)
        .join(" ");
      return normalizarBusca(texto).includes(termo);
    });
  }, [projetos, busca]);

  useEffect(
    () => () => {
      if (timerAvisoRef.current) clearTimeout(timerAvisoRef.current);
    },
    [],
  );

  const mostrarSucesso = (mensagem) => {
    setAvisoSucesso(mensagem);
    if (timerAvisoRef.current) clearTimeout(timerAvisoRef.current);
    timerAvisoRef.current = setTimeout(() => setAvisoSucesso(""), 4500);
  };

  const handleSalvarEdicao = async (projetoId, payload, novaImagemBlob) => {
    await editar(projetoId, payload, novaImagemBlob);
    mostrarSucesso("Alterações do projeto salvas com sucesso.");
  };

  const handleDeletar = async (projetoId) => {
    await deletar(projetoId);
    mostrarSucesso("Projeto excluído permanentemente.");
  };

  return (
    <div className="admin-panel">
      <header className="admin-bar">
        <div className="admin-bar__inner">
          <div className="admin-bar__brand">
            <Logo />
            <span className="admin-badge">Painel</span>
          </div>
          <div className="admin-bar__user">
            <span className="admin-bar__email" title={usuario?.email}>{usuario?.email}</span>
            <Button variant="ghost" size="sm" onClick={onSair}>Sair</Button>
          </div>
        </div>
      </header>

      <main className="admin-main">
        <div className="admin-main__inner">
          <div className="admin-head">
            <p className="admin-head__eyebrow">Moderação e gestão</p>
            <h1 className="admin-head__title">Projetos enviados</h1>
            <p className="admin-head__text">
              Revise novos envios, edite qualquer informação dos projetos ou exclua registros quando necessário.
            </p>
          </div>

          <div className="admin-tabs" role="tablist" aria-label="Status dos projetos">
            {ABAS.map((a) => (
              <button
                key={a.id}
                type="button"
                role="tab"
                id={`aba-${a.id}`}
                aria-selected={aba === a.id}
                aria-controls="painel-lista"
                className={`admin-tab ${aba === a.id ? "is-active" : ""}`}
                style={{ "--aba-cor": a.cor }}
                onClick={() => setAba(a.id)}
              >
                <span className="admin-tab__numero">{contagens[a.id]}</span>
                <span className="admin-tab__rotulo">{a.rotulo}</span>
              </button>
            ))}
          </div>

          {avisoSucesso && (
            <div className="admin-alert admin-alert--ok admin-toast" role="status" aria-live="polite">
              <span>{avisoSucesso}</span>
              <button
                type="button"
                className="admin-toast__close"
                aria-label="Fechar aviso"
                onClick={() => setAvisoSucesso("")}
              >
                ×
              </button>
            </div>
          )}

          <section id="painel-lista" role="tabpanel" aria-labelledby={`aba-${aba}`} className="admin-lista">
            {carga === "ok" && projetos.length > 0 && (
              <div className="admin-search-bar">
                <div className="admin-search">
                  <svg
                    className="admin-search__icon"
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
                    <circle cx="11" cy="11" r="8" />
                    <path d="m21 21-4.3-4.3" />
                  </svg>
                  <input
                    type="search"
                    className="admin-search__input"
                    value={busca}
                    onChange={(e) => setBusca(e.target.value)}
                    placeholder="Buscar por projeto, turma, aluno, orientador ou tecnologia…"
                    aria-label="Filtrar projetos desta aba"
                  />
                  {busca && (
                    <button
                      type="button"
                      className="admin-search__clear"
                      aria-label="Limpar busca"
                      onClick={() => setBusca("")}
                    >
                      ×
                    </button>
                  )}
                </div>
                {busca.trim() && (
                  <p className="admin-search__count" role="status">
                    {projetosFiltrados.length} de {projetos.length}{" "}
                    {projetos.length === 1 ? "projeto" : "projetos"}
                  </p>
                )}
              </div>
            )}

            {aba === "pendente" && projetos.length > 0 && (
              <p className="admin-dica">
                Dica: os links abrem em nova aba. Desconfie de endereços estranhos e não informe dados pessoais em sites de terceiros.
              </p>
            )}

            {carga === "carregando" && <p className="admin-estado" role="status">Carregando…</p>}

            {carga === "erro" && (
              <div className="admin-estado" role="alert">
                <p>Não foi possível carregar os projetos.</p>
                <Button variant="ghost" size="sm" onClick={carregar}>Tentar de novo</Button>
              </div>
            )}

            {carga === "ok" && projetos.length === 0 && <p className="admin-estado">{VAZIO[aba]}</p>}

            {carga === "ok" && projetos.length > 0 && projetosFiltrados.length === 0 && (
              <div className="admin-estado">
                <p>Nenhum projeto encontrado para “{busca.trim()}”.</p>
                <Button variant="ghost" size="sm" onClick={() => setBusca("")}>
                  Limpar busca
                </Button>
              </div>
            )}

            {carga === "ok" &&
              projetosFiltrados.map((p) => (
                <ModeracaoCard
                  key={p.id}
                  projeto={p}
                  onModerar={moderar}
                  onEditar={setProjetoEditando}
                  onDeletar={handleDeletar}
                />
              ))}
          </section>
        </div>
      </main>

      {projetoEditando && (
        <EditarProjetoModal
          projeto={projetoEditando}
          opcoes={opcoes}
          onSalvar={handleSalvarEdicao}
          onClose={() => setProjetoEditando(null)}
        />
      )}
    </div>
  );
}

export default Painel;
