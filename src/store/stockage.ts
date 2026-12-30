// Où sont rangées les données : SQLite sur le PC, IndexedDB sur le téléphone.
import type { Changement } from "../core/journal";
import { estChangement } from "../core/journal";
import type { MemoireSynchro } from "../core/synchro";
import type { Taux } from "../core/voyage";
import type { EtatMaj } from "./maj";
import { aujourdhui } from "../core/dates";
import { APP_NAME } from "../config";

export interface Sauvegarde { nom: string; date: string; le: number; avant?: boolean }
export interface Rappel { cle: string; le: number; titre: string; texte: string; page: string }
export interface Stockage extends MemoireSynchro {
  charger(): Promise<{ appareil: string; changements: Changement[]; message: string | null; version: string }>;
  ajouter(cs: Changement[]): Promise<void>;
  sauvegardes(): Promise<Sauvegarde[]>;
  sauver(): Promise<void>;
  lireSauvegarde(nom: string): Promise<Changement[]>;
  choisirFichier(): Promise<Changement[] | null>;
  avantRestauration(): Promise<void>;
  exporter(): Promise<boolean>;
}
/** Ce que Carnet peut voir : les tâches du jour et les streaks, rien d'autre. */
export interface EtatLien { date: string; taches: { id: string; nom: string; fait: boolean; streak: number; unite: string; clair: string; sombre: string }[] }
interface PC extends Stockage {
  ouvrirDossier(): Promise<void>;
  nouveauLien(): Promise<{ url: string; cle: string } | null>;
  partagerApk(): Promise<string>;
  arreterPartage(): Promise<void>;
  etatIa(): Promise<{ claude: boolean; cle: boolean }>;
  poserCle(cle: string | null): Promise<void>;
  taux(devise: string): Promise<Taux>;
  chercherPrix(q: { mode: "abonnement" | "cle"; consigne: string; schema: unknown; modele: string; budgetMicro: number }): Promise<{ reponse: unknown; liens: string[]; microUsd: number; equivalentMicroUsd: number; erreur?: undefined } | { erreur: string; microUsd: number }>;
  verifierMaj(): Promise<Partial<EtatMaj>>;
  installerMaj(): Promise<void>;
  surMaj(f: (e: Partial<EtatMaj>) => void): void;
  demarrage(on?: boolean): Promise<boolean | null>;
  rappels(l: Rappel[], theme: string): void;
  barre(fond: string, boutons: string, theme: string): void;
  etatLien(e: EtatLien): void;
  surCocher(f: (id: string, fait: boolean) => void): void;
  surPage(f: (page: string) => void): void;
  surVisible(f: (oui: boolean) => void): void;
  dormir(page: string): void;
}
declare global {
  interface Window { capPC?: PC; Capacitor?: { isNativePlatform?(): boolean } }
}
export const pc = window.capPC;
export const mobile = !!window.Capacitor?.isNativePlatform?.();
export const FORMAT = "cap-journal-1";

export function lireTexte(t: string): Changement[] {
  let j: any;
  try { j = JSON.parse(t); } catch { throw new Error("Ce fichier n'est pas une sauvegarde."); }
  if (j?.format !== FORMAT || !Array.isArray(j.changements) || !j.changements.every(estChangement)) throw new Error("Cette sauvegarde est abîmée ou vient d'une autre application.");
  return j.changements;
}

