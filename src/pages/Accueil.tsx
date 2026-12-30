import { Tete } from "../ui/Tete";
import { dateCourte, dateLongue, jourSemaine, lundi, numeroSemaine, plus } from "../core/dates";
import { enregistrer, supprimer } from "../core/actions";
import { minutesJaponais, type Suivi } from "../core/modele";
import { SEMAINE1_DEFAUT } from "../core/types";
import { cocher, ecrire, useVue } from "../store/store";
import { couleur, Icone, pluriel } from "../ui/base";
import { Rose } from "../ui/Rose";
import { Etoile } from "../ui/Etoile";
import { Dalles } from "../ui/Dalles";
import { Planche } from "../ui/Planche";
import { useHabillage } from "../themes";
import { son } from "../themes/sons";
import { trancher } from "../themes/effets";
import { lireContenu, motsDe } from "../core/contenu";
import { euros, eurosRonds } from "../core/argent";
import { solde } from "../core/budget";
import { voyageComplet } from "../store/prix";
import { heure } from "../core/dates";
import { creneauxSemaine } from "../core/planning";
import { AjoutRapide } from "./Budget";
import { BoutonRepas } from "../ui/FichesRepas";
import { QUESTIONS } from "./Bienvenue";

function detail(s: Suivi, d: ReturnType<typeof useVue>["d"], auj: string) {
  const w = s.r.semaine;
  const fait = (s.faits.get(auj) ?? 0) > 0;
  if (s.o.genre === "video") {
    const m = motsDe(d.reglages);
    if (w.atteint) return m.fait;
    const p = d.reglages.jourPublication ?? 6;
    const n = p - jourSemaine(auj);
    return n === 0 ? m.auj : n > 0 ? m.prevu(p) : m.tard;
  }
  if (s.r.unite === "semaine") return w.atteint ? `Semaine réussie, ${w.fait} sur ${w.cible}` : `${w.fait} sur ${w.cible} cette semaine`;
  if (s.o.genre === "japonais" && s.regle.minutes) return `${minutesJaponais(d, auj)} sur ${s.regle.minutes} min`;
  if (!fait && s.regle.repos.includes(jourSemaine(auj))) return "Repos prévu aujourd'hui";
  return fait ? "Fait aujourd'hui" : "À faire aujourd'hui";
}

