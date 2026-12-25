// La semaine en dalles penchées : une ligne par objectif, une dalle par jour.
import { dateLongue, type Jour, JOURS_1, lundi, plus } from "../core/dates";
import type { Suivi } from "../core/modele";
import { MOT } from "./Etoile";

export function Dalles({ suivis, auj, centre }: { suivis: Suivi[]; auj: Jour; centre: string }) {
  const d0 = lundi(auj);
  return (
    <div className="dalles">
      <p className="dalles-n"><b>{centre}</b> objectifs tenus cette semaine</p>
      <div className="dalles-j" aria-hidden="true">{JOURS_1.map((t, i) => <span key={i} className={plus(d0, i) === auj ? "auj" : ""}>{t}</span>)}</div>
      {suivis.map((s, k) => (
        <div key={s.o.id} className="dalles-l" role="img" aria-label={`${s.o.nom} : ${s.r.semaine.fait} sur ${s.r.semaine.cible} cette semaine`}>
          <strong>{s.o.nom}<small>{s.r.semaine.fait}/{s.r.semaine.cible}</small></strong>
          {JOURS_1.map((_, i) => {
            const j = plus(d0, i), e = (s.faits.get(j) ?? 0) > 0 && j <= auj ? "fait" : s.r.jours.get(j) ?? "libre";
            return <i key={i + e} className={`dalle ${e}${j === auj ? " auj" : ""}`} style={{ "--k": i + k * 2 } as React.CSSProperties} title={`${s.o.nom}, ${dateLongue(j).toLowerCase()}${MOT[e] ? " : " + MOT[e] : ""}`} />;
          })}
        </div>
      ))}
    </div>
  );
}
