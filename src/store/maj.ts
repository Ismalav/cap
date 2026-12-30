// Nouvelle version de l'appli : le PC demande à Electron, le téléphone lit la page des versions sur GitHub.
import { registerPlugin } from "@capacitor/core";
import { useSyncExternalStore } from "react";
import cfg from "../../app.config.json";
import { demanderNotifs } from "./rappels";
import { mobile, pc } from "./stockage";

export interface EtatMaj { version: string | null; notes: string; phase: "repos" | "telechargement" | "installation" | "autorisation"; part: number; erreur?: string; plusTard?: boolean; vuLe?: number }
const Maj = registerPlugin<{ surveiller(o: { adresse: string }): Promise<void>; installer(o: { url: string; sha256: string }): Promise<{ autorisation: boolean }>; addListener(e: "part", f: (d: { part: number }) => void): Promise<{ remove(): void }> }>("Maj");
let etat: EtatMaj = { version: null, notes: "", phase: "repos", part: 0 }, apk: { url: string; sha256: string } | null = null;
const suiveurs = new Set<() => void>();
const poser = (o: Partial<EtatMaj>) => { etat = { ...etat, ...o }; suiveurs.forEach((f) => f()); };
export const useMaj = () => useSyncExternalStore((f) => { suiveurs.add(f); return () => { suiveurs.delete(f); }; }, () => etat);
export const etatMaj = () => etat;
export const plusTard = () => poser({ plusTard: true });
export const plusRecent = (a: string, b: string) => { const x = a.split(".").map(Number), y = b.split(".").map(Number), i = [0, 1, 2].find((k) => (x[k] || 0) !== (y[k] || 0)); return i !== undefined && (x[i] || 0) > (y[i] || 0); };

const ADRESSE = `https://api.github.com/repos/${cfg.depot}/releases/latest`;
let version = "0";
export async function verifierMaj() {
  try {
    if (pc) poser(await pc.verifierMaj());
    else if (mobile) {
      const r = await fetch(ADRESSE, { cache: "no-store" });
      const j = r.ok ? await r.json() : null, v = String(j?.tag_name ?? "").replace(/^v/, ""), a = j?.assets?.find((x: any) => /\.apk$/i.test(x.name) && /^sha256:/.test(x.digest ?? ""));
      apk = a && plusRecent(v, version) ? { url: a.browser_download_url, sha256: a.digest.slice(7) } : null;
      poser({ version: apk ? v : null, notes: apk ? String(j.body ?? "").slice(0, 2000) : "" });
    }
  } catch { /* hors ligne : on réessaiera */ }
  poser({ vuLe: Date.now() });
}
export async function installerMaj() {
  poser({ erreur: undefined });
  try {
    if (pc) return await pc.installerMaj();
    if (!apk) return;
    poser({ phase: "telechargement", part: 0 });
    const suivi = await Maj.addListener("part", (d) => poser({ part: d.part }));
    try { poser({ phase: (await Maj.installer(apk)).autorisation ? "autorisation" : "repos" }); } finally { suivi.remove(); }
  } catch (e: any) { poser({ phase: "repos", erreur: String(e?.message ?? e).replace(/^.*Error: /, "") }); }
}
/** Android prévient d'une nouvelle version même quand Cap est fermé. L'autorisation n'est demandée qu'une fois. */
export async function surveillerMaj() {
  if (!mobile) return;
  await Maj.surveiller({ adresse: ADRESSE });
  if (localStorage.getItem("cap.notifs-maj")) return;
  localStorage.setItem("cap.notifs-maj", "1");
  await demanderNotifs();
}
export function demarrerMaj(v: string) {
  version = v;
  if (!pc && !mobile) return;
  pc?.surMaj((e) => poser(e));
  setTimeout(verifierMaj, 4000); setInterval(verifierMaj, 4 * 36e5);
  document.addEventListener("visibilitychange", () => { if (!document.hidden && Date.now() - (etat.vuLe ?? 0) > 6e5) verifierMaj(); });
}
