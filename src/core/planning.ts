// Emploi du temps : une semaine type, et des créneaux posés ou modifiés pour une semaine précise.
import { motsDe } from "./contenu";
import { enregistrer, type Ecrit, statutVideo, supprimer, validable } from "./actions";
import { heure, instantParis, type Jour, jourSemaine, lundi, plus } from "./dates";
import { type Donnees, faitsDe, type Suivi, videoSemaine } from "./modele";
import type { Creneau, Modele } from "./types";

export const DEBUT_JOUR = 6 * 60, FIN_JOUR = 24 * 60, PAS = 15;
export type Base = Pick<Creneau, "date" | "debut" | "duree" | "obj" | "titre">;
export interface Case extends Base { id: string; racine: string | null; fait: boolean; modifie: boolean }

/** Version de chaque créneau de la semaine type valable la semaine commençant le lundi l. */
export function semaineType(d: Donnees, l: Jour): Modele[] {
  const m = new Map<string, Modele>();
  for (const x of d.modeles) if (x.du <= l) m.set(x.racine, x);
  return [...m.values()].filter((x) => !x.arret);
}

export function creneauxSemaine(d: Donnees, l: Jour): Case[] {
  const dim = plus(l, 6);
  const poses = new Map(d.creneaux.map((c) => [c.id, c]));
  const types = semaineType(d, l);
  const res: Case[] = d.creneaux.filter((c) => c.date >= l && c.date <= dim && !c.annule).map((c) => {
    const i = c.id.lastIndexOf(":");
    return { ...c, racine: i > 0 ? c.id.slice(0, i) : null, fait: !!c.fait, modifie: true };
  });
  for (const m of types) {
    const id = `${m.racine}:${l}`;
    if (m.des && plus(l, m.jour) < m.des) continue; // pas de créneau « raté » avant même d'avoir été prévu
    if (!poses.has(id)) res.push({ id, racine: m.racine, date: plus(l, m.jour), debut: m.debut, duree: m.duree, obj: m.obj, titre: m.titre, fait: false, modifie: false });
  }
  res.sort((a, b) => (a.date + String(a.debut).padStart(4, "0") + a.id < b.date + String(b.debut).padStart(4, "0") + b.id ? -1 : 1));
  // Un créneau lié est fait si l'objectif l'est ce jour-là, même coché depuis l'accueil.
  for (const o of d.objectifs) {
    if (o.genre === "video") continue;
    const faits = faitsDe(d, o);
    for (const date of new Set(res.filter((c) => c.obj === o.id).map((c) => c.date))) {
      const jour = res.filter((c) => c.obj === o.id && c.date === date);
      let reste = o.genre === "sport" ? faits.get(date) ?? 0 : (faits.get(date) ?? 0) > 0 ? jour.length : 0;
      const trace = (c: Case) => (o.genre === "sport" ? d.seances : o.genre === "japonais" ? d.japonais : []).some((s) => s.id === "creneau:" + c.id);
      for (const c of jour) if ((c.fait = trace(c)) && o.genre === "sport") reste--;
      for (const c of jour) if (!c.fait && reste > 0) { c.fait = true; reste--; }
    }
  }
  return res;
}

const poser = (c: Base & { id: string }, p: Partial<Creneau> = {}): Ecrit =>
  enregistrer("creneau", c.id, { date: c.date, debut: c.debut, duree: c.duree, obj: c.obj, titre: c.titre, ...p });

export const cadrer = (debut: number, duree: number) => {
  const du = Math.min(FIN_JOUR - DEBUT_JOUR, Math.max(PAS, Math.round(duree / PAS) * PAS));
  return { duree: du, debut: Math.min(FIN_JOUR - du, Math.max(DEBUT_JOUR, Math.round(debut / PAS) * PAS)) };
};
export const modifierCreneau = (c: Case, p: Partial<Base>): Ecrit => poser({ ...c, ...p }, { annule: false });
export const creerCreneau = (id: string, b: Base): Ecrit => poser({ ...b, id }, { fait: false, annule: false });
export const retirerCreneau = (c: Case): Ecrit => (c.racine ? poser(c, { annule: true }) : supprimer("creneau", c.id));

export type BaseType = Pick<Modele, "jour" | "debut" | "duree" | "obj" | "titre">;
/** Change la semaine type à partir de la semaine l. */
export const poserType = (racine: string, l: Jour, b: BaseType, des: Jour | null = null): Ecrit => enregistrer("modele", `${racine}@${l}`, { racine, du: l, des, arret: false, jour: b.jour, debut: b.debut, duree: b.duree, obj: b.obj, titre: b.titre });
export const arreterType = (m: { racine: string } & BaseType, l: Jour): Ecrit => enregistrer("modele", `${m.racine}@${l}`, { ...pris(m), racine: m.racine, du: l, arret: true });
const pris = (m: BaseType) => ({ jour: m.jour, debut: m.debut, duree: m.duree, obj: m.obj, titre: m.titre });

