// La semaine en planche : une gravure découpée en cases, un jour par colonne et un objectif par ligne. Chaque case faite montre son morceau.
import { dateLongue, type Jour, JOURS_1, lundi, plus } from "../core/dates";
import type { Suivi } from "../core/modele";
import { MOT } from "./Etoile";

export function Planche({ suivis, auj, centre }: { suivis: Suivi[]; auj: Jour; centre: string }) {
  const d0 = lundi(auj), n = Math.max(1, suivis.length);
  return (
    <div className="planche" style={{ "--n": n } as React.CSSProperties}>
      <p className="planche-n"><b>{centre}</b><span>objectifs tenus. Coche tes tâches pour dévoiler l'image de la semaine.</span></p>
      <div className="planche-g">
        {JOURS_1.map((t, i) => <span key={i} className={plus(d0, i) === auj ? "auj" : ""} aria-hidden="true">{t}</span>)}
        {suivis.map((s, k) => JOURS_1.map((_, i) => {
          const j = plus(d0, i), e = (s.faits.get(j) ?? 0) > 0 && j <= auj ? "fait" : s.r.jours.get(j) ?? "libre";
          return <i key={s.o.id + i + e} className={`case-j ${e}${j === auj ? " auj" : ""}`} style={{ "--x": i, "--y": k } as React.CSSProperties} title={`${s.o.nom}, ${dateLongue(j).toLowerCase()}${MOT[e] ? " : " + MOT[e] : ""}`} />;
        }))}
      </div>
      <ul>{suivis.map((s) => <li key={s.o.id}><span>{s.o.nom}</span><b>{s.r.semaine.fait}/{s.r.semaine.cible}</b></li>)}</ul>
    </div>
  );
}
