import { useMemo, useState } from "react";
import { getTechCategory, getTechColor, TECH_CATEGORIES } from "../../data/technologies";
import { LIMITES } from "../../utils/validateProjeto";

const LIMITE_INICIAL = 15;

function normalizar(texto) {
  return texto
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase();
}

// Escolha de tecnologias em "chips" com busca, filtro por categoria e "Ver mais".
//   opcoes      -> todas as tecnologias disponíveis (vêm do banco)
//   selecionadas-> as que o usuário já escolheu
//   onToggle    -> chamada com o nome da tecnologia clicada
function TecnologiasPicker({ opcoes, selecionadas, onToggle, erro, carregando }) {
  const [busca, setBusca] = useState("");
  const [categoria, setCategoria] = useState("todas");
  const [expandido, setExpandido] = useState(false);

  const max = LIMITES.tecnologias.max;
  const cheio = selecionadas.length >= max;

  const categoriasVisiveis = useMemo(() => {
    const presentes = new Set(opcoes.map((nome) => getTechCategory(nome)));
    return TECH_CATEGORIES.filter((cat) => cat.id === "todas" || presentes.has(cat.id));
  }, [opcoes]);

  const termo = normalizar(busca.trim());

  const filtradas = useMemo(() => {
    return opcoes.filter((nome) => {
      if (categoria !== "todas" && getTechCategory(nome) !== categoria) {
        return false;
      }
      if (termo && !normalizar(nome).includes(termo)) {
        return false;
      }
      return true;
    });
  }, [opcoes, categoria, termo]);

  const mostrandoTudo = Boolean(termo) || expandido;
  const visiveis = mostrandoTudo ? filtradas : filtradas.slice(0, LIMITE_INICIAL);
  const restantes = filtradas.length - visiveis.length;

  function handleSelectCategoria(id) {
    setCategoria(id);
    setExpandido(false);
  }

  return (
    <fieldset
      className="tech-picker"
      tabIndex={-1}
      data-invalid={erro ? "true" : undefined}
      aria-describedby={erro ? "tecnologias-erro" : undefined}
    >
      <legend className="visually-hidden">Tecnologias utilizadas</legend>

      <div className="tech-picker__head">
        <span className="tech-picker__rule">Escolha de 1 a {max}</span>
        <span className="tech-picker__count" aria-live="polite">
          {selecionadas.length}/{max}
        </span>
      </div>

      {selecionadas.length > 0 && (
        <div className="tech-picker__selected" aria-label="Tecnologias selecionadas">
          <span className="tech-picker__selected-label">Selecionadas:</span>
          {selecionadas.map((nome) => (
            <button
              key={nome}
              type="button"
              className="tech-chip is-active tech-chip--selected"
              style={{ "--chip-color": getTechColor(nome) }}
              aria-label={`Remover ${nome}`}
              onClick={() => onToggle(nome)}
            >
              <span>{nome}</span>
              <span className="tech-chip__remove" aria-hidden="true">
                ×
              </span>
            </button>
          ))}
        </div>
      )}

      {carregando ? (
        <p className="tech-picker__loading">Carregando tecnologias…</p>
      ) : (
        <>
          <div className="tech-picker__search">
            <svg
              className="tech-picker__search-icon"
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
              id="campo-busca-tecnologia"
              name="busca_tecnologia"
              type="search"
              className="tech-picker__input"
              value={busca}
              onChange={(e) => setBusca(e.target.value)}
              placeholder="Buscar tecnologia (ex: React, Supabase, Docker…)"
              aria-label="Buscar tecnologia"
            />
            {busca && (
              <button
                type="button"
                className="tech-picker__clear"
                aria-label="Limpar busca"
                onClick={() => setBusca("")}
              >
                ×
              </button>
            )}
          </div>

          <div
            className="tech-picker__filters"
            role="group"
            aria-label="Filtrar tecnologias por categoria"
          >
            {categoriasVisiveis.map((cat) => {
              const ativo = categoria === cat.id;
              return (
                <button
                  key={cat.id}
                  type="button"
                  className={`tech-filter ${ativo ? "is-active" : ""}`}
                  aria-pressed={ativo}
                  onClick={() => handleSelectCategoria(cat.id)}
                >
                  {cat.label}
                </button>
              );
            })}
          </div>

          {filtradas.length === 0 ? (
            <div className="tech-picker__empty">
              <p>Nenhuma tecnologia encontrada para essa busca.</p>
              {categoria !== "todas" && (
                <button
                  type="button"
                  className="tech-picker__empty-btn"
                  onClick={() => handleSelectCategoria("todas")}
                >
                  Mostrar todas as categorias
                </button>
              )}
            </div>
          ) : (
            <>
              <div className="tech-picker__list">
                {visiveis.map((nome) => {
                  const ativo = selecionadas.includes(nome);
                  return (
                    <button
                      key={nome}
                      type="button"
                      className={`tech-chip ${ativo ? "is-active" : ""}`}
                      style={{ "--chip-color": getTechColor(nome) }}
                      aria-pressed={ativo}
                      disabled={cheio && !ativo}
                      onClick={() => onToggle(nome)}
                    >
                      {nome}
                    </button>
                  );
                })}
              </div>

              {!termo && filtradas.length > LIMITE_INICIAL && (
                <button
                  type="button"
                  className="tech-picker__toggle"
                  onClick={() => setExpandido((prev) => !prev)}
                >
                  {expandido ? "Ver menos" : `Ver mais (+${restantes})`}
                </button>
              )}
            </>
          )}
        </>
      )}

      {cheio && <p className="field__hint">Limite de {max} tecnologias atingido.</p>}
      {erro && (
        <p id="tecnologias-erro" className="field__error" style={{ "--field-error": "#f87171" }}>
          <span aria-hidden="true">⚠ </span>
          {erro}
        </p>
      )}
    </fieldset>
  );
}

export default TecnologiasPicker;
