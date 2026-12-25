import { Tete } from "../ui/Tete";
import { useEffect, useState } from "react";
import { enregistrer, regler, supprimer } from "../core/actions";
import { euros, eurosRonds, lireCentimes, texteCentimes } from "../core/argent";
import { dateCourte, estJour, jourMois, moisAnnee, plus } from "../core/dates";
import * as V from "../core/voyage";
import { chercher, demanderAuPc, MODELES, PAYS, voyageComplet } from "../store/prix";
import { pc } from "../store/stockage";
import { avis, ecrire, useVue } from "../store/store";
import { Champ, Choix, Fenetre, Icone, lireEntier, pluriel, Saisie } from "../ui/base";

const TITRES: Record<V.Verdict, string> = { "bonne-voie": "En bonne voie", serre: "Serré", "pas-realiste": "Pas réaliste à ce rythme" };
const montant = (m: number, devise: string) => (devise === "EUR" ? euros(m) : `${m.toLocaleString("fr-FR")} ¥`);

function FichePrix({ b, fermer }: { b: V.Detail; fermer: () => void }) {
  const { auj } = useVue();
  const [m, setM] = useState(b.main && b.prix ? texteCentimes(b.prix.moyen) : "");
  const cts = lireCentimes(m);
  return (
    <Fenetre titre="Saisir ce prix" fermer={fermer}>
      <p className="note">{b.libelle}, {PAYS.postes.find((p) => p.id === b.poste)!.unite}.</p>
      <form onSubmit={(e) => { e.preventDefault(); if (!cts) return; ecrire(enregistrer("prix", "main:" + b.cle, { bas: cts, moyen: cts, haut: cts, devise: "EUR", source: null, lien: null, date: auj, estimation: false, mois: null, jours: null, note: null, introuvable: false })); fermer(); }}>
        <label className="montant-l" style={{ marginTop: 16 }}><input className="montant" data-focus aria-label="Prix" inputMode="decimal" value={m} onChange={(e) => setM(e.target.value)} placeholder="0" /></label>
        <div className="rang actions"><button className="principal" disabled={!cts}>Enregistrer</button>{b.main && <button type="button" className="discret" onClick={() => { ecrire(supprimer("prix", "main:" + b.cle)); fermer(); }}>Revenir au prix trouvé</button>}</div>
      </form>
    </Fenetre>
  );
}

function ReglagesIa() {
  const { d, auj } = useVue();
  const r = d.reglages;
  const [etat, setEtat] = useState<{ claude: boolean; cle: boolean } | null>(null);
  const [cle, setCle] = useState("");
  const voir = () => pc?.etatIa().then(setEtat);
  useEffect(() => void voir(), []);
  const mode = r.iaMode ?? "abonnement";
  const poser = (c: string | null) => pc!.poserCle(c).then(() => { setCle(""); voir(); avis(c ? "Clé enregistrée sur ce PC." : "Clé effacée."); }, (e) => avis(String(e.message).replace(/^.*Error: /, ""), true));
  const nb = d.recherches.filter((x) => new Date(x.le).toISOString().slice(0, 7) === auj.slice(0, 7)).length;
  return (
    <details className="reglages"><summary>Réglages de la recherche</summary>
      <p className="note" style={{ marginBottom: 16 }}>Seuls partent les paramètres du voyage : villes, dates, durée, confort. Jamais ton poids, tes dépenses ni ton épargne.</p>
      {pc && <div className="champ"><span>Avec quoi chercher</span><Choix label="Mode" valeur={mode} options={[["abonnement", "Mon abonnement Claude"], ["cle", "Une clé API"]]} sur={(iaMode) => ecrire(regler({ iaMode }))} />
        <small>{mode === "abonnement" ? (etat && !etat.claude ? "Claude Code n'est pas installé sur ce PC." : "Passe par Claude Code, sans frais en plus. Compte dans les limites de ton abonnement. Claude Code joint à la demande l'adresse de ton compte Claude et le nom du dossier utilisé.") : "Chaque recherche est facturée par Anthropic sur cette clé."}</small></div>}
      {pc && mode === "cle" && <>
        <Champ label="Clé API" aide="Chiffrée par Windows, gardée sur ce PC. Elle ne part ni sur le téléphone, ni dans les sauvegardes."><input type="password" autoComplete="off" value={cle} placeholder={etat?.cle ? "Une clé est enregistrée" : "sk-ant-…"} onChange={(e) => setCle(e.target.value)} /></Champ>
        <div className="rang" style={{ marginBottom: 18 }}><button className="bouton" disabled={!cle.trim()} onClick={() => poser(cle)}>Enregistrer la clé</button>{etat?.cle && <button className="discret" onClick={() => poser(null)}>Effacer la clé</button>}</div>
        <div className="champ"><span>Modèle</span><Choix label="Modèle" valeur={r.iaModele ?? MODELES[0][0]} options={MODELES} sur={(iaModele) => ecrire(regler({ iaModele }))} /></div>
        <Champ label="Plafond par mois ($)"><Saisie inputMode="decimal" valeur={texteCentimes(r.iaPlafondCts ?? V.PLAFOND_DEFAUT)} lire={(s) => lireCentimes(s) ?? undefined} sur={(iaPlafondCts) => ecrire(regler({ iaPlafondCts }))} erreur="Un montant, par exemple 5." /></Champ>
      </>}
      <div className="champ"><span>Actualiser tout seul quand les prix ont plus de 7 jours</span><Choix label="Automatique" valeur={r.iaAuto ? 1 : 0} options={[[0, "Non"], [1, "Oui"]]} sur={(v) => ecrire(regler({ iaAuto: !!v }))} /></div>
      <p>Ce mois-ci : {pluriel(nb, "recherche")}, <strong>{(V.depenseMois(d.recherches, auj) / 1e6).toLocaleString("fr-FR", { style: "currency", currency: "USD" })}</strong> dépensés sur un plafond de {((r.iaPlafondCts ?? V.PLAFOND_DEFAUT) / 100).toLocaleString("fr-FR")} $.</p>
    </details>
  );
}

