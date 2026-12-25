import { Tete } from "../ui/Tete";
import { useEffect, useState } from "react";
import { changerFrequence, enregistrer, regler } from "../core/actions";
import { lireCentimes, texteCentimes } from "../core/argent";
import { dateLongue, estJour, JOURS, lundi } from "../core/dates";
import type { Changement } from "../core/journal";
import { JOKER_DEFAUT } from "../core/streaks";
import { SEMAINE1_DEFAUT } from "../core/types";
import { APP_NAME } from "../config";
import { Synchro } from "../ui/Relier";
import { demanderNotifs, etatNotifs } from "../store/rappels";
import { pc, stockage, type Sauvegarde } from "../store/stockage";
import { avis, ecrire, remettreAZero, restaurer, useVue } from "../store/store";
import { Champ, Choix, Fenetre, lireEntier, Saisie } from "../ui/base";
import { lireContenu, MOTS, motsDe } from "../core/contenu";
import { appliquerTaille, appliquerTheme, lireTaille, lireTheme } from "../ui/theme";
import { Demo } from "../ui/Demo";
import { ReglageMaj } from "../ui/Maj";
import { lireVolume, poserVolume, son, VOLUMES } from "../themes/sons";
import { HABILLAGES, poserHabillage, useHabillage } from "../themes";

const ONGLETS = [["rythme", "Mon rythme"], ["apparence", "Apparence"], ["appareils", "Appareils"], ["donnees", "Données"]] as const;

