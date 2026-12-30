import { useMemo, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import ProjetoCard from "../Projetos/ProjetoCard";
import ProjetoModal from "../Projetos/ProjetoModal";
import RollingNumber from "../ui/RollingNumber";
import { getTurmaColor } from "../../utils/turmaColors";
import { isSafeUrl } from "../../utils/isSafeUrl";
import { LIMITES } from "../../utils/validateProjeto";

const SECTION_HINTS = {
  basico: "Destacando título, turma e descrição",
  links: "Destacando botões de acesso e código",
  imagem: "Destacando a capa do card",
  tecnologias: "Destacando tags de tecnologias",
  equipe: "Destacando os avatares da equipe",
  destaques: "Os destaques aparecem na ficha completa",
  contato: "E-mail privado — nunca aparece no card",
};

const TOTAL_CHECKS = 7;

// Mostra, em tempo real, como o projeto vai aparecer na estante e na ficha completa.
function ProjetoPreview({ valores, activeSection = null }) {
  const [modalOpen, setModalOpen] = useState(false);

  const turmaColor = valores.turma ? getTurmaColor(valores.turma) : "var(--color-teal)";

  const project = useMemo(() => {
    const site = valores.site_url.trim();
    const repo = valores.repo_url.trim();

    return {
      title: valores.titulo.trim() || "Título do seu projeto",
      description:
        valores.descricao.trim() ||
        "A descrição do seu projeto aparece aqui. Conte, em poucas linhas, o que ele faz e para quem.",
      course: "Informática",
      turma: valores.turma || "Turma",
      advisor: valores.orientador.trim() || "",
      image: valores.imagem?.previewUrl ?? null,
      url: isSafeUrl(site) ? site : undefined,
      repoUrl: isSafeUrl(repo) ? repo : undefined,
      tags: valores.tecnologias,
      members: valores.integrantes
        .filter((m) => m.nome.trim() !== "")
        .map((m) => ({ name: m.nome.trim(), role: m.funcao.trim() })),
      highlights: valores.destaques.map((d) => d.texto.trim()).filter(Boolean),
      likes: 0,
    };
  }, [valores]);

  const progress = useMemo(() => {
    const tituloOk = valores.titulo.trim().length >= LIMITES.titulo.min;
    const descricaoOk = valores.descricao.trim().length >= LIMITES.descricao.min;
    const turmaOk = Boolean(valores.turma);
    const linkOk = Boolean(valores.site_url.trim() || valores.repo_url.trim());
    const imagemOk = Boolean(valores.imagem);
    const techOk = valores.tecnologias.length >= LIMITES.tecnologias.min;
    const equipeOk = valores.integrantes.some(
      (m) => m.nome.trim().length >= LIMITES.integranteNome.min
    );
    const emailOk = /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(valores.email_contato.trim());

    const done = [
      tituloOk && descricaoOk,
      turmaOk,
      linkOk,
      imagemOk,
      techOk,
      equipeOk,
      emailOk,
    ].filter(Boolean).length;

    return {
      done,
      percent: Math.round((done / TOTAL_CHECKS) * 100),
      complete: done === TOTAL_CHECKS,
    };
  }, [valores]);

  const activeHint = activeSection ? SECTION_HINTS[activeSection] : null;
  const barColor = progress.complete ? "var(--color-green)" : turmaColor;

  return (
    <aside
      className="add-site__preview"
      aria-label="Pré-visualização do seu projeto"
      style={{ "--preview-accent": turmaColor }}
    >
      <div className="preview__top">
        <p className="preview__label">
          <span className="preview__live" aria-hidden="true" />
          Pré-visualização ao vivo
        </p>

        <button
          type="button"
          className="preview__modal-btn"
          onClick={() => setModalOpen(true)}
          title="Abrir prévia da ficha completa (modal)"
        >
          Ver ficha
          <span aria-hidden="true">↗</span>
        </button>
      </div>

      {/* Termômetro de completude conectado à cor oficial da turma */}
      <div className="preview__progress" aria-live="polite">
        <div className="preview__progress-head">
          <span className="preview__progress-label">
            {progress.complete ? "Pronto para enviar" : "Progresso do cadastro"}
          </span>
          <span className="preview__progress-count">
            <RollingNumber value={progress.done} /> / {TOTAL_CHECKS}
          </span>
        </div>
        <div className="preview__progress-track" aria-hidden="true">
          <motion.div
            className="preview__progress-fill"
            initial={false}
            animate={{ scaleX: progress.percent / 100 }}
            transition={{ type: "spring", stiffness: 260, damping: 28 }}
            style={{ backgroundColor: barColor }}
          />
        </div>
      </div>

      <div
        className="preview__stage"
        data-preview-focus={activeSection || undefined}
        inert
      >
        <ProjetoCard project={project} />
      </div>

      <div className="preview__status-slot">
        <AnimatePresence mode="wait">
          {activeHint ? (
            <motion.p
              key={activeSection}
              className="preview__focus-hint"
              initial={{ opacity: 0, y: 4 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -4 }}
              transition={{ duration: 0.18 }}
            >
              <span className="preview__focus-dot" aria-hidden="true" />
              {activeHint}
            </motion.p>
          ) : (
            <motion.p
              key="default-note"
              className="preview__note"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.18 }}
            >
              É assim que o seu projeto aparecerá na estante depois de aprovado.
            </motion.p>
          )}
        </AnimatePresence>
      </div>

      <AnimatePresence>
        {modalOpen && (
          <ProjetoModal
            key="preview-modal"
            project={project}
            onClose={() => setModalOpen(false)}
            liked={false}
          />
        )}
      </AnimatePresence>
    </aside>
  );
}

export default ProjetoPreview;
