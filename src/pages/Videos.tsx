import { Tete } from "../ui/Tete";
import { useState } from "react";
import { enregistrer, statutVideo, supprimer, validable } from "../core/actions";
import { dateCourte, dateLongue, type Jour, JOURS, JOURS_1, lundi, numeroSemaine, plus } from "../core/dates";
import { lireContenu, motsDe, statutDe } from "../core/contenu";
import { videoSemaine } from "../core/modele";
import { SEMAINE1_DEFAUT } from "../core/types";
import { avis, ecrire, useVue } from "../store/store";
import { Champ, Choix, couleur, Icone, Saisie } from "../ui/base";

function Idees({ valeur, exemple, sur }: { valeur: string; exemple: string; sur: (s: string) => void }) {
  const [t, setT] = useState(valeur);
  return <textarea rows={7} value={t} placeholder={exemple} onChange={(e) => setT(e.target.value)} onBlur={() => t !== valeur && sur(t)} />;
}

export default function Videos() {
  const { d, suivis, auj } = useVue();
  const [l, setL] = useState<Jour>(lundi(auj));
  const s1 = d.reglages.semaine1 ?? SEMAINE1_DEFAUT;
  const v = videoSemaine(d, l);
  const m = motsDe(d.reglages), statut = statutDe(v.statut, d.reglages);
  const nom = (x: Jour) => { const n = numeroSemaine(x, s1); return n >= 1 ? `Semaine ${n}` : "Avant la semaine 1"; };
  const maj = (p: any) => ecrire(enregistrer("video", v.id, { semaine: v.semaine, ...p }));
  const c = suivis.find((s) => s.o.genre === "video")?.o.couleur ?? 3;
  const autres = d.videos.filter((x) => x.semaine !== l && (x.titre || x.statut)).sort((a, b) => (a.semaine < b.semaine ? 1 : -1));
  const lienOk = v.lien && /^https?:\/\//.test(v.lien);
  return (
    <div style={couleur(c)}>
      <Tete n="video"><div><h1>{nom(l)}</h1><p>Du {dateCourte(l)} au {dateCourte(plus(l, 6))}</p></div>
        <div className="rang"><button className="rond" aria-label="Semaine précédente" onClick={() => setL(plus(l, -7))}><Icone n="gauche" /></button>{l !== lundi(auj) && <button className="bouton" onClick={() => setL(lundi(auj))}>Cette semaine</button>}<button className="rond" aria-label="Semaine suivante" onClick={() => setL(plus(l, 7))}><Icone n="droite" /></button></div>
      </Tete>
      <section className="fiche" key={l}>
        <div>
          <Champ label="Titre"><Saisie valeur={v.titre ?? ""} maxLength={150} lire={(s) => s} sur={(titre) => maj({ titre })} placeholder="Trouve-le plus tard si tu veux" /></Champ>
          <Champ label="Idées"><Idees valeur={v.idees ?? ""} exemple={m.idees} sur={(idees) => maj({ idees })} /></Champ>
        </div>
        <div>
          <div className="champ"><span>Statut</span>
            <Choix label="Statut" options={m.statuts} valeur={statut} sur={(s) => { if (s !== statut) ecrire(statutVideo(v, s, auj)); }} />
            {v.statut === "publiee" && v.publieeLe && <div className="rang"><small>{m.faitLe} {dateCourte(v.publieeLe)}</small>{v.publieeLe === auj && <button className="discret" onClick={() => maj({ publieeLe: plus(auj, -1) })}>En fait, c'était hier</button>}</div>}
          </div>
          <Champ label="Lien"><Saisie type="url" valeur={v.lien ?? ""} lire={(s) => (!s ? null : /^https?:\/\/\S+$/.test(s) ? s : /^[\w-]+(\.[\w-]+)+\S*$/.test(s) ? "https://" + s : undefined)} sur={(lien) => maj({ lien })} erreur={"Colle une adresse complète, par exemple " + m.lien} /></Champ>
          {lienOk && <a className="lien" href={v.lien!} target="_blank" rel="noreferrer"><Icone n="lien" t={15} />{m.ouvrir}</a>}
          {lireContenu(d.reglages) === "video" && <div className="champ"><span>J'ai filmé quelque chose</span>
            <div className="jours">{JOURS_1.map((t, i) => { const j = plus(l, i); const on = d.filmes.some((f) => f.date === j); return <button key={j} aria-pressed={on} aria-label={`${JOURS[i]} : ${on ? "filmé" : "pas filmé"}`} disabled={j > auj} onClick={() => (validable(j, auj) ? ecrire(on ? supprimer("filme", j) : enregistrer("filme", j, { date: j })) : avis("On peut cocher aujourd'hui ou hier, pas plus loin."))}><i><Icone n="check" t={16} /></i>{t}</button>; })}</div>
          </div>}
        </div>
      </section>
      {autres.length > 0 && <section><h2>Autres semaines</h2><ul className="liste">{autres.map((x) => <li key={x.id}><button onClick={() => setL(x.semaine)}><strong>{x.titre || "Sans titre"}</strong><span>{nom(x.semaine)}</span><span>{m.statuts.find((s) => s[0] === statutDe(x.statut, d.reglages))![1]}</span><span>{x.publieeLe ? dateLongue(x.publieeLe) : ""}</span></button></li>)}</ul></section>}
    </div>
  );
}
