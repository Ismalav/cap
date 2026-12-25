// Actions sur les données. Chaque fonction renvoie les changements à enregistrer (elle n'écrit rien).
// Les identifiants sont prévisibles (objectif + jour) : cocher la même tâche sur le PC
// et sur le téléphone donne une seule validation, pas deux.
import { type Jour, lundi, plus } from "./dates";
import { type Donnees, minutesJaponais, type Suivi, videoSemaine } from "./modele";
import { MOTS } from "./contenu";
import type { Changement } from "./journal";
import type { Genre, RegleObj, Reglages } from "./types";

export type Ecrit = Omit<Changement, "t">;
export const validable = (j: Jour, auj: Jour) => j === auj || j === plus(auj, -1);
const suppr = (k: string, r: string): Ecrit => ({ k, r, p: { _del: true } });
const ecrire = (k: string, r: string, p: any): Ecrit => ({ k, r, p: { ...p, _del: false } });

/** Coche ou décoche en un geste. « details » : la validation vient d'une fiche détaillée, à modifier dans sa page. */
export function basculer(d: Donnees, s: Suivi, j: Jour, auj: Jour): Ecrit[] | "details" | "interdit" {
  if (!validable(j, auj)) return "interdit";
  const fait = (s.faits.get(j) ?? 0) > 0;
  switch (s.o.genre) {
    case "sport": {
      if (!fait) return [ecrire("seance", "rapide:" + j, { date: j, type: null, minutes: null, ressenti: null, note: null, rapide: true })];
      const l = d.seances.filter((x) => x.date === j);
      return l.length === 1 && l[0].rapide ? [suppr("seance", l[0].id)] : "details";
    }
    case "japonais": {
      const rapide = d.japonais.find((x) => x.id === "rapide:" + j);
      if (!fait) {
        const autres = minutesJaponais(d, j) - (rapide?.minutes ?? 0);
        const cible = s.regle.minutes;
        return [ecrire("japonais", "rapide:" + j, { date: j, minutes: cible ? cible - autres : null, themes: [], ressource: null, note: null, rapide: true })];
      }
      const l = d.japonais.filter((x) => x.date === j);
      return l.every((x) => x.rapide) ? l.map((x) => suppr("japonais", x.id)) : "details";
    }
    case "video": {
      if (fait) return d.videos.filter((v) => v.statut === "publiee" && v.publieeLe === j).map((v) => statutVideo(v, v.statutAvant ?? "montage", j));
      return [statutVideo(videoSemaine(d, j), "publiee", j)];
    }
    default:
      return fait ? [suppr("fait", `${s.o.id}:${j}`)] : [ecrire("fait", `${s.o.id}:${j}`, { obj: s.o.id, date: j })];
  }
}
export function statutVideo(v: { id: string; semaine: Jour; statut?: any }, statut: string, j: Jour): Ecrit {
  return ecrire("video", v.id, statut === "publiee"
    ? { semaine: v.semaine, statut, statutAvant: v.statut && v.statut !== "publiee" ? v.statut : "montage", publieeLe: j }
    : { semaine: v.semaine, statut, publieeLe: null });
}

export type Frequence = Pick<RegleObj, "type" | "fois" | "repos" | "minutes">;
export const changerFrequence = (obj: string, f: Frequence, auj: Jour): Ecrit =>
  ecrire("regle", `${obj}:${auj}`, { obj, du: auj, type: f.type, fois: Math.min(14, Math.max(1, Math.round(f.fois))), repos: f.repos.length >= 7 ? [] : f.repos, minutes: f.minutes });

export function creerObjectif(id: string, o: { nom: string; genre: Genre; couleur: number; ordre: number }, f: Frequence, auj: Jour): Ecrit[] {
  return [ecrire("objectif", id, { ...o, creeLe: auj, archive: false }), changerFrequence(id, f, auj)];
}
export const mettreEnPause = (obj: string, auj: Jour): Ecrit => ecrire("pause", `${obj}:${auj}`, { obj, du: auj, au: null });
export const reprendre = (d: Donnees, obj: string, auj: Jour): Ecrit[] =>
  d.pauses.filter((p) => p.obj === obj && p.au === null).map((p) => ecrire("pause", p.id, { au: plus(auj, -1) }));

/** Supprimer = ranger : l'historique reste, on peut remettre l'objectif plus tard sans perdre sa streak. */
export const supprimerObjectif = (d: Donnees, obj: string, auj: Jour): Ecrit[] => [
  ecrire("objectif", obj, { archive: true }),
  ...(d.pauses.some((p) => p.obj === obj && p.au === null) ? [] : [mettreEnPause(obj, auj)]),
];
export const remettreObjectif = (d: Donnees, obj: string, auj: Jour): Ecrit[] => [ecrire("objectif", obj, { archive: false }), ...reprendre(d, obj, auj)];

export interface Reponses {
  contenu?: "stream" | "video" | null;
  sport: number | null;
  minutes: number | null;
  jour: number | null;
  depart: string | null;
  personnes: number | null;
  destination: string | null;
  epargneCts: number | null;
  epargneMoisCts: number | null;
}
/** Premier lancement. Une réponse « je ne sais pas » (null) prend une valeur par défaut et reste « à régler ». */
export function demarrer(r: Reponses, auj: Jour, semaine1: Jour): Ecrit[] {
  const aRegler: string[] = [];
  const ou = <X,>(cle: keyof Reponses, v: X | null, def: X) => {
    if (v !== null) return v;
    aRegler.push(cle);
    return def;
  };
  const semaine = (fois: number): Frequence => ({ type: "semaine", fois, repos: [], minutes: null });
  const reglages: Reglages = {
    pret: true, semaine1, rappelMin: 10,
    contenu: r.contenu ?? "stream",
    jourPublication: ou("jour", r.jour, 6),
    depart: ou("depart", r.depart, "Paris"),
    personnes: ou("personnes", r.personnes, 1),
    destination: ou("destination", r.destination, "Tokyo"),
    epargneCts: ou("epargneCts", r.epargneCts, null as number | null),
    epargneMoisCts: ou("epargneMoisCts", r.epargneMoisCts, null as number | null),
  };
  return [
    ...creerObjectif("sport", { nom: "Sport", genre: "sport", couleur: 2, ordre: 1 }, semaine(ou("sport", r.sport, 3)), auj),
    ...creerObjectif("video", { nom: MOTS[r.contenu ?? "stream"].nom, genre: "video", couleur: 3, ordre: 2 }, semaine(1), auj),
    ...creerObjectif("japonais", { nom: "Japonais", genre: "japonais", couleur: 1, ordre: 3 }, { type: "jour", fois: 7, repos: [], minutes: ou("minutes", r.minutes, 15) }, auj),
    ecrire("reglages", "moi", { ...reglages, aRegler }),
  ];
}
export const regler = (p: Partial<Reglages>, d?: Donnees, ...regles: string[]): Ecrit =>
  ecrire("reglages", "moi", { ...p, ...(d && regles.length ? { aRegler: (d.reglages.aRegler ?? []).filter((x) => !regles.includes(x)) } : {}) });
export const supprimer = suppr;
export const enregistrer = ecrire;
export { lundi };
