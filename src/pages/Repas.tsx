import { useState } from "react";
import { enregistrer, supprimer } from "../core/actions";
import { dateLongue, type Jour } from "../core/dates";
import type { Repas as FicheDeRepas } from "../core/types";
import { ecrire, nouvelId, useVue } from "../store/store";
import { Champ, ChoixJour, couleur, Fenetre, Icone } from "../ui/base";
import { Tete } from "../ui/Tete";

const NOTES = [1, 2, 3, 4, 5];
const REPAS_AFFICHES = 30;
const COULEUR = couleur(4);

const Etoiles = ({ note }: { note: number }) => (
  <span className="etoiles" role="img" aria-label={`${note} sur 5`}>
    {NOTES.map((valeur) => <i key={valeur} className={valeur <= note ? "plein" : ""}><Icone n="etoile" t={16} /></i>)}
  </span>
);

/** Toucher une deuxième fois la même étoile retire la note. */
function Notation({ note, changer }: { note: number | null; changer: (note: number | null) => void }) {
  return (
    <div className="notation" role="group" aria-label="Note">
      {NOTES.map((valeur) => (
        <button type="button" key={valeur} className={valeur <= (note ?? 0) ? "plein" : ""} aria-label={`${valeur} sur 5`} aria-pressed={valeur === note} onClick={() => changer(valeur === note ? null : valeur)}>
          <Icone n="etoile" t={28} />
        </button>
      ))}
    </div>
  );
}

function FenetreRepas({ repas, fermer }: { repas?: FicheDeRepas; fermer: () => void }) {
  const { auj } = useVue();
  const [date, setDate] = useState(repas?.date ?? auj);
  const [nom, setNom] = useState(repas?.nom ?? "");
  const [description, setDescription] = useState(repas?.description ?? "");
  const [note, setNote] = useState(repas?.note ?? null);

  const valider = () => {
    if (!nom.trim()) return;
    ecrire(enregistrer("repas", repas?.id ?? nouvelId(), { date, le: repas?.le ?? Date.now(), nom: nom.trim(), description: description.trim() || null, note }));
    fermer();
  };
  const effacer = () => {
    if (repas) ecrire(supprimer("repas", repas.id));
    fermer();
  };

  return (
    <Fenetre titre={repas ? "Modifier le repas" : "Noter un repas"} fermer={fermer}>
      <form style={COULEUR} onSubmit={(evenement) => { evenement.preventDefault(); valider(); }}>
        {repas ? <p className="note">{dateLongue(repas.date)}</p> : <div className="champ"><span>Quand</span><ChoixJour auj={auj} valeur={date} sur={setDate} /></div>}
        <Champ label="Plat"><input data-focus required maxLength={100} value={nom} onChange={(evenement) => setNom(evenement.target.value)} /></Champ>
        <Champ label="Description (facultatif)"><textarea rows={3} maxLength={2000} value={description} onChange={(evenement) => setDescription(evenement.target.value)} /></Champ>
        <div className="champ"><span>Note (facultatif)</span><Notation note={note} changer={setNote} /></div>
        <div className="rang actions">
          <button className="principal">Enregistrer</button>
          {repas && <button type="button" className="discret" onClick={effacer}>Supprimer</button>}
        </div>
      </form>
    </Fenetre>
  );
}

export function BoutonRepas({ principal = false }: { principal?: boolean }) {
  const [ouvert, setOuvert] = useState(false);
  return (
    <>
      <button className={principal ? "principal" : "bouton"} onClick={() => setOuvert(true)}><Icone n="plus" />{principal ? "Noter un repas" : "Repas"}</button>
      {ouvert && <FenetreRepas fermer={() => setOuvert(false)} />}
    </>
  );
}

function grouperParJour(liste: FicheDeRepas[]): [Jour, FicheDeRepas[]][] {
  const jours = new Map<Jour, FicheDeRepas[]>();
  for (const repas of liste) jours.set(repas.date, [...(jours.get(repas.date) ?? []), repas]);
  return [...jours];
}

export default function Repas() {
  const { d: donnees, auj } = useVue();
  const [modifie, setModifie] = useState<FicheDeRepas | null>(null);
  const [toutVoir, setToutVoir] = useState(false);
  const visibles = toutVoir ? donnees.repas : donnees.repas.slice(0, REPAS_AFFICHES);
  const nombreAujourdhui = donnees.repas.filter((repas) => repas.date === auj).length;

  return (
    <div style={COULEUR}>
      <Tete n="repas"><div><h1>Repas</h1><p>{nombreAujourdhui || "Aucun"} repas noté{nombreAujourdhui > 1 ? "s" : ""} aujourd'hui</p></div><BoutonRepas principal /></Tete>
      {!visibles.length && <p className="vide">Aucun repas noté.</p>}
      {grouperParJour(visibles).map(([jour, liste]) => (
        <section key={jour} className="repas-jour">
          <h2>{jour === auj ? "Aujourd'hui" : dateLongue(jour)}</h2>
          <ul className="liste">
            {liste.map((repas) => (
              <li key={repas.id}><button onClick={() => setModifie(repas)}><strong>{repas.nom}</strong>{repas.note && <Etoiles note={repas.note} />}{repas.description && <small>{repas.description}</small>}</button></li>
            ))}
          </ul>
        </section>
      ))}
      {!toutVoir && donnees.repas.length > REPAS_AFFICHES && <button className="discret" onClick={() => setToutVoir(true)}>Voir les {donnees.repas.length} repas</button>}
      {modifie && <FenetreRepas repas={modifie} fermer={() => setModifie(null)} />}
    </div>
  );
}
