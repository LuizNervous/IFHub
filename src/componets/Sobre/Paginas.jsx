import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { motion } from "motion/react";
import { obterEstatisticas } from "../../services/projetosService";
import { projects as fallbackProjects } from "../../data/sites";
import { IFPR_CAMPUS_URL, AUTOR_CURRICULO_URL } from "../../data/links";
import Button from "../ui/Button";
import Tag from "../ui/Tag";
import RollingNumber from "../ui/RollingNumber";
import { getTurmaColor } from "../../utils/turmaColors";

/* ---------- Peça reutilizável: cabeçalho de capítulo ---------- */
function Capitulo({ numeral, title, children }) {
  return (
    <>
      <p className="page__kicker">Capítulo {numeral}</p>
      <h3 className="page__title">{title}</h3>
      <div className="page__text">{children}</div>
    </>
  );
}

/* ---------- Spread 0, esquerda: Sumário ---------- */
export function Sumario({ chapters, onSelect }) {
  return (
    <>
      <p className="page__kicker">Antes de começar</p>
      <h3 className="page__title">Sumário</h3>

      <ol className="toc">
        {chapters.map((chapter) => (
          <li key={chapter.numeral}>
            <button
              type="button"
              className="toc__item"
              onClick={() => onSelect(chapter.spread)}
            >
              <span className="toc__numeral">{chapter.numeral}</span>
              <span className="toc__name">{chapter.title}</span>
              <span className="toc__dots" aria-hidden="true" />
              <span className="toc__page">{chapter.page}</span>
            </button>
          </li>
        ))}
      </ol>

      <p className="page__note">Clique em um capítulo para ir direto a ele.</p>
    </>
  );
}

/* ---------- Spread 0, direita: Folha de rosto ---------- */
export function FolhaRosto() {
  return (
    <div className="cover">
      <p className="page__kicker">Projeto Final de Curso · IFPR</p>
      <span className="cover__mark" aria-hidden="true" />
      <p className="cover__title">
        IF<span>Hub</span>
      </p>
      <p className="cover__subtitle">O livro aberto dos projetos de Informática</p>
      <span className="cover__rule" aria-hidden="true" />
      <p className="cover__campus">
        <a
          href={IFPR_CAMPUS_URL}
          target="_blank"
          rel="noopener noreferrer"
          className="cover__campus-link"
        >
          Campus Assis Chateaubriand · Paraná
        </a>
      </p>
      <p className="cover__hint">Vire a página →</p>
    </div>
  );
}

/* ---------- Spread 1, esquerda: Cap. I ---------- */
export function CapOQueE() {
  return (
    <Capitulo numeral="I" title="O que é o IFHub?">
      <p className="page__lead">
        O IFHub é um repositório que reúne, em um só lugar, os sites e sistemas
        desenvolvidos pelos alunos do curso de Informática do{" "}
        <a
          href={IFPR_CAMPUS_URL}
          target="_blank"
          rel="noopener noreferrer"
          className="page__link"
        >
          IFPR, Campus Assis Chateaubriand
        </a>
        .
      </p>
      <p>
        Cada Projeto Final de Curso carrega meses de estudo, tentativa e erro.
        Aqui, esses trabalhos deixam de ficar esquecidos em pastas e passam a ser
        vistos, visitados e usados como inspiração para quem vem depois.
      </p>
    </Capitulo>
  );
}

