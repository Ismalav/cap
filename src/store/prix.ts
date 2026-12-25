// Lance une recherche de prix (PC) ou la demande au PC (téléphone).
import { type Ecrit, enregistrer } from "../core/actions";
import { aujourdhui } from "../core/dates";
import { besoins, budgetRecherche, consigne, demandes, doitChercher, estimer, lireReponse, type Pays, SCHEMA, type Situation, type Taux, voyageDe } from "../core/voyage";
import { epargneReelle, objectifSecours, operations, solde } from "../core/budget";
import { type Donnees } from "../core/modele";
import japon from "../pays/japon.json";
import { pc } from "./stockage";
import { avis, ecrire, publier, vueActuelle } from "./store";

export const PAYS = japon as Pays;
export const MODELES: [string, string][] = [["claude-opus-5-6", "Opus 5.6, le plus précis"], ["claude-sonnet-5-6", "Sonnet 5.6, moitié moins cher"]];

export async function actualiserTaux(): Promise<Taux | null> {
  const { d, auj } = vueActuelle();
  if (!pc || d.taux?.date === auj) return d.taux;
  try {
    const t = await pc.taux(PAYS.devise);
    if (t.date !== d.taux?.date) await ecrire(enregistrer("taux", PAYS.devise, { ...t }));
    return t;
  } catch { return d.taux; }
}
/** « manquants » : cherche seulement ce qui n'a pas encore de prix. */
export async function chercher(manquants = false) {
  const { d, auj, chercheDepuis } = vueActuelle();
  if (!pc || chercheDepuis) return;
  if (!budgetRecherche(d.recherches, d.reglages, auj).permis) return avis("Le plafond du mois est presque atteint : la recherche n'est pas lancée. Tu peux le changer plus bas.", true);
  publier({ chercheDepuis: Date.now() });
  try {
    const taux = await actualiserTaux();
    const v = voyageDe(d.reglages, d.voyage, PAYS);
    const voulus = manquants ? estimer(v, PAYS, d.prix, taux).manquants : besoins(v, PAYS).filter((b) => !d.prix.has("main:" + b.cle));
    const uniques = [...new Map(voulus.map((b) => [b.cle, b])).values()];
    if (!uniques.length) return;
    const q = demandes(v, PAYS, auj, uniques);
    const mode = d.reglages.iaMode ?? "abonnement";
    const r = await pc.chercherPrix({ mode, consigne: consigne(q), schema: SCHEMA, modele: d.reglages.iaModele ?? MODELES[0][0], budgetMicro: budgetRecherche(d.recherches, d.reglages, auj).reste });
    const le = Date.now();
    const trace = (trouves: number): Ecrit => enregistrer("recherche", String(le), { le, mode, microUsd: r.microUsd, trouves, demandes: uniques.length });
    if (r.erreur !== undefined) {
      // Un échec compte aussi : sinon une demande du téléphone relancerait la recherche en boucle.
      ecrire(trace(0));
      return avis(r.erreur, true);
    }
    const { prix, rejets } = lireReponse(r.reponse, q, v, aujourdhui(), taux, r.liens);
    if (rejets.length) console.info("Prix écartés", rejets);
    const bons = prix.filter((p) => !p.introuvable);
    // Un prix introuvable n'efface pas un ancien prix valable.
    const garder = prix.filter((p) => !p.introuvable || !vueActuelle().d.prix.has(p.cle));
    ecrire([...garder.map(({ cle, ...p }) => enregistrer("prix", cle, { ...p })), trace(bons.length)]);
    avis(bons.length === prix.length ? "Tous les prix sont à jour." : `Prix trouvés : ${bons.length} sur ${prix.length}. Tu peux saisir les autres à la main.`);
  } finally { publier({ chercheDepuis: 0 }); }
}
export const demanderAuPc = () => { ecrire(enregistrer("demandePrix", "voyage", { le: Date.now() })); avis("Demande notée. La recherche partira au prochain allumage du PC."); };
export function demarrerPrix() {
  if (!pc) return;
  const f = () => {
    const { d } = vueActuelle();
    if (d.reglages.pret && doitChercher(d.recherches, d.reglages, d.demandePrix, Date.now())) chercher();
  };
  setTimeout(f, 8000);
  setInterval(f, 60000);
  setTimeout(() => vueActuelle().d.prix.size && actualiserTaux(), 6000);
}

/** Tout ce qu'il faut pour juger le voyage, à partir des vraies données. « rythme » dit d'où vient l'épargne par mois. */
export function voyageComplet(d: Donnees, auj: string) {
  const v = voyageDe(d.reglages, d.voyage, PAYS);
  const est = estimer(v, PAYS, d.prix, d.taux);
  const reelle = epargneReelle(d.versements, auj);
  const parMois = reelle?.cts ?? d.reglages.epargneMoisCts ?? null;
  const obj = objectifSecours(d.reglages, operations(d, auj), auj);
  const s: Situation = { auj, japon: solde(d.versements, "japon"), secours: solde(d.versements, "secours"), objectifSecours: obj.cts, parMois: Math.max(0, parMois ?? 0), reglages: d.reglages };
  return { v, est, s, rythme: reelle ? ("reel" as const) : parMois !== null ? ("prevu" as const) : null, joursRythme: reelle?.jours ?? 0 };
}
