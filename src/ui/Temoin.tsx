// L'état de la synchro, en discret : une ligne au bas du menu sur PC, une étiquette de passage sur téléphone.
import { useEffect, useRef, useState } from "react";
import type { EtatSynchro } from "../store/liaison";
import { useVue } from "../store/store";

type Genre = EtatSynchro["genre"];
const LABELS: Record<Genre, string> = { coupee: "", encours: "Connexion…", ok: "Synchronisé", "hors-ligne": "Hors ligne", refuse: "Accès refusé", relais: "Synchro en pause" };
export const synchroEnPanne = (genre: Genre) => genre === "hors-ligne" || genre === "refuse" || genre === "relais";

/** Le dernier état connu : la vérification de chaque minute ne doit pas faire clignoter le témoin. */
export function useEtatStable(): Genre {
  const { genre } = useVue().synchro;
  const connu = useRef<Genre>(genre);
  if (genre !== "encours" || connu.current === "coupee") connu.current = genre;
  return connu.current;
}
export function TemoinMenu({ genre }: { genre: Genre }) {
  if (genre === "coupee") return null;
  return <button className="temoin" data-panne={synchroEnPanne(genre)} onClick={() => { location.hash = "reglages/appareils"; }}><i />{LABELS[genre]}</button>;
}
export function TemoinPassage({ genre }: { genre: Genre }) {
  const [visible, setVisible] = useState(false);
  useEffect(() => {
    if (genre === "coupee" || genre === "encours") return setVisible(false);
    setVisible(true);
    const fin = setTimeout(() => setVisible(false), 2600);
    return () => clearTimeout(fin);
  }, [genre]);
  return visible ? <div className="temoin temoin-passage" role="status" data-panne={synchroEnPanne(genre)}><i />{LABELS[genre]}</div> : null;
}
