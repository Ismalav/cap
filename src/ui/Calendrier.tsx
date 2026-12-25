import { useState } from "react";
import { dateLongue, type Jour, JOURS_1, lundi, moisAnnee, plus } from "../core/dates";
import type { Suivi } from "../core/modele";
import { couleur, Icone } from "./base";

const TEXTE: Record<string, string> = { fait: "fait", repos: "repos prévu", pause: "en pause", joker: "protégé par un joker", manque: "pas fait", ouvert: "en cours", rattrapable: "encore validable", libre: "" };
const SEM: Record<string, string> = { fait: "Réussie", joker: "Joker", pause: "Pause", manque: "Manquée", ouvert: "En cours", rattrapable: "À rattraper", libre: "" };
const moisDe = (j: Jour, n: number) => {
  const [a, m] = j.split("-").map(Number);
  return new Date(Date.UTC(a, m - 1 + n, 1)).toISOString().slice(0, 10);
};
export function Calendrier({ s, auj }: { s: Suivi; auj: Jour }) {
  const [dec, setDec] = useState(0);
  const premier = moisDe(auj, dec);
  const mois = premier.slice(0, 7);
  const semaines: Jour[] = [];
  for (let l = lundi(premier); l.slice(0, 7) <= mois; l = plus(l, 7)) semaines.push(l);
  const hebdo = s.r.unite === "semaine";
  return (
    <div className="cal" style={couleur(s.o.couleur)}>
      <div className="cal-tete">
        <button className="rond" aria-label="Mois précédent" onClick={() => setDec(dec - 1)}><Icone n="gauche" /></button>
        <strong>{moisAnnee(premier)}</strong>
        <button className="rond" aria-label="Mois suivant" disabled={dec >= 0} onClick={() => setDec(dec + 1)}><Icone n="droite" /></button>
      </div>
      <div className={"cal-grille" + (hebdo ? " hebdo" : "")}>
        {JOURS_1.map((j, i) => <span key={i} className="cal-l">{j}</span>)}{hebdo && <span className="cal-l">Semaine</span>}
        {semaines.map((l) => [
          ...JOURS_1.map((_, i) => {
            const j = plus(l, i);
            const e = s.r.jours.get(j) ?? "vide";
            return <span key={j} title={dateLongue(j) + (TEXTE[e] ? " : " + TEXTE[e] : "")} className={`cal-j ${e}${j.slice(0, 7) !== mois ? " hors" : ""}${j === auj ? " auj" : ""}`}>{e === "joker" ? <Icone n="joker" t={15} /> : Number(j.slice(8))}</span>;
          }),
          hebdo && <span key={l + "s"} className={"cal-s " + (s.r.semaines.get(l) ?? "")}>{SEM[s.r.semaines.get(l) ?? "libre"]}</span>,
        ])}
      </div>
    </div>
  );
}
