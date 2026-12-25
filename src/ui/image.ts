// Dessine le résumé sur un canevas à la taille exacte de l'image exportée.
import { type Jour, JOURS_1, lundi, plus } from "../core/dates";
import type { Suivi } from "../core/modele";
import type { Element } from "../core/resume";

export type Format = "16:9" | "9:16";
export const TAILLES: Record<Format, [number, number]> = { "16:9": [1920, 1080], "9:16": [1080, 1920] };
const FONDS = {
  nuit: { fond: "#10233d", texte: "#f4f7fb", doux: "#9db2cd", piste: "rgba(255,255,255,.16)", series: ["#4a9bf2", "#ff7f3f", "#14c79f", "#f2ab1e", "#f281b0", "#35c24a", "#a497f5", "#f57072"] },
  violet: { fond: "#000000", texte: "#dcd1ff", doux: "#9d8dd0", piste: "#3d2c78", series: Array(8).fill("#a488ff") as string[] },
  bleue: { fond: "#0a1f8a", texte: "#ffffff", doux: "#a9d4ff", piste: "rgba(255,255,255,.2)", series: Array(8).fill("#ffffff") as string[] },
  encre: { fond: "#efefec", texte: "#0d0d0d", doux: "#4a4a47", piste: "rgba(13,13,13,.3)", series: Array(8).fill("#0d0d0d") as string[] },
  clair: { fond: "#ffffff", texte: "#1d2b3f", doux: "#62707f", piste: "rgba(29,43,63,.14)", series: ["#257de0", "#f47230", "#00a585", "#d99400", "#e0679a", "#008a17", "#6a4ce2", "#e03b3c"] },
};
export type Fond = keyof typeof FONDS;

