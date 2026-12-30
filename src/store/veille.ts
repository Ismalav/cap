// PC : cachée depuis cinq minutes, la fenêtre est remplacée par une neuve, sans thème 3D, qui garde les rappels et la synchro.
// C'est la seule façon de rendre à Windows toute la mémoire prise pendant l'utilisation. Rien ne se perd : tout est déjà enregistré.
import { etatMaj } from "./maj";
import { pc } from "./stockage";
import { vueActuelle } from "./store";

const ATTENTE = 5 * 60000, cachee = () => document.documentElement.dataset.cachee !== undefined;

export function demarrerVeille() {
  if (!pc) return;
  // Une fenêtre déjà neuve n'a rien à rendre.
  let vue = !cachee(), depuis = Date.now();
  const saisies = new Set<Element>();
  addEventListener("cap:vue", () => { if (cachee()) depuis = Date.now(); else vue = true; });
  addEventListener("input", (e) => { const c = e.target; if (c instanceof HTMLTextAreaElement || (c instanceof HTMLInputElement && !/checkbox|radio|range|color/.test(c.type))) saisies.add(c); }, true);
  const occupee = () => {
    const v = vueActuelle();
    for (const c of saisies) if (!c.isConnected) saisies.delete(c);
    return !v.d.reglages.pret || !!v.chercheDepuis || !!v.fete || !!v.avis?.erreur || v.synchro.genre === "encours" || etatMaj().phase !== "repos" || saisies.size > 0 || !!document.querySelector("dialog[open]");
  };
  setInterval(() => { if (vue && cachee() && Date.now() - depuis >= ATTENTE && !occupee()) pc!.dormir(location.hash); }, 30000);
}
