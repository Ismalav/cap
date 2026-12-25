import { useState } from "react";
import { demarrer, type Reponses } from "../core/actions";
import { lireCentimes } from "../core/argent";
import { JOURS } from "../core/dates";
import { SEMAINE1_DEFAUT } from "../core/types";
import { APP_NAME } from "../config";
import { Relier } from "../ui/Relier";
import { pc } from "../store/stockage";
import { ecrireDebut, useVue } from "../store/store";
import { Choix } from "../ui/base";

type Q = { cle: keyof Reponses; court: string; titre: string; aide: string; choix?: [number | string, string][]; texte?: string; lire: (s: string) => any; suffixe?: string; defaut: string };
const entier = (min: number, max: number) => (s: string) => (/^\d+$/.test(s) && +s >= min && +s <= max ? +s : null);
const mot = (s: string) => (s && s.length <= 80 ? s : null);
export const QUESTIONS: Q[] = [
  { cle: "sport", court: "séances de sport", titre: "Combien de séances de sport par semaine ?", aide: "Compte ce que tu peux tenir une semaine chargée.", choix: [1, 2, 3, 4, 5, 6].map((n) => [n, String(n)]), lire: entier(1, 14), defaut: "3 séances" },
  { cle: "minutes", court: "minutes de japonais", titre: "Combien de minutes de japonais par jour ?", aide: "Un petit rythme tenu tous les jours marche mieux qu'un gros.", choix: [5, 10, 15, 20, 30, 45].map((n) => [n, `${n} min`]), texte: "Autre durée", lire: entier(1, 600), suffixe: "min", defaut: "15 minutes" },
  { cle: "contenu", court: "stream ou vidéo", titre: "Que veux-tu faire chaque semaine ?", aide: "Au moins un par semaine. Tu pourras changer quand tu veux, sans perdre ta streak.", choix: [["stream", "Un stream"], ["video", "Une vidéo"]], lire: mot, defaut: "un stream" },
  { cle: "jour", court: "jour du stream ou de la vidéo", titre: "Quel jour, en général ?", aide: "C'est un repère : un autre jour de la semaine compte aussi.", choix: JOURS.map((j, i) => [i, j]), lire: entier(0, 6), defaut: "dimanche" },
  { cle: "destination", court: "ville au Japon", titre: "Où veux-tu aller au Japon ?", aide: "Tu pourras ajouter d'autres villes et des nuits dans chacune.", choix: ["Tokyo", "Osaka", "Kyoto", "Japon en général"].map((v) => [v, v]), texte: "Autre ville", lire: mot, defaut: "Tokyo" },
  { cle: "depart", court: "ville de départ", titre: "De quelle ville pars-tu ?", aide: "Elle servira à chercher le prix des vols.", choix: ["Paris", "Lyon", "Marseille", "Toulouse", "Nice"].map((v) => [v, v]), texte: "Autre ville", lire: mot, defaut: "Paris" },
  { cle: "personnes", court: "nombre de voyageurs", titre: "Vous partez à combien ?", aide: "Toi compris.", choix: [1, 2, 3, 4, 5].map((n) => [n, String(n)]), lire: entier(1, 20), defaut: "1 personne" },
  { cle: "epargneCts", court: "argent déjà de côté", titre: "Combien as-tu déjà de côté ?", aide: "Une estimation suffit. Ce montant reste sur tes appareils.", texte: "Montant", suffixe: "€", lire: lireCentimes, defaut: "rien, à remplir plus tard" },
  { cle: "epargneMoisCts", court: "épargne par mois", titre: "Combien penses-tu épargner par mois ?", aide: "Pas de revenus pour l'instant ? Mets 0, tu changeras plus tard.", texte: "Montant par mois", suffixe: "€", lire: lireCentimes, defaut: "rien, à remplir plus tard" },
];

export default function Bienvenue() {
  const { auj } = useVue();
  const [i, setI] = useState(0);
  const [rep, setRep] = useState<Partial<Reponses>>({});
  const [txt, setTxt] = useState("");
  const [ko, setKo] = useState(false);
  const q = QUESTIONS[i];
  const val = rep[q.cle] ?? null;
  const aller = (r: Partial<Reponses>, n: number) => {
    setRep(r); setTxt(""); setKo(false);
    if (n < QUESTIONS.length) setI(n);
    else ecrireDebut(demarrer(Object.fromEntries(QUESTIONS.map((x) => [x.cle, r[x.cle] ?? null])) as any, auj, SEMAINE1_DEFAUT));
  };
  const suite = () => {
    if (!txt.trim()) return val === null ? setKo(true) : aller(rep, i + 1);
    const v = q.lire(txt.trim());
    if (v === null) setKo(true);
    else aller({ ...rep, [q.cle]: v }, i + 1);
  };
  return (
    <div className="bienvenue">
      <form key={q.cle} onSubmit={(e) => { e.preventDefault(); suite(); }}>
        <p className="etape">{i === 0 ? `Bienvenue dans ${APP_NAME}. ` : ""}Question {i + 1} sur {QUESTIONS.length}</p>
        <progress max={QUESTIONS.length} value={i + 1} aria-label="Avancement" />
        <h1>{q.titre}</h1>
        <p>{q.aide}</p>
        {q.choix && <Choix label={q.titre} options={q.choix} valeur={txt ? null : (val as any)} sur={(v) => { setTxt(""); setKo(false); setRep({ ...rep, [q.cle]: v }); }} />}
        {q.texte && <label className="champ"><span>{q.texte}</span><span className="avec-suffixe"><input autoFocus={!q.choix} value={txt} inputMode={q.suffixe ? "decimal" : "text"} onChange={(e) => { setTxt(e.target.value); setKo(false); }} />{q.suffixe}</span></label>}
        {ko && <p className="erreur" role="alert">{txt ? "Cette réponse n'est pas reconnue. Vérifie-la, ou passe la question." : "Choisis une réponse, ou passe la question."}</p>}
        <div className="rang actions">
          <button className="principal">{i === QUESTIONS.length - 1 ? "Commencer" : "Continuer"}</button>
          <button type="button" className="bouton" onClick={() => aller({ ...rep, [q.cle]: null }, i + 1)}>Je ne sais pas encore</button>
          {i > 0 && <button type="button" className="discret" onClick={() => { setTxt(""); setKo(false); setI(i - 1); }}>Retour</button>}
        </div>
        {i === 0 && !pc && <Relier />}
        <small>Si tu passes : {q.defaut}. Tout se change ensuite dans les réglages.</small>
      </form>
    </div>
  );
}
