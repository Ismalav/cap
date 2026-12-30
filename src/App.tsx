import { useEffect, useRef, useState } from "react";
import { APP_NAME } from "./config";
import { motsDe } from "./core/contenu";
import type { Suivi } from "./core/modele";
import { fermerAvis, fermerFete, useVue } from "./store/store";
import { couleur, Icone, pluriel } from "./ui/base";
import { useHabillage } from "./themes";
import { couper } from "./themes/effets";
import { Scene } from "./ui/Tete";
import { BandeauMaj } from "./ui/Maj";
import { synchroEnPanne, TemoinMenu, TemoinPassage, useEtatStable } from "./ui/Temoin";
import Budget from "./pages/Budget";
import Voyage from "./pages/Voyage";
import Resume from "./pages/Resume";
import Semaine from "./pages/Semaine";
import Accueil from "./pages/Accueil";
import Bienvenue from "./pages/Bienvenue";
import Japonais from "./pages/Japonais";
import Objectifs from "./pages/Objectifs";
import Repas from "./pages/Repas";
import Reglages from "./pages/Reglages";
import Sport from "./pages/Sport";
import Videos from "./pages/Videos";

// Sur le téléphone, les quatre premières pages sont dans la barre ; les autres sont derrière « Plus ».
const PAGES = [
  ["accueil", "Accueil", Accueil], ["semaine", "Semaine", Semaine], ["objectifs", "Objectifs", Objectifs], ["budget", "Budget", Budget],
  ["voyage", "Voyage", Voyage], ["repas", "Repas", Repas], ["sport", "Sport", Sport], ["video", "Vidéos", Videos], ["japonais", "Japonais", Japonais],
  ["bilan", "Résumé", Resume],
  ["reglages", "Réglages", Reglages],
] as const;
const pagesVisibles = (suivis: Suivi[]) => PAGES.filter(([cle]) => cle !== "japonais" || suivis.some((suivi) => suivi.o.genre === "japonais"));
const Plus = () => { const { d: { reglages: r }, suivis } = useVue(); return <><header className="tete"><h1>Plus</h1></header><ul className="menu">{pagesVisibles(suivis).slice(4).map(([k, nom]) => <li key={k}><a href={"#" + k}><Icone n={k} t={22} />{k === "video" ? motsDe(r).page : nom}<Icone n="droite" /></a></li>)}</ul></>; };

export default function App() {
  const v = useVue();
  const { anime } = useHabillage();
  const synchro = useEtatStable();
  const animeRef = useRef(anime); animeRef.current = anime;
  const [page, setPage] = useState(location.hash.slice(1));
  useEffect(() => {
    let avant = location.hash.slice(1).split("/")[0] || "accueil";
    const poser = () => { setPage(location.hash.slice(1)); document.querySelector("main")?.scrollTo(0, 0); };
    const f = () => { const n = location.hash.slice(1).split("/")[0] || "accueil", autre = n !== avant; avant = n; if (autre && animeRef.current) couper(poser); else poser(); };
    addEventListener("hashchange", f);
    return () => removeEventListener("hashchange", f);
  }, []);
  const k0 = page.split("/")[0];
  const [cle, , Page] = k0 === "plus" ? ["plus", "", Plus] as const : PAGES.find((p) => p[0] === k0) ?? PAGES[0];
  // Objectif japonais supprimé : sa page disparaît du menu.
  const pages = pagesVisibles(v.suivis);
  const secondaire = cle === "plus" || PAGES.findIndex((p) => p[0] === cle) > 3;
  return (
    <>
      {!v.d.reglages.pret ? <Bienvenue /> : (
        <div className="appli">
          <nav aria-label="Pages">
            <div className="marque"><img src="./icones/classique.png" alt="" width="26" height="26" />{APP_NAME}</div>
            {pages.map(([k, titre], i) => { const nom = k === "video" ? motsDe(v.d.reglages).page : titre; return <a key={k} style={{ "--i": i } as React.CSSProperties} href={"#" + k} aria-current={k === cle ? "page" : undefined}><Icone n={k} t={20} /><span>{nom}</span></a>; })}
            <a className="nav-plus" href="#plus" aria-current={secondaire ? "page" : undefined}><Icone n="plusdepages" t={20} /><span>Plus</span>{synchroEnPanne(synchro) && <i className="souci" />}</a>
            <TemoinMenu genre={synchro} />
          </nav>
          <main><BandeauMaj /><div className="page"><Page /></div></main>
          <TemoinPassage genre={synchro} />
        </div>
      )}
      {v.fete && anime && (
        <div className="fete" role="dialog" aria-label="Palier atteint">
          <Scene n="palier" />
          <div className="fete-carte">
            <div className={"fete-n" + (v.fete.n > 99 ? " long" : "")}>{v.fete.n}</div>
            <h2>{v.fete.unite}{v.fete.n > 1 ? "s" : ""} d'affilée</h2>
            <p>{v.fete.nom} : ce palier est à toi, même si la streak s'arrête un jour.</p>
            <button className="principal" autoFocus onClick={fermerFete}>Continuer</button>
          </div>
        </div>
      )}
      {v.fete && !anime && (
        <div className="fete" role="dialog" aria-label="Palier atteint" style={couleur(v.fete.couleur)}>
          <div className="fete-carte">
            <svg viewBox="0 0 200 200" aria-hidden="true">{Array.from({ length: 21 }, (_, i) => <rect key={i} x="97" y="6" width="6" height="26" rx="3" style={{ animationDelay: `${i * 28}ms` }} transform={`rotate(${(i * 360) / 21} 100 100)`} />)}<text x="100" y="122">{v.fete.n}</text></svg>
            <h2>{pluriel(v.fete.n, v.fete.unite)} d'affilée</h2>
            <p>{v.fete.nom} : ce palier est à toi, même si la streak s'arrête un jour.</p>
            <button className="principal" autoFocus onClick={fermerFete}>Continuer</button>
          </div>
        </div>
      )}
      {v.avis && <div key={v.avis.id} className={"avis" + (v.avis.erreur ? " grave" : "")} role={v.avis.erreur ? "alert" : "status"}>{v.avis.texte}{v.avis.erreur && <button className="rond" aria-label="Fermer" onClick={fermerAvis}><Icone n="fermer" /></button>}</div>}
    </>
  );
}
