// Application PC (Electron) : une fenêtre, une base SQLite locale, des sauvegardes.
// Fermer la fenêtre laisse l'application près de l'horloge, pour les rappels et la synchro.
const { app, BrowserWindow, Menu, Tray, dialog, ipcMain, nativeImage, net, protocol, shell } = require("electron");
const fs = require("fs");
const path = require("path");
const { pathToFileURL } = require("url");
const { ouvrir, lireSauvegarde } = require("./db.cjs");
const { preparer } = require("./notifications.cjs");
const { partager, arreter } = require("./partage.cjs");
const prix = require("./prix.cjs");
const lien = require("./lien.cjs");
const maj = require("./maj.cjs").creer({ version: app.getVersion(), installee: app.isPackaged, surEtat: (e) => win?.webContents.send("cap:maj", e), quitter: () => { quitte = true; app.quit(); } });
const cfg = require("../app.config.json");

// Dossier fixe : changer le nom de l'application ne doit jamais faire « perdre » les données.
app.setPath("userData", process.env.CAP_DATA_DIR || path.join(app.getPath("appData"), cfg.dataDir));
app.setAppUserModelId(cfg.appId);
// Fenêtre cachée : Chromium ralentit les minuteries à une par seconde, mais pas à une par minute (rappels et synchro à l'heure).
app.commandLine.appendSwitch("disable-features", "IntensiveWakeUpThrottling");
if (!app.requestSingleInstanceLock()) {
  app.quit();
  process.exit(0);
}
protocol.registerSchemesAsPrivileged([{ scheme: "app", privileges: { standard: true, secure: true, supportFetchAPI: true } }]);

let win = null;
let base = null;
let tray = null;
let quitte = false;
let etatLien = { taches: [] };
let couperLien = () => {};
const ARG_DEMARRAGE = "--au-demarrage";
const DIST = path.join(__dirname, "..", "dist");

function montrer(page) {
  if (!win) return;
  if (win.isMinimized()) win.restore();
  if (agrandir) win.maximize();
  agrandir = false;
  win.show();
  win.focus();
  if (typeof page === "string") win.webContents.send("cap:page", page);
}
app.on("second-instance", () => montrer());

