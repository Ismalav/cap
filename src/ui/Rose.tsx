// La rose de la semaine : un cercle coupé en 7 jours, un anneau par objectif.
// L'aiguille pointe aujourd'hui.
import { dateLongue, type Jour, JOURS_1, jourSemaine, lundi, plus } from "../core/dates";
import type { Suivi } from "../core/modele";
import { couleur } from "./base";

const C = 160;
const pt = (r: number, a: number) => [C + r * Math.sin(a), C - r * Math.cos(a)].map((x) => x.toFixed(2)).join(" ");
const PAS = (2 * Math.PI) / 7;
const MOT: Record<string, string> = { fait: "fait", repos: "repos prévu", pause: "en pause", joker: "protégé par un joker", manque: "pas fait", ouvert: "à faire", rattrapable: "à rattraper", libre: "" };

export function Rose({ suivis, auj, centre, sous }: { suivis: Suivi[]; auj: Jour; centre: string; sous: string }) {
  const l = suivis.slice(0, 5);
  const ep = Math.min(20, 66 / Math.max(l.length, 1) - 5);
  const d0 = lundi(auj);
  const a0 = jourSemaine(auj) * PAS;
  return (
    <svg className="rose" viewBox="0 0 320 320" role="img" aria-label={`Semaine : ${l.map((s) => `${s.o.nom} ${s.r.semaine.fait} sur ${s.r.semaine.cible}`).join(", ")}`}>
      <path className="rose-jour" d={`M${pt(58, a0 + 0.02)} L${pt(139, a0 + 0.02)} A139 139 0 0 1 ${pt(139, a0 + PAS - 0.02)} L${pt(58, a0 + PAS - 0.02)} A58 58 0 0 0 ${pt(58, a0 + 0.02)}Z`} />
      {l.map((s, k) => {
        const r = 128 - k * (ep + 5);
        return JOURS_1.map((_, i) => {
          const j = plus(d0, i);
          const e = (s.faits.get(j) ?? 0) > 0 && j <= auj ? "fait" : s.r.jours.get(j) ?? "libre";
          const m = 0.05 + ep / 2 / r;
          return (
            <path key={s.o.id + i} className={"arc " + e} style={{ ...couleur(s.o.couleur), strokeWidth: e === "fait" ? ep : e === "joker" ? ep : 3 }} d={`M${pt(r, i * PAS + m)} A${r} ${r} 0 0 1 ${pt(r, (i + 1) * PAS - m)}`}>
              <title>{`${s.o.nom}, ${dateLongue(j).toLowerCase()}${MOT[e] ? " : " + MOT[e] : ""}`}</title>
            </path>
          );
        });
      })}
      {JOURS_1.map((t, i) => <text key={i} className={"rose-lettre" + (plus(d0, i) === auj ? " auj" : "")} x={C + 151 * Math.sin((i + 0.5) * PAS)} y={C - 151 * Math.cos((i + 0.5) * PAS)}>{t}</text>)}
      <path className="aiguille" d="M-6 -47 L0 -58 L6 -47Z" transform={`translate(${C} ${C}) rotate(${((a0 + PAS / 2) * 180) / Math.PI})`} />
      <text className="rose-centre" x={C} y={C + 4}>{centre}</text>
      <text className="rose-sous" x={C} y={C + 24}>{sous}</text>
    </svg>
  );
}
