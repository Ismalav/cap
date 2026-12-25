// Budget : tout est en centimes entiers. Les opérations récurrentes ne sont pas recopiées :
// elles sont calculées à partir de leur règle, donc jamais en double, même avec deux appareils.
import { type Ecrit, enregistrer, supprimer } from "./actions";
import { ecart, type Jour, jourSemaine, lundi, plus, plusMois, premierDuMois } from "./dates";
import type { Donnees } from "./modele";
import type { Operation, Pot, Recurrente, Reglages, Sens, Versement } from "./types";

export const CATEGORIES: Record<Sens, string[]> = {
  depense: ["Courses", "Repas dehors", "Transport", "Logement", "Abonnements", "Sorties", "Santé", "Vidéos", "Achats", "Autre"],
  revenu: ["Salaire", "Aides", "Ventes", "Vidéos", "Cadeau", "Autre"],
};
export interface Ligne extends Operation { rec?: string }

export function occurrences(r: Recurrente, jusqua: Jour): Jour[] {
  const fin = r.au && r.au < jusqua ? r.au : jusqua;
  const res: Jour[] = [];
  if (r.rythme === "semaine") for (let j = plus(r.du, (r.jour - jourSemaine(r.du) + 7) % 7); j <= fin; j = plus(j, 7)) res.push(j);
  else for (let i = 0; ; i += r.rythme === "an" ? 12 : 1) {
    const j = plusMois(premierDuMois(r.du), i, r.jour);
    if (j > fin) break;
    if (j >= r.du) res.push(j);
  }
  return res;
}
/** Toutes les opérations jusqu'à aujourd'hui, les plus récentes d'abord. */
export function operations(d: Donnees, auj: Jour): Ligne[] {
  const saisies = new Map(d.operations.map((o) => [o.id, o]));
  const res: Ligne[] = d.operations.filter((o) => !o.annule).map((o) => ({ ...o, ...(o.id.startsWith("rec:") ? { rec: o.id.split(":")[1] } : {}) }));
  for (const r of d.recurrentes) for (const j of occurrences(r, auj)) {
    const id = `rec:${r.id}:${j}`;
    if (!saisies.has(id)) res.push({ id, date: j, sens: r.sens, cts: r.cts, cat: r.cat, note: r.nom, rec: r.id });
  }
  return res.sort((a, b) => (a.date + a.id < b.date + b.id ? 1 : -1));
}
/** Changer une récurrente ne touche pas au passé : l'ancienne s'arrête hier, la nouvelle commence aujourd'hui. */
export function changerRecurrente(r: Recurrente, p: Omit<Recurrente, "id" | "du" | "au"> | null, auj: Jour, id: string): Ecrit[] {
  if (r.du >= auj) return [p ? enregistrer("recurrente", r.id, p) : supprimer("recurrente", r.id)];
  return [enregistrer("recurrente", r.id, { au: plus(auj, -1) }), ...(p ? [enregistrer("recurrente", id, { ...p, du: auj, au: null })] : [])];
}

export interface Totaux { gagne: number; depense: number; cote: number; reste: number }
export function totaux(ops: Ligne[], vers: Versement[], du: Jour, au: Jour): Totaux {
  const dans = (x: { date: Jour }) => x.date >= du && x.date <= au;
  const som = (s: Sens) => ops.filter((o) => dans(o) && o.sens === s).reduce((a, o) => a + o.cts, 0);
  const gagne = som("revenu"), depense = som("depense");
  const cote = vers.filter((v) => dans(v) && !v.depart).reduce((a, v) => a + v.cts, 0);
  return { gagne, depense, cote, reste: gagne - depense - cote };
}
export const periode = (genre: "semaine" | "mois", j: Jour): [Jour, Jour] => genre === "semaine" ? [lundi(j), plus(lundi(j), 6)] : [premierDuMois(j), plus(plusMois(premierDuMois(j), 1), -1)];
export const parCategorie = (ops: Ligne[], du: Jour, au: Jour): [string, number][] => {
  const m = new Map<string, number>();
  ops.forEach((o) => o.sens === "depense" && o.date >= du && o.date <= au && m.set(o.cat, (m.get(o.cat) ?? 0) + o.cts));
  return [...m].sort((a, b) => b[1] - a[1]);
};
export const solde = (vers: Versement[], pot: Pot) => vers.reduce((a, v) => a + (v.pot === pot ? v.cts : 0), 0);

