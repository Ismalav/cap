import { Tete } from "../ui/Tete";
import { useState } from "react";
import { enregistrer, supprimer } from "../core/actions";
import { dateLongue, lundi } from "../core/dates";
import { compter, ETAPES, HIRAGANA, KATAKANA } from "../core/kana";
import { minutesJaponais } from "../core/modele";
import type { Japonais as J } from "../core/types";
import { ecrire, nouvelId, useVue } from "../store/store";
import { Champ, ChoixJour, couleur, Fenetre, Icone, lireEntier, pluriel, Saisie } from "../ui/base";

const THEMES = ["Hiragana", "Katakana", "Vocabulaire", "Kanji", "Grammaire", "Écoute"];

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
  const [etape, setEtape] = useState(() => ETAPES.find((e) => compter(e.id, d.etapes.get(e.id)) < e.but)?.id ?? "n5");
  const [tout, setTout] = useState(false);
  const semaine = d.japonais.filter((x) => x.date >= lundi(auj)).reduce((a, x) => a + (x.minutes ?? 0), 0);
  const e = ETAPES.find((x) => x.id === etape)!;
  const f = d.etapes.get(etape);
  const n = compter(etape, f);
  const kana = etape === "hiragana" ? HIRAGANA : etape === "katakana" ? KATAKANA : null;
  const l = tout ? d.japonais : d.japonais.slice(0, 10);
  const poser = (x: number) => ecrire(enregistrer("etape", etape, { n: Math.min(e.but, Math.max(0, x)) }));
  return (
    <div style={couleur(s?.o.couleur ?? 1)}>
      <Tete n="japonais"><div><h1>Japonais</h1><p>{minutesJaponais(d, auj)}{s?.regle.minutes ? ` sur ${s.regle.minutes}` : ""} min aujourd'hui, {semaine} min cette semaine{s ? `, ${pluriel(s.r.actuelle, s.r.unite)} d'affilée` : ""}</p></div><button className="principal" onClick={() => setOuvert("nouveau")}><Icone n="plus" />Noter du japonais</button></Tete>
      <section className="etapes">
        <ol>{ETAPES.map((x) => { const c = compter(x.id, d.etapes.get(x.id)); return <li key={x.id}><button aria-pressed={x.id === etape} onClick={() => setEtape(x.id)}><span className={"point" + (c >= x.but ? " plein" : "")}>{c >= x.but && <Icone n="check" t={14} />}</span><span><strong>{x.nom}</strong><small>{x.unite === "%" ? `${c} %` : `${c} sur ${x.but} ${x.unite}`}</small></span></button></li>; })}</ol>
        <div className="etape-detail">
          {kana ? <>
            <p>Touche un signe quand tu le reconnais sans hésiter.</p>
            <div className="kana">{kana.map((k, i) => k ? <button key={k.k} lang="ja" aria-label={`${k.k}, ${k.r}`} aria-pressed={!!f?.["k_" + k.k]} onClick={() => ecrire(enregistrer("etape", etape, { ["k_" + k.k]: !f?.["k_" + k.k] }))}>{k.k}<small>{k.r}</small></button> : <span key={i} />)}</div>
          </> : <>
            <p>{e.aide}</p>
            <div className="compteur"><button className="rond" aria-label="Moins un" onClick={() => poser(n - 1)}>−</button><Saisie key={etape} aria-label={e.nom} inputMode="numeric" valeur={String(n)} lire={lireEntier(0, e.but)} sur={(v) => poser(v ?? 0)} erreur={`Entre 0 et ${e.but}.`} /><button className="rond" aria-label="Plus un" onClick={() => poser(n + 1)}>+</button><span>sur {e.but} {e.unite}</span></div>
            <progress max={e.but} value={n} aria-label={e.nom} />
          </>}
        </div>
      </section>
      <h2>Ton travail</h2>
      {l.length ? <ul className="liste">{l.map((x) => <li key={x.id}><button onClick={() => setOuvert(x)}><strong>{x.minutes ? `${x.minutes} min` : "Fait"}</strong><span>{dateLongue(x.date)}</span><span>{x.themes.join(", ") || "Ajouter des détails"}</span><span>{x.ressource}</span>{x.note && <small>{x.note}</small>}</button></li>)}</ul> : <p className="vide">Note ta première session, même courte.</p>}
      {!tout && d.japonais.length > 10 && <button className="discret" onClick={() => setTout(true)}>Voir les {d.japonais.length} sessions</button>}
      {ouvert && <FicheTravail s={ouvert === "nouveau" ? undefined : ouvert} fermer={() => setOuvert(null)} />}
    </div>
  );
}
