import { type ReactNode, useEffect, useRef, useState } from "react";
import { type Jour, plus } from "../core/dates";
import { son } from "../themes/sons";

const P: Record<string, string> = {
  accueil: "M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM15.5 8.5l-2 5-5 2 2-5z",
  objectifs: "M5 21V4M5 4h13l-3 4.5L18 13H5",
  sport: "M6 7v10M3 9.5v5M18 7v10M21 9.5v5M6 12h12",
  semaine: "M4 6h16v14H4zM4 10.500h16M8.500 3.500v4M15.500 3.500v4",
  budget: "M4 7.500h14.500a1.500 1.500 0 0 1 1.500 1.500v9a1.500 1.500 0 0 1-1.500 1.500H5.500A1.500 1.500 0 0 1 4 18zM4 7.500A2 2 0 0 1 6 5.500h11M16 13.500h.01",
  voyage: "M10.500 13.500L4 11.500l1.200-1.200 6.300.2L16 6c1-1 3-1.500 3.500-1s0 2.500-1 3.500l-4.500 4.500.2 6.300L13 20.500z",
  bilan: "M5 4h14v16H5zM9 15v-3M12 15V8.500M15 15v-5",
  plusdepages: "M5 12h.01M12 12h.01M19 12h.01",
  video: "M3 6h12v12H3zM15 10.5l6-3.5v10l-6-3.5",
  japonais: "M4 6h16M7 6v14M17 6v14M5 11h14M12 6v5",
  reglages: "M4 7h9M17 7h3M4 17h3M11 17h9M15 4.5v5M9 14.5v5",
  repas: "M4 11h16a8 8 0 0 1-5 7.4V20H9v-1.600A8 8 0 0 1 4 11zM9 8c0-1.500 1.500-1.500 1.500-3M13.500 8c0-1.500 1.500-1.500 1.500-3",
  etoile: "M12 3.500l2.600 5.400 5.900.8-4.300 4.100 1 5.900-5.200-2.800-5.200 2.800 1-5.900-4.300-4.100 5.900-.8z",
  check: "M5 12.5l4.5 4.5L19 7.5",
  plus: "M12 5v14M5 12h14",
  gauche: "M15 18l-6-6 6-6",
  droite: "M9 18l6-6-6-6",
  fermer: "M18 6L6 18M6 6l12 12",
  joker: "M12 3l7.5 3v5.5c0 4.5-3 8-7.5 9.5-4.500-1.500-7.500-5-7.500-9.500V6z",
  lien: "M14 5h5v5M19 5l-8 8M17 14v5H5V7h5",
};
export const Icone = ({ n, t = 18 }: { n: string; t?: number }) => (
  <svg width={t} height={t} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={P[n]} /></svg>
);

export function Choix<T extends string | number>({ options, valeur, sur, label }: { options: [T, string][]; valeur: T | null; sur: (v: T) => void; label: string }) {
  return (
    <div className="choix" role="group" aria-label={label}>
      {options.map(([v, l]) => <button type="button" key={v} aria-pressed={v === valeur} onClick={() => sur(v)}>{l}</button>)}
    </div>
  );
}
export const ChoixJour = ({ auj, valeur, sur }: { auj: Jour; valeur: Jour; sur: (j: Jour) => void }) => (
  <Choix label="Jour" options={[[auj, "Aujourd'hui"], [plus(auj, -1), "Hier"]]} valeur={valeur} sur={sur} />
);

export function Champ({ label, aide, children }: { label: string; aide?: ReactNode; children: ReactNode }) {
  return <label className="champ"><span>{label}</span>{children}{aide && <small>{aide}</small>}</label>;
}

/** Champ texte enregistré quand on le quitte. « lire » renvoie undefined si la saisie n'est pas valable. */
export function Saisie<T>({ valeur, lire, sur, erreur, ...p }: { valeur: string; lire: (s: string) => T | undefined; sur: (v: T) => void; erreur?: string } & Omit<React.InputHTMLAttributes<HTMLInputElement>, "value" | "onChange">) {
  const [s, setS] = useState(valeur);
  const [ko, setKo] = useState(false);
  useEffect(() => setS(valeur), [valeur]);
  return (
    <>
      <input {...p} value={s} aria-invalid={ko} onChange={(e) => { setS(e.target.value); setKo(false); }}
        onKeyDown={(e) => e.key === "Enter" && e.currentTarget.blur()}
        onBlur={(e) => { const s = e.currentTarget.value; if (s === valeur) return; const v = lire(s.trim()); if (v === undefined) setKo(true); else sur(v); }} />
      {ko && <small className="erreur" role="alert">{erreur ?? "Valeur non reconnue."}</small>}
    </>
  );
}
export const lireEntier = (min: number, max: number) => (s: string): number | null | undefined => {
  if (!s) return null;
  const n = Number(s);
  return Number.isInteger(n) && n >= min && n <= max ? n : undefined;
};
/** « 72,4 » kg -> 72400 g */
export const lireKg = (s: string): number | null | undefined => {
  if (!s) return null;
  const n = Math.round(Number(s.replace(",", ".")) * 1000);
  return n >= 20000 && n <= 400000 ? n : undefined;
};
export const kg = (g: number, d = 1) => (g / 1000).toLocaleString("fr-FR", { minimumFractionDigits: d, maximumFractionDigits: d });

export function Fenetre({ titre, fermer, children }: { titre: string; fermer: () => void; children: ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => { son("ouvre"); ref.current?.showModal(); ref.current?.querySelector<HTMLElement>("[data-focus]")?.focus(); }, []);
  return (
    <dialog ref={ref} className="fenetre" aria-label={titre} onCancel={(e) => { e.preventDefault(); fermer(); }} onMouseDown={(e) => e.target === ref.current && fermer()}>
      <div className="fenetre-corps">
        <header><h2>{titre}</h2><button className="rond" aria-label="Fermer" onClick={fermer}><Icone n="fermer" /></button></header>
        {children}
      </div>
    </dialog>
  );
}
export const pluriel = (n: number, mot: string) => `${n} ${mot}${n > 1 ? "s" : ""}`;
export const couleur = (n: number) => ({ "--c": `var(--serie-${n})` }) as React.CSSProperties;