/* ---------- Spread 1, direita: Cap. II ---------- */
export function CapCriador() {
  return (
    <Capitulo numeral="II" title="Quem criou">
      <div className="author">
        <span className="author__avatar" aria-hidden="true">LG</span>
        <div>
          <p className="author__name">
            <a
              href={AUTOR_CURRICULO_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="author__name-link"
              title="Abrir currículo digital de Luiz Gustavo"
            >
              Luiz Gustavo
              <span className="author__ext" aria-hidden="true">↗</span>
            </a>
          </p>
          <p className="author__role">
            Aluno do{" "}
            <a
              href={IFPR_CAMPUS_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="author__role-link"
            >
              IFPR · Campus Assis Chateaubriand
            </a>
          </p>
        </div>
      </div>

      <p className="page__lead">
        O IFHub foi idealizado e desenvolvido por{" "}
        <a
          href={AUTOR_CURRICULO_URL}
          target="_blank"
          rel="noopener noreferrer"
          className="page__link"
        >
          Luiz Gustavo
        </a>
        , aluno do Instituto Federal do Paraná.
      </p>
      <p>
        Construir o site foi também uma forma de aprender: cada componente, cada
        detalhe de interface e cada linha de código fazem parte da jornada.
      </p>
    </Capitulo>
  );
}

/* ---------- Spread 2, esquerda: Cap. III ---------- */
export function CapMantenedores() {
  return (
    <Capitulo numeral="III" title="Quem mantém">
      <p className="page__lead">
        O IFHub será mantido pelos próprios alunos do IFPR.
      </p>
      <p>
        A ideia é que o site continue vivo: turma após turma, novos projetos
        entram na estante e a história do curso continua sendo escrita por quem
        a vive.
      </p>

      <ul className="chips">
        {["Feito por alunos", "Mantido por alunos", "Para os alunos"].map((text) => (
          <li key={text}>
            <Tag color="var(--color-teal)">{text}</Tag>
          </li>
        ))}
      </ul>
    </Capitulo>
  );
}

/* ---------- Spread 2, direita: Cap. IV ---------- */
function montarStatsLocais() {
  const turmasMap = new Map();
  const techs = new Set();
  let integrantes = 0;

  fallbackProjects.forEach((p) => {
    if (p.turma) turmasMap.set(p.turma, (turmasMap.get(p.turma) || 0) + 1);
    (p.tags || []).forEach((t) => techs.add(t));
    integrantes += (p.members || []).length;
  });

  return {
    projetos: fallbackProjects.length,
    turmas: turmasMap.size,
    tecnologias: techs.size,
    integrantes,
    porTurma: Array.from(turmasMap.entries())
      .sort((a, b) => a[0].localeCompare(b[0]))
      .map(([turma, total]) => ({ turma, total })),
  };
}

export function CapNumeros({ isActive = true }) {
  const [dados, setDados] = useState(null);
  const [status, setStatus] = useState("loading"); // "loading" | "error" | "ready"

  useEffect(() => {
    let cancelado = false;

    obterEstatisticas()
      .then((resultado) => {
        if (cancelado) return;
        setDados(resultado);
        setStatus("ready");
      })
      .catch(() => {
        if (cancelado) return;
        if (import.meta.env.DEV) {
          setDados(montarStatsLocais());
          setStatus("ready");
        } else {
          setStatus("error");
        }
      });

    return () => { cancelado = true; };
  }, []);

  const stats = dados && [
    { label: "Projetos", value: dados.projetos },
    { label: "Turmas", value: dados.turmas },
    { label: "Tecnologias", value: dados.tecnologias },
    { label: "Integrantes", value: dados.integrantes },
  ];

  const porTurma = dados?.porTurma || [];
  const maxPorTurma = Math.max(1, ...porTurma.map((item) => item.total));

  return (
    <Capitulo numeral="IV" title="Em números">
      {status === "loading" && <p>Carregando números…</p>}
      {status === "error" && (
        <p role="alert">Não foi possível carregar os números agora.</p>
      )}
      {status === "ready" && (
        <>
          <p>O acervo hoje, contado direto do banco de dados:</p>
          <dl className="stats">
            {stats.map((stat, index) => (
              <div key={stat.label} className="stats__item">
                <dt>{stat.label}</dt>
                <dd>
                  <RollingNumber
                    value={stat.value}
                    active={isActive}
                    delayMs={260 + index * 90}
                  />
                </dd>
              </div>
            ))}
          </dl>

          {porTurma.length > 0 && (
            <div className="stats-breakdown">
              <p className="stats-breakdown__title">Projetos por turma</p>
              <ul className="stats-breakdown__list">
                {porTurma.map(({ turma, total }, index) => {
                  const color = getTurmaColor(turma);
                  const ratio = total / maxPorTurma;
                  return (
                    <li key={turma}>
                      <Link
                        to={`/projetos?turma=${encodeURIComponent(turma)}`}
                        className="stats-bar"
                        style={{ "--bar-color": color }}
                        title={`Ver projetos da turma ${turma}`}
                      >
                        <span className="stats-bar__label">
                          <span className="stats-bar__dot" aria-hidden="true" />
                          {turma}
                        </span>
                        <span className="stats-bar__track" aria-hidden="true">
                          <motion.span
                            className="stats-bar__fill"
                            initial={{ scaleX: 0 }}
                            animate={{ scaleX: isActive ? ratio : 0 }}
                            transition={{
                              type: "spring",
                              stiffness: 180,
                              damping: 26,
                              delay: isActive ? 0.36 + index * 0.08 : 0,
                            }}
                          />
                        </span>
                        <span className="stats-bar__count">{total}</span>
                      </Link>
                    </li>
                  );
                })}
              </ul>
            </div>
          )}
        </>
      )}
    </Capitulo>
  );
}

/* ---------- Spread 3, esquerda: Cap. V ---------- */
const STEPS = [
  { title: "Escolha a turma ou stack", text: "Use os filtros do acervo para navegar por turma ou tecnologia." },
  { title: "Abra a ficha completa", text: "Veja integrantes, orientador, tecnologias e destaques do trabalho." },
  { title: "Visite o projeto ao vivo", text: "Acesse o site publicado ou o código no repositório em um clique." },
];

export function CapComoFunciona() {
  return (
    <Capitulo numeral="V" title="Como funciona">
      <ol className="steps">
        {STEPS.map((step, index) => (
          <li key={step.title} className="steps__item">
            <span className="steps__num" aria-hidden="true">{index + 1}</span>
            <div>
              <p className="steps__title">{step.title}</p>
              <p className="steps__text">{step.text}</p>
            </div>
          </li>
        ))}
      </ol>
    </Capitulo>
  );
}

export function PaginaFinal({ onRestart }) {
  return (
    <div className="ending">
      <span className="ending__ornament" aria-hidden="true">◆</span>
      <h3 className="page__title">Fim… por enquanto</h3>
      <p className="ending__text">
        Os próximos capítulos serão escritos pelas próximas turmas. Enquanto
        isso, que tal conhecer o que já foi feito?
      </p>

      <div className="ending__actions">
        <Button to="/projetos" variant="primary">Explorar acervo</Button>
        <Button variant="ghost" onClick={onRestart}>Reler o livro</Button>
      </div>
    </div>
  );
}