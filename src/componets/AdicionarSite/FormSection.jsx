// Uma "etapa" visual do formulário: número + título + descrição + o conteúdo (children).
// Não sabe nada sobre os campos: só desenha a moldura e notifica quando recebe foco.
function FormSection({
  number,
  title,
  description,
  sectionKey,
  isActive = false,
  onFocusSection,
  children,
}) {
  return (
    <section
      className={`form-section ${isActive ? "is-focused" : ""}`}
      aria-labelledby={`secao-${number}`}
      onFocusCapture={() => {
        if (sectionKey) onFocusSection?.(sectionKey);
      }}
    >
      <header className="form-section__header">
        <span className="form-section__number" aria-hidden="true">
          {number}
        </span>
        <div>
          <h2 id={`secao-${number}`} className="form-section__title">
            {title}
          </h2>
          {description && <p className="form-section__description">{description}</p>}
        </div>
      </header>
      {children}
    </section>
  );
}

export default FormSection;
