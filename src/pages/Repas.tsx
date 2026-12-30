import { useState } from "react";
import { dateLongue, type Jour } from "../core/dates";
import { nomMoment } from "../core/repas";
import type { Repas as UnRepas } from "../core/types";
import { useVue } from "../store/store";
import { BoutonRepas, COULEUR_REPAS, Etoiles, FicheRepas, FormulaireRepas } from "../ui/FichesRepas";
import { Tete } from "../ui/Tete";

const REPAS_AFFICHES = 30;

function grouperParJour(liste: UnRepas[]): [Jour, UnRepas[]][] {
  const jours = new Map<Jour, UnRepas[]>();
  for (const repas of liste) jours.set(repas.date, [...(jours.get(repas.date) ?? []), repas]);
  return [...jours];
}

function LigneRepas({ repas, photo, ouvrir }: { repas: UnRepas; photo?: string; ouvrir: () => void }) {
  return (
    <li>
      <button onClick={ouvrir}>
        {photo && <img src={photo} alt="" loading="lazy" />}
        <span className="repas-texte">{repas.moment && <small>{nomMoment(repas.moment)}</small>}<strong>{repas.nom}</strong>{repas.description && <small>{repas.description}</small>}</span>
        {repas.note && <Etoiles note={repas.note} />}
      </button>
    </li>
  );
}

export default function Repas() {
  const { d: donnees, auj } = useVue();
  const [ouvert, setOuvert] = useState<{ id: string; modifie: boolean } | null>(null);
  const [toutVoir, setToutVoir] = useState(false);
  const visibles = toutVoir ? donnees.repas : donnees.repas.slice(0, REPAS_AFFICHES);
  const nombreAujourdhui = donnees.repas.filter((repas) => repas.date === auj).length;
  const repasOuvert = donnees.repas.find((repas) => repas.id === ouvert?.id);
  const fermer = () => setOuvert(null);

  return (
    <div style={COULEUR_REPAS}>
      <Tete n="repas"><div><h1>Repas</h1><p>{nombreAujourdhui || "Aucun"} repas noté{nombreAujourdhui > 1 ? "s" : ""} aujourd'hui</p></div><BoutonRepas principal /></Tete>
      {!visibles.length && <p className="vide">Aucun repas noté.</p>}
      {grouperParJour(visibles).map(([jour, liste]) => (
        <section key={jour} className="repas-jour">
          <h2>{jour === auj ? "Aujourd'hui" : dateLongue(jour)}</h2>
          <ul className="liste">{liste.map((repas) => <LigneRepas key={repas.id} repas={repas} photo={donnees.photos.get(repas.id)} ouvrir={() => setOuvert({ id: repas.id, modifie: false })} />)}</ul>
        </section>
      ))}
      {!toutVoir && donnees.repas.length > REPAS_AFFICHES && <button className="discret" onClick={() => setToutVoir(true)}>Voir les {donnees.repas.length} repas</button>}
      {repasOuvert && !ouvert?.modifie && <FicheRepas repas={repasOuvert} modifier={() => setOuvert({ id: repasOuvert.id, modifie: true })} fermer={fermer} />}
      {repasOuvert && ouvert?.modifie && <FormulaireRepas repas={repasOuvert} fermer={fermer} />}
    </div>
  );
}
