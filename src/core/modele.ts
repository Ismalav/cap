// Passe des fiches brutes aux objectifs prêts à afficher.
import { type Jour, lundi } from "./dates";
import { nomContenu } from "./contenu";
import { duPlusRecent } from "./repas";
import { type Etat, lister } from "./journal";
import { calculer, type RegleJoker, type Resultat } from "./streaks";
import type { Prix, Taux, Voyage } from "./voyage";
import type * as T from "./types";

export interface Donnees {
  reglages: T.Reglages;
  objectifs: T.Objectif[]; // y compris archivés
  regles: T.RegleObj[];
  pauses: T.PauseObj[];
  faits: T.Fait[];
  seances: T.Seance[];
  pesees: T.Pesee[];
  videos: T.Video[];
  filmes: T.Filme[];
  japonais: T.Japonais[];
  repas: T.Repas[];
  photos: Map<string, string>;
  reglesJoker: RegleJoker[];
  modeles: T.Modele[];
  creneaux: T.Creneau[];
  operations: T.Operation[]; // saisies, sans les récurrentes
  versements: T.Versement[];
  recurrentes: T.Recurrente[];
  voyage: Partial<Voyage>;
  prix: Map<string, Prix>;
  taux: Taux | null;
  recherches: T.Recherche[];
  demandePrix: number; // dernière demande faite depuis un appareil sans IA
}
const parDate = (a: { date: string }, b: { date: string }) => (a.date < b.date ? 1 : a.date > b.date ? -1 : 0);

export function lireDonnees(e: Etat): Donnees {
  const reglages = (lister<T.Reglages>(e, "reglages").find((x) => x.id === "moi") ?? {}) as T.Reglages;
  return {
    reglages,
    objectifs: lister<T.Objectif>(e, "objectif").map((o) => (o.genre === "video" ? { ...o, nom: nomContenu(o.nom, reglages) } : o)).sort((a, b) => a.ordre - b.ordre || (a.id < b.id ? -1 : 1)),
    regles: lister<T.RegleObj>(e, "regle").sort((a, b) => (a.du < b.du ? -1 : 1)),
    pauses: lister<T.PauseObj>(e, "pause"),
    faits: lister<T.Fait>(e, "fait"),
    seances: lister<T.Seance>(e, "seance").sort(parDate),
    pesees: lister<T.Pesee>(e, "pesee").sort((a, b) => (a.date < b.date ? -1 : 1)),
    videos: lister<T.Video>(e, "video"),
    filmes: lister<T.Filme>(e, "filme"),
    japonais: lister<T.Japonais>(e, "japonais").sort(parDate),
    repas: lister<T.Repas>(e, "repas").sort(duPlusRecent),
    photos: new Map(lister<T.Photo>(e, "photo").map((photo) => [photo.id, photo.image])),
    reglesJoker: lister<RegleJoker>(e, "regleJoker"),
    modeles: lister<T.Modele>(e, "modele").sort((a, b) => (a.du < b.du ? -1 : 1)),
    creneaux: lister<T.Creneau>(e, "creneau"),
    operations: lister<T.Operation>(e, "operation"),
    versements: lister<T.Versement>(e, "versement").sort(parDate),
    recurrentes: lister<T.Recurrente>(e, "recurrente"),
    voyage: lister<Partial<Voyage>>(e, "voyage").find((x) => x.id === "japon") ?? {},
    prix: new Map(lister<Prix>(e, "prix").map((x) => [x.id, x])),
    taux: lister<Taux>(e, "taux").find((x) => x.id === "JPY") ?? null,
    recherches: lister<T.Recherche>(e, "recherche").sort((a, b) => b.le - a.le),
    demandePrix: lister<{ le: number }>(e, "demandePrix").reduce((a, x) => Math.max(a, x.le), 0),
  };
}

export const regleActuelle = (d: Donnees, obj: string, j: Jour) => {
  const l = d.regles.filter((r) => r.obj === obj);
  return l.filter((r) => r.du <= j).pop() ?? l[0];
};
export const minutesJaponais = (d: Donnees, j: Jour) => d.japonais.filter((x) => x.date === j).reduce((s, x) => s + (x.minutes ?? 0), 0);

/** Nombre de validations par jour, déduit des séances, vidéos, minutes… */
export function faitsDe(d: Donnees, o: T.Objectif): Map<Jour, number> {
  const m = new Map<Jour, number>();
  const plus1 = (j: Jour) => m.set(j, (m.get(j) ?? 0) + 1);
  if (o.genre === "sport") d.seances.forEach((s) => plus1(s.date));
  else if (o.genre === "video") d.videos.forEach((v) => v.statut === "publiee" && v.publieeLe && plus1(v.publieeLe));
  else if (o.genre === "japonais") {
    for (const j of new Set(d.japonais.map((x) => x.date))) {
      const cible = regleActuelle(d, o.id, j)?.minutes ?? 0;
      if (minutesJaponais(d, j) >= cible) m.set(j, 1);
    }
  } else d.faits.filter((f) => f.obj === o.id).forEach((f) => m.set(f.date, 1));
  return m;
}

export interface Suivi {
  o: T.Objectif;
  regle: T.RegleObj;
  faits: Map<Jour, number>;
  r: Resultat;
  enPause: boolean;
}
export function suivre(d: Donnees, auj: Jour): Suivi[] {
  return d.objectifs.flatMap((o) => {
    const regles = d.regles.filter((r) => r.obj === o.id);
    if (o.archive || !regles.length) return [];
    const pauses = d.pauses.filter((p) => p.obj === o.id);
    const faits = faitsDe(d, o);
    return [{
      o, faits, regle: regleActuelle(d, o.id, auj)!,
      r: calculer({ creeLe: o.creeLe, regles, pauses, reglesJoker: d.reglesJoker, faits, aujourdhui: auj }),
      enPause: pauses.some((p) => p.du <= auj && (p.au === null || auj <= p.au)),
    }];
  });
}

export const videoSemaine = (d: Donnees, j: Jour): T.Video => d.videos.find((v) => v.semaine === lundi(j)) ?? { id: "video:" + lundi(j), semaine: lundi(j) };

/** Tendance du poids : droite des moindres carrés sur les dernières pesées, en grammes par semaine. */
export function tendancePoids(p: T.Pesee[]): { gParSemaine: number; debut: number; fin: number } | null {
  const l = p.slice(-12);
  if (l.length < 2) return null;
  const x = l.map((q) => Date.parse(q.date) / 86400000 / 7);
  const mx = x.reduce((a, b) => a + b, 0) / l.length;
  const my = l.reduce((a, b) => a + b.g, 0) / l.length;
  const den = x.reduce((a, b) => a + (b - mx) ** 2, 0);
  if (!den) return null;
  const pente = l.reduce((a, q, i) => a + (x[i] - mx) * (q.g - my), 0) / den;
  return { gParSemaine: pente, debut: my + pente * (x[0] - mx), fin: my + pente * (x[x.length - 1] - mx) };
}
