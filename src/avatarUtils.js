// src/avatarUtils.js — avatar lookup shared by Dashboard and Leaderboard.
// Kept out of AvatarPicker.jsx so that file only exports components.
import { AVATAR_OPTIONS } from "./AvatarPicker";

/** Get avatar option by ID */
export function getAvatarOption(avatarId) {
  return AVATAR_OPTIONS.find((opt) => opt.id === avatarId) || null;
}
