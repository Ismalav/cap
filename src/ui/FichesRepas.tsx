// Les fenêtres d'un repas : la fiche à lire et le formulaire.
import { useState } from "react";
import { enregistrer, supprimer } from "../core/actions";
import { dateLongue } from "../core/dates";
import { MOMENTS, momentSelonHeure, nomMoment } from "../core/repas";
import type { Repas } from "../core/types";
import { reduirePhoto } from "../store/photo";
import { mobile } from "../store/stockage";
import { ecrire, nouvelId, useVue } from "../store/store";
import { Champ, Choix, ChoixJour, couleur, Fenetre, Icone } from "./base";

const NOTES = [1, 2, 3, 4, 5];
export const COULEUR_REPAS = couleur(4);
const texteOuRien = (texte: string) => texte.trim() || null;

export const Etoiles = ({ note }: { note: number }) => (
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

function BoutonPhoto({ texte, appareil, choisir }: { texte: string; appareil?: boolean; choisir: (fichier: File) => void }) {
  return (
    <label className="bouton">
      {texte}
      <input type="file" accept="image/*" capture={appareil ? "environment" : undefined} onChange={(evenement) => { const fichier = evenement.target.files?.[0]; evenement.target.value = ""; if (fichier) choisir(fichier); }} />
    </label>
  );
}
function ChampPhoto({ photo, changer }: { photo: string | null; changer: (photo: string | null) => void }) {
  const [illisible, setIllisible] = useState(false);
  const choisir = (fichier: File) => {
    setIllisible(false);
    reduirePhoto(fichier).then(changer, () => setIllisible(true));
  };
  return (
    <div className="champ champ-photo">
      <span>Photo</span>
      {photo && <img src={photo} alt="" />}
      <div className="rang">
        {mobile && <BoutonPhoto texte="Prendre" appareil choisir={choisir} />}
        <BoutonPhoto texte={photo ? "Changer" : "Choisir"} choisir={choisir} />
        {photo && <button type="button" className="discret" onClick={() => changer(null)}>Retirer</button>}
      </div>
      {illisible && <small className="erreur" role="alert">Cette image n'est pas lisible. Essaie en JPG ou PNG.</small>}
    </div>
  );
}

export function FormulaireRepas({ repas, fermer }: { repas?: Repas; fermer: () => void }) {
  const { auj, d: donnees } = useVue();
  const photoAvant = (repas && donnees.photos.get(repas.id)) ?? null;
  const [date, setDate] = useState(repas?.date ?? auj);
  const [moment, setMoment] = useState(repas ? repas.moment ?? null : momentSelonHeure(Date.now()));
  const [nom, setNom] = useState(repas?.nom ?? "");
  const [photo, setPhoto] = useState(photoAvant);
  const [description, setDescription] = useState(repas?.description ?? "");
  const [ingredients, setIngredients] = useState(repas?.ingredients ?? "");
  const [recette, setRecette] = useState(repas?.recette ?? "");
  const [note, setNote] = useState(repas?.note ?? null);

  const valider = () => {
    if (!nom.trim()) return;
    const id = repas?.id ?? nouvelId();
    const changements = [enregistrer("repas", id, { date, le: repas?.le ?? Date.now(), moment, nom: nom.trim(), description: texteOuRien(description), ingredients: texteOuRien(ingredients), recette: texteOuRien(recette), note })];
    if (photo !== photoAvant) changements.push(photo ? enregistrer("photo", id, { image: photo }) : supprimer("photo", id));
    ecrire(changements);
    fermer();
  };

  return (
    <Fenetre titre={repas ? "Modifier le repas" : "Noter un repas"} fermer={fermer}>
      <form style={COULEUR_REPAS} onSubmit={(evenement) => { evenement.preventDefault(); valider(); }}>
        {repas ? <p className="note">{dateLongue(repas.date)}</p> : <div className="champ"><span>Quand</span><ChoixJour auj={auj} valeur={date} sur={setDate} /></div>}
        <div className="champ"><span>Moment</span><Choix label="Moment" options={MOMENTS} valeur={moment} sur={setMoment} /></div>
        <Champ label="Plat"><input data-focus required maxLength={100} value={nom} onChange={(evenement) => setNom(evenement.target.value)} /></Champ>
        <div className="champ"><span>Note</span><Notation note={note} changer={setNote} /></div>
        <ChampPhoto photo={photo} changer={setPhoto} />
        <Champ label="Description"><textarea name="description" rows={2} maxLength={2000} value={description} onChange={(evenement) => setDescription(evenement.target.value)} /></Champ>
        <Champ label="Ingrédients"><textarea name="ingredients" rows={4} maxLength={4000} placeholder="Un par ligne" value={ingredients} onChange={(evenement) => setIngredients(evenement.target.value)} /></Champ>
        <Champ label="Recette"><textarea name="recette" rows={5} maxLength={10000} value={recette} onChange={(evenement) => setRecette(evenement.target.value)} /></Champ>
        <div className="rang actions"><button className="principal">Enregistrer</button></div>
      </form>
    </Fenetre>
  );
}

export function FicheRepas({ repas, modifier, fermer }: { repas: Repas; modifier: () => void; fermer: () => void }) {
  const photo = useVue().d.photos.get(repas.id);
  const ingredients = (repas.ingredients ?? "").split("\n").filter((ligne) => ligne.trim());
  const effacer = () => {
    ecrire([supprimer("repas", repas.id), ...(photo ? [supprimer("photo", repas.id)] : [])]);
    fermer();
  };
  return (
    <Fenetre titre={repas.nom} fermer={fermer}>
      <div className="fiche-repas" style={COULEUR_REPAS}>
        <p className="note">{[dateLongue(repas.date), nomMoment(repas.moment)?.toLowerCase()].filter(Boolean).join(", ")}{repas.note && <Etoiles note={repas.note} />}</p>
        {photo && <img src={photo} alt={repas.nom} />}
        {repas.description && <p>{repas.description}</p>}
        {ingredients.length > 0 && <><h3>Ingrédients</h3><ul>{ingredients.map((ligne, index) => <li key={index}>{ligne}</li>)}</ul></>}
        {repas.recette && <><h3>Recette</h3><p>{repas.recette}</p></>}
        <div className="rang actions"><button className="bouton" onClick={modifier}>Modifier</button><button className="discret" onClick={effacer}>Supprimer</button></div>
      </div>
    </Fenetre>
  );
}

export function BoutonRepas({ principal = false }: { principal?: boolean }) {
  const [ouvert, setOuvert] = useState(false);
  return (
    <>
      <button className={principal ? "principal" : "bouton"} onClick={() => setOuvert(true)}><Icone n="plus" />{principal ? "Noter un repas" : "Repas"}</button>
      {ouvert && <FormulaireRepas fermer={() => setOuvert(false)} />}
    </>
  );
}
