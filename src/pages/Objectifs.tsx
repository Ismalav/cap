import { motsDe } from "../core/contenu";
import { Tete } from "../ui/Tete";
import { useState } from "react";
import { changerFrequence, creerObjectif, enregistrer, type Frequence, mettreEnPause, remettreObjectif, reprendre, supprimerObjectif } from "../core/actions";
import { dateCourte, JOURS } from "../core/dates";
import type { Suivi } from "../core/modele";
import { PALIERS } from "../core/streaks";
import { avis, ecrire, nouvelId, useVue } from "../store/store";
import { Champ, Choix, couleur, Fenetre, Icone, pluriel } from "../ui/base";
import { Calendrier } from "../ui/Calendrier";

const frequenceTexte = (s: Suivi) => {
  const r = s.regle;
  if (r.type === "semaine") return r.fois === 1 ? "Une fois par semaine" : `${r.fois} fois par semaine`;
  return (r.minutes ? `${r.minutes} min, ` : "") + (r.repos.length ? `tous les jours sauf ${r.repos.map((i) => JOURS[i]).join(" et ")}` : "tous les jours");
};

function Edition({ s, fermer }: { s?: Suivi; fermer: () => void }) {
  const { d, auj } = useVue();
  const [nom, setNom] = useState(s?.o.nom ?? "");
  const [f, setF] = useState<Frequence>(s ? { type: s.regle.type, fois: s.regle.type === "semaine" ? s.regle.fois : 3, repos: s.regle.repos, minutes: s.regle.minutes } : { type: "jour", fois: 3, repos: [], minutes: null });
  const [c, setC] = useState(s?.o.couleur ?? (d.objectifs.length % 8) + 1);
  const mode = f.type === "jour" ? "jour" : f.fois === 1 ? "une" : "x";
  const changeUnite = s && s.regle.type !== f.type && s.r.actuelle > 0;
  const valider = () => {
    if (!nom.trim()) return;
    if (s) {
      const r = s.regle;
      const meme = r.type === f.type && r.minutes === f.minutes && (f.type === "jour" ? r.repos.join() === f.repos.join() : r.fois === f.fois);
      ecrire([enregistrer("objectif", s.o.id, { nom: nom.trim(), couleur: c }), ...(meme ? [] : [changerFrequence(s.o.id, f, auj)])]);
    } else ecrire(creerObjectif("o" + nouvelId(), { nom: nom.trim(), genre: "autre", couleur: c, ordre: Math.max(0, ...d.objectifs.map((o) => o.ordre)) + 1 }, f, auj));
    fermer();
  };
  return (
    <Fenetre titre={s ? "Modifier l'objectif" : "Nouvel objectif"} fermer={fermer}>
      <form onSubmit={(e) => { e.preventDefault(); valider(); }}>
        <Champ label="Nom"><input value={nom} autoFocus required maxLength={60} placeholder="Lire, dessiner, courir…" onChange={(e) => setNom(e.target.value)} /></Champ>
        {s?.o.genre === "video" ? <p className="note">{motsDe(d.reglages).note}</p> : <>
          <div className="champ"><span>Fréquence</span>
            <Choix label="Fréquence" valeur={mode} options={[["jour", "Tous les jours"], ["x", "Plusieurs fois par semaine"], ["une", "Une fois par semaine"]]} sur={(m) => setF({ ...f, type: m === "jour" ? "jour" : "semaine", fois: m === "une" ? 1 : m === "x" ? Math.max(2, f.fois) : f.fois })} /></div>
          {mode === "x" && <div className="champ"><span>Combien de fois</span><Choix label="Combien de fois" valeur={f.fois} options={[2, 3, 4, 5, 6, 7].map((n) => [n, String(n)])} sur={(fois) => setF({ ...f, fois })} /></div>}
          {mode === "jour" && <div className="champ"><span>Jours de repos prévus</span><div className="choix">{JOURS.map((j, i) => <button type="button" key={j} aria-pressed={f.repos.includes(i)} disabled={!f.repos.includes(i) && f.repos.length >= 6} onClick={() => setF({ ...f, repos: f.repos.includes(i) ? f.repos.filter((x) => x !== i) : [...f.repos, i].sort() })}>{j}</button>)}</div><small>Un jour de repos ne casse jamais la streak.</small></div>}
          {s?.o.genre === "japonais" && <div className="champ"><span>Minutes pour valider un jour</span><Choix label="Minutes" valeur={f.minutes ?? 0} options={[...new Set([5, 10, 15, 20, 30, 45, f.minutes ?? 15])].sort((a, b) => a - b).map((n) => [n, `${n} min`])} sur={(minutes) => setF({ ...f, minutes })} /></div>}
        </>}
        <div className="champ"><span>Couleur</span><div className="pastilles">{[1, 2, 3, 4, 5, 6, 7, 8].map((n) => <button type="button" key={n} style={couleur(n)} aria-pressed={c === n} aria-label={"Couleur " + n} onClick={() => setC(n)} />)}</div></div>
        {changeUnite && <p className="note">Passer de {s.regle.type === "jour" ? "jours à semaines" : "semaines à jours"} fait repartir la streak à zéro. Ton record est gardé.</p>}
        <div className="rang actions"><button className="principal">{s ? "Enregistrer" : "Ajouter"}</button><button type="button" className="bouton" onClick={fermer}>Annuler</button></div>
      </form>
    </Fenetre>
  );
}

