// L'objectif « contenu » de la semaine : un stream ou une vidéo. Mêmes fiches, même streak ; seuls les mots et les étapes changent.
import { JOURS } from "./dates";
import type { Reglages, Statut } from "./types";

export type Contenu = "stream" | "video";
export const lireContenu = (r: Pick<Reglages, "contenu">): Contenu => r.contenu ?? "stream";
export interface Mots {
  nom: string; page: string; un: string; jour: string; fait: string; auj: string; prevu: (j: number) => string; tard: string;
  statuts: [Statut, string][]; faitLe: string; idees: string; lien: string; ouvrir: string; question: string; aide: string; oui: string; resume: [oui: string, non: string]; note: string; debut: number;
}
export const MOTS: Record<Contenu, Mots> = {
  stream: {
    nom: "Stream de la semaine", page: "Streams", un: "Un stream", jour: "Jour du stream", fait: "Fait cette semaine", auj: "Stream aujourd'hui", prevu: (j) => `Prévu ${JOURS[j]}`, tard: "Encore possible cette semaine",
    statuts: [["idee", "Idée"], ["tournage", "Préparé"], ["publiee", "Fait"]], faitLe: "Fait le", idees: "Jeu, sujet, choses à dire, musiques…", lien: "https://twitch.tv/…", ouvrir: "Ouvrir le stream",
    question: "Stream fait ?", aide: "La streak avance quand tu as vraiment streamé.", oui: "Oui, fait", resume: ["stream fait", "stream à faire"], note: "Cet objectif suit ton stream : au moins un par semaine.", debut: 20 * 60,
  },
  video: {
    nom: "Vidéo de la semaine", page: "Vidéos", un: "Une vidéo", jour: "Jour de publication de la vidéo", fait: "Publiée cette semaine", auj: "À publier aujourd'hui", prevu: (j) => `À publier ${JOURS[j]}`, tard: "Encore publiable cette semaine",
    statuts: [["idee", "Idée"], ["tournage", "Tournage"], ["montage", "Montage"], ["publiee", "Publiée"]], faitLe: "Publiée le", idees: "Séquences, phrases d'intro, musiques…", lien: "https://youtu.be/…", ouvrir: "Ouvrir la vidéo",
    question: "Vidéo publiée ?", aide: "La streak avance quand la vidéo est en ligne.", oui: "Oui, publiée", resume: ["vidéo publiée", "vidéo en préparation"], note: "Cet objectif suit la vidéo récap : une par semaine.", debut: 14 * 60,
  },
};
export const motsDe = (r: Pick<Reglages, "contenu">) => MOTS[lireContenu(r)];
/** Un nom d'origine suit le choix ; un nom écrit par l'utilisateur ne bouge pas. */
export const nomContenu = (nom: string, r: Pick<Reglages, "contenu">) => (Object.values(MOTS).some((m) => m.nom === nom) ? motsDe(r).nom : nom);
/** Un stream n'a pas de montage : cette étape s'affiche comme « Préparé ». */
export const statutDe = (s: Statut | undefined | null, r: Pick<Reglages, "contenu">): Statut => (s === "montage" && lireContenu(r) === "stream" ? "tournage" : s ?? "idee");
