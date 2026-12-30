import { useEffect, useState } from "react";
import {
  isLabSoundEnabled,
  subscribeLabSound,
  toggleLabSound,
} from "../../utils/labSound";
import "./SoundWaveToggle.css";

function SoundWaveToggle({ compact = false, className = "" }) {
  const [enabled, setEnabled] = useState(() => isLabSoundEnabled());

  useEffect(() => subscribeLabSound(setEnabled), []);

  const handleToggle = () => {
    setEnabled(toggleLabSound());
  };

  return (
    <button
      type="button"
      data-no-drag="true"
      className={`sound-wave ${enabled ? "is-active" : ""} ${compact ? "sound-wave--compact" : ""} ${className}`}
      aria-pressed={enabled}
      aria-label={
        enabled
          ? "Silenciar sons sutis da interface"
          : "Ativar sons sutis da interface"
      }
      title={
        enabled
          ? "Desativar sons sutis de interface do IFHub"
          : "Ativar sons sutis de interface do IFHub"
      }
      onClick={handleToggle}
    >
      <svg
        className="sound-wave__svg"
        width="36"
        height="18"
        viewBox="0 0 36 18"
        fill="none"
        aria-hidden="true"
      >
        <path
          className="sound-wave__path sound-wave__path--back"
          d="M2 9 C7 9, 9 3, 13 9 C17 15, 19 3, 23 9 C27 15, 29 9, 34 9"
          stroke="currentColor"
          strokeWidth="1.25"
          strokeLinecap="round"
        />
        <path
          className="sound-wave__path sound-wave__path--front"
          d="M2 9 C8 9, 10 14, 15 9 C19 4, 21 14, 26 9 C29 6, 31 9, 34 9"
          stroke="currentColor"
          strokeWidth="1.5"
          strokeLinecap="round"
        />
      </svg>
      <span className="sound-wave__label">
        {enabled ? "Som ativo" : "Ativar som"}
      </span>
    </button>
  );
}

export default SoundWaveToggle;