const MOIS = 30.4375;
/** Moyenne par mois sur les 3 derniers mois (ou moins). null si l'historique est trop court pour dire quelque chose. */
export function moyenneMois(l: { date: Jour; cts: number }[], premier: Jour | null, auj: Jour, minJours: number): { cts: number; jours: number } | null {
  if (!premier) return null;
  const il3 = plus(auj, -91);
  const du = premier > il3 ? premier : il3;
  const jours = ecart(du, auj) + 1;
  if (jours < minJours) return null;
  const total = l.reduce((a, x) => a + (x.date >= du && x.date <= auj ? x.cts : 0), 0);
  return { cts: Math.round((total * MOIS) / jours), jours };
}
const premierJour = (l: { date: Jour }[]) => l.reduce<Jour | null>((a, x) => (a === null || x.date < a ? x.date : a), null);

export interface ObjectifSecours { cts: number | null; origine: "reglage" | "moyenne" | "provisoire" | "inconnu" }
export function objectifSecours(r: Reglages, ops: Ligne[], auj: Jour): ObjectifSecours {
  if (r.objectifSecoursCts != null) return { cts: r.objectifSecoursCts, origine: "reglage" };
  const dep = ops.filter((o) => o.sens === "depense");
  const m = moyenneMois(dep, premierJour(dep), auj, 14);
  return m ? { cts: m.cts, origine: m.jours < 60 ? "provisoire" : "moyenne" } : { cts: null, origine: "inconnu" };
}
/** Épargne réelle par mois, les deux cagnottes ensemble. Il faut au moins 4 semaines d'historique. */
export function epargneReelle(vers: Versement[], auj: Jour) {
  const l = vers.filter((v) => !v.depart);
  return moyenneMois(l, premierJour(l), auj, 28);
}

export interface Partage { secours: number; japon: number }
/** Par défaut le fonds de secours d'abord, jusqu'à son objectif ; ensuite on partage. Pas un centime perdu. */
export function repartir(cts: number, soldeSecours: number, objectif: number | null, r: Pick<Reglages, "repartition" | "partSecours">): Partage {
  const manque = objectif === null ? Infinity : Math.max(0, objectif - soldeSecours);
  const priorite = r.repartition === "partage" ? 0 : Math.min(cts, manque);
  const reste = cts - priorite;
  const secours = priorite + Math.floor((reste * (r.partSecours ?? 20)) / 100);
  return { secours, japon: cts - secours };
}
export const verser = (id: string, date: Jour, p: Partage, x: Partial<Versement> = {}): Ecrit[] =>
  (["secours", "japon"] as const).filter((pot) => p[pot] !== 0).map((pot) => enregistrer("versement", `${id}:${pot}`, { date, pot, cts: p[pot], note: x.note ?? null, depart: x.depart ?? false }));

