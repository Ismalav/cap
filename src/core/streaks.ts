// Calcul des streaks. Rien n'est stocké : tout est recalculé à partir de l'historique,
// donc deux appareils qui ont les mêmes données affichent toujours la même chose.
import { type Jour, jourSemaine, lundi, plus } from "./dates";

export interface Regle {
  du: Jour; // valable à partir de ce jour
  type: "jour" | "semaine";
  fois: number; // par semaine (type « semaine »)
  repos: number[]; // jours de repos prévus, 0 = lundi (type « jour »)
}
export interface Pause {
  du: Jour;
  au: Jour | null; // inclus ; null = toujours en pause
}
export interface RegleJoker {
  du: Jour;
  tous: number; // 1 joker gagné toutes les N semaines réussies
  max: number;
}
export type EtatPeriode =
  | "fait"
  | "repos"
  | "pause"
  | "joker" // manqué mais protégé
  | "manque"
  | "ouvert" // en cours
  | "rattrapable" // hier (ou la semaine finie hier) : encore validable
  | "libre"; // objectif hebdo : jour sans validation, ou semaine de départ incomplète

export interface Resultat {
  unite: "jour" | "semaine";
  actuelle: number;
  record: { jour: number; semaine: number };
  jokers: number;
  jokersMax: number;
  progresJoker: number; // semaines réussies vers le prochain joker
  progresJokerSur: number;
  jours: Map<Jour, EtatPeriode>;
  semaines: Map<Jour, EtatPeriode>;
  semaine: { fait: number; cible: number; atteint: boolean };
  aRattraper: boolean;
}

export const JOKER_DEFAUT: RegleJoker = { du: "0000-00-00", tous: 4, max: 2 };
export const PALIERS = { jour: [7, 30, 100], semaine: [4, 12, 26, 52] };

const enVigueur = <T extends { du: Jour }>(liste: T[], j: Jour): T | undefined => {
  let r: T | undefined;
  for (const x of liste) if (x.du <= j) r = x;
  return r;
};

export function calculer(o: {
  creeLe: Jour;
  regles: Regle[];
  pauses?: Pause[];
  reglesJoker?: RegleJoker[];
  faits: Map<Jour, number>;
  aujourdhui: Jour;
}): Resultat {
  const auj = o.aujourdhui;
  const hier = plus(auj, -1);
  const regles = [...o.regles].sort((a, b) => (a.du < b.du ? -1 : 1));
  const rj = [...(o.reglesJoker ?? [])].sort((a, b) => (a.du < b.du ? -1 : 1));
  const regleDu = (j: Jour) => enVigueur(regles, j) ?? regles[0];
  const jokerDu = (j: Jour) => enVigueur(rj, j) ?? JOKER_DEFAUT;
  const enPause = (j: Jour) => (o.pauses ?? []).some((p) => p.du <= j && (p.au === null || j <= p.au));
  const nb = (j: Jour) => (j <= auj ? o.faits.get(j) ?? 0 : 0);

  let debut = o.creeLe;
  for (const [j, n] of o.faits) if (n > 0 && j < debut) debut = j;

  const jours = new Map<Jour, EtatPeriode>();
  const semaines = new Map<Jour, EtatPeriode>();
  const record = { jour: 0, semaine: 0 };
  let actuelle = 0;
  let jokers = 0;
  let progres = 0;
  let unite = regleDu(auj).type;
  let precedente: "jour" | "semaine" | null = null;

  const reussie = (l: Jour) => {
    const r = jokerDu(l);
    if (jokers >= r.max) return; // réserve pleine : le compteur attend
    if (++progres >= r.tous) {
      jokers++;
      progres = 0;
    }
  };
  /** Une période est définitivement manquée : un joker la protège s'il y a une streak à protéger. */
  const manquee = (): EtatPeriode => {
    if (actuelle > 0 && jokers > 0) {
      jokers--;
      return "joker";
    }
    actuelle = 0;
    return "manque";
  };

  for (let l = lundi(debut); l <= auj; l = plus(l, 7)) {
    const dim = plus(l, 6);
    const rs = regleDu(dim < auj ? dim : auj);
    unite = rs.type;
    // Changer de rythme (jours <-> semaines) repart de zéro ; les records restent.
    if (precedente && precedente !== unite) actuelle = 0;
    precedente = unite;

    if (rs.type === "jour") {
      let parfaite = debut <= l && dim <= auj;
      let auMoinsUn = false;
      for (let j = l; j <= dim && j <= auj; j = plus(j, 1)) {
        if (j < debut) continue;
        const rJ = regleDu(j);
        const r = rJ.type === "jour" ? rJ : rs;
        let e: EtatPeriode;
        if (nb(j) > 0) {
          e = "fait";
          auMoinsUn = true;
          record.jour = Math.max(record.jour, ++actuelle);
        } else if (enPause(j)) e = "pause";
        else if (r.repos.includes(jourSemaine(j))) e = "repos";
        else if (j === auj) e = "ouvert";
        else if (j === hier) e = "rattrapable";
        else e = manquee();
        if (e !== "fait" && e !== "repos") parfaite = false;
        jours.set(j, e);
      }
      if (parfaite && auMoinsUn) reussie(l);
      semaines.set(l, parfaite && auMoinsUn ? "fait" : dim >= auj ? "ouvert" : "libre");
    } else {
      let fait = 0;
      let pause = false;
      for (let j = l; j <= dim && j <= auj; j = plus(j, 1)) {
        const n = nb(j);
        fait += n;
        const p = enPause(j);
        pause ||= p;
        if (j >= debut) jours.set(j, n > 0 ? "fait" : p ? "pause" : "libre");
      }
      let e: EtatPeriode;
      if (fait >= rs.fois) {
        e = "fait";
        record.semaine = Math.max(record.semaine, ++actuelle);
        reussie(l);
      } else if (dim >= auj) e = pause && enPause(auj) ? "pause" : "ouvert";
      else if (pause) e = "pause";
      else if (debut > l) e = "libre"; // semaine de départ incomplète : ni gagnée ni perdue
      else if (dim === hier) e = "rattrapable";
      else e = manquee();
      semaines.set(l, e);
    }
  }

  const lAuj = lundi(auj);
  const r = regleDu(auj);
  let fait = 0;
  let cible = 0;
  for (let i = 0; i < 7; i++) {
    const j = plus(lAuj, i);
    if (r.type === "semaine") fait += nb(j);
    else {
      if (nb(j) > 0) fait++;
      if (nb(j) > 0 || !r.repos.includes(i)) cible++;
    }
  }
  if (r.type === "semaine") cible = r.fois;
  const rJok = jokerDu(auj);
  const aRattraper = r.type === "jour" ? jours.get(hier) === "rattrapable" : semaines.get(lundi(hier)) === "rattrapable";
  return {
    unite, actuelle, record, jokers, jokersMax: rJok.max, progresJoker: progres, progresJokerSur: rJok.tous,
    jours, semaines, semaine: { fait, cible, atteint: fait >= cible }, aRattraper,
  };
}

/** Paliers franchis en passant de « avant » à « apres ». */
export const palierFranchi = (unite: "jour" | "semaine", avant: number, apres: number) =>
  PALIERS[unite].filter((p) => avant < p && apres >= p).pop() ?? null;
