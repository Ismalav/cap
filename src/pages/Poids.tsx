import { useState } from "react";
import { enregistrer, regler, supprimer } from "../core/actions";
import { dateCourte, dateLongue, ecart, estJour } from "../core/dates";
import { tendancePoids } from "../core/modele";
import type { Pesee } from "../core/types";
import { ecrire, useVue } from "../store/store";
import { Champ, Icone, kg, lireEntier, lireKg, Saisie } from "../ui/base";

function Courbe({ p, objectif }: { p: Pesee[]; objectif?: number | null }) {
  const [sel, setSel] = useState<number | null>(null);
  const L = 640, H = 220, g = 44, dr = 70, h = 16, b = 28;
  const t = tendancePoids(p);
  const debutT = Math.max(0, p.length - 12);
  const val = [...p.map((x) => x.g), ...(objectif ? [objectif] : [])];
  const min = Math.floor(Math.min(...val) / 1000 - 0.5), max = Math.ceil(Math.max(...val) / 1000 + 0.5);
  const n = Math.max(1, ecart(p[0].date, p[p.length - 1].date));
  const X = (d: string) => g + (ecart(p[0].date, d) / n) * (L - g - dr);
  const Y = (v: number) => h + ((max * 1000 - v) / ((max - min) * 1000)) * (H - h - b);
  const pas = Math.max(1, Math.ceil((max - min) / 4));
  const lignes = Array.from({ length: Math.floor((max - min) / pas) + 1 }, (_, i) => min + i * pas);
  const s = sel === null ? null : p[sel];
  const viser = (e: React.PointerEvent<SVGSVGElement>) => {
    const r = e.currentTarget.getBoundingClientRect();
    const x = ((e.clientX - r.left) / r.width) * L;
    setSel(p.reduce((m, q, i) => (Math.abs(X(q.date) - x) < Math.abs(X(p[m].date) - x) ? i : m), 0));
  };
  return (
    <figure className="courbe">
      <svg viewBox={`0 0 ${L} ${H}`} role="img" aria-label={`Poids du ${dateCourte(p[0].date)} au ${dateCourte(p[p.length - 1].date)}, détail dans la liste`} onPointerMove={viser} onPointerDown={viser} onPointerLeave={() => setSel(null)}>
        {lignes.map((v) => <g key={v}><line className="grille" x1={g} x2={L - dr} y1={Y(v * 1000)} y2={Y(v * 1000)} /><text x={g - 8} y={Y(v * 1000) + 4} textAnchor="end">{v}</text></g>)}
        <text x={g} y={H - 6}>{dateCourte(p[0].date)}</text><text x={L - dr} y={H - 6} textAnchor="end">{dateCourte(p[p.length - 1].date)}</text>
        {objectif && <><line className="but" x1={g} x2={L - dr} y1={Y(objectif)} y2={Y(objectif)} /><text x={L - dr + 8} y={Y(objectif) + 4}>objectif</text></>}
        {t && <><line className="tendance" x1={X(p[debutT].date)} y1={Y(t.debut)} x2={X(p[p.length - 1].date)} y2={Y(t.fin)} />{(!objectif || Math.abs(Y(objectif) - Y(t.fin)) > 16) && <text x={L - dr + 8} y={Y(t.fin) + 4}>tendance</text>}</>}
        {s && <line className="viseur" x1={X(s.date)} x2={X(s.date)} y1={h} y2={H - b} />}
        {p.map((x, i) => <circle key={x.id} className={i === sel ? "sel" : ""} cx={X(x.date)} cy={Y(x.g)} r={i === sel ? 6 : 4} />)}
      </svg>
      <figcaption>{s ? `${dateLongue(s.date)} : ${kg(s.g)} kg` : "Points : tes pesées en kg. Ligne : la tendance."}</figcaption>
    </figure>
  );
}