export function dessiner(c: HTMLCanvasElement, o: { format: Format; fond: Fond; titre: string; sous: string; elements: Element[]; suivis: Suivi[]; jour: Jour }) {
  const [W, H] = TAILLES[o.format], p = FONDS[o.fond], x = c.getContext("2d")!;
  c.width = W; c.height = H;
  const haut = o.format === "9:16";
  const police = (t: number, g = 700) => `${g} ${t}px ${o.fond === "violet" ? '"Archivo Variable"' : o.fond === "bleue" ? '"Inter Tight Variable"' : o.fond === "encre" ? '"Host Grotesk Variable"' : '"Bricolage Grotesque Variable"'}, "Segoe UI", sans-serif`;
  const teinte = (n: number | null) => (n ? p.series[n - 1] : p.doux);
  x.fillStyle = p.fond; x.fillRect(0, 0, W, H);
  if (o.fond === "bleue") {
    const f = x.createLinearGradient(0, H, W, 0); f.addColorStop(0, "#040b33"); f.addColorStop(1, "#1546e0"); x.fillStyle = f; x.fillRect(0, 0, W, H);
    const bande = (de: number, l: number, c: string) => { x.fillStyle = c; x.beginPath(); x.moveTo(de + H * 0.3, 0); x.lineTo(de + l + H * 0.3, 0); x.lineTo(de + l - H * 0.06, H); x.lineTo(de - H * 0.06, H); x.fill(); };
    if (haut) { bande(W * 0.62, 26, "#56cdf7"); bande(W * 0.7, 8, "#fff"); } else { bande(W * 0.4, 30, "#56cdf7"); bande(W * 0.43, 8, "#fff"); }
  }
  // Marges larges : en vertical, le haut et le bas sont couverts par les boutons des applis vidéo.
  const g = haut ? 96 : 130;
  const largeur = haut ? W - 2 * g : 860;
  const ajuste = (t: string, max: number, taille: number, poids?: number) => { let s = taille; do { x.font = police(s, poids); s -= 2; } while (x.measureText(t).width > max && s > 20); return s + 2; };
  x.textBaseline = "alphabetic"; x.textAlign = "left"; x.fillStyle = p.texte;
  let y = haut ? 330 : 270;
  ajuste(o.titre, largeur, haut ? 150 : 140, 750); x.fillText(o.titre, g - 6, y);
  x.fillStyle = p.doux; x.font = police(haut ? 44 : 40, 500); y += haut ? 72 : 66; x.fillText(o.sous, g, y);

  // La rose
  const R = haut ? 330 : 390, cx = haut ? W / 2 : W - g - R + 10, cy = haut ? 830 : H / 2;
  const pas = (2 * Math.PI) / 7, l = o.suivis.filter((s) => o.elements.some((e) => e.cle === s.o.id)).slice(0, 5), d0 = lundi(o.jour);
  const ep = Math.min(52, (R * 0.62) / Math.max(l.length, 1) - 14);
  x.lineCap = "round";
  const pointes = l.map((_, k) => 1 + k * 0.28), total = pointes.reduce((a, b) => a + b, 0) || 1; let base = R * 0.16;
  if (o.fond === "bleue" || o.fond === "encre") { // une ligne par objectif, une dalle par jour, penchée ou droite
    const c = (R * 1.9) / 7, h = Math.min(c * 1.1, (R * 1.5) / Math.max(1, l.length)), y0 = cy - (h * l.length) / 2;
    l.forEach((s, k) => { for (let i = 0; i < 7; i++) {
      const fait = (s.faits.get(plus(d0, i)) ?? 0) > 0, x0 = cx - R * 0.95 + i * c, yy = y0 + k * h, d = o.fond === "encre" ? 0 : h * 0.2;
      x.beginPath(); x.moveTo(x0 + d, yy + 6); x.lineTo(x0 + c - 10 + d, yy + 6); x.lineTo(x0 + c - 10 - d, yy + h - 6); x.lineTo(x0 - d, yy + h - 6); x.closePath(); if (o.fond === "encre") { x.fillStyle = x.strokeStyle = "#0d0d0d"; x.lineWidth = 4; fait ? x.fill() : x.stroke(); } else { x.fillStyle = fait ? "#fff" : "rgba(4,11,51,.72)"; x.fill(); }
    } });
    if (l.length) { x.textAlign = "center"; x.textBaseline = "middle"; x.fillStyle = p.texte; x.font = police(34, 800); JOURS_1.forEach((t, i) => x.fillText(t, cx - R * 0.95 + (i + 0.5) * c + h * 0.2, y0 - 34)); }
  } else if (o.fond === "violet") l.forEach((s, k) => {
    const h = (R * 0.7 * pointes[k]) / total / 2, yy = base + h, w = R * (0.085 - (0.045 * k) / Math.max(1, l.length - 1)); base += 2 * h;
    for (let i = 0; i < 7; i++) {
      const fait = (s.faits.get(plus(d0, i)) ?? 0) > 0;
      x.save(); x.translate(cx, cy); x.rotate(i * pas); x.beginPath(); x.moveTo(0, -yy - h + 3); x.lineTo(w, -yy); x.lineTo(0, -yy + h - 3); x.lineTo(-w, -yy); x.closePath();
      if (fait) { x.fillStyle = p.series[0]; x.shadowColor = "#8c64ff"; x.shadowBlur = 22; x.fill(); } else { x.strokeStyle = "#6a50c4"; x.lineWidth = 3; x.stroke(); }
      x.restore();
    }
  });
  else l.forEach((s, k) => {
    const r = R - 40 - ep / 2 - k * (ep + 14), m = 0.05 + ep / 2 / r;
    for (let i = 0; i < 7; i++) {
      const fait = (s.faits.get(plus(d0, i)) ?? 0) > 0;
      x.beginPath(); x.strokeStyle = fait ? teinte(s.o.couleur) : p.piste; x.lineWidth = fait ? ep : 7;
      x.arc(cx, cy, r, i * pas + m - Math.PI / 2, (i + 1) * pas - m - Math.PI / 2); x.stroke();
    }
  });
  if (l.length && o.fond !== "bleue" && o.fond !== "encre") {
    x.textAlign = "center"; x.textBaseline = "middle"; x.fillStyle = p.doux; x.font = police(30, 600);
    const dec = o.fond === "violet" ? 0 : 0.5;
    JOURS_1.forEach((t, i) => x.fillText(t, cx + (R - 8) * Math.sin((i + dec) * pas), cy - (R - 8) * Math.cos((i + dec) * pas)));
  }

  // Les lignes
  x.textAlign = "left"; x.textBaseline = "alphabetic";
  const n = o.elements.length, y0 = haut ? 1290 : n > 4 ? 460 : 540, yMax = haut ? H - 260 : H - 110;
  const pasY = Math.min(haut ? 130 : 128, (yMax - y0) / Math.max(1, n - 1)), T = Math.min(92, pasY * 0.72);
  x.font = police(T);
  const col = Math.min(largeur * 0.55, Math.max(T, ...o.elements.map((e) => (e.valeur === "✓" || e.valeur === "–" ? T * 0.8 : x.measureText(e.valeur).width))));
  o.elements.forEach((e, i) => {
    const yy = y0 + i * pasY;
    x.fillStyle = x.strokeStyle = e.couleur ? teinte(e.couleur) : p.texte;
    if (e.valeur === "✓") { x.lineWidth = T * 0.14; x.lineJoin = "round"; x.beginPath(); x.moveTo(g + 6, yy - T * 0.34); x.lineTo(g + T * 0.28, yy - T * 0.06); x.lineTo(g + T * 0.74, yy - T * 0.62); x.stroke(); }
    else { ajuste(e.valeur, col, T); x.fillText(e.valeur, g, yy); }
    x.fillStyle = p.texte; ajuste(e.texte, largeur - col - T * 0.35, T * 0.62, 550); x.fillText(e.texte, g + col + T * 0.35, yy);
  });
}