export default function Objectifs() {
  const { d, suivis, auj } = useVue();
  const [edite, setEdite] = useState<Suivi | "nouveau" | null>(null);
  const [aSupprimer, setASupprimer] = useState<Suivi | null>(null);
  const id = location.hash.split("/")[1];
  const s = suivis.find((x) => x.o.id === id) ?? suivis[0];
  const ranges = d.objectifs.filter((o) => o.archive);
  return (
    <>
      <Tete n="objectifs" valeur={s?.r.semaine.atteint ? 1 : 0}><h1>Objectifs</h1><button className="bouton" onClick={() => setEdite("nouveau")}><Icone n="plus" />Ajouter un objectif</button></Tete>
      <div className="onglets">{suivis.map((x) => <a key={x.o.id} href={"#objectifs/" + x.o.id} style={couleur(x.o.couleur)} aria-current={x === s ? "true" : undefined}><i />{x.o.nom}<b>{x.r.actuelle}</b></a>)}</div>
      {s && (
        <div className="objectif" style={couleur(s.o.couleur)}>
          <section>
            <div className="grand"><b>{s.r.actuelle}</b><span>{s.r.unite}{s.r.actuelle > 1 ? "s" : ""} d'affilée{s.enPause && <em>En pause, la streak attend</em>}</span></div>
            <dl>
              <dt>Fréquence</dt><dd>{frequenceTexte(s)}</dd>
              <dt>Record</dt><dd>{[s.r.record.jour && pluriel(s.r.record.jour, "jour"), s.r.record.semaine && pluriel(s.r.record.semaine, "semaine")].filter(Boolean).join(", ") || "Il commence maintenant"}</dd>
              <dt>Jokers</dt><dd><span className="jokers">{Array.from({ length: s.r.jokersMax }, (_, i) => <i key={i} className={i < s.r.jokers ? "plein" : ""}><Icone n="joker" t={20} /></i>)}</span><small>{s.r.jokers >= s.r.jokersMax ? "Réserve pleine." : `Prochain joker : ${s.r.progresJoker} semaine${s.r.progresJoker > 1 ? "s" : ""} réussie${s.r.progresJoker > 1 ? "s" : ""} sur ${s.r.progresJokerSur}.`} Un joker s'utilise tout seul quand tu manques {s.r.unite === "jour" ? "un jour" : "une semaine"}.</small></dd>
              <dt>Paliers</dt><dd className="paliers">{PALIERS[s.r.unite].map((p) => <span key={p} className={s.r.record[s.r.unite] >= p ? "atteint" : ""}>{s.r.record[s.r.unite] >= p && <Icone n="check" t={14} />}{p}<small>{s.r.unite}s</small></span>)}</dd>
            </dl>
            <div className="rang actions">
              <button className="bouton" onClick={() => setEdite(s)}>Modifier</button>
              {s.enPause ? <button className="bouton" onClick={() => ecrire(reprendre(d, s.o.id, auj))}>Reprendre</button> : <button className="bouton" onClick={() => ecrire(mettreEnPause(s.o.id, auj))}>Mettre en pause</button>}
              <button className="discret" onClick={() => setASupprimer(s)}>Supprimer</button>
            </div>
          </section>
          <Calendrier key={s.o.id} s={s} auj={auj} />
        </div>
      )}
      {ranges.length > 0 && <section className="ranges"><h2>Objectifs supprimés</h2><ul>{ranges.map((o) => <li key={o.id}>{o.nom}<small>depuis le {dateCourte(d.pauses.filter((p) => p.obj === o.id && !p.au).map((p) => p.du).pop() ?? o.creeLe)}</small><button className="bouton" onClick={() => ecrire(remettreObjectif(d, o.id, auj))}>Remettre</button></li>)}</ul></section>}
      {edite && <Edition s={edite === "nouveau" ? undefined : edite} fermer={() => setEdite(null)} />}
      {aSupprimer && <Fenetre titre={`Supprimer ${aSupprimer.o.nom} ?`} fermer={() => setASupprimer(null)}><p>L'objectif disparaît de l'accueil. Son historique et son record sont gardés : tu pourras le remettre depuis cette page.</p><div className="rang actions"><button className="principal" onClick={() => { ecrire(supprimerObjectif(d, aSupprimer.o.id, auj)); setASupprimer(null); location.hash = "objectifs"; avis("Objectif supprimé."); }}>Supprimer</button><button className="bouton" onClick={() => setASupprimer(null)}>Annuler</button></div></Fenetre>}
    </>
  );
}
