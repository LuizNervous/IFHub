import { useEffect } from "react";

const DEFAULT_TITLE = "IFHub · Acervo de Informática — IFPR Assis Chateaubriand";

export function usePageTitle(title) {
  useEffect(() => {
    document.title = title ? `${title} · IFHub` : DEFAULT_TITLE;
    return () => {
      document.title = DEFAULT_TITLE;
    };
  }, [title]);
}
