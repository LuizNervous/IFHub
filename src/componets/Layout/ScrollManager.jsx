import { useEffect, useRef } from "react";
import { useLocation } from "react-router-dom";
import Lenis from "lenis";
import { useMediaQuery } from "../../hooks/useMediaQuery";

function shouldPreventLenis(node) {
  if (!node) return false;
  if (node.closest?.("dialog, [role='dialog'], [aria-modal='true']")) {
    return true;
  }
  const bodyOverflow = window.getComputedStyle(document.body).overflowY;
  return bodyOverflow === "hidden" || bodyOverflow === "clip";
}

function ScrollManager() {
  const { pathname, hash, key, state } = useLocation();
  const prefersReducedMotion = useMediaQuery("(prefers-reduced-motion: reduce)");
  const prevPathnameRef = useRef(pathname);
  const lenisRef = useRef(null);

  useEffect(() => {
    if (prefersReducedMotion) {
      lenisRef.current?.destroy();
      lenisRef.current = null;
      return undefined;
    }

    const lenis = new Lenis({
      autoRaf: true,
      lerp: 0.09,
      smoothWheel: true,
      wheelMultiplier: 0.95,
      allowNestedScroll: true,
      prevent: shouldPreventLenis,
    });

    lenisRef.current = lenis;

    return () => {
      lenis.destroy();
      if (lenisRef.current === lenis) {
        lenisRef.current = null;
      }
    };
  }, [prefersReducedMotion]);

  useEffect(() => {
    const pathnameChanged = prevPathnameRef.current !== pathname;
    prevPathnameRef.current = pathname;

    // Alterações apenas de query string (filtros/modal na mesma página) não devem puxar o scroll ao topo
    if (state?.fromFilter && !pathnameChanged && !hash) {
      return;
    }

    const lenis = lenisRef.current;

    if (hash) {
      const target = document.getElementById(hash.slice(1));
      if (target) {
        if (lenis) {
          const marginTop = parseFloat(window.getComputedStyle(target).scrollMarginTop) || 0;
          lenis.resize();
          lenis.scrollTo(target, { offset: -marginTop, duration: 1.15 });
        } else {
          target.scrollIntoView();
        }
        return;
      }
    }

    if (lenis) {
      lenis.scrollTo(0, { immediate: true, force: true });
      lenis.resize();
    } else {
      window.scrollTo({ top: 0, behavior: "instant" });
    }
  }, [pathname, hash, key, state]);

  return null;
}

export default ScrollManager;
