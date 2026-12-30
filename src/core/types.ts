import type { Jour } from "./dates";
export type Genre = "sport" | "video" | "japonais" | "autre";
export type Id = { id: string };
export interface Objectif extends Id { nom: string; genre: Genre; couleur: number; ordre: number; creeLe: Jour; archive?: boolean }
export interface RegleObj extends Id { obj: string; du: Jour; type: "jour" | "semaine"; fois: number; repos: number[]; minutes: number | null }
export interface PauseObj extends Id { obj: string; du: Jour; au: Jour | null }
export interface Fait extends Id { obj: string; date: Jour }
export interface Seance extends Id { date: Jour; type: string | null; minutes: number | null; ressenti: number | null; note: string | null; rapide?: boolean }
export interface Pesee extends Id { date: Jour; g: number }
export type Statut = "idee" | "tournage" | "montage" | "publiee";
export interface Video extends Id { semaine: Jour; titre?: string | null; idees?: string | null; statut?: Statut; statutAvant?: Statut | null; lien?: string | null; publieeLe?: Jour | null }
export interface Filme extends Id { date: Jour }
export interface Japonais extends Id { date: Jour; minutes: number | null; themes: string[]; ressource: string | null; note: string | null; rapide?: boolean }
export type MomentRepas = "matin" | "midi" | "soir";
/** « le » : instant de la saisie, pour ranger les repas d'un même jour. */
export interface Repas extends Id { date: Jour; le: number; moment?: MomentRepas | null; nom: string; description: string | null; note: number | null; ingredients?: string | null; recette?: string | null }
/** Même identifiant que le repas. À part, pour ne pas réécrire l'image à chaque modification du texte. */
export interface Photo extends Id { image: string }
/** Créneau de la semaine type. Chaque modification crée une version valable à partir d'une semaine : le passé ne bouge pas. */
export interface Modele extends Id { racine: string; du: Jour; des?: Jour | null; arret?: boolean; jour: number; debut: number; duree: number; obj: string | null; titre: string }
/** Créneau posé, ou créneau de la semaine type modifié pour une seule semaine (id = racine:lundi). */
export interface Creneau extends Id { date: Jour; debut: number; duree: number; obj: string | null; titre: string; fait?: boolean; annule?: boolean }
export type Sens = "depense" | "revenu";
export interface Operation extends Id { date: Jour; sens: Sens; cts: number; cat: string; note: string | null; annule?: boolean; csv?: boolean }
export type Pot = "secours" | "japon";
export interface Versement extends Id { date: Jour; pot: Pot; cts: number; note?: string | null; depart?: boolean }
export interface Recurrente extends Id { sens: Sens; cts: number; cat: string; nom: string; rythme: "mois" | "semaine" | "an"; du: Jour; au: Jour | null; jour: number }
export interface Recherche extends Id { le: number; mode: "abonnement" | "cle"; microUsd: number; trouves: number; demandes: number }
export interface Reglages {
  resume?: string[] | null; // ce qui apparaît dans l'image exportée
  iaMode?: "abonnement" | "cle";
  iaModele?: string;
  iaAuto?: boolean;
  iaPlafondCts?: number; // plafond mensuel, en cents de dollar
  rappelMin?: number | null; // minutes avant un créneau ; null = pas de rappel
  rappelSoir?: number | null; // heure du rappel du soir, en minutes
  objectifSecoursCts?: number | null; // null = un mois de dépenses
  repartition?: "secours" | "partage"; // secours d'abord, ou partage dès le début
  partSecours?: number; // % qui va au fonds de secours quand on partage
  pret?: boolean;
  semaine1?: Jour;
  contenu?: "stream" | "video" | null; // ce que suit l'objectif de contenu ; vide = stream
  jourPublication?: number | null;
  depart?: string | null;
  personnes?: number | null;
  destination?: string | null;
  epargneCts?: number | null;
  epargneMoisCts?: number | null;
  aRegler?: string[];
  suiviPoids?: boolean;
  tailleCm?: number | null;
  poidsDepartG?: number | null;
  poidsObjectifG?: number | null;
  rythmeG?: number | null;
}
export const SEMAINE1_DEFAUT = "2027-01-04";