type Ligne = Changement & { e: 0 | 1 };
function idb(): Stockage {
  const req = <T,>(r: IDBRequest<T>) => new Promise<T>((ok, ko) => ((r.onsuccess = () => ok(r.result)), (r.onerror = () => ko(r.error))));
  const base = new Promise<IDBDatabase>((ok, ko) => {
    const r = indexedDB.open("cap", 1);
    r.onupgradeneeded = () => {
      r.result.createObjectStore("changements", { keyPath: "t" }).createIndex("e", "e");
      r.result.createObjectStore("infos");
      r.result.createObjectStore("sauvegardes", { keyPath: "nom" });
    };
    r.onsuccess = () => ok(r.result);
    r.onerror = () => ko(r.error);
  });
  const lire = async (s: string) => (await base).transaction(s).objectStore(s);
  const modifier = async (s: string, f: (o: IDBObjectStore) => void) => {
    const tx = (await base).transaction(s, "readwrite", { durability: "strict" });
    f(tx.objectStore(s));
    await new Promise<void>((ok, ko) => ((tx.oncomplete = () => ok()), (tx.onerror = tx.onabort = () => ko(tx.error))));
  };
  const net = ({ t, k, r, p }: Ligne): Changement => ({ t, k, r, p });
  const tous = async () => (await req<Ligne[]>((await lire("changements")).getAll())).map(net);
  // add() échouerait sur un doublon ; put() remplace par le même contenu.
  const poser = (cs: Changement[], e: 0 | 1) => modifier("changements", (o) => cs.forEach((c) => o.put({ ...c, e })));
  const marquer = async (ts: string[] | null, e: 0 | 1) => {
    const l = await req<Ligne[]>((await lire("changements")).getAll());
    const s = ts && new Set(ts);
    await modifier("changements", (o) => l.forEach((c) => (!s || s.has(c.t)) && c.e !== e && o.put({ ...c, e })));
  };
  const garder = async (prefixe: RegExp, n: number) => {
    const noms = (await req((await lire("sauvegardes")).getAllKeys()) as string[]).filter((x) => prefixe.test(x)).sort().reverse();
    if (noms.length > n) await modifier("sauvegardes", (o) => noms.slice(n).forEach((x) => o.delete(x)));
  };
  const QUOTIDIENNE = /^\d{4}-\d{2}-\d{2}$/;
  return {
    async charger() {
      navigator.storage?.persist?.();
      let appareil = await this.lireInfo("appareil");
      if (!appareil) await this.ecrireInfo("appareil", (appareil = "tel-" + Array.from(crypto.getRandomValues(new Uint8Array(4)), (b) => b.toString(16).padStart(2, "0")).join("")));
      return { appareil, changements: await tous(), message: null, version: __VERSION__ };
    },
    ajouter: (cs) => poser(cs, 0),
    recevoir: (cs) => poser(cs, 1),
    aEnvoyer: async (n) => (await req<Ligne[]>((await lire("changements")).index("e").getAll(0, n))).map(net),
    marquerEnvoyes: (t) => marquer(t, 1),
    toutRenvoyer: () => marquer(null, 0),
    lireInfo: async (k) => (await req((await lire("infos")).get(k))) ?? null,
    ecrireInfo: (k, v) => modifier("infos", (o) => o.put(v, k)),
    sauvegardes: async () => (await req<any[]>((await lire("sauvegardes")).getAll())).map((s) => QUOTIDIENNE.test(s.nom) ? { nom: s.nom, date: s.nom, le: s.le } : { nom: s.nom, date: aujourdhui(new Date(s.le)), le: s.le, avant: true }).sort((a, b) => +!!a.avant - +!!b.avant || b.le - a.le),
    async sauver() {
      const cs = await tous();
      if (!cs.length) return;
      await modifier("sauvegardes", (o) => o.put({ nom: aujourdhui(), le: Date.now(), cs }));
      await garder(QUOTIDIENNE, 7);
    },
    async lireSauvegarde(nom) {
      const s = await req<any>((await lire("sauvegardes")).get(nom));
      if (!s) throw new Error("Sauvegarde introuvable.");
      return s.cs;
    },
    async avantRestauration() {
      const cs = await tous();
      await modifier("sauvegardes", (o) => o.put({ nom: "avant-" + Date.now(), le: Date.now(), cs }));
      await garder(/^avant-/, 10);
    },
    choisirFichier: () => new Promise((ok, ko) => {
      const i = Object.assign(document.createElement("input"), { type: "file", accept: ".json,application/json" });
      i.onchange = () => (i.files?.[0] ? i.files[0].text().then((t) => ok(lireTexte(t))).catch(ko) : ok(null));
      i.oncancel = () => ok(null);
      i.click();
    }),
    async exporter() {
      const nom = `${APP_NAME}-${aujourdhui()}.json`;
      const texte = JSON.stringify({ format: FORMAT, date: new Date().toISOString(), changements: await tous() });
      return partagerFichier(nom, texte, "utf8");
    },
  };
}
/** Enregistre ou partage un fichier (téléphone : menu « Partager » d'Android). */
export async function partagerFichier(nom: string, donnees: string, genre: "utf8" | "base64"): Promise<boolean> {
  if (mobile) {
    const { Filesystem, Directory, Encoding } = await import("@capacitor/filesystem");
    const { Share } = await import("@capacitor/share");
    const { uri } = await Filesystem.writeFile({ path: nom, data: donnees, directory: Directory.Cache, ...(genre === "utf8" ? { encoding: Encoding.UTF8 } : {}) });
    try { await Share.share({ files: [uri] }); return true; } catch { return false; }
  }
  const a = Object.assign(document.createElement("a"), { download: nom, href: genre === "utf8" ? URL.createObjectURL(new Blob([donnees])) : "data:image/png;base64," + donnees });
  a.click();
  return true;
}
export const stockage: Stockage = pc ?? idb();
