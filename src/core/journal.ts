// Toutes les données sont un journal de changements. Un changement = quelques champs d'une fiche,
// avec une étiquette de temps unique. Rejouer le même changement ne fait rien (pas de doublon),
// et si deux appareils modifient le même champ, le plus récent gagne ; l'autre reste dans le journal.
export type Valeur = string | number | boolean | null | Valeur[] | { [k: string]: Valeur };
export interface Changement {
  t: string; // étiquette : <ms>.<compteur>.<appareil>  (se trie comme du texte)
  k: string; // type de fiche
  r: string; // identifiant de la fiche
  p: Record<string, Valeur>; // champs modifiés ; _del: true = fiche supprimée
}
interface Fiche {
  v: Record<string, Valeur>;
  t: Record<string, string>;
}
export type Etat = Map<string, Map<string, Fiche>>;

export class Horloge {
  private ms = 0;
  private n = 0;
  constructor(readonly appareil: string, private maintenant: () => number = Date.now) {}
  suivante(): string {
    const w = this.maintenant();
    if (w > this.ms) {
      this.ms = w;
      this.n = 0;
    } else this.n++;
    return `${String(this.ms).padStart(13, "0")}.${this.n.toString(16).padStart(5, "0")}.${this.appareil}`;
  }
  /** Tient compte d'une étiquette déjà connue : nos prochains changements seront toujours après. */
  voir(t: string) {
    const [ms, n] = t.split(".");
    const m = Number(ms);
    const c = parseInt(n, 16);
    if (m > this.ms || (m === this.ms && c > this.n)) {
      this.ms = m;
      this.n = c;
    }
  }
}

export const estChangement = (o: any): o is Changement =>
  !!o && typeof o.t === "string" && /^\d{13}\.[0-9a-f]{5}\.[\w-]+$/.test(o.t) && typeof o.k === "string" && typeof o.r === "string" && !!o.p && typeof o.p === "object" && !Array.isArray(o.p);

export function appliquer(etat: Etat, c: Changement) {
  let fiches = etat.get(c.k);
  if (!fiches) etat.set(c.k, (fiches = new Map()));
  let f = fiches.get(c.r);
  if (!f) fiches.set(c.r, (f = { v: {}, t: {} }));
  for (const [champ, val] of Object.entries(c.p)) {
    if (!f.t[champ] || c.t > f.t[champ]) {
      f.v[champ] = val;
      f.t[champ] = c.t;
    }
  }
}

export function construire(cs: Iterable<Changement>): Etat {
  const e: Etat = new Map();
  for (const c of cs) appliquer(e, c);
  return e;
}

export function lister<T>(etat: Etat, k: string): (T & { id: string })[] {
  const out: (T & { id: string })[] = [];
  etat.get(k)?.forEach((f, id) => {
    if (!f.v._del) out.push({ ...(f.v as any), id });
  });
  return out;
}

/** Changements qui vident tout : chaque champ connu repart à zéro, sinon il reviendrait avec la fiche. L'historique reste. */
export function toutVider(etat: Etat): Omit<Changement, "t">[] {
  const res: Omit<Changement, "t">[] = [];
  for (const [k, fiches] of etat) for (const [r, f] of fiches) if (Object.entries(f.v).some(([c, v]) => (c === "_del" ? v !== true : v !== null))) res.push({ k, r, p: { ...Object.fromEntries(Object.keys(f.v).map((c) => [c, null])), _del: true } });
  return res;
}

/** Changements à ajouter pour revenir au contenu d'une sauvegarde, sans effacer l'historique. */
export function ecartVers(actuel: Etat, cible: Etat): Omit<Changement, "t">[] {
  const res: Omit<Changement, "t">[] = [];
  const kinds = new Set([...actuel.keys(), ...cible.keys()]);
  for (const k of kinds) {
    const a = actuel.get(k) ?? new Map<string, Fiche>();
    const b = cible.get(k) ?? new Map<string, Fiche>();
    for (const r of new Set([...a.keys(), ...b.keys()])) {
      const va = a.get(r)?.v ?? {};
      const vb = b.get(r)?.v;
      if (!vb) {
        if (!va._del) res.push({ k, r, p: { _del: true } });
        continue;
      }
      const p: Record<string, Valeur> = {};
      for (const c of new Set([...Object.keys(va), ...Object.keys(vb)])) {
        const cibleV = vb[c] ?? (c === "_del" ? false : null);
        const actuelV = va[c] ?? (c === "_del" ? false : null);
        if (JSON.stringify(cibleV) !== JSON.stringify(actuelV)) p[c] = cibleV;
      }
      if (Object.keys(p).length) res.push({ k, r, p });
    }
  }
  return res;
}
