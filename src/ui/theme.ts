import { registerPlugin, SystemBars, SystemBarsStyle } from "@capacitor/core";
import { lireHabillage } from "../themes";

const mobile = !!window.Capacitor?.isNativePlatform?.();
const Icone = registerPlugin<{ poser(o: { theme: string; fond: string; sombre: boolean }): Promise<void> }>("Icone");

export type Theme = "systeme" | "clair" | "sombre";
const mq = matchMedia("(prefers-color-scheme: dark)");
export const lireTheme = () => (localStorage.getItem("cap.theme") as Theme) || "systeme";
export function appliquerTheme(t: Theme = lireTheme()) {
  localStorage.setItem("cap.theme", t);
  const h = lireHabillage(), r = document.documentElement.dataset;
  r.habillage = h.id;
  // Un thème animé impose sa clarté ; seul le classique suit le choix clair ou sombre.
  r.theme = h.sombre || (!h.anime && (t === "sombre" || (t === "systeme" && mq.matches))) ? "dark" : "light";
  const css = getComputedStyle(document.documentElement), lire = (v: string) => css.getPropertyValue(v).trim().replace(/^#(.)(.)(.)$/, "#$1$1$2$2$3$3"); // la fabrication raccourcit #000000 en #000, refusé par la barre de titre
  window.capPC?.barre(lire("--barre"), lire("--text"), h.id);
  if (mobile) SystemBars.setStyle({ style: r.theme === "dark" ? SystemBarsStyle.Dark : SystemBarsStyle.Light }).catch(() => {}).then(() => Icone.poser({ theme: h.id, fond: lire("--barre"), sombre: r.theme === "dark" })).catch(() => {});
}
/** Agrandit toute l'interface. Chaque appareil garde le sien. */
export const lireTaille = () => { const t = Number(localStorage.getItem("cap.taille")); return t >= 1 && t <= 1.5 ? t : 1; };
export function appliquerTaille(t = lireTaille()) { localStorage.setItem("cap.taille", String(t)); document.getElementById("root")!.style.zoom = String(t); document.documentElement.style.setProperty("--zoom", String(t)); }
mq.addEventListener("change", () => appliquerTheme());
