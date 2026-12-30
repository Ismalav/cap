// Le mot japonais de chaque page et sa traduction. Après un ajout : scripts/polices.mjs.
import type { NomScene } from "./outils3d";

export const JP: Partial<Record<NomScene, [string, string]>> = {
  accueil: ["継続は力なり", "Persévérer, c'est une force"], semaine: ["一週間", "Une semaine"], objectifs: ["目標", "Objectif"], budget: ["貯金", "Épargne"], voyage: ["日本", "Japon"],
  sport: ["鍛錬", "Entraînement"], repas: ["食事", "Repas"], video: ["映像", "Vidéo"], japonais: ["日本語", "Japonais"], bilan: ["記録", "Archives"], reglages: ["設定", "Réglages"],
};
