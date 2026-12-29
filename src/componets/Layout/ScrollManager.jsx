import { useEffect, useRef } from "react";
import { useLocation } from "react-router-dom";

function ScrollManager() {
  const { pathname, hash, key, state } = useLocation();
  const prevPathnameRef = useRef(pathname);

  useEffect(() => {
    const pathnameChanged = prevPathnameRef.current !== pathname;
    prevPathnameRef.current = pathname;

    // Alterações apenas de query string (filtros/modal na mesma página) não devem puxar o scroll ao topo
    if (state?.fromFilter && !pathnameChanged && !hash) {
      return;
    }

    if (hash) {
      const target = document.getElementById(hash.slice(1));
      if (target) {
        target.scrollIntoView();
        return;
      }
    }

    window.scrollTo({ top: 0, behavior: "instant" });
  }, [pathname, hash, key, state]);

  return null;
}

export default ScrollManager;
