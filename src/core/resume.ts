// Ce que raconte une semaine, pour l'image exportée. Poids et argent ne sortent que si on les coche.
import { euros } from "./argent";
import { motsDe } from "./contenu";
import { solde } from "./budget";
import { type Jour, lundi, plus } from "./dates";
import { type Donnees, regleActuelle, type Suivi } from "./modele";

export interface Element { cle: string; valeur: string; texte: string; couleur: number | null; prive: boolean; reussi: boolean }
const s = (n: number) => (n > 1 ? "s" : "");
export function elements(d: Donnees, suivis: Suivi[], jour: Jour): Element[] {
  const l = lundi(jour), dim = plus(l, 6);
  const dans = (x: { date: Jour }) => x.date >= l && x.date <= dim;
  const res: Element[] = [];
  for (const { o, faits } of suivis) {
    if (o.creeLe > dim && ![...faits.keys()].some((j) => j >= l && j <= dim)) continue;
    let n = 0, jours = 0;
    for (const [j, k] of faits) if (j >= l && j <= dim) { n += k; jours++; }
    const r = regleActuelle(d, o.id, dim);
    const cible = r.type === "semaine" ? r.fois : 7 - r.repos.length;
    const base = { cle: o.id, couleur: o.couleur, prive: false, reussi: (r.type === "semaine" ? n : jours) >= cible };
    if (o.genre === "sport") res.push({ ...base, valeur: String(n), texte: `séance${s(n)} de sport` });
    else if (o.genre === "video") res.push({ ...base, valeur: n ? "✓" : "–", texte: motsDe(d.reglages).resume[n ? 0 : 1] });
    else if (o.genre === "japonais") res.push({ ...base, valeur: String(jours), texte: `jour${s(jours)} de japonais` });
    else res.push({ ...base, valeur: r.type === "semaine" ? String(n) : String(jours), texte: `${r.type === "semaine" ? "fois" : `jour${s(jours)}`} : ${o.nom}` });
  }
  const min = d.japonais.filter(dans).reduce((a, x) => a + (x.minutes ?? 0), 0);
  if (suivis.some((x) => x.o.genre === "japonais")) res.push({ cle: "minutes", valeur: String(min), texte: `minute${s(min)} de japonais`, couleur: suivis.find((x) => x.o.genre === "japonais")?.o.couleur ?? null, prive: false, reussi: false });
  const f = d.filmes.filter(dans).length;
  res.push({ cle: "filmes", valeur: String(f), texte: `jour${s(f)} filmé${s(f)}`, couleur: null, prive: false, reussi: false });
  const p = d.pesees.filter((x) => x.date <= dim), der = p[p.length - 1], av = p.filter((x) => x.date < l).pop();
  if (der && der.date >= l) {
    res.push({ cle: "poids", valeur: (der.g / 1000).toLocaleString("fr-FR", { maximumFractionDigits: 1 }), texte: "kg", couleur: null, prive: true, reussi: false });
    if (av) { const e = der.g - av.g; res.push({ cle: "ecart", valeur: `${e > 0 ? "+" : e < 0 ? "−" : ""}${(Math.abs(e) / 1000).toLocaleString("fr-FR", { maximumFractionDigits: 1 })}`, texte: "kg cette semaine", couleur: null, prive: true, reussi: false }); }
  }
  const v = d.versements.filter((x) => x.date <= dim);
  if (v.length) {
    res.push({ cle: "epargne", valeur: euros(v.filter((x) => dans(x) && !x.depart).reduce((a, x) => a + x.cts, 0)), texte: "mis de côté", couleur: null, prive: true, reussi: false });
    res.push({ cle: "cagnotte", valeur: euros(solde(v, "japon")), texte: "pour le Japon", couleur: null, prive: true, reussi: false });
  }
  return res;
}
/** null = choix par défaut : les objectifs, jamais les données privées. */
export const choisis = (l: Element[], garde: string[] | null | undefined) => l.filter((e) => (garde ? garde.includes(e.cle) : !e.prive && e.cle !== "minutes" && e.cle !== "filmes"));
