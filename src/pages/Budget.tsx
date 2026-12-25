import { Tete } from "../ui/Tete";
import { useState } from "react";
import { enregistrer, regler, supprimer } from "../core/actions";
import { euros, eurosRonds, lireCentimes, texteCentimes } from "../core/argent";
import * as B from "../core/budget";
import { dateCourte, dateLongue, estJour, JOURS, jourSemaine, moisAnnee, plus, plusMois } from "../core/dates";
import type { Recurrente, Sens } from "../core/types";
import { voyageComplet } from "../store/prix";
import { avis, ecrire, nouvelId, useVue } from "../store/store";
import { Champ, Choix, Fenetre, Icone, Saisie } from "../ui/base";

const Montant = ({ v, sur, label = "Montant" }: { v: string; sur: (s: string) => void; label?: string }) => (
  <label className="montant-l"><input className="montant" aria-label={label} inputMode="decimal" data-focus autoComplete="off" value={v} onChange={(e) => sur(e.target.value)} placeholder="0" /></label>
);
const QuandLibre = ({ v, sur, auj }: { v: string; sur: (j: string) => void; auj: string }) => (
  <div className="champ"><span>Quand</span><Choix label="Quand" valeur={v} options={[[auj, "Aujourd'hui"], [plus(auj, -1), "Hier"]]} sur={sur} /><input type="date" aria-label="Autre date" max={auj} value={v} onChange={(e) => estJour(e.target.value) && e.target.value <= auj && sur(e.target.value)} /></div>
);

/** Ajout ou modification. Pour une dépense : le montant, Entrée, c'est tout. */
function FicheOperation({ o, sens0 = "depense", fermer }: { o?: B.Ligne; sens0?: Sens; fermer: () => void }) {
  const { d, auj } = useVue();
  const [sens, setSens] = useState<Sens>(o?.sens ?? sens0);
  // Les catégories les plus utilisées en premier
  const usage = new Map<string, number>();
  d.operations.filter((x) => x.sens === sens && !x.csv).forEach((x) => usage.set(x.cat, (usage.get(x.cat) ?? 0) + 1));
  const cats = [...B.CATEGORIES[sens]].sort((a, b) => (usage.get(b) ?? 0) - (usage.get(a) ?? 0));
  const [m, setM] = useState(o ? texteCentimes(o.cts) : "");
  const [cat, setCat] = useState(o?.cat ?? cats[0]);
  const [date, setDate] = useState(o?.date ?? auj);
  const [note, setNote] = useState(o?.note ?? "");
  const cts = lireCentimes(m);
  return (
    <Fenetre titre={o ? "Modifier" : sens === "depense" ? "Nouvelle dépense" : "Nouveau revenu"} fermer={fermer}>
      <form onSubmit={(e) => { e.preventDefault(); if (!cts) return; ecrire(enregistrer("operation", o?.id ?? nouvelId(), { date, sens, cts, cat, note: note.trim() || null })); fermer(); if (!o) avis(`${sens === "depense" ? "Dépense" : "Revenu"} de ${euros(cts)} noté${sens === "depense" ? "e" : ""}.`); }}>
        <Montant v={m} sur={setM} />{m && !cts && <p className="erreur">Un montant, par exemple 12,50.</p>}
        <div className="champ"><span>Catégorie</span><Choix label="Catégorie" valeur={cat} options={cats.map((c) => [c, c])} sur={setCat} /></div>
        <QuandLibre v={date} sur={setDate} auj={auj} />
        <Champ label="Note"><input value={note} maxLength={120} onChange={(e) => setNote(e.target.value)} /></Champ>
        <div className="rang actions"><button className="principal" disabled={!cts}>Enregistrer</button>
          {!o && <button type="button" className="discret" onClick={() => { const s = sens === "depense" ? "revenu" : "depense"; setSens(s); setCat(B.CATEGORIES[s][0]); }}>{sens === "depense" ? "C'est un revenu" : "C'est une dépense"}</button>}
          {o && <button type="button" className="discret" onClick={() => { ecrire(o.rec ? enregistrer("operation", o.id, { date: o.date, sens: o.sens, cts: o.cts, cat: o.cat, note: o.note, annule: true }) : supprimer("operation", o.id)); fermer(); }}>Supprimer</button>}
        </div>
        {o?.rec && <p className="note">Opération récurrente : tu modifies seulement celle du {dateCourte(o.date)}.</p>}
      </form>
    </Fenetre>
  );
}
export function AjoutRapide() {
  const [ouvert, setOuvert] = useState(false);
  return <><button className="bouton" onClick={() => setOuvert(true)}><Icone n="plus" />Dépense</button>{ouvert && <FicheOperation fermer={() => setOuvert(false)} />}</>;
}

