// Rappels sur PC : petites cartes maison en bas à droite, comme dans Carnet.
const { BrowserWindow, ipcMain, screen } = require("electron");
const fs = require("fs");
const path = require("path");
const W = 380, H = 136;

function preparer({ dossier, nom, ouvrir }) {
  const fichier = path.join(dossier, "rappels-montres.json");
  let montres = {};
  try {
    montres = JSON.parse(fs.readFileSync(fichier, "utf8"));
  } catch {}
  let rappels = [];
  let reportes = [];
  let theme = "light";
  const cartes = [];
  const file = [];
  const placer = () => {
    const z = screen.getPrimaryDisplay().workArea;
    cartes.forEach((c, i) => !c.win.isDestroyed() && c.win.setBounds({ x: z.x + z.width - W - 8, y: z.y + z.height - (i + 1) * (H + 4) - 8, width: W, height: H }));
  };
  function montrer(d) {
    if (cartes.length >= 3) return file.push(d);
    const win = new BrowserWindow({
      width: W, height: H, frame: false, transparent: true, resizable: false, skipTaskbar: true, alwaysOnTop: true, focusable: false, show: false, hasShadow: false,
      webPreferences: { preload: path.join(__dirname, "notif-preload.cjs"), contextIsolation: true, sandbox: true },
    });
    win.setAlwaysOnTop(true, "screen-saver");
    const c = { win, d };
    cartes.push(c);
    placer();
    win.loadFile(path.join(__dirname, "notification.html"));
    win.webContents.once("did-finish-load", () => {
      win.webContents.send("notif:donnees", { ...d, nom, theme });
      win.showInactive();
    });
    const t = setTimeout(() => !win.isDestroyed() && win.close(), 120000);
    win.on("closed", () => {
      clearTimeout(t);
      cartes.splice(cartes.indexOf(c), 1);
      placer();
      if (file.length) montrer(file.shift());
    });
  }
  function verifier() {
    const now = Date.now();
    let change = false;
    for (const r of [...rappels, ...reportes]) {
      if (r.le > now || r.le < now - 15 * 60000 || montres[r.cle]) continue;
      montres[r.cle] = r.le;
      change = true;
      montrer(r);
    }
    reportes = reportes.filter((r) => !montres[r.cle]);
    if (!change) return;
    for (const k in montres) if (montres[k] < now - 3 * 864e5) delete montres[k];
    try {
      fs.writeFileSync(fichier, JSON.stringify(montres));
    } catch {}
  }
  setInterval(verifier, 15000);
  ipcMain.on("cap:rappels", (_e, l, t) => {
    rappels = Array.isArray(l) ? l : [];
    theme = t;
    verifier();
  });
  ipcMain.on("notif:action", (e, a) => {
    const c = cartes.find((x) => !x.win.isDestroyed() && x.win.webContents === e.sender);
    if (!c) return;
    if (a === "ouvrir") ouvrir(c.d.page);
    if (a === "plus-tard") {
      const le = Date.now() + 10 * 60000;
      reportes.push({ ...c.d, le, cle: `${c.d.cle}:${le}` });
    }
    c.win.close();
  });
  screen.on("display-metrics-changed", placer);
  return { montrer };
}
module.exports = { preparer };
