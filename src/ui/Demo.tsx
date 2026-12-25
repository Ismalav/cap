// « Voir les animations » : montre ce qui demande normalement des semaines de streak. Rien n'est enregistré.
import { useState } from "react";
import { lundi, plus } from "../core/dates";
import type { Suivi } from "../core/modele";
import { type Fete, montrerFete, useVue } from "../store/store";
import { useHabillage } from "../themes";
import { trancher } from "../themes/effets";
import { son } from "../themes/sons";
import { couleur, Fenetre, Icone } from "./base";
import { Dalles } from "./Dalles";
import { Etoile } from "./Etoile";
import { Planche } from "./Planche";
import { Rose } from "./Rose";

const PALIERS: [string, Omit<Fete, "couleur">][] = [["7 jours", { nom: "Japonais", n: 7, unite: "jour" }], ["30 jours", { nom: "Japonais", n: 30, unite: "jour" }], ["100 jours", { nom: "Japonais", n: 100, unite: "jour" }], ["12 semaines", { nom: "Sport", n: 12, unite: "semaine" }], ["52 semaines", { nom: "Sport", n: 52, unite: "semaine" }]];
export function Demo() {
  const { suivis, auj } = useVue(), { id, anime } = useHabillage();
  const [fait, setFait] = useState(false), [pleine, setPleine] = useState(false);
  const d0 = lundi(auj), jours = [0, 1, 2, 3, 4, 5, 6].map((i) => plus(d0, i));
  const reussis: Suivi[] = suivis.filter((s) => !s.enPause).map((s) => ({ ...s, faits: new Map(jours.map((j) => [j, 1])), r: { ...s.r, semaine: { ...s.r.semaine, fait: s.r.semaine.cible, atteint: true } } }));
  const Image = id === "bleue" ? Dalles : id === "encre" ? Planche : Etoile, centre = `${reussis.length}/${reussis.length}`;
  return (
    <section><h2>Voir les animations</h2><p className="note">Pour les montrer sans attendre d'avoir la streak. Rien n'est enregistré.</p>
      <div className="champ"><span>Palier atteint</span><div className="rang actions">{PALIERS.map(([nom, f]) => <button key={nom} className="bouton" onClick={() => montrerFete({ ...f, couleur: f.unite === "jour" ? 1 : 2 })}>{nom}</button>)}</div></div>
      <div className="champ"><span>Tâche cochée</span>
        <ul className="taches"><li style={couleur(1)}>
          <button className="tache" aria-pressed={fait} onClick={(e) => { son(fait ? "decoche" : "coche", 2); if (anime && !fait) trancher(e.currentTarget.parentElement!); setFait(!fait); }}><span className="coche"><Icone n="check" t={22} /></span><span className="tache-t"><strong>Essai</strong><small>{fait ? "Fait, clique encore pour recommencer" : "Clique pour cocher"}</small></span></button>
          <span className="streak"><b key={+fait}>{fait ? 30 : 29}</b><small>jours</small></span>
        </li></ul></div>
      <div className="champ"><span>Semaine parfaite</span><div className="rang actions"><button className="bouton" onClick={() => setPleine(true)}>Voir la semaine remplie</button></div></div>
      {pleine && <Fenetre titre="Une semaine parfaite" fermer={() => setPleine(false)}><div className="bloc-rose">{anime ? <Image suivis={reussis} auj={jours[6]} centre={centre} /> : <Rose suivis={reussis} auj={jours[6]} centre={centre} sous="semaine réussie" />}</div></Fenetre>}
    </section>
  );
}
