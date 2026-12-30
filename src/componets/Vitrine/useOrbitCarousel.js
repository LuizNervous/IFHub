import { useCallback, useEffect, useRef, useState } from "react";
import { playOrbitStep } from "../../utils/labSound";

const DRAG_THRESHOLD_PX = 6;
const WHEEL_SNAP_DELAY_MS = 140;

/**
 * Calcula o deslocamento mais curto (com sinal) entre o índice `index` e a
 * posição contínua `position`. Em modo infinito (loop), faz wrap circular
 * suave em [-count/2, +count/2).
 */
export function getRelativeOffset(index, position, count, infinite) {
  if (count <= 0) return 0;
  let delta = index - position;
  if (!infinite) return delta;

  const half = count / 2;
  delta = ((((delta % count) + count + half) % count) - half);
  return delta;
}

/** Normaliza qualquer inteiro (inclusive negativo) para [0, count - 1] */
export function normalizeIndex(value, count) {
  if (count <= 0) return 0;
  return ((Math.round(value) % count) + count) % count;
}

/**
 * Motor físico do carrossel orbital:
 * - Auto-órbita contínua com ritmo orgânico (desacelera suavemente no centro
 *   de cada blade para leitura confortável e acelera leve nas transições).
 * - Pausa imediata e sem trancos quando `autoPlay` vira false (ex.: hover,
 *   foco, modal aberto ou seção fora da tela), acomodando no item mais próximo.
 * - Arraste com mouse/toque, inércia física, snap magnético, trackpad
 *   horizontal (ou Shift+scroll) e setas do teclado.
 * - Atualiza o DOM via `onFrame` em 60/120fps sem re-renders por frame.
 */