export default function Reglages() {
  const { d, suivis, auj, version, synchro } = useVue();
  const r = d.reglages;
  const [theme, setTheme] = useState(lireTheme());
  const habillage = useHabillage();
  const [volume, setVolume] = useState(lireVolume());
  const [sauv, setSauv] = useState<Sauvegarde[]>([]);
  const [aRemettre, setARemettre] = useState<{ titre: string; cs: Changement[] } | null>(null);
  const onglet = ONGLETS.find((o) => o[0] === location.hash.split("/")[1])?.[0] ?? "rythme";
  const [taille, setTaille] = useState(lireTaille());
  const [zero, setZero] = useState(false);
  const [notifs, setNotifs] = useState<string | null>(null);
  const voirNotifs = () => etatNotifs().then(setNotifs);
  const rafraichir = () => stockage.sauvegardes().then(setSauv);
  useEffect(() => { rafraichir(); voirNotifs(); }, []);
  const tenter = async (f: () => Promise<any>) => { try { await f(); } catch (e: any) { avis(String(e?.message ?? e).replace(/^Error invoking remote method '[^']+': (Error: )?/, ""), true); } };
  const sport = suivis.find((s) => s.o.id === "sport");
  const jap = suivis.find((s) => s.o.id === "japonais");
  const dejaDit = (c: string) => ((r.aRegler ?? []).includes(c) ? "Valeur proposée, à confirmer." : undefined);
  const confirmer = (c: string) => (r.aRegler ?? []).includes(c) && <button className="discret" onClick={() => ecrire(regler({}, d, c))}>Garder cette valeur</button>;
  const joker = [...d.reglesJoker].sort((a, b) => (a.du < b.du ? -1 : 1)).pop() ?? JOKER_DEFAUT;
  const poserJoker = (p: Partial<typeof joker>) => ecrire(enregistrer("regleJoker", lundi(auj), { tous: joker.tous, max: joker.max, ...p, du: lundi(auj) }));
  const argent = (s: string) => (s ? lireCentimes(s) ?? undefined : null);
  return (
    <div className="reglages">
      <Tete n="reglages"><h1>Réglages</h1></Tete>
      <div className="onglets" role="navigation" aria-label="Réglages">{ONGLETS.map(([k, nom]) => <a key={k} href={"#reglages/" + k} aria-current={k === onglet ? "page" : undefined}>{nom}</a>)}</div>
      {onglet === "rythme" && <>
      <section><h2>Mon rythme</h2>
        {sport && sport.regle.type === "semaine" && <div className="champ"><span>Séances de sport par semaine</span><Choix label="Séances" valeur={sport.regle.fois} options={[1, 2, 3, 4, 5, 6].map((n) => [n, String(n)])} sur={(fois) => ecrire([changerFrequence("sport", { ...sport.regle, fois }, auj), regler({}, d, "sport")])} /><small>{dejaDit("sport")} {confirmer("sport")}</small></div>}
        {jap && <Champ label="Minutes de japonais par jour" aide={<>{dejaDit("minutes")} {confirmer("minutes")}</>}><Saisie inputMode="numeric" valeur={String(jap.regle.minutes ?? "")} lire={(s) => lireEntier(1, 600)(s) ?? undefined} sur={(minutes) => ecrire([changerFrequence("japonais", { ...jap.regle, minutes: minutes as number }, auj), regler({}, d, "minutes")])} erreur="Entre 1 et 600 minutes." /></Champ>}
        <div className="champ"><span>Chaque semaine, je fais</span><Choix label="Contenu" valeur={lireContenu(r)} options={[["stream", MOTS.stream.un], ["video", MOTS.video.un]]} sur={(contenu) => ecrire(regler({ contenu }, d, "contenu"))} /><small>Changer ne remet pas ta streak à zéro.</small></div>
        <div className="champ"><span>{motsDe(r).jour}</span><Choix label="Jour" valeur={r.jourPublication ?? 6} options={JOURS.map((j, i) => [i, j])} sur={(jourPublication) => ecrire(regler({ jourPublication }, d, "jour"))} /><small>{dejaDit("jour")} {confirmer("jour")}</small></div>
        <Champ label="Début de la semaine 1" aide="Les semaines vont du lundi au dimanche."><input type="date" value={r.semaine1 ?? SEMAINE1_DEFAUT} onChange={(e) => estJour(e.target.value) && ecrire(regler({ semaine1: e.target.value }))} /></Champ>
      </section>
      <section><h2>Voyage et épargne</h2><p className="note">Destination, dates et voyageurs se règlent dans la page <a className="discret" href="#voyage">Voyage</a>, les cagnottes dans <a className="discret" href="#budget">Budget</a>.</p>
        {!d.versements.some((v) => v.depart) && <Champ label="Déjà de côté (€)"><Saisie inputMode="decimal" valeur={texteCentimes(r.epargneCts)} lire={argent} sur={(epargneCts) => ecrire(regler({ epargneCts }, d, "epargneCts"))} erreur="Un montant, par exemple 350 ou 350,50." placeholder="Je ne sais pas encore" /></Champ>}
        <Champ label="Épargne prévue par mois (€)" aide="Pas de revenus pour l'instant ? Mets 0. Ensuite, Cap prendra ton épargne réelle."><Saisie inputMode="decimal" valeur={texteCentimes(r.epargneMoisCts)} lire={argent} sur={(epargneMoisCts) => ecrire(regler({ epargneMoisCts }, d, "epargneMoisCts"))} erreur="Un montant, par exemple 100." placeholder="Je ne sais pas encore" /></Champ>
      </section>
      <section><h2>Rappels</h2>
        <div className="champ"><span>Avant un créneau</span><Choix label="Avant un créneau" valeur={r.rappelMin === undefined ? 10 : r.rappelMin ?? -1} options={[[-1, "Aucun"], [0, "À l'heure"], [5, "5 min"], [10, "10 min"], [30, "30 min"], [60, "1 h"]]} sur={(v) => { ecrire(regler({ rappelMin: v < 0 ? null : v })); demanderNotifs().then(voirNotifs); }} /></div>
        <div className="champ"><span>Rappel du soir, s'il reste une tâche du jour</span><Choix label="Rappel du soir" valeur={r.rappelSoir ?? -1} options={[[-1, "Aucun"], ...[18, 19, 20, 21, 22].map((h) => [h * 60, `${h} h`] as [number, string])]} sur={(v) => { ecrire(regler({ rappelSoir: v < 0 ? null : v })); demanderNotifs().then(voirNotifs); }} /></div>
        {notifs === "a-demander" && <button className="bouton" onClick={() => demanderNotifs().then(voirNotifs)}>Autoriser les notifications</button>}
        {notifs === "non" && <p className="note">Les notifications sont bloquées : autorise-les dans les réglages d'Android, à la page de l'application.</p>}
      </section>
      <section><h2>Jokers</h2><p className="note">Un changement vaut à partir de cette semaine. Le passé ne bouge pas.</p>
        <div className="champ"><span>Un joker gagné toutes les</span><Choix label="Un joker toutes les" valeur={joker.tous} options={[2, 3, 4, 6, 8].map((n) => [n, `${n} semaines`])} sur={(tous) => poserJoker({ tous })} /></div>
        <div className="champ"><span>En réserve, au maximum</span><Choix label="Maximum" valeur={joker.max} options={[0, 1, 2, 3].map((n) => [n, String(n)])} sur={(max) => poserJoker({ max })} /></div>
      </section>
      </>}
      {onglet === "apparence" && <>
      <section><h2>Thème</h2><p className="note">Chaque appareil garde le sien.</p>
        <div className="themes" role="group" aria-label="Thème">{HABILLAGES.map((h) => <button key={h.id} aria-label={h.nom} aria-pressed={h.id === habillage.id} onClick={() => { poserHabillage(h.id); appliquerTheme(); }}><span className="theme-vue" style={{ background: h.couleurs[0] }}>{h.couleurs.slice(1).map((c) => <i key={c} style={{ background: c }} />)}</span><strong>{h.nom}</strong><small>{h.detail}</small></button>)}</div>
        {!habillage.anime && <Choix label="Clair ou sombre" valeur={theme} options={[["systeme", "Comme l'appareil"], ["clair", "Clair"], ["sombre", "Sombre"]]} sur={(t) => { setTheme(t); appliquerTheme(t); }} />}</section>
      <section><h2>Taille du texte</h2><Choix label="Taille du texte" valeur={taille} options={[[1, "Normale"], [1.12, "Grande"], [1.25, "Très grande"]]} sur={(t) => { setTaille(t); appliquerTaille(t); }} /></section>
      {habillage.anime && <section><h2>Sons</h2><p className="note">Changement de page, tâche cochée, palier atteint.</p><Choix label="Sons" valeur={volume} options={VOLUMES} sur={(v) => { poserVolume(v); setVolume(v); son("coche", 2); }} /></section>}
      <Demo />
      </>}
      {onglet === "appareils" && <>
      <Synchro />
      <ReglageMaj version={version} />
      </>}
      {onglet === "donnees" && <>
      <section><h2>Sauvegardes</h2><p className="note">Une par jour, les 7 dernières sont gardées. Cap en fait aussi une avant chaque restauration ou remise à zéro.</p>
        <ul className="sauv">{sauv.map((s) => <li key={s.nom}><span>{s.avant ? "Copie de sécurité, " + dateLongue(s.date).toLowerCase() : dateLongue(s.date)}<small>à {new Date(s.le).toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit" })}</small></span><button className="bouton" onClick={() => tenter(async () => setARemettre({ titre: `la sauvegarde du ${dateLongue(s.date).toLowerCase()}`, cs: await stockage.lireSauvegarde(s.nom) }))}>Restaurer</button></li>)}</ul>
        <div className="rang actions"><button className="bouton" onClick={() => tenter(async () => { await stockage.sauver(); await rafraichir(); avis("Sauvegarde faite."); })}>Sauvegarder maintenant</button><button className="bouton" onClick={() => tenter(async () => { if (await stockage.exporter()) avis("Données exportées."); })}>Exporter</button><button className="bouton" onClick={() => tenter(async () => { const cs = await stockage.choisirFichier(); if (cs) setARemettre({ titre: "ce fichier", cs }); })}>Restaurer un fichier</button>{pc && <button className="discret" onClick={() => pc!.ouvrirDossier()}>Ouvrir le dossier</button>}</div>
      </section>
      <section><h2>Repartir de zéro</h2><p className="note">Efface tout et repose les questions du premier lancement. Une copie de sécurité est gardée dans les sauvegardes.</p><button className="bouton" onClick={() => setZero(true)}>Remettre à zéro</button></section>
      </>}
      <p className="note">{APP_NAME} {version}. Tes données restent sur tes appareils.</p>
      {zero && <Fenetre titre="Tout remettre à zéro ?" fermer={() => setZero(false)}><p>Objectifs, streaks, budget, voyage et notes seront vidés{synchro.genre === "coupee" ? "" : ", sur tous tes appareils reliés"}. Ton thème et tes sons ne changent pas. Pour tout retrouver : Réglages, Données, puis « Copie de sécurité ».</p><div className="rang actions"><button className="principal" onClick={() => tenter(async () => { await remettreAZero(); })}>Remettre à zéro</button><button className="bouton" data-focus onClick={() => setZero(false)}>Annuler</button></div></Fenetre>}
      {aRemettre && <Fenetre titre={`Restaurer ${aRemettre.titre} ?`} fermer={() => setARemettre(null)}><p>Tes données reviendront à cet état. L'état actuel est d'abord sauvegardé à part.</p><div className="rang actions"><button className="principal" onClick={() => tenter(async () => { await restaurer(aRemettre.cs); setARemettre(null); avis("Sauvegarde restaurée."); })}>Restaurer</button><button className="bouton" onClick={() => setARemettre(null)}>Annuler</button></div></Fenetre>}
    </div>
  );
}
