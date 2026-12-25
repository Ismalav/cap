// Dessine l'icône de chaque thème : npm run icons
const { app, BrowserWindow } = require("electron");
const fs = require("fs");
const path = require("path");
const racine = path.join(__dirname, "..");

// Le C de Cap est un cadran, l'aiguille de la boussole sort par l'ouverture. Un seul dessin, aux couleurs de chaque thème :
// [fond, cadran, aiguille claire, aiguille foncée]
const COULEURS = {
  nuit: ["#000000", "#dcd1ff", "#a488ff", "#7a5be0"],
  bleue: ["#0d2fb8", "#ffffff", "#ef1a35", "#56cdf7"],
  encre: ["#ecece9", "#0d0d0d", "#0d0d0d", "#6b6b67"],
  classique: ["#1d3557", "#ffffff", "#f47230", "#9dbde6"],
};
const bord = (a) => `${(256 + 150 * Math.sin((a * Math.PI) / 180)).toFixed(1)} ${(256 - 150 * Math.cos((a * Math.PI) / 180)).toFixed(1)}`;
const THEMES = Object.fromEntries(Object.entries(COULEURS).map(([nom, [fond, cadran, clair, fonce]]) => {
  const dessin = `<path d="M${bord(82)} A150 150 0 1 1 ${bord(8)}" fill="none" stroke="${cadran}" stroke-width="54"/><g transform="rotate(45 256 256)"><path d="M256 40 L296 256 L256 256Z" fill="${fonce}"/><path d="M256 40 L216 256 L256 256Z" fill="${clair}"/><path d="M216 256 L296 256 L256 330Z" fill="${cadran}"/></g>`;
  return [nom, { fond, dessin, carre: `<rect x="16" y="16" width="480" height="480" rx="112" fill="${fond}"/>`, rond: `<circle cx="256" cy="256" r="248" fill="${fond}"/>` }];
}));
const svg = (s) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512">${s}</svg>`;
/** Un .ico qui contient des PNG (accepté depuis Windows Vista). */
function ico(images) {
  const t = Buffer.alloc(6 + 16 * images.length); t.writeUInt16LE(1, 2); t.writeUInt16LE(images.length, 4);
  let o = t.length;
  images.forEach(([n, b], i) => { const p = 6 + 16 * i; t[p] = t[p + 1] = n % 256; t.writeUInt16LE(1, p + 4); t.writeUInt16LE(32, p + 6); t.writeUInt32LE(b.length, p + 8); t.writeUInt32LE(o, p + 12); o += b.length; });
  return Buffer.concat([t, ...images.map(([, b]) => b)]);
}
app.whenReady().then(async () => {
  const win = new BrowserWindow({ show: false });
  await win.loadURL("data:text/html,<html></html>");
  const png = async (dessin, s) => Buffer.from((await win.webContents.executeJavaScript(`new Promise((ok,ko)=>{const i=new Image();i.onload=()=>{const c=document.createElement('canvas');c.width=c.height=${s};c.getContext('2d').drawImage(i,0,0,${s},${s});ok(c.toDataURL())};i.onerror=ko;i.src='data:image/svg+xml;base64,${Buffer.from(svg(dessin)).toString("base64")}'})`)).split(",")[1], "base64");
  const ecrire = (f, b) => { const p = path.join(racine, f); fs.mkdirSync(path.dirname(p), { recursive: true }); fs.writeFileSync(p, b); };
  for (const [nom, t] of Object.entries(THEMES)) {
    const carre = t.carre + t.dessin, seul = `<g transform="translate(256 256) scale(.62) translate(-256 -256)">${t.dessin}</g>`;
    ecrire(`public/icones/${nom}.png`, await png(carre, 192));
    ecrire(`electron/icones/${nom}.png`, await png(carre, 256));
    // Si le dessin change, changer aussi la fin du nom (ici et dans main.cjs) : Windows garde l'ancienne image en mémoire.
    const tailles = []; for (const s of [16, 24, 32, 48, 64, 256]) tailles.push([s, await png(carre, s)]);
    ecrire(`electron/icones/${nom}-c.ico`, ico(tailles));
    for (const [d, s] of Object.entries({ mdpi: 48, hdpi: 72, xhdpi: 96, xxhdpi: 144, xxxhdpi: 192 })) {
      const f = `android/app/src/main/res/mipmap-${d}/ic_${nom}`;
      ecrire(f + ".png", await png(carre, s)); ecrire(f + "_rond.png", await png(t.rond + t.dessin, s)); ecrire(f + "_devant.png", await png(seul, Math.round(s * 2.25)));
    }
    const xml = `<?xml version="1.0" encoding="utf-8"?>\n<adaptive-icon xmlns:android="http://schemas.android.com/apk/res/android">\n    <background android:drawable="@color/icone_${nom}"/>\n    <foreground android:drawable="@mipmap/ic_${nom}_devant"/>\n</adaptive-icon>\n`;
    for (const x of ["", "_rond"]) ecrire(`android/app/src/main/res/mipmap-anydpi-v26/ic_${nom}${x}.xml`, xml);
  }
  ecrire("android/app/src/main/res/values/icones.xml", `<?xml version="1.0" encoding="utf-8"?>\n<resources>\n${Object.entries(THEMES).map(([n, t]) => `    <color name="icone_${n}">${t.fond}</color>`).join("\n")}\n</resources>\n`);
  ecrire("build/icon.png", await png(THEMES.nuit.carre + THEMES.nuit.dessin, 512));
  app.exit(0);
});
