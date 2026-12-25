import { lireHabillage } from "../themes";
import { Tete } from "../ui/Tete";
import { useEffect, useRef, useState } from "react";
import { regler } from "../core/actions";
import { jourMois, lundi, numeroSemaine, plus } from "../core/dates";
import { choisis, elements } from "../core/resume";
import { SEMAINE1_DEFAUT } from "../core/types";
import { partagerFichier } from "../store/stockage";
import { avis, ecrire, useVue } from "../store/store";
import { Choix, Champ, Icone } from "../ui/base";
import { dessiner, type Fond, type Format } from "../ui/image";

export default function Resume() {
  const { d, suivis, auj } = useVue();
  // Le lundi, on raconte plutôt la semaine qui vient de finir.
  const [l, setL] = useState(lundi(auj) === auj ? plus(auj, -7) : lundi(auj));
  const [format, setFormat] = useState<Format>("16:9");
  const [fond, setFond] = useState<Fond>(({ nuit: "violet", bleue: "bleue", encre: "encre", classique: "nuit" } as const)[lireHabillage().id]);
  const n = numeroSemaine(l, d.reglages.semaine1 ?? SEMAINE1_DEFAUT);
  const auto = n >= 1 ? `Semaine ${n}` : "Ma semaine";
  const [titre, setTitre] = useState<string | null>(null);
  const tous = elements(d, suivis, l);
  const vus = choisis(tous, d.reglages.resume);
  const cles = vus.map((e) => e.cle);
  const ref = useRef<HTMLCanvasElement>(null);
  const sous = `${l.slice(0, 7) === plus(l, 6).slice(0, 7) ? jourMois(l).split(" ")[0] : jourMois(l)} au ${jourMois(plus(l, 6))}`;
  useEffect(() => {
    let ok = true;
    document.fonts.load(`700 40px "${fond === "violet" ? "Archivo" : fond === "bleue" ? "Inter Tight" : fond === "encre" ? "Host Grotesk" : "Bricolage Grotesque"} Variable"`).then(() => ok && ref.current && dessiner(ref.current, { format, fond, titre: titre?.trim() || auto, sous, elements: vus, suivis, jour: l }));
    return () => { ok = false; };
  });
  const basculer = (cle: string) => {
    // On part de tout ce qui est coché, y compris ce qui n'existe pas cette semaine-là.
    const base = d.reglages.resume ?? cles;
    ecrire(regler({ resume: base.includes(cle) ? base.filter((x) => x !== cle) : [...base, cle] }));
  };
  const exporter = async () => {
    const nom = `${(titre?.trim() || auto).toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9]+/g, "-")}-${format.replace(":", "x")}.png`;
    if (await partagerFichier(nom, ref.current!.toDataURL("image/png").split(",")[1], "base64")) avis("Image prête.");
  };
  const case_ = (e: (typeof tous)[number]) => <li key={e.cle}><button aria-pressed={cles.includes(e.cle)} onClick={() => basculer(e.cle)}><span className="case"><Icone n="check" t={14} /></span>{e.valeur === "✓" || e.valeur === "–" ? "" : e.valeur + " "}{e.texte}</button></li>;
  return (
    <>
      <Tete n="bilan"><div><h1>Résumé</h1><p>L'image de ta semaine, à glisser dans ta vidéo.</p></div><button className="principal" disabled={!vus.length} onClick={exporter}>Exporter en PNG</button></Tete>
      <div className="resume">
        <div className={"resume-image" + (format === "9:16" ? " haut" : "")}><canvas ref={ref} role="img" aria-label={`${titre?.trim() || auto} : ${vus.map((e) => `${e.valeur} ${e.texte}`).join(", ")}`} /></div>
        <div>
          <div className="champ"><span>Semaine</span><div className="sem-nav"><button className="rond" aria-label="Semaine précédente" onClick={() => setL(plus(l, -7))}><Icone n="gauche" /></button><strong>{sous}</strong><button className="rond" aria-label="Semaine suivante" disabled={l >= lundi(auj)} onClick={() => setL(plus(l, 7))}><Icone n="droite" /></button></div></div>
          <div className="champ"><span>Format</span><Choix label="Format" valeur={format} options={[["16:9", "16:9, YouTube"], ["9:16", "9:16, vertical"]]} sur={setFormat} /></div>
          <div className="champ"><span>Fond</span><Choix label="Fond" valeur={fond} options={[["violet", "Nuit violette"], ["bleue", "Heure bleue"], ["encre", "Encre noire"], ["nuit", "Bleu nuit"], ["clair", "Blanc"]]} sur={setFond} /></div>
          <Champ label="Titre"><input value={titre ?? auto} maxLength={40} onChange={(e) => setTitre(e.target.value)} /></Champ>
          <div className="champ"><span>Ce qui apparaît</span><ul className="cases">{tous.filter((e) => !e.prive).map(case_)}</ul></div>
          {tous.some((e) => e.prive) && <div className="champ"><span>Privé, masqué par défaut</span><ul className="cases">{tous.filter((e) => e.prive).map(case_)}</ul></div>}
        </div>
      </div>
    </>
  );
}
