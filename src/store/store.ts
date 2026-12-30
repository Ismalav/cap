import { demarrerMaj, surveillerMaj } from "./maj";
import { useSyncExternalStore } from "react";
import { basculer, type Ecrit } from "../core/actions";
import { aujourdhui, type Jour } from "../core/dates";
import { appliquer, type Changement, construire, ecartVers, estChangement, toutVider, type Etat, Horloge } from "../core/journal";
import { type Donnees, lireDonnees, suivre, type Suivi } from "../core/modele";
import { palierFranchi } from "../core/streaks";
import { stockage, pc } from "./stockage";
import { demarrerLien } from "./lien";
import { demarrerPrix } from "./prix";
import { demarrerRappels } from "./rappels";
import { demarrerVeille } from "./veille";
import { demarrerLiaison, bientot, type EtatSynchro } from "./liaison";

export interface Fete { nom: string; n: number; unite: "jour" | "semaine"; couleur: number }
interface Vue {
  d: Donnees;
  suivis: Suivi[];
  auj: Jour;
  avis: { texte: string; erreur?: boolean; id: number } | null;
  fete: Fete | null;
  version: string;
  synchro: EtatSynchro;
  chercheDepuis: number; // recherche de prix en cours, 0 sinon
}
let etat: Etat = new Map();
let vus = new Set<string>();
let horloge: Horloge;
let vue: Vue = { d: lireDonnees(etat), suivis: [], auj: aujourdhui(), avis: null, fete: null, version: "", synchro: { genre: "coupee", dernier: 0 }, chercheDepuis: 0 };
const abonnes = new Set<() => void>();
export const vueActuelle = () => vue;
export const publier = (p: Partial<Vue> = {}) => {
  vue = { ...vue, ...p };
  abonnes.forEach((f) => f());
};
const recalculer = () => {
  const d = lireDonnees(etat);
  const auj = aujourdhui();
  publier({ d, auj, suivis: suivre(d, auj) });
};
export const abonner = (f: () => void) => void abonnes.add(f);
export const useVue = () => useSyncExternalStore((f) => (abonnes.add(f), () => void abonnes.delete(f)), () => vue);

let timer: ReturnType<typeof setTimeout> | undefined;
export function avis(texte: string, erreur = false) {
  clearTimeout(timer);
  publier({ avis: { texte, erreur, id: Date.now() } });
  if (!erreur) timer = setTimeout(() => publier({ avis: null }), 4000);
}
export const fermerAvis = () => publier({ avis: null });
export const fermerFete = () => publier({ fete: null });

export async function demarrerStore() {
  const r = await stockage.charger();
  horloge = new Horloge(r.appareil);
  const cs = r.changements.filter(estChangement);
  etat = construire(cs);
  vus = new Set(cs.map((c) => c.t));
  cs.forEach((c) => horloge.voir(c.t));
  recalculer();
  publier({ version: r.version });
  demarrerMaj(r.version);
  if (r.message) avis(r.message, true);
  // Passage de minuit, retour de veille
  const verifier = () => aujourdhui() !== vue.auj && recalculer();
  setInterval(verifier, 20000);
  window.addEventListener("focus", verifier);
  if (!pc) {
    const sauver = () => stockage.sauver().catch((e) => console.error(e));
    sauver();
    setInterval(sauver, 3600000);
  }
  await demarrerLiaison();
  demarrerRappels();
  if (vue.d.reglages.pret) surveillerMaj().catch((e) => console.error("Recherche de mise à jour impossible", e));
  demarrerPrix();
  demarrerLien();
  demarrerVeille();
}
/** Changements venus de l'autre appareil. */
export async function integrer(cs: Changement[]) {
  const nouveaux = cs.filter((c) => !vus.has(c.t));
  await stockage.recevoir(nouveaux);
  nouveaux.forEach((c) => (vus.add(c.t), horloge.voir(c.t), appliquer(etat, c)));
  if (nouveaux.length) recalculer();
}

async function enregistrerTous(cs: Changement[]) {
  const nouveaux = cs.filter((c) => !vus.has(c.t));
  nouveaux.forEach((c) => (vus.add(c.t), horloge.voir(c.t), appliquer(etat, c)));
  recalculer();
  try {
    await stockage.ajouter(nouveaux);
    bientot();
    return true;
  } catch (e) {
    console.error(e);
    avis("Le dernier changement n'a pas pu être enregistré sur le disque. Vérifie l'espace libre, puis relance l'application.", true);
    return false;
  }
}
export function ecrire(e: Ecrit | Ecrit[]) {
  const avant = new Map(vue.suivis.map((s) => [s.o.id, s.r]));
  const p = enregistrerTous((Array.isArray(e) ? e : [e]).map((x) => ({ ...x, t: horloge.suivante() })));
  for (const s of vue.suivis) {
    const a = avant.get(s.o.id);
    const n = a && a.unite === s.r.unite && palierFranchi(s.r.unite, a.actuelle, s.r.actuelle);
    if (n) publier({ fete: { nom: s.o.nom, n, unite: s.r.unite, couleur: s.o.couleur } });
  }
  return p;
}

/** Premier lancement. Sur le téléphone, ces réponses portent une vieille étiquette :
 *  si on relie ensuite un PC déjà configuré, les réglages du PC gagnent toujours. */
export function ecrireDebut(e: Ecrit[]) {
  if (pc || vus.size) return ecrire(e); // après une remise à zéro aussi, sinon la vieille étiquette perdrait
  return enregistrerTous(e.map((x, i) => ({ ...x, t: `0000000000001.${i.toString(16).padStart(5, "0")}.${horloge.appareil}` })));
}

export function cocher(s: Suivi, j: Jour) {
  const r = basculer(vue.d, s, j, aujourdhui());
  if (r === "details") {
    location.hash = s.o.genre;
    avis("Tu as noté des détails ce jour-là : modifie ou supprime la fiche ici.");
  } else if (r === "interdit") avis("On peut valider aujourd'hui ou hier, pas plus loin.");
  else ecrire(r);
}

/** Remet le contenu d'une sauvegarde. L'historique complet reste dans le journal. */
export async function restaurer(cs: Changement[]) {
  if (!cs.length || !cs.every(estChangement)) throw new Error("Cette sauvegarde est vide ou abîmée.");
  await stockage.avantRestauration();
  if (!(await enregistrerTous(cs))) return;
  const diff = ecartVers(etat, construire(cs));
  await enregistrerTous(diff.map((x) => ({ ...x, t: horloge.suivante() })));
}
/** Repart comme au premier lancement. L'état d'avant est gardé dans les sauvegardes. */
export async function remettreAZero() {
  await stockage.avantRestauration();
  if (await enregistrerTous(toutVider(etat).map((x) => ({ ...x, t: horloge.suivante() })))) location.hash = "accueil";
}
/** Montre un palier sans rien enregistrer. */
export const montrerFete = (fete: Fete) => publier({ fete });
export const nouvelId = () => Array.from(crypto.getRandomValues(new Uint8Array(8)), (b) => (b % 36).toString(36)).join("");
