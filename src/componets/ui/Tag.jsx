import "./Tag.css";

function Tag({ color, children, onClick, active = false, title, className = "" }) {
  const style = color ? { "--tag-color": color } : undefined;
  const classes = [
    "tag",
    onClick ? "tag--interactive" : "",
    active ? "is-active" : "",
    className,
  ]
    .filter(Boolean)
    .join(" ");

  if (onClick) {
    return (
      <button
        type="button"
        className={classes}
        style={style}
        aria-pressed={active}
        title={title}
        onClick={onClick}
      >
        {children}
      </button>
    );
  }

  return (
    <span className={classes} style={style} title={title}>
      {children}
    </span>
  );
}

export default Tag;
