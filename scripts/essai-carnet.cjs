// Essaie le bloc Cap dans Carnet, avec des données jetables des deux côtés.
const { app, BrowserWindow } = require("electron");
const fs = require("fs"), os = require("os"), path = require("path");
const dir = path.join(os.tmpdir(), "cap-essai-carnet"), capDir = path.join(os.tmpdir(), "cap-essai-v6");
fs.rmSync(dir, { recursive: true, force: true }); fs.mkdirSync(path.join(dir, "data"), { recursive: true });
fs.writeFileSync(path.join(dir, "data", "config.json"), JSON.stringify({ port: 4899 }));
app.setPath("userData", dir);
process.env.CAP_DATA_DIR = capDir;
const vrai = app.setPath.bind(app); app.setPath = (k, v) => k !== "userData" && vrai(k, v);
app.commandLine.appendSwitch("disable-features", "CalculateNativeWinOcclusion");
app.requestSingleInstanceLock = () => true; // le vrai Carnet est ouvert à côté
require("../../carnet/electron/main.cjs");
const dormir = (ms) => new Promise((r) => setTimeout(r, ms));
app.whenReady().then(async () => {
  let code = 0;
  const ok = (c, t) => { console.log((c ? "OK    " : "ECHEC ") + t); if (!c) code = 1; };
  try {
    for (let i = 0; i < 60 && !fs.existsSync(path.join(capDir, "pret")); i++) await dormir(500);
    await dormir(2500);
    const win = BrowserWindow.getAllWindows()[0]; win.webContents.debugger.attach("1.3");
    const js = (s) => win.webContents.executeJavaScript(s);
    const photo = async (n) => fs.writeFileSync(path.join(__dirname, "..", "captures", n + ".png"), Buffer.from((await win.webContents.debugger.sendCommand("Page.captureScreenshot", { format: "png" })).data, "base64"));
    const bloc = () => js("document.querySelector('.cap-block')?.innerText ?? null");
    ok(app.getPath("userData") === dir, "données de Carnet jetables");
    ok((await bloc()) === null, "option coupée au départ : Carnet comme avant");
    await js("[...document.querySelectorAll('.side-item')].find(e=>e.innerText.includes('Paramètres')).click()"); await dormir(600);
    const cocherOption = () => js("(()=>{const s=[...document.querySelectorAll('.settings-section')].find(e=>e.querySelector('h3')?.innerText==='Cap');s.scrollIntoView();s.querySelector('input').click()})()");
    await cocherOption(); await dormir(800); await photo("95-carnet-reglage");
    ok(/Sport/.test(await bloc()), "option activée : le bloc apparaît");
    await js("document.querySelectorAll('.cap-task')[0].click()"); await dormir(800);
    ok((await js("document.querySelectorAll('.cap-task')[0].getAttribute('aria-pressed')")) === "true", "cocher depuis Carnet");
    await js("[...document.querySelectorAll('.cap-block .side-item')][0].click()"); await dormir(500);
    await cocherOption(); await dormir(600); ok((await bloc()) === null, "option coupée : le bloc disparaît");
    await cocherOption(); await dormir(600); await win.webContents.reload(); await dormir(2500); await photo("96-carnet-bloc");
    fs.writeFileSync(path.join(capDir, "fin"), ""); await dormir(9000);
    ok(/fermé|introuvable/.test((await bloc()) ?? ""), "Cap fermé : Carnet continue et le dit"); await photo("97-carnet-cap-ferme");
    const reste = fs.readdirSync(dir, { recursive: true }).filter((f) => /\.(json|bin)$/.test(f)).some((f) => fs.readFileSync(path.join(dir, String(f))).includes("streak"));
    ok(!reste, "aucune donnée de Cap copiée dans Carnet");
  } catch (e) { console.log("ECHEC " + (e.stack || e)); code = 1; }
  app.exit(code);
});
