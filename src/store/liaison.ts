// Quand synchroniser : juste après un changement, au retour dans l'appli, au retour du réseau, et chaque minute.
import { lireCode, type Lien } from "../core/chiffre";
import { ErreurSynchro, Synchro } from "../core/synchro";
import { mobile, pc, stockage } from "./stockage";
import { integrer, publier } from "./store";

export interface EtatSynchro {
  genre: "coupee" | "ok" | "encours" | "hors-ligne" | "refuse" | "relais";
  dernier: number;
}
let s: Synchro | null = null;
let dernier = 0;
let encours: Promise<void> | null = null;
let encore = false;
let timer: ReturnType<typeof setTimeout> | undefined;
const etat = (genre: EtatSynchro["genre"]) => publier({ synchro: { genre, dernier } });

export function synchroniser(): Promise<void> {
  if (!s) return Promise.resolve();
  if (encours) return (encore = true), encours;
  const moi = s;
  return (encours = (async () => {
    etat("encours");
    try {
      do {
        encore = false;
        await moi.echanger();
      } while (encore);
      dernier = Date.now();
      await stockage.ecrireInfo("synchro.dernier", String(dernier));
      await annulerEnvoi();
      if (s === moi) etat("ok");
    } catch (e) {
      if (!(e instanceof ErreurSynchro)) console.error(e);
      if (s === moi) etat(e instanceof ErreurSynchro ? e.genre : "relais");
    } finally {
      encours = null;
    }
  })());
}
/** Après un changement local. Sur Android, un envoi de secours est confié au système au cas où l'appli serait fermée. */
export function bientot() {
  if (!s) return;
  clearTimeout(timer);
  timer = setTimeout(synchroniser, 400);
  programmerEnvoi();
}

// ---------- Envoi en arrière-plan (Android) ----------
interface PluginEnvoi { programmer(o: { url: string; jeton: string; corps: string }): Promise<void>; annuler(): Promise<void> }
let plugin: Promise<PluginEnvoi> | undefined;
// Un plugin Capacitor répond à n'importe quelle propriété, « then » compris : on ne renvoie donc jamais l'objet seul.
const envoi = () => (plugin ??= import("@capacitor/core").then((c) => { const p = c.registerPlugin<PluginEnvoi>("Envoi"); return { programmer: (o) => p.programmer(o), annuler: () => p.annuler() }; }));
async function programmerEnvoi() {
  if (!mobile || !s) return;
  const moi = s;
  const { cs, paquets } = await moi.paquets(300);
  if (!cs.length) return;
  await (await envoi()).programmer({ url: moi.lien.url + "/envoyer", jeton: (await moi.obtenirCoffre()).jeton, corps: JSON.stringify({ paquets }) }).catch((e) => console.error("Envoi en arrière-plan impossible", e));
}
async function annulerEnvoi() {
  if (!mobile || (await stockage.aEnvoyer(1)).length) return;
  await (await envoi()).annuler().catch(() => {});
}

// ---------- Appairage ----------
function installer(lien: Lien) {
  s = new Synchro(lien, { ...lier(), recevoir: integrer });
  return synchroniser();
}
const lier = () => ({
  aEnvoyer: (n: number) => stockage.aEnvoyer(n), marquerEnvoyes: (t: string[]) => stockage.marquerEnvoyes(t), toutRenvoyer: () => stockage.toutRenvoyer(),
  lireInfo: (c: string) => stockage.lireInfo(c), ecrireInfo: (c: string, v: string) => stockage.ecrireInfo(c, v),
});
export const lireLien = async (): Promise<Lien | null> => JSON.parse((await stockage.lireInfo("synchro.lien")) || "null");
export async function relier(code: string): Promise<void> {
  const lien = lireCode(code);
  if (!lien) throw new Error("Ce code n'est pas un code de synchro. Sur le PC : Réglages, Synchro.");
  // On vérifie avant d'enregistrer
  const essai = new Synchro(lien, { ...lier(), recevoir: integrer });
  await stockage.ecrireInfo("synchro.ere", "");
  await essai.echanger();
  await stockage.ecrireInfo("synchro.lien", JSON.stringify(lien));
  await installer(lien);
}
export async function couper() {
  s = null;
  clearTimeout(timer);
  await stockage.ecrireInfo("synchro.lien", "null");
  if (mobile) await (await envoi()).annuler().catch(() => {});
  etat("coupee");
}
export async function demarrerLiaison() {
  dernier = Number((await stockage.lireInfo("synchro.dernier")) ?? 0);
  const verifier = async () => {
    const neuf = await pc?.nouveauLien();
    if (neuf) await installer(neuf);
  };
  const lien = await lireLien();
  if (lien) installer(lien);
  await verifier();
  window.addEventListener("online", () => synchroniser());
  window.addEventListener("offline", () => synchroniser());
  window.addEventListener("focus", () => verifier().then(() => synchroniser()));
  document.addEventListener("visibilitychange", () => document.visibilityState === "visible" && synchroniser());
  setInterval(() => (pc || document.visibilityState === "visible") && synchroniser(), 60000);
  if (mobile) {
    const { App } = await import("@capacitor/app");
    App.addListener("resume", () => synchroniser());
    App.addListener("backButton", () => {
      const d = document.querySelector("dialog[open]");
      if (d) d.dispatchEvent(new Event("cancel", { cancelable: true }));
      else if (location.hash && location.hash !== "#accueil") location.hash = "accueil";
      else App.minimizeApp();
    });
  }
}
