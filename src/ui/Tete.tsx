// Le haut de chaque page. En thème classique : un titre. En thème animé : un bandeau avec sa scène 3D.
import { type ReactNode, useEffect, useRef, useSyncExternalStore } from "react";
import { estEveillee, moteurCharge, suivreEveil } from "../themes/eveil";
import { useHabillage } from "../themes";
import { JP } from "../themes/mots";
import { son } from "../themes/sons";
import type { NomScene } from "../themes/outils3d";

export function Scene({ n, valeur = 0 }: { n: NomScene; valeur?: number }) {
  const ref = useRef<HTMLDivElement>(null), { id } = useHabillage(), eveillee = useSyncExternalStore(suivreEveil, estEveillee);
  useEffect(() => { if (n === "palier") son("palier"); }, [n]);
  useEffect(() => {
    if (!eveillee) return;
    let mort = false, fin = () => {};
    // three.js n'est chargé que si le thème en a besoin. Sans 3D sur l'appareil, le bandeau reste uni et lisible.
    import("../themes/moteur").then((m) => (moteurCharge(), n === "palier" ? m.monterPalier(id) : m.monterBandeau(id, n, valeur))).then((monter) => { if (!mort) fin = monter(ref.current!); }).catch((e) => console.info("Pas de 3D :", e?.message));
    return () => { mort = true; fin(); };
  }, [id, n, valeur, eveillee]);
  return <div className="scene" ref={ref} aria-hidden="true" />;
}
export function Tete({ n, valeur, children }: { n: NomScene; valeur?: number; children: ReactNode }) {
  const anime = useHabillage().anime, jp = JP[n];
  return (
    <header className={"tete tete-" + n}>
      {anime && <><Scene n={n} valeur={valeur} />{jp && <div className="tete-jp" lang="ja" title={jp[1]}>{[...jp[0]].map((c, k) => <i key={k} style={{ "--k": k } as React.CSSProperties}>{c}</i>)}</div>}</>}
      {children}
    </header>
  );
}
