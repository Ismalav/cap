// Les thèmes. En ajouter un = une ligne ici, son nom dans le CSS ([data-habillage="…"]) et, s'il a de la 3D, ses scènes.
import { useSyncExternalStore } from "react";

export const HABILLAGES = [
  { id: "nuit", nom: "Nuit violette", detail: "Estampes, 3D et sabre", couleurs: ["#000000", "#a488ff", "#dcd1ff"], sombre: true, anime: true },
  { id: "bleue", nom: "Heure bleue", detail: "Diagonales, eau et clair de lune", couleurs: ["#071a6b", "#56cdf7", "#ffffff"], sombre: true, anime: true },
  { id: "encre", nom: "Encre noire", detail: "Affiche et planche de manga", couleurs: ["#efefec", "#0c0c0c", "#0c0c0c"], sombre: false, anime: true },
  { id: "classique", nom: "Classique", detail: "Sobre, en clair ou en sombre", couleurs: ["#ffffff", "#257de0", "#f47230"], sombre: false, anime: false },
] as const;
/** L'icône d'un thème : public/icones/<id>.png et electron/icones/<id>.png + .ico (npm run icons). */
export type Habillage = (typeof HABILLAGES)[number]["id"];

const suiveurs = new Set<() => void>();
export const lireHabillage = () => HABILLAGES.find((h) => h.id === localStorage.getItem("cap.habillage")) ?? HABILLAGES[0];
export function poserHabillage(id: Habillage) {
  localStorage.setItem("cap.habillage", id);
  suiveurs.forEach((f) => f());
}
const suivre = (f: () => void) => { suiveurs.add(f); return () => { suiveurs.delete(f); }; };
export const useHabillage = () => useSyncExternalStore(suivre, lireHabillage);
/** L'appareil demande moins d'animations : tout reste affiché, rien ne bouge. */
export const calme = () => matchMedia("(prefers-reduced-motion: reduce)").matches;
