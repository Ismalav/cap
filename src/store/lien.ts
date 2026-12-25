// Montre à Carnet les tâches du jour. Cap reste le seul à écrire ses données.
import { jourSemaine } from "../core/dates";
import { type EtatLien, pc } from "./stockage";
import { abonner, cocher, vueActuelle } from "./store";

const CLAIR = ["#257de0", "#f47230", "#00b894", "#f2a600", "#ee7fac", "#008a17", "#6a4ce2", "#ec4647"];
const SOMBRE = ["#338ced", "#e76624", "#00a888", "#d28e05", "#e24d8b", "#0aac23", "#9887ef", "#eb6263"];
const fait = (s: ReturnType<typeof vueActuelle>["suivis"][number], auj: string) => (s.faits.get(auj) ?? 0) > 0 || (s.o.genre === "video" && s.r.semaine.atteint);
export function etatLien(): EtatLien {
  const { suivis, auj } = vueActuelle();
  return { date: auj, taches: suivis.filter((s) => !s.enPause && (fait(s, auj) || !s.regle.repos.includes(jourSemaine(auj)))).map((s) => ({ id: s.o.id, nom: s.o.nom, fait: fait(s, auj), streak: s.r.actuelle, unite: s.r.unite, clair: CLAIR[s.o.couleur - 1], sombre: SOMBRE[s.o.couleur - 1] })) };
}
export function demarrerLien() {
  if (!pc) return;
  let avant = "";
  const dire = (force = false) => { const e = etatLien(), t = JSON.stringify(e); if (force || t !== avant) { avant = t; pc!.etatLien(e); } };
  dire();
  abonner(() => dire());
  pc.surCocher((id, voulu) => {
    const { suivis, auj } = vueActuelle();
    const s = suivis.find((x) => x.o.id === id);
    // « voulu » : deux clics rapides ou un état périmé ne décochent pas par erreur.
    // Une vidéo publiée un autre jour de la semaine se modifie dans Cap.
    const ailleurs = s && !voulu && !s.faits.get(auj);
    if (s && !ailleurs && fait(s, auj) !== voulu) cocher(s, auj);
    dire(true);
  });
}
