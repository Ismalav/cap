// Sur PC, fermer la fenêtre cache Cap près de l'horloge. Au bout d'un moment, il « s'endort » : plus de 3D ni de son en mémoire.
// Les rappels et la synchro continuent.
const DELAI = 15000, cachee = () => document.documentElement.dataset.cachee !== undefined;
const suiveurs = new Set<() => void>();
let eveillee = !cachee(), minuterie = 0;

export const estEveillee = () => eveillee;
export const suivreEveil = (f: () => void) => { suiveurs.add(f); return () => { suiveurs.delete(f); }; };
const poser = (v: boolean) => { if (v !== eveillee) { eveillee = v; suiveurs.forEach((f) => f()); } };
addEventListener("cap:vue", () => {
  clearTimeout(minuterie);
  if (!cachee()) return poser(true);
  minuterie = window.setTimeout(() => {
    poser(false);
    // Laisse d'abord les pages se détacher du moteur.
    setTimeout(() => { if (!eveillee && charge) import("./moteur").then((m) => { if (!eveillee) m.rendreMoteur(); }); }, 100);
  }, DELAI);
});
let charge = false;
/** Appelé quand le moteur 3D est chargé : sans lui, il n'y a rien à rendre. */
export const moteurCharge = () => { charge = true; };
