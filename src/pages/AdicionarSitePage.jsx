import { useState } from "react";
import { usePageTitle } from "../hooks/usePageTitle";
import { useProjetoForm } from "../hooks/useProjetoForm";
import { useOpcoesProjeto } from "../hooks/useOpcoesProjeto";
import ProjetoForm from "../componets/AdicionarSite/ProjetoForm";
import ProjetoPreview from "../componets/AdicionarSite/ProjetoPreview";
import EnvioConcluido from "../componets/AdicionarSite/EnvioConcluido";
import "../componets/AdicionarSite/AdicionarSite.css";

const ETAPAS = [
  { titulo: "Você envia", texto: "Preencha o formulário com os dados do projeto." },
  { titulo: "Nós revisamos", texto: "Um administrador confere cada envio." },
  { titulo: "Ele é publicado", texto: "Aprovado, o projeto entra na estante do IFHub." },
];

// A página só MONTA as peças. A lógica mora nos hooks; o visual, nos componentes.
function AdicionarSitePage() {
  usePageTitle("Cadastrar Projeto");
  const form = useProjetoForm();
  const opcoes = useOpcoesProjeto();
  const [activeSection, setActiveSection] = useState(null);

  if (form.status === "enviado") {
    return <EnvioConcluido titulo={form.valores.titulo} onNovoEnvio={form.reiniciar} />;
  }

  return (
    <section className="add-site" aria-labelledby="add-site-title">
      <div className="add-site__container">
        <header className="add-site__header">
          <p className="add-site__eyebrow">IFPR · Cadastro no acervo</p>
          <h1 id="add-site-title" className="add-site__title">
            Coloque seu projeto na estante do campus
          </h1>
          <p className="add-site__lead">
            Cadastre seu Projeto Final de Curso (ou qualquer site feito no curso) no IFHub. Leva poucos minutos.
          </p>

          <ol className="add-site__steps">
            {ETAPAS.map((etapa, i) => (
              <li key={etapa.titulo} className="add-site__step">
                <span className="add-site__step-num" aria-hidden="true">
                  {i + 1}
                </span>
                <div>
                  <strong>{etapa.titulo}</strong>
                  <span>{etapa.texto}</span>
                </div>
              </li>
            ))}
          </ol>
        </header>

        {form.rascunhoRestaurado && (
          <div className="draft-banner" role="status">
            <div className="draft-banner__body">
              <svg
                className="draft-banner__icon"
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
                <path d="M19 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11l5 5v11a2 2 0 0 1-2 2Z" />
                <path d="M17 21v-8H7v8" />
                <path d="M7 3v5h8" />
              </svg>
              <p className="draft-banner__text">
                <strong>Continuando de onde você parou.</strong> Seus textos foram restaurados — só
                o print da tela precisa ser escolhido de novo.
              </p>
            </div>
            <div className="draft-banner__actions">
              <button
                type="button"
                className="draft-banner__clear"
                onClick={form.reiniciar}
              >
                Limpar rascunho
              </button>
              <button
                type="button"
                className="draft-banner__close"
                aria-label="Dispensar aviso de rascunho"
                onClick={form.dispensarAvisoRascunho}
              >
                ×
              </button>
            </div>
          </div>
        )}

        <div className="add-site__layout">
          <ProjetoForm
            form={form}
            opcoes={opcoes}
            activeSection={activeSection}
            onFocusSection={setActiveSection}
          />
          <ProjetoPreview valores={form.valores} activeSection={activeSection} />
        </div>
      </div>
    </section>
  );
}

export default AdicionarSitePage;