let agrandir = false;
function creerFenetre(cachee, place, page = "") {
  const f = win = new BrowserWindow({
    show: !cachee,
    width: 1220, height: 840, ...place, minWidth: 380, minHeight: 500,
    title: cfg.name,
    icon: icone(themeIcone()),
    backgroundColor: "#000000",
    autoHideMenuBar: true,
    // Barre de titre aux couleurs du thème : l'appli dessine la barre, Windows garde ses trois boutons.
    titleBarStyle: "hidden",
    titleBarOverlay: { color: "#000000", symbolColor: "#dcd1ff", height: 34 },
    webPreferences: { preload: path.join(__dirname, "preload.cjs"), contextIsolation: true, sandbox: true },
  });
  win.loadURL("app://cap/index.html" + (cachee ? "?cachee" : "") + page);
  win.webContents.setWindowOpenHandler(({ url }) => {
    if (/^https?:\/\//.test(url)) shell.openExternal(url);
    return { action: "deny" };
  });
  win.webContents.on("will-navigate", (e, url) => {
    if (!url.startsWith("app://cap/")) e.preventDefault();
  });
  win.on("close", (e) => {
    if (quitte) return;
    e.preventDefault();
    win.hide();
  });
  // Cachée, la fenêtre garde ses minuteries (rappels, synchro) mais rend sa mémoire graphique : voir src/themes/eveil.ts.
  const vue = () => win?.webContents.send("cap:visible", win.isVisible() && !win.isMinimized());
  for (const e of ["show", "hide", "minimize", "restore"]) win.on(e, vue);
  win.webContents.on("did-finish-load", vue);
  win.on("closed", () => { if (win === f) win = null; });
}
// Demandé par la page quand elle est cachée depuis longtemps : voir src/store/veille.ts.
ipcMain.on("cap:dormir", (e, page) => {
  const vieille = win;
  if (!vieille || e.sender !== vieille.webContents || vieille.isVisible()) return;
  agrandir = vieille.isMaximized();
  creerFenetre(true, vieille.getNormalBounds(), /^#[a-z/]*$/.test(page) ? page : "");
  vieille.destroy();
});

const repondre = (canal, fn) => ipcMain.handle(canal, (_e, ...a) => fn(...a));
repondre("cap:charger", () => ({ appareil: base.appareil, changements: base.lire(), message: base.message, version: app.getVersion() }));
repondre("cap:ajouter", (cs) => base.ajouter(cs));
repondre("cap:a-envoyer", (n) => base.aEnvoyer(n));
repondre("cap:marquer-envoyes", (t) => base.marquerEnvoyes(t));
repondre("cap:tout-renvoyer", () => base.toutRenvoyer());
repondre("cap:recevoir", (cs) => base.recevoir(cs));
repondre("cap:lire-info", (c) => base.lireInfo(c));
repondre("cap:ecrire-info", (c, v) => base.ecrireInfo(c, v));
// Fichier déposé par « npm run relais » : lu une fois, puis effacé.
repondre("cap:nouveau-lien", () => {
  const f = path.join(app.getPath("userData"), "relais.json");
  if (!fs.existsSync(f)) return null;
  const lien = JSON.parse(fs.readFileSync(f, "utf8"));
  base.ecrireInfo("synchro.lien", JSON.stringify(lien));
  fs.rmSync(f);
  return lien;
});
const APK = app.isPackaged ? path.join(path.dirname(process.execPath), "telephone", "app.apk") : path.join(__dirname, "..", "release", "app.apk");
repondre("cap:partager-apk", () => partager(APK, cfg.name));
repondre("cap:arreter-partage", () => arreter());
const demarrageActif = () => app.getLoginItemSettings({ path: process.execPath, args: [ARG_DEMARRAGE] }).openAtLogin;
const reglerDemarrage = (on) => {
  app.setLoginItemSettings({ openAtLogin: on, path: process.execPath, args: [ARG_DEMARRAGE] });
  base.ecrireInfo("demarrage", on ? "oui" : "non");
};
repondre("cap:demarrage", (on) => {
  if (!app.isPackaged || process.env.CAP_DATA_DIR) return null;
  if (typeof on === "boolean") reglerDemarrage(on);
  return demarrageActif();
});
repondre("cap:verifier-maj", () => maj.verifier());
repondre("cap:installer-maj", () => maj.installer());
prix.installer({ repondre, dossier: app.getPath("userData") });
repondre("cap:sauvegardes", () => base.lister());
repondre("cap:sauver", () => base.sauver(true));
repondre("cap:lire-sauvegarde", (nom) => base.lireSauvegarde(nom));
repondre("cap:avant-restauration", () => base.avantRestauration());
repondre("cap:ouvrir-dossier", () => shell.openPath(base.dossier));
repondre("cap:choisir-fichier", async () => {
  const r = await dialog.showOpenDialog(win, { title: "Choisir une sauvegarde", filters: [{ name: "Sauvegarde", extensions: ["json"] }], properties: ["openFile"] });
  return r.canceled ? null : lireSauvegarde(r.filePaths[0]);
});
repondre("cap:exporter", async () => {
  const r = await dialog.showSaveDialog(win, { title: "Exporter mes données", defaultPath: path.join(app.getPath("documents"), `${cfg.name}-${new Date().toISOString().slice(0, 10)}.json`), filters: [{ name: "Sauvegarde", extensions: ["json"] }] });
  if (r.canceled) return false;
  base.exporter(r.filePath);
  return true;
});

ipcMain.on("cap:etat-lien", (_e, e) => (etatLien = e));
const icone = (theme) => nativeImage.createFromPath(path.join(__dirname, "icones", theme + ".png"));
const themeIcone = () => { const t = base?.lireInfo("icone"); return t && fs.existsSync(path.join(__dirname, "icones", t + ".png")) ? t : "nuit"; };
/** Fenêtre, zone près de l'horloge et raccourcis Windows prennent l'icône du thème. */
function poserIcone(theme) {
  if (!/^[a-z-]+$/.test(theme) || !fs.existsSync(path.join(__dirname, "icones", theme + ".png"))) return;
  base.ecrireInfo("icone", theme);
  win?.setIcon(icone(theme));
  tray?.setImage(icone(theme).resize({ width: 32, height: 32, quality: "best" }));
  if (!app.isPackaged || process.env.CAP_DATA_DIR) return;
  const voulue = path.join(process.resourcesPath, "icones", theme + "-c.ico");
  for (const l of [path.join(app.getPath("desktop"), cfg.name + ".lnk"), path.join(app.getPath("appData"), "Microsoft/Windows/Start Menu/Programs", cfg.name + ".lnk")]) {
    try { const r = shell.readShortcutLink(l); if (r.target.toLowerCase() === process.execPath.toLowerCase() && r.icon !== voulue) shell.writeShortcutLink(l, "update", { ...r, icon: voulue, iconIndex: 0 }); } catch {}
  }
}
ipcMain.on("cap:barre", (_e, color, symbolColor, theme) => {
  if ([color, symbolColor].every((c) => /^#[0-9a-f]{6}$/i.test(c))) win?.setTitleBarOverlay({ color, symbolColor, height: 34 });
  poserIcone(String(theme));
});
/** Carnet demande de cocher : c'est l'application elle-même qui écrit, comme pour un clic. */
const cocherDepuisCarnet = (id, fait) => new Promise((ok) => {
  if (!win) return ok();
  const fin = () => { clearTimeout(t); ipcMain.off("cap:etat-lien", fin); setImmediate(ok); };
  const t = setTimeout(fin, 1500);
  ipcMain.on("cap:etat-lien", fin);
  win.webContents.send("cap:cocher", id, fait);
});

const sauverSansBloquer = () => {
  try {
    base.sauver();
  } catch (e) {
    console.error("Sauvegarde impossible", e);
  }
};

app.whenReady().then(() => {
  Menu.setApplicationMenu(null);
  protocol.handle("app", (req) => {
    const rel = decodeURIComponent(new URL(req.url).pathname);
    const file = path.normalize(path.join(DIST, rel));
    if (!file.startsWith(DIST + path.sep) || !fs.existsSync(file)) return new Response("", { status: 404 });
    return net.fetch(pathToFileURL(file).toString());
  });
  try {
    base = ouvrir(path.join(app.getPath("userData"), "donnees"));
  } catch (e) {
    dialog.showErrorBox(cfg.name, `Impossible d'ouvrir tes données. Rien n'a été effacé.\n\n${e.message}`);
    app.exit(1);
    return;
  }
  sauverSansBloquer();
  setInterval(sauverSansBloquer, 60 * 60 * 1000);
  if (app.isPackaged && !process.env.CAP_DATA_DIR && base.lireInfo("demarrage") === null) reglerDemarrage(true);
  creerFenetre(process.argv.includes(ARG_DEMARRAGE));
  const quitter = () => {
    quitte = true;
    app.quit();
  };
  tray = new Tray(icone(themeIcone()).resize({ width: 32, height: 32, quality: "best" }));
  tray.setToolTip(cfg.name);
  tray.setContextMenu(Menu.buildFromTemplate([{ label: `Ouvrir ${cfg.name}`, click: () => montrer() }, { type: "separator" }, { label: "Quitter (arrête les rappels et la synchro)", click: quitter }]));
  tray.on("click", () => montrer());
  couperLien = lien.demarrer({ dossier: app.getPath("userData"), nom: cfg.name, lancer: app.isPackaged ? process.execPath : null, etat: () => etatLien, cocher: cocherDepuisCarnet, ouvrir: () => montrer("accueil") });
  preparer({ dossier: app.getPath("userData"), nom: cfg.name, ouvrir: montrer });
});
app.on("before-quit", () => (quitte = true));
app.on("window-all-closed", () => app.quit());
app.on("will-quit", () => {
  arreter();
  couperLien();
  prix.arreter();
  try {
    base?.fermer();
  } catch (e) {
    console.error(e);
  }
});