export default function Accueil() {
  const { d, suivis, auj } = useVue();
  const { id: theme, anime } = useHabillage();
  const actifs = suivis.filter((s) => !s.enPause);
  const hier = plus(auj, -1);
  const tenus = actifs.filter((s) => s.r.semaine.atteint).length;
  const filme = d.filmes.some((f) => f.date === auj);
  const oublis = actifs.filter((s) => s.o.creeLe <= hier && !s.faits.get(hier) && (s.r.aRattraper || (s.r.unite === "semaine" && s.o.genre !== "video" && !s.r.semaine.atteint && jourSemaine(auj) > 0)));
  const sem = numeroSemaine(auj, d.reglages.semaine1 ?? SEMAINE1_DEFAUT);
  const japon = solde(d.versements, "japon");
  const but = voyageComplet(d, auj).est.total.moyen;
  const prevus = creneauxSemaine(d, lundi(auj)).filter((c) => c.date === auj && !c.fait);
  const aRegler = d.reglages.aRegler ?? [];
  return (
    <>
      <Tete n="accueil">
        <div><h1><span>{dateLongue(auj).split(" ")[0]}</span> <span>{dateLongue(auj).split(" ").slice(1).join(" ")}</span></h1>
        <p>{sem >= 1 ? `Semaine ${sem}` : `La semaine 1 commence le ${dateCourte(lundi(d.reglages.semaine1 ?? SEMAINE1_DEFAUT))}`}</p></div>
      </Tete>
      <div className="accueil">
        <section aria-label="Aujourd'hui">
          {!actifs.length && <div className="vide"><p>Aucun objectif actif.</p><a className="bouton" href="#objectifs">Choisir un objectif</a></div>}
          <ul className="taches">
            {actifs.map((s) => {
              const fait = (s.faits.get(auj) ?? 0) > 0;
              const videoFinie = s.o.genre === "video" && s.r.semaine.atteint;
              return (
                <li key={s.o.id} style={couleur(s.o.couleur)}>
                  <button className="tache" aria-pressed={fait || videoFinie} onClick={(e) => { if (videoFinie && !fait) { location.hash = "video"; return; } son(fait ? "decoche" : "coche", actifs.filter((x) => (x.faits.get(auj) ?? 0) > 0).length); if (anime && !fait) trancher(e.currentTarget.parentElement!); cocher(s, auj); }}>
                    <span className="coche"><Icone n="check" t={22} /></span>
                    <span className="tache-t"><strong>{s.o.nom}</strong><small>{detail(s, d, auj)}</small></span>
                  </button>
                  <a className="streak" href={"#objectifs/" + s.o.id} aria-label={`Streak ${s.o.nom} : ${pluriel(s.r.actuelle, s.r.unite)}`}><b key={s.r.actuelle}>{s.r.actuelle}</b><small>{s.r.unite}{s.r.actuelle > 1 ? "s" : ""}</small></a>
                </li>
              );
            })}
          </ul>
          {lireContenu(d.reglages) === "video" && <button className="filme" aria-pressed={filme} onClick={() => ecrire(filme ? supprimer("filme", auj) : enregistrer("filme", auj, { date: auj }))}><span className="case"><Icone n="check" t={14} /></span>J'ai filmé quelque chose aujourd'hui</button>}
          {prevus.length > 0 && <p className="prevus">Prévu aujourd'hui : {prevus.map((c, i) => <span key={c.id}>{i > 0 && ", "}<a href="#semaine">{c.titre.toLowerCase()} à {heure(c.debut)}</a></span>)}</p>}
          {oublis.length > 0 && (
            <div className="hier"><p>Fait hier, mais pas coché ?</p><div className="rang">{oublis.map((s) => <button className="bouton" key={s.o.id} onClick={() => cocher(s, hier)}>{s.o.nom}, hier</button>)}</div></div>
          )}
          <div className="cagnotte"><a href="#voyage"><span><strong>Cagnotte Japon</strong><span><b>{euros(japon)}</b>{but > 0 && <small> sur {eurosRonds(but)}</small>}</span></span>{but > 0 && <progress max={but} value={Math.max(0, japon)} aria-label="Cagnotte Japon" style={{ "--c": "var(--serie-7)" } as React.CSSProperties} />}</a><div className="rang"><AjoutRapide /><BoutonRepas /></div></div>
        </section>
        <section className="bloc-rose" aria-label="Avancée de la semaine">
          {theme === "bleue" ? <Dalles suivis={actifs} auj={auj} centre={`${tenus}/${actifs.length}`} /> : theme === "encre" ? <Planche suivis={actifs} auj={auj} centre={`${tenus}/${actifs.length}`} /> : anime ? <Etoile suivis={actifs} auj={auj} centre={`${tenus}/${actifs.length}`} /> : <Rose suivis={actifs} auj={auj} centre={`${tenus}/${actifs.length}`} sous={tenus === actifs.length && tenus ? "semaine réussie" : tenus > 1 ? "objectifs tenus" : "objectif tenu"} />}
          {theme === "bleue" || theme === "encre" ? null : anime ? <p className="legende">{actifs.length > 0 && <>Du centre vers le bord : {actifs.slice(0, 5).map((s) => s.o.nom.toLowerCase()).join(", ")}</>}</p> : <ul className="legende">{actifs.slice(0, 5).map((s) => <li key={s.o.id} style={couleur(s.o.couleur)}><i />{s.o.nom}</li>)}</ul>}
        </section>
      </div>
      {aRegler.length > 0 && (
        <aside className="a-regler">
          <p><strong>À préciser quand tu sauras</strong> {QUESTIONS.filter((q) => aRegler.includes(q.cle)).map((q) => q.court).join(", ")}.</p>
          <a className="bouton" href="#reglages">Répondre</a>
        </aside>
      )}
    </>
  );
}