export function useOrbitCarousel({
  count,
  stepPx = 220,
  minLoopCount = 5,
  stiffness = 0.11,
  autoPlay = false,
  autoSpeed = 0.22, // itens por segundo no pico da transição
  reducedMotion = false,
  onFrame,
}) {
  const infinite = count >= minLoopCount;
  const [activeIndex, setActiveIndex] = useState(0);
  const [isDragging, setIsDragging] = useState(false);

  const stageRef = useRef(null);
  const onFrameRef = useRef(onFrame);

  useEffect(() => {
    onFrameRef.current = onFrame;
  }, [onFrame]);

  const currentPosRef = useRef(0);
  const targetPosRef = useRef(0);
  const lastActiveRef = useRef(0);
  const frameIdRef = useRef(null);
  const lastTickTimeRef = useRef(0);
  const wheelSnapTimerRef = useRef(null);
  const didDragRef = useRef(false);
  const userInitiatedRef = useRef(false);
  const autoPlayRef = useRef(autoPlay);
  const autoDirRef = useRef(1);

  const dragRef = useRef({
    active: false,
    locked: false,
    pointerId: null,
    startX: 0,
    startY: 0,
    startPos: 0,
    lastX: 0,
    lastTime: 0,
    velocityPx: 0,
  });

  const clampTarget = useCallback(
    (val) => {
      if (count <= 1) return 0;
      if (infinite) return val;
      return Math.max(0, Math.min(count - 1, val));
    },
    [count, infinite]
  );

  const emitFrame = useCallback(
    (pos, vel = 0, playSound = false) => {
      onFrameRef.current?.(pos, vel, { count, infinite });

      const nextActive = infinite
        ? normalizeIndex(pos, count)
        : Math.max(0, Math.min(count - 1, Math.round(pos)));

      if (nextActive !== lastActiveRef.current && count > 0) {
        lastActiveRef.current = nextActive;
        setActiveIndex(nextActive);
        if (playSound) {
          const speedNorm = Math.min(1, Math.abs(vel) * 2.5);
          playOrbitStep(speedNorm);
        }
      }
    },
    [count, infinite]
  );

  const startLoop = useCallback(() => {
    if (frameIdRef.current !== null) return;
    lastTickTimeRef.current = performance.now();

    const tick = (now) => {
      const dt = Math.min(0.05, Math.max(0.001, (now - lastTickTimeRef.current) / 1000));
      lastTickTimeRef.current = now;

      const isManual = dragRef.current.locked;
      const shouldAuto =
        autoPlayRef.current && !reducedMotion && !isManual && count > 1;

      if (shouldAuto) {
        // Ritmo orgânico: flutua mais devagar perto do centro (inteiros) e mais fluido entre lâminas
        const wave = Math.sin(Math.PI * targetPosRef.current);
        const organicRate = autoSpeed * (0.34 + 0.66 * wave * wave);
        let nextTarget = targetPosRef.current + autoDirRef.current * organicRate * dt;

        if (!infinite) {
          if (nextTarget >= count - 1) {
            nextTarget = count - 1;
            autoDirRef.current = -1;
          } else if (nextTarget <= 0) {
            nextTarget = 0;
            autoDirRef.current = 1;
          }
        }

        targetPosRef.current = nextTarget;
        userInitiatedRef.current = false;
      }

      const target = targetPosRef.current;
      const current = currentPosRef.current;
      const diff = target - current;

      if (reducedMotion) {
        currentPosRef.current = target;
        emitFrame(target, 0, userInitiatedRef.current);
        userInitiatedRef.current = false;
        frameIdRef.current = null;
        return;
      }

      if (!shouldAuto && !isManual && Math.abs(diff) < 0.0008) {
        currentPosRef.current = target;
        emitFrame(target, 0, userInitiatedRef.current);
        userInitiatedRef.current = false;
        frameIdRef.current = null;
        return;
      }

      const factor = isManual ? 0.28 : shouldAuto ? 0.14 : stiffness;
      const step = diff * factor;
      currentPosRef.current = current + step;
      emitFrame(currentPosRef.current, step, userInitiatedRef.current);

      frameIdRef.current = requestAnimationFrame(tick);
    };

    frameIdRef.current = requestAnimationFrame(tick);
  }, [autoSpeed, count, emitFrame, infinite, reducedMotion, stiffness]);

  // Liga/pausa a auto-órbita suavemente quando hover, visibilidade ou modal mudam
  useEffect(() => {
    const prevAuto = autoPlayRef.current;
    autoPlayRef.current = autoPlay;

    if (autoPlay && !reducedMotion && count > 1) {
      startLoop();
    } else if (prevAuto && !autoPlay && !dragRef.current.locked && count > 1) {
      // Ao pausar (mouse entrou), acomoda suavemente no blade mais próximo sem tranco
      userInitiatedRef.current = false;
      targetPosRef.current = clampTarget(Math.round(currentPosRef.current));
      startLoop();
    }
  }, [autoPlay, clampTarget, count, reducedMotion, startLoop]);

  // Sincroniza quando o número de projetos muda
  useEffect(() => {
    if (count <= 0) return;
    if (!infinite) {
      const clamped = Math.max(0, Math.min(count - 1, currentPosRef.current));
      currentPosRef.current = clamped;
      targetPosRef.current = Math.round(clamped);
    }
    const nextIdx = infinite
      ? normalizeIndex(currentPosRef.current, count)
      : Math.max(0, Math.min(count - 1, Math.round(currentPosRef.current)));
    lastActiveRef.current = nextIdx;
    emitFrame(currentPosRef.current, 0, false);
  }, [count, infinite, emitFrame]);

  useEffect(() => {
    return () => {
      if (frameIdRef.current !== null) cancelAnimationFrame(frameIdRef.current);
      if (wheelSnapTimerRef.current) clearTimeout(wheelSnapTimerRef.current);
    };
  }, []);

  /** Move uma quantidade relativa de projetos (+1 próximo, -1 anterior) */
  const stepBy = useCallback(
    (delta) => {
      if (count <= 1) return;
      userInitiatedRef.current = true;
      const base = Math.round(targetPosRef.current);
      targetPosRef.current = clampTarget(base + delta);
      startLoop();
    },
    [clampTarget, count, startLoop]
  );

  /** Vai diretamente para um índice específico pelo caminho mais curto */
  const goToIndex = useCallback(
    (index) => {
      if (count <= 1) return;
      userInitiatedRef.current = true;
      const base = currentPosRef.current;
      const delta = getRelativeOffset(index, base, count, infinite);
      targetPosRef.current = clampTarget(Math.round(base + delta));
      startLoop();
    },
    [clampTarget, count, infinite, startLoop]
  );

  /** Avanço contínuo via trackpad horizontal ou Shift+scroll */
  const scrubByDelta = useCallback(
    (deltaUnits, snapAfter = false) => {
      if (count <= 1) return;
      userInitiatedRef.current = true;
      targetPosRef.current = clampTarget(targetPosRef.current + deltaUnits);
      startLoop();
      if (snapAfter) {
        if (wheelSnapTimerRef.current) clearTimeout(wheelSnapTimerRef.current);
        wheelSnapTimerRef.current = window.setTimeout(() => {
          targetPosRef.current = clampTarget(Math.round(targetPosRef.current));
          startLoop();
        }, WHEEL_SNAP_DELAY_MS);
      }
    },
    [clampTarget, count, startLoop]
  );

  const handlePointerDown = useCallback(
    (event) => {
      if (count <= 1) return;
      if (event.pointerType === "mouse" && event.button !== 0) return;
      if (event.target.closest?.("a, button[data-no-drag='true'], input")) return;

      didDragRef.current = false;
      dragRef.current = {
        active: true,
        locked: false,
        pointerId: event.pointerId,
        startX: event.clientX,
        startY: event.clientY,
        startPos: currentPosRef.current,
        lastX: event.clientX,
        lastTime: performance.now(),
        velocityPx: 0,
      };
    },
    [count]
  );

  const handlePointerMove = useCallback(
    (event) => {
      const drag = dragRef.current;
      if (!drag.active || drag.pointerId !== event.pointerId) return;

      const dx = event.clientX - drag.startX;
      const dy = event.clientY - drag.startY;

      if (!drag.locked) {
        if (Math.abs(dy) > Math.abs(dx) * 1.25 && Math.abs(dy) > DRAG_THRESHOLD_PX) {
          drag.active = false;
          return;
        }
        if (Math.abs(dx) >= DRAG_THRESHOLD_PX && Math.abs(dx) > Math.abs(dy)) {
          drag.locked = true;
          didDragRef.current = true;
          userInitiatedRef.current = true;
          setIsDragging(true);
          try {
            stageRef.current?.setPointerCapture(event.pointerId);
          } catch {
            // ignora captura indisponível
          }
        } else {
          return;
        }
      }

      const now = performance.now();
      const dt = Math.max(8, now - drag.lastTime);
      const instantVel = (event.clientX - drag.lastX) / dt;
      drag.velocityPx = drag.velocityPx * 0.65 + instantVel * 0.35;
      drag.lastX = event.clientX;
      drag.lastTime = now;

      const deltaItems = -dx / stepPx;
      targetPosRef.current = clampTarget(drag.startPos + deltaItems);
      startLoop();
    },
    [clampTarget, startLoop, stepPx]
  );

  const finishDrag = useCallback(
    (event) => {
      const drag = dragRef.current;
      if (!drag.active || drag.pointerId !== event.pointerId) return;

      const wasLocked = drag.locked;
      const velPx = drag.velocityPx;
      drag.active = false;
      drag.locked = false;

      if (wasLocked) {
        setIsDragging(false);
        try {
          if (stageRef.current?.hasPointerCapture?.(event.pointerId)) {
            stageRef.current.releasePointerCapture(event.pointerId);
          }
        } catch {
          // ignora
        }

        const momentumItems = (-velPx * 240) / stepPx;
        const clampedMomentum = Math.max(-2.6, Math.min(2.6, momentumItems));
        userInitiatedRef.current = true;
        targetPosRef.current = clampTarget(Math.round(targetPosRef.current + clampedMomentum));
        startLoop();

        window.setTimeout(() => {
          didDragRef.current = false;
        }, 60);
      }
    },
    [clampTarget, startLoop, stepPx]
  );

  // Trackpad horizontal ou Shift + scroll sem sequestrar rolagem vertical da página
  useEffect(() => {
    const node = stageRef.current;
    if (!node || count <= 1) return undefined;

    const handleWheel = (event) => {
      const isHorizontalIntent =
        Math.abs(event.deltaX) > Math.abs(event.deltaY) * 1.1 && Math.abs(event.deltaX) > 3;
      const isShiftWheel = event.shiftKey && Math.abs(event.deltaY) > 3;

      if (!isHorizontalIntent && !isShiftWheel) return;

      event.preventDefault();
      const rawDelta = isHorizontalIntent ? event.deltaX : event.deltaY;
      const units = rawDelta / (stepPx * 1.35);
      scrubByDelta(units, true);
    };

    node.addEventListener("wheel", handleWheel, { passive: false });
    return () => node.removeEventListener("wheel", handleWheel);
  }, [count, scrubByDelta, stepPx]);

  const handleKeyDown = useCallback(
    (event) => {
      if (event.altKey || event.ctrlKey || event.metaKey) return;
      if (event.key === "ArrowRight") {
        event.preventDefault();
        stepBy(1);
      } else if (event.key === "ArrowLeft") {
        event.preventDefault();
        stepBy(-1);
      }
    },
    [stepBy]
  );

  const stageProps = {
    ref: stageRef,
    onPointerDown: handlePointerDown,
    onPointerMove: handlePointerMove,
    onPointerUp: finishDrag,
    onPointerCancel: finishDrag,
    onKeyDown: handleKeyDown,
  };

  return {
    activeIndex,
    infinite,
    isDragging,
    didDragRef,
    stageProps,
    stepBy,
    goToIndex,
    currentPosRef,
  };
}
