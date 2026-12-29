import { Link } from "react-router-dom";
import "./Button.css";

// to       -> navegação interna (Link do roteador, sem recarregar)
// href     -> link externo ou âncora comum (<a>)
// nenhum   -> <button> de verdade
// magnetic -> atração sutil em direção ao cursor (desktop, respeita reduced-motion)
function Button({
  to,
  href,
  variant = "primary",
  size = "md",
  magnetic = false,
  className = "",
  onPointerMove,
  onPointerLeave,
  children,
  ...rest
}) {
  const classes = [
    "button",
    `button--${variant}`,
    `button--${size}`,
    magnetic ? "button--magnetic" : "",
    className,
  ]
    .filter(Boolean)
    .join(" ");

  const handlePointerMove = (event) => {
    onPointerMove?.(event);
    if (!magnetic || event.pointerType !== "mouse") return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

    const el = event.currentTarget;
    const rect = el.getBoundingClientRect();
    const relX = (event.clientX - rect.left - rect.width / 2) / (rect.width / 2);
    const relY = (event.clientY - rect.top - rect.height / 2) / (rect.height / 2);

    const pullX = Math.max(-1, Math.min(1, relX)) * 6;
    const pullY = Math.max(-1, Math.min(1, relY)) * 4;

    el.dataset.magnetic = "active";
    el.style.setProperty("--mag-x", `${pullX.toFixed(2)}px`);
    el.style.setProperty("--mag-y", `${pullY.toFixed(2)}px`);
  };

  const handlePointerLeave = (event) => {
    onPointerLeave?.(event);
    if (!magnetic) return;
    const el = event.currentTarget;
    delete el.dataset.magnetic;
    el.style.setProperty("--mag-x", "0px");
    el.style.setProperty("--mag-y", "0px");
  };

  const sharedProps = {
    className: classes,
    ...(magnetic
      ? {
          onPointerMove: handlePointerMove,
          onPointerLeave: handlePointerLeave,
        }
      : { onPointerMove, onPointerLeave }),
    ...rest,
  };

  if (to) {
    return (
      <Link to={to} {...sharedProps}>
        {children}
      </Link>
    );
  }

  if (href) {
    return (
      <a href={href} {...sharedProps}>
        {children}
      </a>
    );
  }

  return (
    <button type="button" {...sharedProps}>
      {children}
    </button>
  );
}

export default Button;