function MettreDeCote({ depart, fermer }: { depart?: number; fermer: () => void }) {
  const { d, auj } = useVue();
  const ops = B.operations(d, auj), s = B.solde(d.versements, "secours"), j = B.solde(d.versements, "japon");
  const obj = B.objectifSecours(d.reglages, ops, auj);
  const [sens, setSens] = useState<1 | -1>(1);
  const [m, setM] = useState(depart ? texteCentimes(depart) : "");
  const [main, setMain] = useState<string | null>(null);
  const [pot, setPot] = useState<"secours" | "japon">("secours");
  const cts = lireCentimes(m) ?? 0;
  const auto = B.repartir(cts, s, obj.cts, d.reglages);
  const secMain = main === null ? auto.secours : lireCentimes(main);
  const part: B.Partage | null = sens < 0 ? { secours: pot === "secours" ? -cts : 0, japon: pot === "japon" ? -cts : 0 } : secMain === null || secMain > cts ? null : { secours: secMain, japon: cts - secMain };
  const trop = sens < 0 && cts > (pot === "secours" ? s : j);
  return (
    <Fenetre titre={depart ? "Ranger l'argent déjà de côté" : sens > 0 ? "Mettre de côté" : "Reprendre de l'argent"} fermer={fermer}>
      <form onSubmit={(e) => { e.preventDefault(); if (!cts || !part || trop) return; ecrire([...B.verser(depart ? "depart" : nouvelId(), auj, part, { depart: !!depart }), ...(depart ? [regler({ epargneCts: cts }, d, "epargneCts")] : [])]); fermer(); }}>
        {!depart && <div className="champ"><Choix label="Sens" valeur={sens} options={[[1, "Mettre de côté"], [-1, "Reprendre"]]} sur={(v) => setSens(v as 1 | -1)} /></div>}
        <Montant v={m} sur={(v) => { setM(v); setMain(null); }} />
        {sens > 0 ? <>
          <Champ label="Pour le fonds de secours (€)" aide={main !== null ? undefined : obj.cts === null ? "Tout va d'abord au secours : l'appli ne connaît pas encore ton mois de dépenses." : s >= obj.cts ? "Fonds de secours rempli : on partage selon tes réglages." : d.reglages.repartition === "partage" ? "Partage selon tes réglages." : `Il manque ${euros(obj.cts - s)} pour remplir le fonds de secours.`}><input inputMode="decimal" value={main ?? (cts ? texteCentimes(auto.secours) || "0" : "")} onChange={(e) => setMain(e.target.value)} /></Champ>
          <p>Pour le Japon : <strong>{part ? euros(part.japon) : "montant à corriger"}</strong></p>
        </> : <div className="champ"><span>Depuis</span><Choix label="Cagnotte" valeur={pot} options={[["secours", `Fonds de secours, ${euros(s)}`], ["japon", `Voyage au Japon, ${euros(j)}`]]} sur={setPot} /></div>}
        {trop && <p className="erreur">Il n'y a pas assez dans cette cagnotte.</p>}
        <div className="rang actions"><button className="principal" disabled={!cts || !part || trop}>Enregistrer</button></div>
      </form>
    </Fenetre>
  );
}

const RYTHMES: [Recurrente["rythme"], string][] = [["mois", "Chaque mois"], ["semaine", "Chaque semaine"], ["an", "Chaque année"]];
const quand = (r: Recurrente) => r.rythme === "semaine" ? `chaque ${JOURS[r.jour]}` : r.rythme === "mois" ? `le ${r.jour} du mois` : `chaque ${dateCourte(plusMois(r.du.slice(0, 8) + "01", 0, r.jour))}`;
function FicheRecurrente({ r, fermer }: { r?: Recurrente; fermer: () => void }) {
  const { auj } = useVue();
  const [sens, setSens] = useState<Sens>(r?.sens ?? "depense");
  const [m, setM] = useState(r ? texteCentimes(r.cts) : "");
  const [nom, setNom] = useState(r?.nom ?? "");
  const [cat, setCat] = useState(r?.cat ?? "Abonnements");
  const [rythme, setRythme] = useState(r?.rythme ?? "mois");
  const [du, setDu] = useState(auj);
  const [jour, setJour] = useState(r?.jour ?? 1);
  const cts = lireCentimes(m);
  const valider = () => {
    if (!cts || !nom.trim()) return;
    if (r) ecrire(B.changerRecurrente(r, { sens, cts, cat, nom: nom.trim(), rythme: r.rythme, jour: r.rythme === "mois" ? jour : r.jour }, auj, nouvelId()));
    else ecrire(enregistrer("recurrente", nouvelId(), { sens, cts, cat, nom: nom.trim(), rythme, du, au: null, jour: rythme === "semaine" ? jourSemaine(du) : Number(du.slice(8)) }));
    fermer();
  };
  return (
    <Fenetre titre={r ? "Modifier la récurrente" : "Nouvelle récurrente"} fermer={fermer}>
      <form onSubmit={(e) => { e.preventDefault(); valider(); }}>
        {!r && <div className="champ"><Choix label="Sens" valeur={sens} options={[["depense", "Dépense"], ["revenu", "Revenu"]]} sur={(s) => { setSens(s); setCat(s === "depense" ? "Abonnements" : "Salaire"); }} /></div>}
        <Montant v={m} sur={setM} />
        <Champ label="Nom"><input value={nom} maxLength={60} placeholder={sens === "depense" ? "Loyer, téléphone…" : "Salaire…"} onChange={(e) => setNom(e.target.value)} /></Champ>
        <div className="champ"><span>Catégorie</span><Choix label="Catégorie" valeur={cat} options={B.CATEGORIES[sens].map((c) => [c, c])} sur={setCat} /></div>
        {!r && <><div className="champ"><span>Rythme</span><Choix label="Rythme" valeur={rythme} options={RYTHMES} sur={setRythme} /></div>
          <Champ label="Première fois" aide="Elle s'ajoutera ensuite toute seule."><input type="date" value={du} onChange={(e) => estJour(e.target.value) && setDu(e.target.value)} /></Champ></>}
        {r && <p className="note">Le changement vaut à partir d'aujourd'hui. Les mois passés ne bougent pas.</p>}
        {r?.rythme === "mois" && <Champ label="Jour du mois"><input type="number" min={1} max={31} value={jour} onChange={(e) => setJour(Math.min(31, Math.max(1, Number(e.target.value) || 1)))} /></Champ>}
        <div className="rang actions"><button className="principal" disabled={!cts || !nom.trim()}>Enregistrer</button>{r && <button type="button" className="discret" onClick={() => { ecrire(B.changerRecurrente(r, null, auj, "")); fermer(); }}>Arrêter</button>}</div>
      </form>
    </Fenetre>
  );
}

function ImportCsv({ fermer }: { fermer: () => void }) {
  const { d } = useVue();
  const [l, setL] = useState<string[][] | null>(null);
  const [c, setC] = useState<B.Colonnes>({ date: -1, libelle: -1, montant: -1, credit: -1 });
  const lire = async (f?: File) => {
    if (!f) return;
    const b = await f.arrayBuffer();
    let t: string;
    try { t = new TextDecoder("utf-8", { fatal: true }).decode(b); } catch { t = new TextDecoder("windows-1252").decode(b); }
    const x = B.lireCsv(t);
    // Certaines banques mettent quelques lignes avant les titres des colonnes
    const i = Math.max(0, x.findIndex((r) => { const k = B.devinerColonnes(r); return k.date >= 0 && k.montant >= 0; }));
    setL(x.slice(i)); setC(B.devinerColonnes(x[i] ?? []));
  };
  const r = l && c.date >= 0 && c.montant >= 0 ? B.preparerCsv(l.slice(1), c) : null;
  const connus = new Set(d.operations.map((o) => o.id));
  const neuves = r?.ops.filter((o) => !connus.has(o.id)) ?? [];
  const col = (nom: string, k: keyof B.Colonnes) => <Champ label={nom}><select value={c[k]} onChange={(e) => setC({ ...c, [k]: Number(e.target.value) })}><option value={-1}>Aucune</option>{l![0].map((x, i) => <option key={i} value={i}>{x || `Colonne ${i + 1}`}</option>)}</select></Champ>;
  return (
    <Fenetre titre="Importer un relevé" fermer={fermer}>
      <p className="note">Un fichier CSV téléchargé depuis le site de ta banque. Il est lu sur cet appareil, rien n'est envoyé.</p>
      <p style={{ margin: "14px 0" }}><input type="file" aria-label="Fichier CSV" accept=".csv,text/csv,text/plain" onChange={(e) => lire(e.target.files?.[0])} /></p>
      {l && !l.length && <p className="erreur">Ce fichier est vide.</p>}
      {l && l.length > 0 && <>
        <div className="duo">{col("Date", "date")}{col("Libellé", "libelle")}{col(c.credit >= 0 ? "Débit" : "Montant", "montant")}{col("Crédit (si séparé)", "credit")}</div>
        {r && <><p>{neuves.length} à ajouter{r.ops.length > neuves.length ? `, ${r.ops.length - neuves.length} déjà importées` : ""}{r.ignorees ? `, ${r.ignorees} lignes ignorées` : ""}.</p>
          <table className="apercu"><tbody>{neuves.slice(0, 5).map((o) => <tr key={o.id}><td>{dateCourte(o.date)}</td><td>{o.note}</td><td>{o.sens === "depense" ? "−" : "+"}{euros(o.cts)}</td></tr>)}</tbody></table></>}
        <div className="rang actions"><button className="principal" disabled={!neuves.length} onClick={() => { ecrire(neuves.map(({ id, ...o }) => enregistrer("operation", id, o))); avis(`${neuves.length} opérations importées, à classer dans « Autre ».`); fermer(); }}>Importer</button></div>
      </>}
    </Fenetre>
  );
}

export default function Budget() {
  const { d, auj } = useVue();
  const [genre, setGenre] = useState<"semaine" | "mois">("mois");
  const [ref, setRef] = useState(auj);
  const [f, setF] = useState<null | "depense" | "cote" | "depart" | "csv" | "rec" | "reglages" | { o: B.Ligne } | { r: Recurrente }>(null);
  const [tout, setTout] = useState(false);
  const ops = B.operations(d, auj);
  const [du, au] = B.periode(genre, ref);
  const t = B.totaux(ops, d.versements, du, au);
  const liste = ops.filter((o) => o.date >= du && o.date <= au);
  const cats = B.parCategorie(ops, du, au);
  const secours = B.solde(d.versements, "secours"), japon = B.solde(d.versements, "japon");
  const obj = B.objectifSecours(d.reglages, ops, auj);
  const but = voyageComplet(d, auj).est.total.moyen;
  const aRanger = d.reglages.epargneCts != null && d.reglages.epargneCts > 0 && !d.versements.some((v) => v.depart);
  const actives = d.recurrentes.filter((r) => !r.au || r.au >= auj);
  const fermer = () => setF(null);
  return (
    <>
      <Tete n="budget" valeur={but > 0 ? Math.round((japon / but) * 9) / 9 : 0}><h1>Budget</h1><div className="rang"><button className="bouton" onClick={() => setF("cote")}>Mettre de côté</button><button className="principal" onClick={() => setF("depense")}><Icone n="plus" />Dépense</button></div></Tete>
      {aRanger && <aside className="a-regler" style={{ margin: "0 0 28px" }}><p><strong>Tu as déjà {euros(d.reglages.epargneCts!)} de côté</strong> Dis à l'appli dans quelle cagnotte les compter.</p><button className="bouton" onClick={() => setF("depart")}>Les ranger</button></aside>}
      <section className="pots">
        <div className="pot"><h2>Fonds de secours</h2><b>{euros(secours)}</b><progress max={obj.cts || 1} value={obj.cts ? secours : 0} aria-label="Fonds de secours" style={{ "--c": "var(--serie-3)" } as React.CSSProperties} />
          <small>{obj.cts === null ? "Objectif : un mois de dépenses. L'appli le calculera après 2 semaines de dépenses notées." : `Objectif : ${eurosRonds(obj.cts)}${obj.origine === "reglage" ? "" : `, un mois de dépenses${obj.origine === "provisoire" ? " (encore provisoire)" : ""}`}.`} <button className="discret" onClick={() => setF("reglages")}>Régler</button></small></div>
        <div className="pot"><h2>Voyage au Japon</h2><b>{euros(japon)}</b>{but > 0 && <progress max={but} value={Math.max(0, japon)} aria-label="Cagnotte Japon" style={{ "--c": "var(--serie-7)" } as React.CSSProperties} />}<small>{but > 0 && <>Voyage estimé à {eurosRonds(but)}. <a className="discret" href="#voyage">Voir</a> </>}Le fonds de secours n'est jamais compté ici.</small></div>
      </section>
      <div className="interrupteur" style={{ marginTop: 34 }}>
        <Choix label="Période" valeur={genre} options={[["mois", "Mois"], ["semaine", "Semaine"]]} sur={(g) => { setGenre(g); setRef(auj); }} />
        <div className="sem-nav"><button className="rond" aria-label="Période précédente" onClick={() => setRef(genre === "mois" ? plusMois(du, -1) : plus(du, -7))}><Icone n="gauche" /></button><strong>{genre === "mois" ? moisAnnee(du) : `${dateCourte(du)} au ${dateCourte(au)}`}</strong><button className="rond" aria-label="Période suivante" disabled={au >= auj} onClick={() => setRef(genre === "mois" ? plusMois(du, 1) : plus(du, 7))}><Icone n="droite" /></button></div>
      </div>
      <dl className="totaux"><div><dt>Gagné</dt><dd>{euros(t.gagne)}</dd></div><div><dt>Dépensé</dt><dd>{euros(t.depense)}</dd></div><div><dt>Mis de côté</dt><dd>{euros(t.cote)}</dd></div><div><dt>Reste</dt><dd>{euros(t.reste)}</dd></div></dl>
      {cats.length > 1 && <ul className="cats" aria-label="Dépenses par catégorie">{cats.map(([c, v]) => <li key={c}><span>{c}</span><i style={{ width: `${(v / cats[0][1]) * 100}%` }} /><span>{euros(v)}</span></li>)}</ul>}
      <h2>Opérations</h2>
      {liste.length ? <ul className="liste ops">{(tout ? liste : liste.slice(0, 15)).map((o) => <li key={o.id}><button onClick={() => setF({ o })}><span>{dateLongue(o.date)}</span><strong>{o.note || o.cat}</strong><span>{o.note ? o.cat : ""}{o.rec ? (o.note ? ", " : "") + "récurrente" : ""}</span><b className={o.sens === "revenu" ? "plus" : ""}>{o.sens === "revenu" ? "+" : "−"}{euros(o.cts)}</b></button></li>)}</ul> : <p className="vide">Rien de noté sur cette période.</p>}
      {!tout && liste.length > 15 && <button className="discret" onClick={() => setTout(true)}>Voir les {liste.length} opérations</button>}
      <h2>Récurrentes</h2>
      {actives.length ? <ul className="liste ops">{actives.map((r) => <li key={r.id}><button onClick={() => setF({ r })}><span>{quand(r)}</span><strong>{r.nom}</strong><span>{r.cat}</span><b className={r.sens === "revenu" ? "plus" : ""}>{r.sens === "revenu" ? "+" : "−"}{euros(r.cts)}</b></button></li>)}</ul> : <p className="vide">Loyer, téléphone, salaire : note-les une fois, ils s'ajoutent tout seuls.</p>}
      <div className="rang actions"><button className="bouton" onClick={() => setF("rec")}><Icone n="plus" />Récurrente</button><button className="bouton" onClick={() => setF("csv")}>Importer un relevé</button></div>
      {d.versements.length > 0 && <details style={{ marginTop: 26 }}><summary>Mouvements des cagnottes</summary><ul className="pesees">{d.versements.map((v) => <li key={v.id}><span>{dateCourte(v.date)}</span><span className="note">{v.pot === "japon" ? "Japon" : "Secours"}{v.depart ? ", au départ" : ""}</span><b>{v.cts > 0 ? "+" : ""}{euros(v.cts)}</b><button className="rond" aria-label="Supprimer ce mouvement" onClick={() => ecrire(supprimer("versement", v.id))}><Icone n="fermer" /></button></li>)}</ul></details>}
      {f === "depense" && <FicheOperation fermer={fermer} />}
      {f === "cote" && <MettreDeCote fermer={fermer} />}
      {f === "depart" && <MettreDeCote depart={d.reglages.epargneCts!} fermer={fermer} />}
      {f === "rec" && <FicheRecurrente fermer={fermer} />}
      {f === "csv" && <ImportCsv fermer={fermer} />}
      {f === "reglages" && <Fenetre titre="Répartition de l'épargne" fermer={fermer}>
        <Champ label="Objectif du fonds de secours (€)" aide="Vide : un mois de tes vraies dépenses."><Saisie inputMode="decimal" valeur={texteCentimes(d.reglages.objectifSecoursCts)} placeholder={obj.cts ? texteCentimes(obj.cts) : "Calculé plus tard"} lire={(s) => (s ? lireCentimes(s) ?? undefined : null)} sur={(objectifSecoursCts) => ecrire(regler({ objectifSecoursCts }))} erreur="Un montant, par exemple 800." /></Champ>
        <div className="champ"><span>Quand tu mets de côté</span><Choix label="Répartition" valeur={d.reglages.repartition ?? "secours"} options={[["secours", "Secours d'abord, puis partage"], ["partage", "Partage dès maintenant"]]} sur={(repartition) => ecrire(regler({ repartition }))} /></div>
        <div className="champ"><span>Part du fonds de secours dans le partage</span><Choix label="Part" valeur={d.reglages.partSecours ?? 20} options={[0, 10, 20, 30, 50].map((n) => [n, `${n} %`])} sur={(partSecours) => ecrire(regler({ partSecours }))} /></div>
      </Fenetre>}
      {f && typeof f === "object" && ("o" in f ? <FicheOperation o={f.o} fermer={fermer} /> : <FicheRecurrente r={f.r} fermer={fermer} />)}
    </>
  );
}