/** Valide un créneau : l'objectif lié avance aussi. « publiee » ne sert qu'aux créneaux vidéo. */
export function valider(d: Donnees, c: Case, auj: Jour, publiee = false): Ecrit[] | null {
  if (!validable(c.date, auj)) return null;
  const o = d.objectifs.find((x) => x.id === c.obj);
  const res = [poser(c, { fait: true, annule: false })];
  if (o?.genre === "sport") res.push(enregistrer("seance", "creneau:" + c.id, { date: c.date, type: null, minutes: c.duree, ressenti: null, note: null, rapide: true }));
  else if (o?.genre === "japonais") res.push(enregistrer("japonais", "creneau:" + c.id, { date: c.date, minutes: c.duree, themes: [], ressource: null, note: null, rapide: true }));
  else if (o?.genre === "video") publiee && res.push(statutVideo(videoSemaine(d, c.date), "publiee", c.date));
  else if (o) res.push(enregistrer("fait", `${o.id}:${c.date}`, { obj: o.id, date: c.date }));
  return res;
}
/** Renvoie « details » quand la validation vient d'ailleurs (une séance notée à la main, par exemple). */
export function devalider(d: Donnees, c: Case, auj: Jour): Ecrit[] | "details" | null {
  if (!validable(c.date, auj)) return null;
  const o = d.objectifs.find((x) => x.id === c.obj);
  const res = [poser(c, { fait: false })];
  if (o?.genre === "sport" || o?.genre === "japonais") {
    const k = o.genre === "sport" ? "seance" : "japonais";
    const l: { id: string }[] = o.genre === "sport" ? d.seances : d.japonais;
    if (!l.some((s) => s.id === "creneau:" + c.id)) return "details";
    res.push(supprimer(k, "creneau:" + c.id));
  } else if (o && o.genre !== "video") res.push(supprimer("fait", `${o.id}:${c.date}`));
  return res;
}

/** Créneaux passés non faits de la semaine, qu'on peut encore replacer. Rien à rattraper si l'objectif de la semaine est déjà tenu. */
export function aReplacer(cases: Case[], suivis: Suivi[], auj: Jour, minutes: number): Case[] {
  if (auj > plus(lundi(auj), 6)) return [];
  return cases.filter((c) => {
    if (c.fait || lundi(c.date) !== lundi(auj)) return false;
    if (!(c.date < auj || (c.date === auj && c.debut + c.duree <= minutes))) return false;
    const s = suivis.find((x) => x.o.id === c.obj);
    if (s?.r.unite === "jour" && c.date < auj) return false; // un objectif du jour ne se rattrape pas
    return !s || (!s.enPause && !(s.r.unite === "semaine" && s.r.semaine.atteint));
  });
}

/** Point de départ : une semaine type simple d'après les objectifs. */
export function proposer(d: Donnees, suivis: Suivi[], l: Jour, id: () => string, des: Jour | null = null, minutes = 0): Ecrit[] {
  const JOURS_SPORT = [[2], [1, 4], [0, 2, 4], [0, 1, 3, 5], [0, 1, 2, 3, 5], [0, 1, 2, 3, 4, 5], [0, 1, 2, 3, 4, 5, 6]];
  return suivis.filter((s) => !s.enPause).flatMap((s) => {
    const p = (jour: number, debut: number, duree: number) => poserType(id(), l, { jour, debut, duree, obj: s.o.id, titre: s.o.nom }, des && debut + duree <= minutes ? plus(des, 1) : des);
    const n = Math.min(7, s.r.unite === "semaine" ? s.regle.fois : 7);
    if (s.o.genre === "video") return [p(d.reglages.jourPublication ?? 6, motsDe(d.reglages).debut, 120)];
    if (s.r.unite === "semaine") return JOURS_SPORT[n - 1].map((j) => p(j, 18 * 60, 60));
    return [0, 1, 2, 3, 4, 5, 6].filter((j) => !s.regle.repos.includes(j)).map((j) => p(j, 20 * 60, Math.max(PAS, Math.ceil((s.regle.minutes ?? 30) / PAS) * PAS)));
  });
}

export interface Rappel { cle: string; le: number; titre: string; texte: string; page: string }
export function rappels(d: Donnees, suivis: Suivi[], auj: Jour, maintenant: number, jours: number): Rappel[] {
  const res: Rappel[] = [];
  const avant = d.reglages.rappelMin === undefined ? 10 : d.reglages.rappelMin;
  const fin = plus(auj, jours);
  const cases: Case[] = [];
  for (let l = lundi(auj); l <= fin; l = plus(l, 7)) cases.push(...creneauxSemaine(d, l));
  if (avant !== null) for (const c of cases) {
    if (c.fait || c.date < auj || c.date > fin || suivis.some((s) => s.o.id === c.obj && s.enPause)) continue;
    res.push({ cle: `${c.id}:${c.date}:${c.debut}:${avant}`, le: instantParis(c.date, c.debut - avant), titre: c.titre, texte: `${heure(c.debut)} à ${heure((c.debut + c.duree) % 1440)}`, page: "semaine" });
  }
  const soir = d.reglages.rappelSoir;
  if (soir != null) for (let j = auj; j <= fin; j = plus(j, 1)) {
    const reste = suivis.filter((s) => !s.enPause && s.r.unite === "jour" && !s.regle.repos.includes(jourSemaine(j)) && !(j === auj && s.faits.get(auj)));
    if (reste.length) res.push({ cle: `soir:${j}:${soir}`, le: instantParis(j, soir), titre: "Encore un petit moment ?", texte: `À faire aujourd'hui : ${reste.map((s) => s.o.nom).join(", ")}`, page: "accueil" });
  }
  return res.filter((r) => r.le > maintenant - 15 * 60000).sort((a, b) => a.le - b.le);
}
