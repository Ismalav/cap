// La semaine en étoile : une branche par jour, un losange par objectif (du centre vers le bord).
import { dateLongue, type Jour, JOURS_1, lundi, plus } from "../core/dates";
import type { Suivi } from "../core/modele";

export const MOT: Record<string, string> = { fait: "fait", repos: "repos prévu", pause: "en pause", joker: "protégé par un joker", manque: "pas fait", ouvert: "à faire", rattrapable: "à rattraper", libre: "" };
export function Etoile({ suivis, auj, centre }: { suivis: Suivi[]; auj: Jour; centre: string }) {
  const l = suivis.slice(0, 5), d0 = lundi(auj), n = Math.max(1, l.length);
  // Les losanges s'allongent et s'affinent vers la pointe.
  const poids = l.map((_, k) => 1 + k * 0.28), somme = poids.reduce((a, b) => a + b, 0) || 1;
  let r = 43;
  const rang = l.map((_, k) => { const h = (102 * poids[k]) / somme / 2, y = r + h; r += 2 * h; return { y, h: Math.min(h - 0.8, 24), w: 13 - (7 * k) / Math.max(1, n - 1) }; });
  return (
    <svg className="etoile" viewBox="-175 -172 350 344" role="img" aria-label={`Semaine : ${l.map((s) => `${s.o.nom} ${s.r.semaine.fait} sur ${s.r.semaine.cible}`).join(", ")}`}>
      {JOURS_1.map((t, i) => {
        const j = plus(d0, i), a = (i * 360) / 7, x = (a * Math.PI) / 180, ici = j === auj ? " auj" : "";
        return <g key={i}>
          <g transform={`rotate(${a})`}>{l.map((s, k) => {
            const e = (s.faits.get(j) ?? 0) > 0 && j <= auj ? "fait" : s.r.jours.get(j) ?? "libre", { y, h, w } = rang[k];
            return <path key={s.o.id + e} className={`eclat-j ${e}${ici}`} style={{ "--k": i * 3 + k } as React.CSSProperties} d={`M0 ${-y - h}L${w} ${-y}L0 ${-y + h}L${-w} ${-y}Z`}><title>{`${s.o.nom}, ${dateLongue(j).toLowerCase()}${MOT[e] ? " : " + MOT[e] : ""}`}</title></path>;
          })}</g>
          <text className={ici} x={Math.sin(x) * 161} y={-Math.cos(x) * 161}>{t}</text>
        </g>;
      })}
      <text className="centre" y="4">{centre}</text>
    </svg>
  );
}
