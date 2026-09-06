import { useState } from "react";
import { doc, updateDoc } from "firebase/firestore";
import { db, auth } from "./firebase";
import "./AvatarPicker.css";

// Microsoft Fluent Emoji — 3D style, MIT licensed, free for commercial use.
// https://github.com/microsoft/fluentui-emoji
const FLUENT_3D_CDN = "https://cdn.jsdelivr.net/gh/shuding/fluentui-emoji-unicode/assets/";

// `emoji` doubles as the Firestore-independent visual fallback if the
// 3D image fails to load (e.g. a codepoint with no 3D render available).
const AVATAR_OPTIONS = [
  { id: "rocket", codepoint: "1f680", emoji: "🚀", label: "Rocket", from: "#6a5cff", to: "#3d2fd6" },
  { id: "telescope", codepoint: "1f52d", emoji: "🔭", label: "Telescope", from: "#2b3a67", to: "#0f1a3d" },
  { id: "grad-cap", codepoint: "1f393", emoji: "🎓", label: "Grad Cap", from: "#ffb800", to: "#e08e00" },
  { id: "brain", codepoint: "1f9e0", emoji: "🧠", label: "Brain", from: "#00d4c8", to: "#00958c" },
  { id: "lightbulb", codepoint: "1f4a1", emoji: "💡", label: "Lightbulb", from: "#ffe066", to: "#ffb300" },
  { id: "books", codepoint: "1f4da", emoji: "📚", label: "Books", from: "#ff7a59", to: "#e0503a" },
  { id: "globe", codepoint: "1f30d", emoji: "🌍", label: "Globe", from: "#3aa1ff", to: "#1c6fd1" },
  { id: "abacus", codepoint: "1f9ee", emoji: "🧮", label: "Abacus", from: "#ff4fa3", to: "#d62e82" },
  { id: "palette", codepoint: "1f3a8", emoji: "🎨", label: "Palette", from: "#ff6b6b", to: "#d6455f" },
  { id: "gem", codepoint: "1f48e", emoji: "💎", label: "Gem", from: "#8a8f9c", to: "#565b68" },
  { id: "compass", codepoint: "1f9ed", emoji: "🧭", label: "Compass", from: "#3fd1a3", to: "#1ea77d" },
  { id: "magnifier", codepoint: "1f50d", emoji: "🔍", label: "Magnifier", from: "#ffd35c", to: "#ffa500" },
  { id: "test-tube", codepoint: "1f9ea", emoji: "🧪", label: "Test Tube", from: "#7cff6b", to: "#33c94e" },
  { id: "headphones", codepoint: "1f3a7", emoji: "🎧", label: "Headphones", from: "#9b6bff", to: "#6c3fd1" },
  { id: "guitar", codepoint: "1f3b8", emoji: "🎸", label: "Guitar", from: "#ff9a5c", to: "#e0692e" },
  { id: "game-pad", codepoint: "1f3ae", emoji: "🎮", label: "Game Pad", from: "#ff5c8a", to: "#d1275c" },
  { id: "trophy", codepoint: "1f3c6", emoji: "🏆", label: "Trophy", from: "#ffd700", to: "#d4a600" },
  { id: "saturn", codepoint: "1fa90", emoji: "🪐", label: "Saturn", from: "#5c7aff", to: "#2e46d1" },
  { id: "airplane", codepoint: "2708-fe0f", emoji: "✈️", label: "Airplane", from: "#5cd6ff", to: "#1ea8e0" },
  { id: "owl", codepoint: "1f989", emoji: "🦉", label: "Owl", from: "#b98cff", to: "#8a4fe0" },
];

// Export for use in other components (like Leaderboard)
export { AVATAR_OPTIONS };

function avatarImageUrl(codepoint) {
  return `${FLUENT_3D_CDN}${codepoint}_3d.png`;
}

/** Get avatar option by ID */
export function getAvatarOption(avatarId) {
  return AVATAR_OPTIONS.find((opt) => opt.id === avatarId) || null;
}

/** A single avatar swatch */
function AvatarOption({ option, isSelected, onSelect }) {
  const [imageFailed, setImageFailed] = useState(false);

  return (
    <button
      type="button"
      className={`avatar-picker-option ${isSelected ? "selected" : ""}`}
      style={{ background: `linear-gradient(145deg, ${option.from}, ${option.to})` }}
      onClick={() => onSelect(option.id)}
      aria-label={option.label}
      aria-pressed={isSelected}
      title={option.label}
    >
      {imageFailed ? (
        <span className="avatar-picker-fallback-emoji">{option.emoji}</span>
      ) : (
        <img
          src={avatarImageUrl(option.codepoint)}
          alt={option.label}
          loading="lazy"
          onError={() => setImageFailed(true)}
        />
      )}
    </button>
  );
}

/** Large preview swatch */
function AvatarPreview({ option }) {
  const [imageFailed, setImageFailed] = useState(false);

  if (!option) {
    return (
      <div className="avatar-picker-preview">
        <span className="avatar-picker-preview-placeholder">Pick an avatar</span>
      </div>
    );
  }

  return (
    <div
      className="avatar-picker-preview"
      style={{ background: `linear-gradient(145deg, ${option.from}, ${option.to})` }}
    >
      {imageFailed ? (
        <span className="avatar-picker-fallback-emoji">{option.emoji}</span>
      ) : (
        <img
          src={avatarImageUrl(option.codepoint)}
          alt={option.label}
          onError={() => setImageFailed(true)}
        />
      )}
    </div>
  );
}

export default function AvatarPicker({ currentAvatarId, onSaved }) {
  const [selectedId, setSelectedId] = useState(currentAvatarId || "");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  const selectedOption = AVATAR_OPTIONS.find((option) => option.id === selectedId);

  async function handleSave() {
    if (!selectedOption || !auth.currentUser) return;

    setSaving(true);
    setError("");
    try {
      await updateDoc(doc(db, "users", auth.currentUser.uid), {
        avatar: selectedOption.id,
      });
      // Also update public doc for leaderboard
      await updateDoc(doc(db, "public", auth.currentUser.uid), {
        avatar: selectedOption.id,
      }).catch(() => {});
      onSaved?.(selectedOption.id);
    } catch {
      setError("Couldn't save your avatar. Please try again.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="avatar-picker">
      <AvatarPreview key={selectedId || "none"} option={selectedOption} />

      <div className="avatar-picker-grid">
        {AVATAR_OPTIONS.map((option) => (
          <AvatarOption
            key={option.id}
            option={option}
            isSelected={selectedId === option.id}
            onSelect={setSelectedId}
          />
        ))}
      </div>

      {error && <p className="avatar-picker-error">{error}</p>}

      <button
        type="button"
        className="avatar-picker-save"
        disabled={!selectedOption || saving}
        onClick={handleSave}
      >
        {saving ? "Saving…" : "Save avatar"}
      </button>
    </div>
  );
}
