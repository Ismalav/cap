import { Tete } from "../ui/Tete";
import { useState } from "react";
import { enregistrer, supprimer } from "../core/actions";
import { dateLongue, lundi } from "../core/dates";
import { minutesJaponais } from "../core/modele";
import type { Japonais as J } from "../core/types";
import { ecrire, nouvelId, useVue } from "../store/store";
import { Champ, ChoixJour, couleur, Fenetre, Icone, lireEntier, pluriel } from "../ui/base";

const THEMES = ["Vocabulaire", "Grammaire", "Écoute", "Lecture", "Oral"];

function FicheTravail({ s, fermer }: { s?: J; fermer: () => void }) {
  const { d, auj, suivis } = useVue();
  const cible = suivis.find((x) => x.o.genre === "japonais")?.regle.minutes;
  const [date, setDate] = useState(s?.date ?? auj);
  const [min, setMin] = useState(s ? String(s.minutes ?? "") : String(cible ?? ""));
  const [th, setTh] = useState<string[]>(s?.themes ?? []);
  const [res, setRes] = useState(s?.ressource ?? d.japonais.find((x) => x.ressource)?.ressource ?? "");
  const [note, setNote] = useState(s?.note ?? "");
  const m = lireEntier(1, 1440)(min.trim());
  return (
    <Fenetre titre={s ? "Modifier" : "Noter du japonais"} fermer={fermer}>
      <form onSubmit={(e) => { e.preventDefault(); if (!m) return; ecrire(enregistrer("japonais", s?.id ?? nouvelId(), { date, minutes: m, themes: th, ressource: res.trim() || null, note: note.trim() || null, rapide: false })); fermer(); }}>
        {s ? <p className="note">{dateLongue(s.date)}</p> : <div className="champ"><span>Quand</span><ChoixJour auj={auj} valeur={date} sur={setDate} /></div>}
        <Champ label="Minutes"><input inputMode="numeric" required value={min} aria-invalid={m === undefined} onChange={(e) => setMin(e.target.value)} />{m === undefined && <small className="erreur">Entre 1 et 1440 minutes.</small>}</Champ>
        <div className="champ"><span>Ce que tu as travaillé</span><div className="choix">{THEMES.map((t) => <button type="button" key={t} aria-pressed={th.includes(t)} onClick={() => setTh(th.includes(t) ? th.filter((x) => x !== t) : [...th, t])}>{t}</button>)}</div></div>
        <Champ label="Ressource"><input value={res} maxLength={100} placeholder="Manuel, appli, chaîne vidéo…" onChange={(e) => setRes(e.target.value)} /></Champ>
        <Champ label="Note"><textarea rows={2} value={note} maxLength={2000} onChange={(e) => setNote(e.target.value)} /></Champ>
        <div className="rang actions"><button className="principal">Enregistrer</button>{s && <button type="button" className="discret" onClick={() => { ecrire(supprimer("japonais", s.id)); fermer(); }}>Supprimer</button>}</div>
      </form>
    </Fenetre>
  );
}

export default function Japonais() {
  const { d, suivis, auj } = useVue();
  const s = suivis.find((x) => x.o.genre === "japonais");
  const [ouvert, setOuvert] = useState<J | "nouveau" | null>(null);
  const [tout, setTout] = useState(false);
  const semaine = d.japonais.filter((x) => x.date >= lundi(auj)).reduce((a, x) => a + (x.minutes ?? 0), 0);
  const l = tout ? d.japonais : d.japonais.slice(0, 10);
  return (
    <div style={couleur(s?.o.couleur ?? 1)}>
      <Tete n="japonais"><div><h1>Japonais</h1><p>{minutesJaponais(d, auj)}{s?.regle.minutes ? ` sur ${s.regle.minutes}` : ""} min aujourd'hui, {semaine} min cette semaine{s ? `, ${pluriel(s.r.actuelle, s.r.unite)} d'affilée` : ""}</p></div><button className="principal" onClick={() => setOuvert("nouveau")}><Icone n="plus" />Noter du japonais</button></Tete>
      {l.length ? <ul className="liste">{l.map((x) => <li key={x.id}><button onClick={() => setOuvert(x)}><strong>{x.minutes ? `${x.minutes} min` : "Fait"}</strong><span>{dateLongue(x.date)}</span><span>{x.themes.join(", ") || "Ajouter des détails"}</span><span>{x.ressource}</span>{x.note && <small>{x.note}</small>}</button></li>)}</ul> : <p className="vide">Note ta première session, même courte.</p>}
      {!tout && d.japonais.length > 10 && <button className="discret" onClick={() => setTout(true)}>Voir les {d.japonais.length} sessions</button>}
      {ouvert && <FicheTravail s={ouvert === "nouveau" ? undefined : ouvert} fermer={() => setOuvert(null)} />}
    </div>
  );
}
