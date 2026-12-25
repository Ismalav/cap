// Prépare les gravures du thème « Encre noire » : node scripts/gravures.mjs <dossier des originaux>
// Originaux du domaine public (voir CREDITS dans README.md). Nom du fichier = numéro au musée de Cleveland, ou c0 / c2 pour Wikimedia Commons.
import { writeFileSync } from "node:fs";
import sharp from "sharp";

const D = process.argv[2], S = "src/themes/encre/";
// nom : [fichier, gauche, haut, droite, bas, contraste, décalage]. Le cadre retire la marge du papier.
const G = {
  ange: ["104620", 0.03, 0.02, 0.97, 0.97, 1.3, -30], cavaliers: ["113302", 0.04, 0.04, 0.95, 0.95, 1.3, -30], chevalier: ["141637", 0.03, 0.03, 0.97, 0.96, 1.4, -30],
  astre: ["108400", 0.05, 0.04, 0.96, 0.87, 1.4, -30], epee: ["108403", 0.05, 0.03, 0.95, 0.92, 1.4, -35], fleur: ["109192", 0.07, 0.065, 0.925, 0.91, 1.4, -35],
  casque: ["107520", 0.055, 0.04, 0.955, 0.945, 1.45, -30], ballon: ["c2", 0.045, 0.045, 0.96, 0.95, 1.4, -20], lumiere: ["151539", 0.03, 0.035, 0.965, 0.96, 1.5, 0], portrait: ["c0", 0, 0, 1, 1, 1.1, 0],
};
async function lire([f, x0, y0, x1, y1, a, b]) {
  const i = sharp(`${D}/${f}.jpg`), { width: w, height: h } = await i.metadata();
  const c = await i.extract({ left: Math.round(w * x0), top: Math.round(h * y0), width: Math.round(w * (x1 - x0)), height: Math.round(h * (y1 - y0)) }).greyscale().normalise({ lower: 2, upper: 98 }).toBuffer();
  return sharp(c).linear(a, b);
}
for (const [n, g] of Object.entries(G)) { const i = await sharp(await (await lire(g)).toBuffer()).resize({ height: 1100, withoutEnlargement: true }).webp({ quality: 68 }).toFile(`${S}${n}.webp`); console.log(n, i.width, i.height, Math.round(i.size / 1024) + " Ko"); }
// Pour la feuille de style : la bande des tâches faites (trame en noir et blanc purs) et l'image de la semaine.
async function trame(nom, g, zone, w, h) {
  const b = await (await lire(g)).toBuffer(), m = await sharp(b).metadata(), [x0, y0, x1] = zone, l = Math.round(m.width * (x1 - x0));
  const r = await sharp(b).extract({ left: Math.round(m.width * x0), top: Math.round(m.height * y0), width: l, height: Math.min(Math.round((l * h) / w), m.height - Math.round(m.height * y0)) }).resize(w, h, { fit: "cover" }).sharpen().toBuffer();
  await sharp(r).png({ palette: true, colours: 2, dither: 1 }).toFile(`${S}${nom}.png`);
}
{ const b = await (await lire(G.ballon)).toBuffer(), m = await sharp(b).metadata(), l = Math.round(m.width * 0.62); await sharp(b).extract({ left: Math.round(m.width * 0.18), top: Math.round(m.height * 0.12), width: l, height: Math.round(l / 1.5) }).resize(744, 496).linear(1.7, -80).webp({ quality: 74 }).toFile(`${S}semaine.webp`); }
await trame("bande", G.cavaliers, [0, 0.22, 1], 1000, 620);
writeFileSync(`${S}images.ts`, `// Écrit par scripts/gravures.mjs.\n${Object.keys(G).map((n) => `import ${n} from "./${n}.webp";`).join("\n")}\n\nexport const IMAGES = { ${Object.keys(G).join(", ")} };\nexport type NomImage = keyof typeof IMAGES;\n`);
