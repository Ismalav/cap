import { motsDe } from "../core/contenu";
import { Tete } from "../ui/Tete";
import { useEffect, useRef, useState } from "react";
import { type Ecrit } from "../core/actions";
import { dateCourte, dateLongue, jourMois, deHHMM, heure, JOURS, jourSemaine, lundi, minutesParis, numeroSemaine, plus, versHHMM } from "../core/dates";
import * as P from "../core/planning";
import { SEMAINE1_DEFAUT } from "../core/types";
import { demanderNotifs } from "../store/rappels";
import { avis, ecrire, nouvelId, useVue } from "../store/store";
import { Choix, Champ, couleur, Fenetre, Icone, lireEntier } from "../ui/base";

const etroit = matchMedia("(max-width: 860px)");
/** Place côte à côte les créneaux qui se chevauchent. */
function colonnes(l: P.Case[]) {
  const pos = new Map<string, { i: number; n: number }>();
  let groupe: P.Case[] = [], fin = 0;
  const poser = () => {
    const fins: number[] = [];
    const idx = groupe.map((c) => { let i = fins.findIndex((f) => f <= c.debut); if (i < 0) i = fins.length; fins[i] = c.debut + c.duree; return i; });
    groupe.forEach((c, k) => pos.set(c.id, { i: idx[k], n: fins.length }));
  };
  for (const c of [...l].sort((a, b) => a.debut - b.debut)) {
    if (c.debut >= fin) { poser(); groupe = []; fin = 0; }
    groupe.push(c);
    fin = Math.max(fin, c.debut + c.duree);
  }
  poser();
  return pos;
}

