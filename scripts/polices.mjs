// Garde seulement les morceaux de la police japonaise utiles aux mots affichés :  node scripts/polices.mjs
import fs from "node:fs";
const MOTS = "継続は力なり一週間目標貯金日本鍛錬映像語記録設定食事";
const codes = [...MOTS].map((c) => c.codePointAt(0));
const POLICES = [["nuit", "Dela Gothic One", "dela-gothic-one", "index"], ["bleue", "Zen Kaku Gothic New", "zen-kaku-gothic-new", "900"], ["encre", "Zen Kaku Gothic New", "zen-kaku-gothic-new", "700"]];
for (const [theme, nom, paquet, feuille] of POLICES) {
  const css = fs.readFileSync(`node_modules/@fontsource/${paquet}/${feuille}.css`, "utf8"), garde = [];
  for (const [bloc] of css.matchAll(/@font-face\s*{[^}]*}/g)) {
    const f = bloc.match(/files\/([^)"']+\.woff2)/)?.[1], u = bloc.match(/unicode-range:\s*([^;}]+)/)?.[1], g = bloc.match(/font-weight:\s*(\d+)/)?.[1] ?? 400;
    if (f && u && u.split(",").some((r) => { const [a, z] = r.trim().slice(2).split("-").map((x) => parseInt(x, 16)); return codes.some((c) => c >= a && c <= (z || a)); }))
      garde.push(`@font-face { font-family: "${nom}"; font-weight: ${g}; font-display: swap; src: url("@fontsource/${paquet}/files/${f}") format("woff2"); unicode-range: ${u.trim()}; }`);
  }
  fs.writeFileSync(`src/themes/${theme}/police-jp.css`, "/* Fait par scripts/polices.mjs */\n" + garde.join("\n") + "\n");
  console.log(theme, garde.length, "morceaux");
}