// ---------- Import CSV ----------
export function lireCsv(texte: string): string[][] {
  const t = texte.replace(/^\uFEFF/, "");
  const premiere = t.slice(0, t.indexOf("\n") + 1 || undefined);
  const sep = [";", "\t", ","].sort((a, b) => premiere.split(b).length - premiere.split(a).length)[0];
  const lignes: string[][] = [];
  let l: string[] = [], c = "", q = false;
  for (let i = 0; i < t.length; i++) {
    const x = t[i];
    if (q) { if (x === '"') { if (t[i + 1] === '"') { c += '"'; i++; } else q = false; } else c += x; }
    else if (x === '"' && !c.trim()) { q = true; c = ""; }
    else if (x === sep) { l.push(c.trim()); c = ""; }
    else if (x === "\n") { l.push(c.trim()); lignes.push(l); l = []; c = ""; }
    else if (x !== "\r") c += x;
  }
  if (c || l.length) { l.push(c.trim()); lignes.push(l); }
  return lignes.filter((x) => x.some(Boolean));
}
export const lireDateCsv = (s: string): Jour | null => {
  const a = s.match(/^(\d{4})-(\d{2})-(\d{2})/), b = s.match(/^(\d{1,2})[/.-](\d{1,2})[/.-](\d{4}|\d{2})\b/);
  const j = a ? `${a[1]}-${a[2]}-${a[3]}` : b ? `${b[3].length === 2 ? "20" + b[3] : b[3]}-${b[2].padStart(2, "0")}-${b[1].padStart(2, "0")}` : "";
  return j && !isNaN(Date.parse(j + "T00:00:00Z")) && new Date(j + "T00:00:00Z").toISOString().slice(0, 10) === j ? j : null;
};
/** « -1 234,56 € » ou « 1,234.56 » vers des centimes, sans nombre à virgule. */
export function lireMontantCsv(s: string): number | null {
  let t = s.replace(/[\s\u00a0\u202f€']|EUR/g, "");
  const neg = /^[-−(]/.test(t) || /-$/.test(t);
  t = t.replace(/[-−+()]/g, "");
  const m = t.match(/^(.*?)(?:[.,](\d{1,2}))?$/);
  if (!m) return null;
  const ent = m[1].replace(/[.,]/g, "");
  if (!/^\d{0,9}$/.test(ent) || (!ent && !m[2])) return null;
  return (neg ? -1 : 1) * (Number(ent || 0) * 100 + Number((m[2] ?? "").padEnd(2, "0")));
}
export interface Colonnes { date: number; libelle: number; montant: number; credit: number } // -1 = absente
export function devinerColonnes(entete: string[]): Colonnes {
  const n = entete.map((x) => x.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, ""));
  const ou = (...m: RegExp[]) => { for (const r of m) { const i = n.findIndex((x) => r.test(x)); if (i >= 0) return i; } return -1; };
  const debit = ou(/debit/);
  return { date: ou(/^date$/, /date.*(ope|compta)/, /date/), libelle: ou(/libelle/, /description|intitule|label/, /nom|motif|detail/), montant: debit >= 0 ? debit : ou(/montant|amount|somme/), credit: debit >= 0 ? ou(/credit/) : -1 };
}
const empreinte = (s: string) => { let a = 0x811c9dc5, b = 5381; for (const c of s) { a = Math.imul(a ^ c.codePointAt(0)!, 16777619); b = (Math.imul(b, 33) + c.codePointAt(0)!) | 0; } return (a >>> 0).toString(36) + (b >>> 0).toString(36); };
/** Réimporter le même relevé ne crée pas de doublon : l'identifiant vient du contenu de la ligne. */
export function preparerCsv(lignes: string[][], c: Colonnes): { ops: Operation[]; ignorees: number } {
  const vus = new Map<string, number>();
  const ops: Operation[] = [];
  let ignorees = 0;
  for (const l of lignes) {
    const date = lireDateCsv(l[c.date] ?? "");
    let m = lireMontantCsv(l[c.montant] ?? "");
    if (c.credit >= 0) { const cr = lireMontantCsv(l[c.credit] ?? ""); m = cr ? Math.abs(cr) : m === null ? null : -Math.abs(m); }
    if (!date || !m) { ignorees++; continue; }
    const note = (l[c.libelle] ?? "").replace(/\s+/g, " ").slice(0, 120);
    const cle = `${date}|${m}|${note}`;
    const n = vus.get(cle) ?? 0;
    vus.set(cle, n + 1);
    ops.push({ id: `csv:${empreinte(cle + "|" + n)}`, date, sens: m < 0 ? "depense" : "revenu", cts: Math.abs(m), cat: "Autre", note: note || null, csv: true });
  }
  return { ops, ignorees };
}
