// Mapa de cores por turma compartilhado entre vitrine, acervo, filtros, livro e painel admin
export function getTurmaColor(turma = "") {
  const key = String(turma).toUpperCase().trim();
  const colors = {
    TODOS: "var(--color-teal, #14b8a6)",
    IIW24: "#38bdf8", // Azul Sky
    IIW25: "#4ade80", // Verde Neon
    IIW26: "#a855f7", // Roxo/Violeta
    IIW27: "#f59e0b", // Laranja/Âmbar
  };
  return colors[key] || "var(--color-teal, #14b8a6)";
}
