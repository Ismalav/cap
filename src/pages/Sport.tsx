import { Tete } from "../ui/Tete";
import { useState } from "react";
import { enregistrer, supprimer } from "../core/actions";
import { dateLongue } from "../core/dates";
import type { Seance } from "../core/types";
import { ecrire, nouvelId, useVue } from "../store/store";
import { Champ, Choix, ChoixJour, couleur, Fenetre, Icone, lireEntier, pluriel } from "../ui/base";
import Poids from "./Poids";

const TYPES = ["Musculation", "Course", "Vélo", "Natation", "Marche"];
const RESSENTI = ["Très dur", "Dur", "Correct", "Bien", "Au top"];

function FicheSeance({ s, fermer }: { s?: Seance; fermer: () => void }) {
  const { auj } = useVue();
  const [date, setDate] = useState(s?.date ?? auj);
  const [type, setType] = useState(s?.type ?? "");
  const [min, setMin] = useState(s?.minutes ? String(s.minutes) : "");
  const [res, setRes] = useState<number | null>(s?.ressenti ?? null);
  const [note, setNote] = useState(s?.note ?? "");
  const m = lireEntier(1, 1440)(min.trim());
  return (
    <Fenetre titre={s ? "Modifier la séance" : "Nouvelle séance"} fermer={fermer}>
      <form onSubmit={(e) => { e.preventDefault(); if (m === undefined) return; ecrire(enregistrer("seance", s?.id ?? nouvelId(), { date, type: type.trim() || null, minutes: m, ressenti: res, note: note.trim() || null, rapide: false })); fermer(); }}>
        {s ? <p className="note">{dateLongue(s.date)}</p> : <div className="champ"><span>Quand</span><ChoixJour auj={auj} valeur={date} sur={setDate} /></div>}
        <div className="champ"><span>Type</span><Choix label="Type" valeur={type} options={TYPES.map((t) => [t, t])} sur={setType} /><input aria-label="Autre type de séance" placeholder="Autre sport" maxLength={40} value={TYPES.includes(type) ? "" : type} onChange={(e) => setType(e.target.value)} /></div>
        <Champ label="Durée en minutes"><input inputMode="numeric" value={min} aria-invalid={m === undefined} onChange={(e) => setMin(e.target.value)} />{m === undefined && <small className="erreur">Entre 1 et 1440 minutes.</small>}</Champ>
        <div className="champ"><span>Ressenti</span><Choix label="Ressenti" valeur={res} options={RESSENTI.map((t, i) => [i + 1, t])} sur={(v) => setRes(v === res ? null : v)} /></div>
        <Champ label="Note"><textarea rows={3} value={note} maxLength={2000} onChange={(e) => setNote(e.target.value)} /></Champ>
        <div className="rang actions"><button className="principal">Enregistrer</button>{s && <button type="button" className="discret" onClick={() => { ecrire(supprimer("seance", s.id)); fermer(); }}>Supprimer la séance</button>}</div>
      </form>
    </Fenetre>
  );
}

export default function Sport() {
  const { d, suivis } = useVue();
  const s = suivis.find((x) => x.o.genre === "sport");
  const [ouvert, setOuvert] = useState<Seance | "nouvelle" | null>(null);
  const [tout, setTout] = useState(false);
  const l = tout ? d.seances : d.seances.slice(0, 12);
  return (
    <div style={couleur(s?.o.couleur ?? 2)}>
      <Tete n="sport"><div><h1>Sport</h1>{s && <p>{s.r.semaine.fait} sur {s.r.semaine.cible} cette semaine, {pluriel(s.r.actuelle, s.r.unite)} d'affilée</p>}</div><button className="principal" onClick={() => setOuvert("nouvelle")}><Icone n="plus" />Noter une séance</button></Tete>
      {l.length ? <ul className="liste">{l.map((x) => (
        <li key={x.id}><button onClick={() => setOuvert(x)}><strong>{x.type ?? "Séance"}</strong><span>{dateLongue(x.date)}</span><span>{x.minutes ? `${x.minutes} min` : ""}</span><span>{x.ressenti ? RESSENTI[x.ressenti - 1] : x.rapide ? "Ajouter des détails" : ""}</span>{x.note && <small>{x.note}</small>}</button></li>
      ))}</ul> : <p className="vide">Ta première séance apparaîtra ici. Même 15 minutes, ça compte.</p>}
      {!tout && d.seances.length > 12 && <button className="discret" onClick={() => setTout(true)}>Voir les {d.seances.length} séances</button>}
      <Poids />
      {ouvert && <FicheSeance s={ouvert === "nouvelle" ? undefined : ouvert} fermer={() => setOuvert(null)} />}
    </div>
  );
}
