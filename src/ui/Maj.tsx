import { installerMaj, plusTard, useMaj, verifierMaj } from "../store/maj";
import { mobile, pc } from "../store/stockage";
import { Icone } from "./base";

const phrase = (m: ReturnType<typeof useMaj>) => m.erreur ? `La mise à jour a échoué : ${m.erreur}` : m.phase === "telechargement" ? `Téléchargement de la version ${m.version}, ${Math.round(m.part * 100)} %` : m.phase === "installation" ? "Installation. L'application va redémarrer." : m.phase === "autorisation" ? "Autorise l'installation dans la page qui s'est ouverte, puis touche à nouveau « Mettre à jour »." : `La version ${m.version} est prête.`;
const libre = (m: ReturnType<typeof useMaj>) => m.phase === "repos" || m.phase === "autorisation";
/** Le bandeau, sur toutes les pages. */
export function BandeauMaj() {
  const m = useMaj();
  if (!m.version || m.plusTard) return null;
  return <div className="maj" role="status"><span>{phrase(m)}</span>{libre(m) && <><button className="principal" onClick={installerMaj}>Mettre à jour</button><button className="rond" aria-label="Plus tard" onClick={plusTard}><Icone n="fermer" /></button></>}</div>;
}
export function ReglageMaj({ version }: { version: string }) {
  const m = useMaj();
  if (!pc && !mobile) return null;
  return <section><h2>Mise à jour</h2>
    <p>{m.version ? phrase(m) : `Tu as la version ${version}.${m.vuLe ? " Aucune version plus récente trouvée." : ""}`}</p>{m.version && m.notes && <p className="note maj-notes">{m.notes}</p>}
    <div className="rang actions">{m.version ? libre(m) && <button className="principal" onClick={installerMaj}>Mettre à jour</button> : <button className="bouton" onClick={verifierMaj}>Rechercher</button>}</div></section>;
}
