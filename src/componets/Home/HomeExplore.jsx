import { Link } from "react-router-dom";
import { motion, useReducedMotion } from "motion/react";
import { getTurmaColor } from "../../utils/turmaColors";
import AddSiteButton from "../ui/AddSiteButton";
import Button from "../ui/Button";
import "./HomeExplore.css";

const REVEAL_EASE = [0.22, 1, 0.36, 1];

function HomeExplore({ turmas = [], porTurma = [], totalProjetos = 0, status = "loading" }) {
  const prefersReducedMotion = useReducedMotion();

  const countByTurma = new Map(porTurma.map((item) => [item.turma, item.total]));
  const turmaList = turmas.length > 0 ? turmas : porTurma.map((item) => item.turma);

  return (
    <section className="home-explore" aria-labelledby="home-explore-title">
      <div className="home-explore__container">
        {status === "ready" && turmaList.length > 0 && (
          <motion.div
            className="home-explore__turmas"
            initial={prefersReducedMotion ? false : { opacity: 0, y: 18 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, amount: 0.25 }}
            transition={{ duration: 0.5, ease: REVEAL_EASE }}
          >
            <div className="home-explore__head">
              <div>
                <p className="home-explore__eyebrow">Acesso direto por turma</p>
                <h2 id="home-explore-title" className="home-explore__title">
                  Explore por geração do curso
                </h2>
              </div>
              <Link to="/projetos" className="home-explore__all-link">
                <span>
                  Ver acervo completo
                  {totalProjetos > 0 ? ` (${totalProjetos})` : ""}
                </span>
                <span className="home-explore__arrow" aria-hidden="true">→</span>
              </Link>
            </div>

            <ul className="home-explore__turma-grid" aria-label="Atalhos de projetos por turma">
              {turmaList.map((turma) => {
                const count = countByTurma.get(turma) ?? 0;
                const color = getTurmaColor(turma);

                return (
                  <li key={turma}>
                    <Link
                      to={`/projetos?turma=${encodeURIComponent(turma)}`}
                      className="turma-tile"
                      style={{ "--turma-accent": color }}
                    >
                      <span className="turma-tile__top">
                        <span className="turma-tile__dot" aria-hidden="true" />
                        <span className="turma-tile__name">{turma}</span>
                        <span className="turma-tile__arrow" aria-hidden="true">↗</span>
                      </span>
                      <span className="turma-tile__meta">
                        {count === 0
                          ? "Em breve na estante"
                          : `${count} ${count === 1 ? "projeto publicado" : "projetos publicados"}`}
                      </span>
                    </Link>
                  </li>
                );
              })}
            </ul>
          </motion.div>
        )}

        <motion.div
          className="home-explore__portals"
          initial={prefersReducedMotion ? false : { opacity: 0, y: 20 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, amount: 0.2 }}
          transition={{ duration: 0.54, ease: REVEAL_EASE }}
        >
          <article className="portal-card portal-card--submit">
            <p className="portal-card__eyebrow">Participe da estante</p>
            <h3 className="portal-card__title">Coloque seu projeto no IFHub</h3>
            <p className="portal-card__text">
              Fez um PFC, trabalho de disciplina ou site no curso de Informática? Envie em
              poucos minutos — nossa equipe revisa e publica no acervo do campus.
            </p>
            <div className="portal-card__action">
              <AddSiteButton variant="large" />
            </div>
          </article>

          <article className="portal-card portal-card--book">
            <p className="portal-card__eyebrow">O livro do projeto</p>
            <h3 className="portal-card__title">Conheça a história por trás do acervo</h3>
            <p className="portal-card__text">
              Folheie o livro interativo do IFHub para ver quem idealizou a plataforma, os
              números atualizados do curso e como cada turma mantém a estante viva.
            </p>
            <div className="portal-card__action">
              <Button to="/sobre" variant="ghost" magnetic>
                Abrir o livro →
              </Button>
            </div>
          </article>
        </motion.div>
      </div>
    </section>
  );
}

export default HomeExplore;