export default function Poids() {
  const { d, auj } = useVue();
  const r = d.reglages;
  const [v, setV] = useState("");
  const [date, setDate] = useState(auj);
  const [ko, setKo] = useState(false);
  if (!r.suiviPoids) return <section className="poids"><h2>Poids</h2><p className="note">Facultatif. La streak récompense les séances, jamais les kilos.</p><button className="bouton" onClick={() => ecrire(regler({ suiviPoids: true }))}>Suivre mon poids</button></section>;
  const p = d.pesees;
  const der = p[p.length - 1];
  const dans = der ? 7 - ecart(der.date, auj) : 0;
  const t = tendancePoids(p);
  const recul = t && ecart(p[Math.max(0, p.length - 12)].date, der.date) >= 14;
  const tropVite = (r.rythmeG ?? 0) > 1000;
  const imcBut = r.tailleCm && r.poidsObjectifG ? r.poidsObjectifG / 1000 / (r.tailleCm / 100) ** 2 : null;
  const reel = recul && t.gParSemaine < -1000;
  return (
    <section className="poids">
      <div className="tete-2"><h2>Poids</h2><button className="discret" onClick={() => ecrire(regler({ suiviPoids: false }))}>Masquer le suivi</button></div>
      <div className="poids-g">
        <div>
          {p.length >= 2 ? <Courbe p={p} objectif={r.poidsObjectifG} /> : <p className="vide">La courbe apparaîtra à partir de deux pesées.</p>}
          {t && recul && <p>Tendance : {t.gParSemaine > 0 ? "+" : t.gParSemaine < 0 ? "−" : ""}{kg(Math.abs(t.gParSemaine))} kg par semaine.</p>}
          {reel && <p className="alerte" role="status">Tu perds plus de 1 kg par semaine en ce moment. Parles-en à un médecin, surtout si tu ne l'as pas cherché.</p>}
          {p.length > 0 && <details><summary>Voir les {pesees(p.length)}</summary><ul className="pesees">{[...p].reverse().map((x) => <li key={x.id}>{dateLongue(x.date)}<b>{kg(x.g)} kg</b><button className="rond" aria-label={`Supprimer la pesée du ${dateCourte(x.date)}`} onClick={() => ecrire(supprimer("pesee", x.id))}><Icone n="fermer" t={15} /></button></li>)}</ul></details>}
        </div>
        <div>
          <form onSubmit={(e) => { e.preventDefault(); const g = lireKg(v.trim()); if (!g || !estJour(date) || date > auj) return setKo(true); ecrire(enregistrer("pesee", date, { date, g })); setV(""); setDate(auj); }}>
            <div className="duo"><Champ label="Pesée (kg)"><input inputMode="decimal" value={v} aria-invalid={ko} onChange={(e) => { setV(e.target.value); setKo(false); }} /></Champ><Champ label="Date"><input type="date" max={auj} value={date} onChange={(e) => { setDate(e.target.value); setKo(false); }} /></Champ></div>
            {ko && <small className="erreur" role="alert">Entre un poids en kg, par exemple 72,4, et une date passée.</small>}
            <button className="bouton">Ajouter la pesée</button>
            <p className="note">{dans > 0 ? `Une pesée par semaine suffit : la prochaine dans ${dans} jour${dans > 1 ? "s" : ""}.` : "C'est le bon moment pour ta pesée de la semaine."}</p>
          </form>
          <div className="duo">
            <Champ label="Taille (cm)"><Saisie inputMode="numeric" valeur={r.tailleCm ? String(r.tailleCm) : ""} lire={lireEntier(100, 250)} sur={(tailleCm) => ecrire(regler({ tailleCm }))} erreur="Entre 100 et 250 cm." /></Champ>
            <Champ label="Départ (kg)"><Saisie inputMode="decimal" valeur={r.poidsDepartG ? kg(r.poidsDepartG) : ""} lire={lireKg} sur={(poidsDepartG) => ecrire(regler({ poidsDepartG }))} erreur="Entre 20 et 400 kg." /></Champ>
            <Champ label="Objectif (kg)"><Saisie inputMode="decimal" valeur={r.poidsObjectifG ? kg(r.poidsObjectifG) : ""} lire={lireKg} sur={(poidsObjectifG) => ecrire(regler({ poidsObjectifG }))} erreur="Entre 20 et 400 kg." /></Champ>
            <Champ label="Perte visée (kg par semaine)"><Saisie inputMode="decimal" valeur={r.rythmeG ? kg(r.rythmeG, r.rythmeG % 100 ? 2 : 1) : ""} lire={(s) => { if (!s) return null; const n = Math.round(Number(s.replace(",", ".")) * 1000); return n >= 0 && n <= 10000 ? n : undefined; }} sur={(rythmeG) => ecrire(regler({ rythmeG }))} erreur="Un nombre entre 0 et 10." /></Champ>
          </div>
          {tropVite && <p className="alerte" role="status">Plus de 1 kg par semaine, c'est rapide. Parles-en à un médecin avant de viser ce rythme.</p>}
          {imcBut !== null && imcBut < 18.5 && <p className="alerte" role="status">Cet objectif est bas pour ta taille. Demande l'avis d'un médecin.</p>}
        </div>
      </div>
    </section>
  );
}
const pesees = (n: number) => (n > 1 ? `${n} pesées` : "détails");