export default function Voyage() {
  const { d, auj, chercheDepuis } = useVue();
  const { v, est, s, rythme, joursRythme } = voyageComplet(d, auj);
  const [ouverts, setOuverts] = useState<string[]>([]);
  const [saisie, setSaisie] = useState<V.Detail | null>(null);
  const poser = (p: Partial<V.Voyage>) => ecrire(enregistrer("voyage", PAYS.id, p as any));
  const poserVilles = (villes: V.Etape[], jours = v.jours) => ecrire([enregistrer("voyage", PAYS.id, { villes: villes as any, jours }), regler({}, d, "destination")]);
  const cout = est.total.moyen;
  const vide = est.lignes.every((l) => l.manque);
  const complet = !est.manquants.length;
  const jug = !vide && rythme && v.date > auj ? V.juger(s, cout, v.date) : null;
  const sansRevenus = !!jug && s.parMois === 0 && jug.verdict !== "bonne-voie";
  const pistes = jug && complet && !sansRevenus ? V.pistes(s, v, PAYS, d.prix, d.taux) : [];
  const ages = est.dernier;
  const aConfirmer = [["destination", "Destination"], ["depart", "ville de départ"], ["personnes", "voyageurs"]].filter(([c]) => d.reglages.aRegler?.includes(c));
  const noms = v.villes.map((x) => V.nomVille(PAYS, x.id));
  const mois = [...new Set([v.date, ...Array.from({ length: 30 }, (_, i) => `${2027 + Math.floor((i + 3) / 12)}-${String(((i + 3) % 12) + 1).padStart(2, "0")}-01`)])].sort();
  const dites: Record<string, (p: any) => [string, string, () => void]> = {
    decaler: (p) => [`Partir en ${moisAnnee(p.date).toLowerCase()}`, "Décaler", () => poser({ date: p.date })],
    raccourcir: (p) => [`Rester ${p.jours} jours${p.sousConseil ? `, moins que les ${PAYS.joursConseilles} conseillés` : ""}`, "Raccourcir", () => poserVilles(V.ajuster(v.villes, p.jours), p.jours)],
    confort: (p) => [`Confort ${PAYS.confort[p.confort as V.Confort].nom.toLowerCase()} : ${eurosRonds(p.cout)} au total`, "Choisir", () => poser({ confort: p.confort })],
  };
  return (
    <>
      <Tete n="voyage"><div><h1>Voyage {PAYS.article}</h1><p>{noms.join(", ")}, {v.jours} jours en {moisAnnee(v.date).toLowerCase()}</p></div></Tete>
      <section className="verdict" aria-label="Est-ce réaliste ?">
        <div>
          <h2>{vide ? "Il manque les prix" : v.date <= auj ? "La date de départ est passée" : sansRevenus ? "Le voyage attend tes premiers revenus" : jug ? TITRES[jug.verdict] : "Combien peux-tu épargner ?"}</h2>
          {vide ? <p className="note">Lance une recherche, ou saisis les prix à la main dans le tableau.</p>
            : v.date <= auj ? <p className="note">Choisis une nouvelle date pour refaire le calcul.</p>
            : !jug ? <><p className="note">Une estimation suffit pour commencer. L'appli prendra ensuite ton épargne réelle.</p><div style={{ marginTop: 14, maxWidth: 280 }}><Champ label="Épargne prévue par mois (€)"><Saisie inputMode="decimal" valeur="" lire={(x) => lireCentimes(x) ?? undefined} sur={(epargneMoisCts) => ecrire(regler({ epargneMoisCts }, d, "epargneMoisCts"))} erreur="Un montant, par exemple 100." /></Champ></div></>
            : sansRevenus ? <p>Rien à faire pour l'instant. Quand tu pourras épargner, il faudra {jug.parMoisJapon === null ? "tout réunir avant le départ" : `environ ${eurosRonds(jug.parMoisJapon)} par mois`}. <a className="discret" href="#reglages/rythme">Changer mon épargne prévue</a></p>
            : <p>{jug.verdict === "bonne-voie" ? "À ton rythme, la cagnotte sera prête avant le départ." : jug.verdict === "serre" ? `Il manquerait ${eurosRonds(jug.ecartTotal)} le jour du départ. C'est jouable avec un petit ajustement.` : `Il manquerait ${eurosRonds(jug.ecartTotal)} le jour du départ.${pistes.length ? " Voici ce qui changerait la donne." : ""}`}</p>}
          {!vide && <div className="jauge"><progress max={cout || 1} value={Math.max(0, s.japon)} aria-label="Cagnotte Japon" style={{ "--c": "var(--serie-7)" } as React.CSSProperties} /><small>{euros(s.japon)} de côté sur {eurosRonds(cout)}</small></div>}
          {!vide && !complet && <p className="alerte">Total incomplet : il manque {pluriel(new Set(est.manquants.map((m) => m.cle)).size, "prix").replace("prixs", "prix")}. Le verdict est donc trop optimiste.</p>}
          {pistes.length > 0 && <div className="pistes"><h3>Pistes</h3><ul>{pistes.map((p) => {
            if (p.genre === "epargner") return <li key="e"><span>Épargner {eurosRonds(p.cts)} de plus par mois</span></li>;
            const [t, b, f] = dites[p.genre](p);
            return <li key={p.genre}><span>{t}</span><button className="bouton" onClick={f}>{b}</button></li>;
          })}</ul></div>}
        </div>
        {jug && <dl className="calcul">
          <dt>Voyage estimé</dt><dd>{eurosRonds(cout)}</dd>
          <dt>Déjà dans la cagnotte Japon</dt><dd>{euros(s.japon)}</dd>
          <dt className="fort">Reste à épargner</dt><dd className="fort">{eurosRonds(jug.reste)}</dd>
          <dt>Temps avant le départ</dt><dd>{pluriel(jug.semaines, "semaine")}</dd>
          <dt>Il faudrait, pour le Japon</dt><dd>{jug.parSemaine === null ? "tout, maintenant" : <>{eurosRonds(jug.parSemaine)} par semaine<br />{eurosRonds(jug.parMoisJapon!)} par mois</>}</dd>
          <dt>{rythme === "reel" ? `Ton épargne réelle (${joursRythme >= 90 ? "3 derniers mois" : `${joursRythme} derniers jours`})` : "Ton épargne prévue"}</dt><dd>{eurosRonds(s.parMois)} par mois</dd>
          {s.objectifSecours === null ? <><dt>Dont fonds de secours</dt><dd>objectif encore inconnu</dd></> : s.secours < s.objectifSecours && d.reglages.repartition !== "partage" && <><dt>Dont fonds de secours, d'abord</dt><dd>{eurosRonds(s.objectifSecours - s.secours)}</dd></>}
          <dt>Cagnotte Japon au départ</dt><dd>{eurosRonds(jug.projete)}</dd>
          <dt className="fort">Départ possible à ce rythme</dt><dd className="fort">{jug.possible ? moisAnnee(jug.possible) : "pas encore calculable"}</dd>
        </dl>}
      </section>
      {jug && s.objectifSecours === null && d.reglages.repartition !== "partage" && <p className="alerte" style={{ margin: "-14px 0 34px" }}>Toute l'épargne va d'abord au fonds de secours, mais son objectif n'est pas encore connu. Fixe-le dans <a className="discret" href="#budget">Budget</a>, « Régler », pour un verdict juste.</p>}

      <h2>Le voyage</h2>
      {aConfirmer.length > 0 && <aside className="a-regler" style={{ margin: "0 0 24px" }}><p><strong>Valeurs proposées</strong> {aConfirmer.map(([, t]) => t).join(", ")} : change-les ci-dessous, ou garde-les.</p><button className="bouton" onClick={() => ecrire(regler({}, d, ...aConfirmer.map(([c]) => c)))}>Garder</button></aside>}
      <div className="params">
        <div>
          <div className="champ"><span>Villes et nuits</span>
            <ul className="nuits">{v.villes.map((x) => <li key={x.id}><span>{V.nomVille(PAYS, x.id)}</span><button className="rond" aria-label={`Une nuit de moins à ${V.nomVille(PAYS, x.id)}`} disabled={x.nuits <= 1 || v.jours <= V.JOURS_MIN} onClick={() => { const n = V.changerNuits(v, x.id, x.nuits - 1); poserVilles(n.villes, n.jours); }}>−</button><b>{pluriel(x.nuits, "nuit")}</b><button className="rond" aria-label={`Une nuit de plus à ${V.nomVille(PAYS, x.id)}`} disabled={v.jours >= V.JOURS_MAX} onClick={() => { const n = V.changerNuits(v, x.id, x.nuits + 1); poserVilles(n.villes, n.jours); }}>+</button>{v.villes.length > 1 && <button className="discret" onClick={() => poserVilles(V.ajuster(v.villes.filter((y) => y.id !== x.id), v.jours))}>Retirer</button>}</li>)}</ul>
            <select aria-label="Ajouter une ville" value="" onChange={(e) => e.target.value && poserVilles(V.ajouterVille(v, e.target.value, PAYS.general.id))}><option value="">Ajouter une ville</option>{[PAYS.general, ...PAYS.villes].filter((x) => !v.villes.some((y) => y.id === x.id)).map((x) => <option key={x.id} value={x.id}>{x.nom}</option>)}</select>
          </div>
          <Champ label="Durée en jours" aide={v.jours < PAYS.joursConseilles ? `Au moins ${PAYS.joursConseilles} jours conseillés : le vol coûte autant pour un court séjour.` : `Du ${dateCourte(v.date)} au ${jourMois(plus(v.date, v.jours - 1))}.`}><Saisie inputMode="numeric" valeur={String(v.jours)} lire={(x) => lireEntier(V.JOURS_MIN, V.JOURS_MAX)(x) ?? undefined} sur={(n) => poserVilles(V.ajuster(v.villes, n as number), n as number)} erreur={`Entre ${V.JOURS_MIN} et ${V.JOURS_MAX} jours.`} /></Champ>
          <Champ label="Départ vers"><select value={v.date} onChange={(e) => poser({ date: e.target.value })}>{mois.map((m) => <option key={m} value={m}>{m.endsWith("-01") ? moisAnnee(m) : `${dateCourte(m)} ${m.slice(0, 4)}`}</option>)}</select><input type="date" aria-label="Date précise" style={{ marginTop: 8 }} value={v.date} onChange={(e) => estJour(e.target.value) && e.target.value > "2026" && poser({ date: e.target.value })} /></Champ>
        </div>
        <div>
          <div className="champ"><span>Confort</span><Choix label="Confort" valeur={v.confort} options={V.CONFORTS.map((c) => [c, PAYS.confort[c].nom])} sur={(confort) => poser({ confort })} /><small>Prévu : {PAYS.confort[v.confort].logement}.</small></div>
          <Champ label="Ville de départ"><Saisie valeur={v.depart} maxLength={60} lire={(x) => x || undefined} sur={(depart) => ecrire(regler({ depart }, d, "depart"))} /></Champ>
          <Champ label="Voyageurs"><Saisie inputMode="numeric" valeur={String(v.personnes)} lire={(x) => lireEntier(1, 20)(x) ?? undefined} sur={(personnes) => ecrire(regler({ personnes: personnes as number }, d, "personnes"))} erreur="Entre 1 et 20." /></Champ>
          <div className="champ"><span>Marge pour les imprévus</span><Choix label="Marge" valeur={v.marge} options={[0, 10, 15, 20, 30].map((n) => [n, `${n} %`])} sur={(marge) => poser({ marge })} /></div>
        </div>
      </div>

      <div className="tete-2" style={{ marginTop: 28 }}><h2>Budget{est.estimation ? ", estimation" : ""}</h2>
        {pc ? <button className="principal" disabled={!!chercheDepuis} onClick={() => chercher()}>{chercheDepuis ? "Recherche en cours…" : ages ? "Actualiser les prix" : "Chercher les prix"}</button> : <button className="bouton" disabled={d.demandePrix > (d.recherches[0]?.le ?? 0)} onClick={demanderAuPc}>{d.demandePrix > (d.recherches[0]?.le ?? 0) ? "Demande envoyée au PC" : "Demander au PC d'actualiser"}</button>}</div>
      <p className="note" style={{ marginBottom: 18 }}>{chercheDepuis ? "Cela prend quelques minutes. Tu peux continuer à utiliser l'application." : ages ? `Prix du ${jourMois(ages)}.${est.estimation ? " Les dates de ton voyage ne sont pas encore en vente : ce sont les prix d'une période comparable." : ""}` : "Aucun prix trouvé pour l'instant."}{d.taux && !chercheDepuis ? ` 1 € = ${(d.taux.pourUnEuro / 10000).toLocaleString("fr-FR")} ¥ le ${jourMois(d.taux.date)}.` : ""}</p>
      <table className="prix"><thead><tr><th>Poste</th><th>Bas</th><th>Moyen</th><th>Haut</th></tr></thead><tbody>
        {est.lignes.flatMap((l) => {
          const o = ouverts.includes(l.poste), rien = l.details.every((x) => !x.total);
          return [
            <tr key={l.poste}><td className="poste"><button aria-expanded={o} onClick={() => setOuverts((a) => (o ? a.filter((x) => x !== l.poste) : [...a, l.poste]))}><Icone n="droite" t={14} />{l.nom}</button></td>{rien ? <td colSpan={3} className="manque">{l.details.some((x) => x.prix?.introuvable) ? "Prix introuvable" : "Prix à trouver"}</td> : <><td>{eurosRonds(l.total.bas)}</td><td>{eurosRonds(l.total.moyen)}{l.manque ? " +" : ""}</td><td>{eurosRonds(l.total.haut)}</td></>}</tr>,
            ...(o ? l.details.map((x, i) => <tr key={l.poste + i} className="detail"><td colSpan={4}>
              <strong>{x.libelle}</strong>, {x.formule}{x.prix && !x.prix.introuvable && <> × {montant(x.prix.moyen, x.prix.devise)}{x.prix.jours && x.prix.jours !== v.jours ? ` pour ${x.prix.jours} jours, ramené à ${v.jours}` : ""}</>}{x.total && <> = {eurosRonds(x.total.moyen)}</>}. <button className="discret" onClick={() => setSaisie(x)}>{x.main ? "Modifier" : "Saisir à la main"}</button>
              {x.main ? <small>Prix saisi à la main le {jourMois(x.prix!.date)}.</small> : x.prix?.introuvable ? <small>Aucun prix fiable trouvé le {jourMois(x.prix.date)}.</small> : x.prix ? <small>{x.prix.note} Entre {montant(x.prix.bas, x.prix.devise)} et {montant(x.prix.haut, x.prix.devise)}. Source : <a href={x.prix.lien!} target="_blank" rel="noreferrer">{x.prix.source}</a>, le {jourMois(x.prix.date)}.{x.prix.estimation ? " Estimation." : ""}{x.perime ? " Cherché pour un autre mois : pense à actualiser." : ""}</small> : <small>Pas encore cherché.</small>}
            </td></tr>) : []),
          ];
        })}
        {!vide && <><tr><td>Imprévus, {v.marge} %</td><td>{eurosRonds(est.marge.bas)}</td><td>{eurosRonds(est.marge.moyen)}</td><td>{eurosRonds(est.marge.haut)}</td></tr><tr className="total"><td>Total{complet ? "" : " incomplet"}</td><td>{eurosRonds(est.total.bas)}</td><td>{eurosRonds(est.total.moyen)}</td><td>{eurosRonds(est.total.haut)}</td></tr></>}
      </tbody></table>
      {pc && !vide && !complet && !chercheDepuis && <button className="bouton" style={{ marginTop: 16 }} onClick={() => chercher(true)}>Chercher seulement ce qui manque</button>}
      <div className="recherche"><ReglagesIa /></div>
      {saisie && <FichePrix b={saisie} fermer={() => setSaisie(null)} />}
    </>
  );
}