function Fiche({ c, type, l, fermer }: { c: P.Base & Partial<P.Case>; type: boolean; l: string; fermer: () => void }) {
  const { d, suivis, auj } = useVue();
  const [obj, setObj] = useState<string>(c.obj ?? "autre");
  const [titre, setTitre] = useState(c.obj ? "" : c.titre);
  const [date, setDate] = useState(c.date);
  const [h, setH] = useState(versHHMM(c.debut));
  const [duree, setDuree] = useState(String(c.duree));
  const [partout, setPartout] = useState(false);
  const [demande, setDemande] = useState(false);
  const existe = c.id ? (c as P.Case) : null;
  const o = d.objectifs.find((x) => x.id === c.obj);
  const passable = !type && existe && (c.date === auj || c.date === plus(auj, -1));
  const min = deHHMM(h), du = lireEntier(P.PAS, P.FIN_JOUR - P.DEBUT_JOUR)(duree);
  const ok = min !== null && min >= P.DEBUT_JOUR && du != null && min + du <= P.FIN_JOUR && (obj !== "autre" || titre.trim());
  const faire = (e: Ecrit | Ecrit[]) => { ecrire(e); demanderNotifs(); fermer(); };
  const enregistrer = () => {
    if (!ok) return;
    const base: P.Base = { date, debut: min!, duree: du!, obj: obj === "autre" ? null : obj, titre: obj === "autre" ? titre.trim() : d.objectifs.find((x) => x.id === obj)!.nom };
    const t = { ...base, jour: jourSemaine(date) };
    if (type) return faire(P.poserType(existe?.racine ?? nouvelId(), l, t, auj));
    if (!existe) return faire(partout ? P.poserType(nouvelId(), l, t, auj) : P.creerCreneau(nouvelId(), base));
    if (!partout) return faire(P.modifierCreneau(existe, base));
    if (existe.racine) return faire([P.poserType(existe.racine, l, t, auj), P.modifierCreneau(existe, base)]);
    faire([P.poserType(nouvelId(), l, t, auj), P.retirerCreneau(existe)]);
  };
  const valider = (publiee?: boolean) => {
    if (o?.genre === "video" && publiee === undefined && !suivis.find((s) => s.o.id === o.id)?.r.semaine.atteint) return setDemande(true);
    const e = P.valider(d, existe!, auj, publiee);
    if (e) faire(e);
  };
  const annuler = () => {
    const e = P.devalider(d, existe!, auj);
    if (e === "details") { location.hash = o!.genre === "autre" ? "objectifs" : o!.genre; avis("Cette validation vient d'une fiche notée à part : modifie-la ici."); } else if (e) ecrire(e);
    fermer();
  };
  const mots = motsDe(d.reglages);
  if (demande) return <Fenetre titre={mots.question} fermer={fermer}><p>Le créneau est fait dans les deux cas. {mots.aide}</p><div className="rang actions"><button className="principal" onClick={() => valider(true)}>{mots.oui}</button><button className="bouton" onClick={() => valider(false)}>Pas encore</button></div></Fenetre>;
  if (existe?.fait) return (
    <Fenetre titre={c.titre} fermer={fermer}><p>{dateLongue(c.date)}, {heure(c.debut)} à {heure((c.debut + c.duree) % 1440)}. C'est fait.</p>
      {passable && <div className="rang actions"><button className="bouton" onClick={annuler}>Marquer comme pas fait</button></div>}</Fenetre>
  );
  const jours = [0, 1, 2, 3, 4, 5, 6].map((i) => plus(l, i)).filter((j) => type || j >= auj || j === c.date);
  return (
    <Fenetre titre={existe ? "Modifier le créneau" : "Nouveau créneau"} fermer={fermer}>
      {passable && <button className="principal valider" onClick={() => valider()}><Icone n="check" />C'est fait</button>}
      <form onSubmit={(e) => { e.preventDefault(); enregistrer(); }}>
        <div className="champ"><span>Pour quoi</span><Choix label="Objectif" valeur={obj} options={[...suivis.map((s) => [s.o.id, s.o.nom] as [string, string]), ["autre", "Autre chose"]]} sur={setObj} />{obj === "autre" && <input aria-label="Nom du créneau" placeholder="Nom du créneau" maxLength={60} value={titre} onChange={(e) => setTitre(e.target.value)} />}</div>
        <div className="champ"><span>Jour</span><Choix label="Jour" valeur={date} options={jours.map((j) => [j, type ? JOURS[jourSemaine(j)] : `${JOURS[jourSemaine(j)].slice(0, 3)}. ${Number(j.slice(8))}`])} sur={setDate} /></div>
        <div className="duo"><Champ label="Début"><input type="time" value={h} onChange={(e) => setH(e.target.value)} /></Champ><Champ label="Durée en minutes"><input inputMode="numeric" value={duree} onChange={(e) => setDuree(e.target.value)} /></Champ></div>
        {!ok && <p className="erreur">{obj === "autre" && !titre.trim() ? "Donne un nom au créneau." : "Le créneau doit durer au moins 15 minutes et tenir entre 6 h et minuit."}</p>}
        {!type && <div className="champ"><span>S'applique à</span><Choix label="Portée" valeur={partout ? 1 : 0} options={[[0, "Cette semaine"], [1, "Toutes les semaines à partir de celle-ci"]]} sur={(v) => setPartout(!!v)} /></div>}
        <div className="rang actions"><button className="principal" disabled={!ok}>Enregistrer</button>
          {existe && !type && <button type="button" className="discret" onClick={() => faire(P.retirerCreneau(existe))}>Retirer{existe.racine ? " cette semaine" : ""}</button>}
          {existe?.racine && <button type="button" className="discret" onClick={() => faire([P.arreterType({ racine: existe.racine!, jour: jourSemaine(c.date), debut: c.debut, duree: c.duree, obj: c.obj, titre: c.titre }, l), ...(type || !existe.modifie ? [] : [P.retirerCreneau(existe)])])}>Retirer de toutes les semaines</button>}
        </div>
      </form>
    </Fenetre>
  );
}

export default function Semaine() {
  const { d, suivis, auj } = useVue();
  const [l, setL] = useState(lundi(auj));
  const [type, setType] = useState(false);
  const [jour, setJour] = useState(auj);
  const [petit, setPetit] = useState(etroit.matches);
  const [fiche, setFiche] = useState<(P.Base & Partial<P.Case>) | null>(null);
  const [tire, setTire] = useState<{ id: string; date: string; debut: number; duree: number } | null>(null);
  const grille = useRef<HTMLDivElement>(null);
  const [now, setNow] = useState(minutesParis(Date.now()));
  useEffect(() => { const f = () => setPetit(etroit.matches); etroit.addEventListener("change", f); const t = setInterval(() => setNow(minutesParis(Date.now())), 60000); return () => { etroit.removeEventListener("change", f); clearInterval(t); }; }, []);
  const l0 = lundi(auj), sem = type ? l0 : l;
  const passee = sem < l0;
  const cases = type ? P.semaineType(d, l0).map((m): P.Case => ({ id: m.racine, racine: m.racine, date: plus(l0, m.jour), debut: m.debut, duree: m.duree, obj: m.obj, titre: m.titre, fait: false, modifie: false })) : P.creneauxSemaine(d, l);
  const rates = type || l !== l0 ? [] : P.aReplacer(cases, suivis, auj, now);
  const jours = [0, 1, 2, 3, 4, 5, 6].map((i) => plus(sem, i));
  const jourVu = jours.includes(jour) ? jour : jours[0];
  const vus = petit ? [jourVu] : jours;
  const H = petit ? 52 : 46;
  // La grille commence à 8 h, ou plus tôt si un créneau l'exige
  const h0 = Math.min(8, ...cases.map((c) => Math.floor(c.debut / 60)), ...(tire ? [Math.floor(tire.debut / 60)] : []));
  const haut = (m: number) => ((m - h0 * 60) / 60) * H;
  const n = numeroSemaine(sem, d.reglages.semaine1 ?? SEMAINE1_DEFAUT);
  // Ouvre la grille sur une heure utile
  useEffect(() => { grille.current?.closest("main")?.scrollTo(0, 0); }, []);

  const saisir = (e: React.PointerEvent, c: P.Case, bas: boolean) => {
    if (e.button !== 0 || e.pointerType !== "mouse" || petit || passee || c.fait) return;
    e.stopPropagation();
    const y0 = e.clientY, x0 = e.clientX, cols = [...grille.current!.querySelectorAll<HTMLElement>(".agenda-c")];
    let pos: typeof tire = null;
    const bouge = (ev: PointerEvent) => {
      if (!pos && Math.hypot(ev.clientX - x0, ev.clientY - y0) < 5) return;
      const dm = ((ev.clientY - y0) / H) * 60;
      const i = cols.findIndex((x) => { const r = x.getBoundingClientRect(); return ev.clientX >= r.left && ev.clientX < r.right; });
      const date = bas || i < 0 || (!type && jours[i] < auj) ? pos?.date ?? c.date : jours[i];
      pos = { id: c.id, date, ...(bas ? { debut: c.debut, duree: P.cadrer(c.debut, Math.min(c.duree + dm, P.FIN_JOUR - c.debut)).duree } : P.cadrer(c.debut + dm, c.duree)) };
      setTire(pos);
    };
    const fin = () => {
      removeEventListener("pointermove", bouge); removeEventListener("pointerup", fin); removeEventListener("keydown", echap);
      setTire(null);
      if (!pos) return;
      // Le relâchement produit aussi un clic : on l'ignore.
      addEventListener("click", (ev) => { ev.stopPropagation(); ev.preventDefault(); }, { capture: true, once: true });
      const b = { ...c, ...pos };
      ecrire(type ? P.poserType(c.racine!, l0, { ...b, jour: jourSemaine(b.date) }, auj) : P.modifierCreneau(c, { date: b.date, debut: b.debut, duree: b.duree }));
    };
    const echap = (ev: KeyboardEvent) => { if (ev.key === "Escape") { pos = null; fin(); } };
    addEventListener("pointermove", bouge); addEventListener("pointerup", fin); addEventListener("keydown", echap);
  };
  const nouveau = (date: string, debut: number) => setFiche({ date, ...P.cadrer(debut, 60), obj: suivis[0]?.o.id ?? null, titre: "" });
  return (
    <>
      <Tete n="semaine">
        <div><h1>{type ? "Semaine type" : n >= 1 ? `Semaine ${n}` : `Semaine du ${dateCourte(sem)}`}</h1><p>{type ? "Elle se répète chaque semaine. Un changement vaut à partir de cette semaine." : n >= 1 ? `Du ${dateCourte(sem)} au ${dateCourte(plus(sem, 6))}` : `Jusqu'au ${jourMois(plus(sem, 6))}`}</p></div>
        {!passee && <button className="principal" onClick={() => nouveau(type ? jourVu : jours.includes(auj) && !petit ? auj : jourVu < auj ? auj : jourVu, 18 * 60)}><Icone n="plus" />Ajouter un créneau</button>}
      </Tete>
      <div className="interrupteur">
        <Choix label="Vue" valeur={type ? 1 : 0} options={[[0, "Semaine"], [1, "Semaine type"]]} sur={(v) => setType(!!v)} />
        {!type && <div className="sem-nav"><button className="rond" aria-label="Semaine précédente" onClick={() => setL(plus(l, -7))}><Icone n="gauche" /></button><button className="rond" aria-label="Semaine suivante" onClick={() => setL(plus(l, 7))}><Icone n="droite" /></button>{l !== l0 && <button className="discret" onClick={() => { setL(l0); setJour(auj); }}>Cette semaine</button>}</div>}
      </div>
      {!cases.length && !passee && !P.semaineType(d, l0).length && (
        <div className="replacer"><h2>Ta semaine est vide</h2><p className="note">Pars d'une proposition faite avec tes objectifs, puis déplace ce qui ne va pas.</p><div className="rang actions"><button className="principal" onClick={() => { ecrire(P.proposer(d, suivis, l0, nouvelId, auj, now)); demanderNotifs(); }}>Proposer une semaine type</button></div></div>
      )}
      {rates.length > 0 && <section className="replacer" aria-label="À replacer"><h2>À replacer cette semaine</h2><ul>{rates.map((c) => {
        const suite = [0, 1, 2, 3, 4, 5, 6].map((i) => plus(l0, i)).filter((j) => j > auj || (j === auj && c.debut > now));
        return <li key={c.id}><button className="discret" onClick={() => setFiche(c)}>{c.titre}, {JOURS[jourSemaine(c.date)]} à {heure(c.debut)}</button>{suite.length > 0 && <Choix label={`Nouveau jour pour ${c.titre}`} valeur={null as string | null} options={suite.map((j) => [j, j === auj ? "aujourd'hui" : JOURS[jourSemaine(j)]])} sur={(date) => ecrire(P.modifierCreneau(c, { date }))} />}</li>;
      })}</ul></section>}
      {petit && <div className="jours-tel" role="group" aria-label="Jour">{jours.map((j) => <button key={j} aria-pressed={j === jourVu} onClick={() => setJour(j)}>{JOURS[jourSemaine(j)].slice(0, 3)}{!type && <b>{Number(j.slice(8))}</b>}<i className={cases.some((c) => c.date === j) ? "" : "non"} /></button>)}</div>}
      <div className="agenda" ref={grille} style={{ "--n": vus.length, "--nh": 24 - h0 } as React.CSSProperties}>
        {!petit && <><span />{jours.map((j) => <div key={j} className={"agenda-j" + (!type && j === auj ? " auj" : "")}>{JOURS[jourSemaine(j)].slice(0, 3)}.{!type && <b>{Number(j.slice(8))}</b>}</div>)}</>}
        <div className="agenda-h" aria-hidden="true">{Array.from({ length: 24 - h0 }, (_, i) => <span key={i} style={{ top: i * H }}>{i + h0} h</span>)}</div>
        {vus.map((j) => {
          const du = cases.map((c) => (tire?.id === c.id ? { ...c, ...tire } : c)).filter((c) => c.date === j);
          const pos = colonnes(du);
          return (
            <div key={j} className={"agenda-c" + (!type && j === auj ? " auj" : "")} onClick={(e) => { if (e.target !== e.currentTarget || passee || (!type && j < auj)) return; nouveau(j, h0 * 60 + Math.floor(((e.clientY - e.currentTarget.getBoundingClientRect().top) / H) * 2) * 30); }}>
              {!type && j === auj && now >= h0 * 60 && <div className="maintenant" style={{ top: haut(now) }} />}
              {du.map((c) => {
                const { i, n: nb } = pos.get(c.id)!;
                const o = d.objectifs.find((x) => x.id === c.obj);
                const rate = rates.some((r) => r.id === c.id);
                return (
                  <button key={c.id} className={`cr${c.fait ? " fait" : ""}${rate ? " rate" : ""}${tire?.id === c.id ? " tire" : ""}`} aria-label={`${c.titre}, ${JOURS[jourSemaine(j)]} à ${heure(c.debut)}${c.fait ? ", fait" : rate ? ", à replacer" : ""}`}
                    style={{ ...(o ? couleur(o.couleur) : { "--c": "var(--text-2)" }), top: haut(c.debut), height: Math.max(22, (c.duree / 60) * H), left: `calc(${(i / nb) * 100}% + 2px)`, width: `calc(${100 / nb}% - 4px)`, ...(c.duree < 30 ? { paddingBlock: 1 } : {}) } as React.CSSProperties}
                    onPointerDown={(e) => saisir(e, c, false)} onClick={() => setFiche(c)}>
                    <strong>{c.titre}</strong>{c.duree >= 45 && <small>{heure(c.debut)}{c.fait ? ", fait" : ""}</small>}
                    {!c.fait && !petit && !passee && <span className="cr-bas" onPointerDown={(e) => saisir(e, c, true)} />}
                  </button>
                );
              })}
            </div>
          );
        })}
      </div>
      {fiche && <Fiche key={fiche.id ?? "neuf"} c={fiche} type={type} l={sem} fermer={() => setFiche(null)} />}
    </>
  );
}
