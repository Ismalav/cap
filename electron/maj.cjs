// Mises à jour. Deux sources, la plus récente gagne :
//  - ce PC : cap/release/version.json, écrit par « npm run release » (comme Carnet) ;
//  - GitHub : la dernière version publiée, si le dépôt existe (comme Établi et Prisme). La demande ne contient aucune donnée.
// Une fois l'appli fermée, maj.ps1 copie les fichiers et la relance. Les données (AppData) ne bougent pas.
const { spawn, spawnSync } = require("child_process");
const crypto = require("crypto"), fs = require("fs"), os = require("os"), path = require("path");
const cfg = require("../app.config.json");
const DOSSIER = process.env.CAP_MAJ_DIR || path.join(os.homedir(), "cap", "release");
const API = process.env.CAP_MAJ_API || `https://api.github.com/repos/${cfg.depot}/releases/latest`;

function plusRecent(a, b) {
  const n = (v) => String(v).replace(/^v/, "").split(".").map((x) => parseInt(x, 10) || 0), x = n(a), y = n(b);
  for (let i = 0; i < 3; i++) if ((x[i] || 0) !== (y[i] || 0)) return (x[i] || 0) > (y[i] || 0);
  return false;
}
function creer({ version, installee, quitter, surEtat }) {
  let etat = { version: null, notes: "", phase: "repos", part: 0 }, source = null;
  const poser = (o) => surEtat((etat = { ...etat, ...o }));
  const surCePc = () => {
    try { const v = JSON.parse(fs.readFileSync(path.join(DOSSIER, "version.json"), "utf8")), app = path.join(DOSSIER, "win-unpacked"); return fs.existsSync(path.join(app, cfg.name + ".exe")) ? { version: v.version, notes: v.notes, dossier: app } : null; } catch { return null; }
  };
  const surGithub = async () => {
    try {
      const r = await fetch(API, { headers: { "User-Agent": cfg.name, Accept: "application/vnd.github+json" }, signal: AbortSignal.timeout(15000) });
      if (!r.ok) return null;
      const j = await r.json(), a = (j.assets ?? []).find((x) => /-win\.zip$/i.test(x.name));
      return a ? { version: String(j.tag_name).replace(/^v/, ""), notes: String(j.body ?? "").slice(0, 2000), zip: a } : null;
    } catch { return null; }
  };
  async function verifier() {
    if (etat.phase !== "repos") return etat;
    source = [surCePc(), await surGithub()].filter((s) => s && plusRecent(s.version, version)).sort((a, b) => (plusRecent(b.version, a.version) ? 1 : -1))[0] ?? null;
    poser({ version: source?.version ?? null, notes: source?.notes ?? "" });
    return etat;
  }
  async function telecharger(a, travail) {
    const zip = path.join(travail, "maj.zip"), sortie = path.join(travail, "app"), r = await fetch(a.browser_download_url, { headers: { "User-Agent": cfg.name } });
    if (!r.ok || !r.body) throw new Error("Téléchargement impossible.");
    const h = crypto.createHash("sha256"), fd = fs.openSync(zip, "w"); let recu = 0, vu = 0;
    try { for await (const c of r.body) { fs.writeSync(fd, c); h.update(c); recu += c.length; if (recu / a.size - vu > 0.02) poser({ part: (vu = recu / a.size) }); } } finally { fs.closeSync(fd); }
    if (!a.digest || a.digest !== "sha256:" + h.digest("hex")) throw new Error("Le fichier téléchargé est abîmé. Réessaie.");
    fs.mkdirSync(sortie, { recursive: true });
    await new Promise((ok, ko) => spawn(path.join(process.env.SystemRoot || "C:\\Windows", "System32/tar.exe"), ["-xf", zip, "-C", sortie], { windowsHide: true }).on("error", ko).on("close", (c) => (c ? ko(new Error("Archive illisible.")) : ok())));
    return sortie;
  }
  async function installer() {
    if (etat.phase !== "repos") return;
    if (!installee) throw new Error("Seule l'application installée peut se mettre à jour.");
    if (!source) await verifier();
    if (!source) throw new Error("Aucune nouvelle version.");
    try {
      poser({ phase: "telechargement", part: 0 });
      const travail = path.join(os.tmpdir(), "cap-maj"); fs.rmSync(travail, { recursive: true, force: true }); fs.mkdirSync(travail, { recursive: true });
      const de = source.dossier ?? (await telecharger(source.zip, travail)), exe = path.basename(process.execPath);
      if (!fs.existsSync(path.join(de, exe)) || !fs.existsSync(path.join(de, "resources/app.asar"))) throw new Error("La nouvelle version est incomplète.");
      poser({ phase: "installation", part: 1 });
      const script = path.join(travail, "maj.ps1"); fs.writeFileSync(script, fs.readFileSync(path.join(__dirname, "maj.ps1")));
      fs.writeFileSync(path.join(travail, "maj.json"), JSON.stringify({ pid: process.pid, de, vers: path.dirname(process.execPath), exe, version: source.version, env: Object.fromEntries(Object.entries(process.env).filter(([k]) => k.startsWith("CAP_"))) }));
      // Lancé par Windows (WMI) et non par l'appli : il survit à sa fermeture.
      const ligne = `powershell.exe -NoProfile -ExecutionPolicy Bypass -WindowStyle Hidden -File "${script}"`;
      const w = spawnSync("powershell.exe", ["-NoProfile", "-Command", `$r = Invoke-CimMethod -ClassName Win32_Process -MethodName Create -Arguments @{CommandLine='${ligne.replaceAll("'", "''")}'}; exit $r.ReturnValue`], { windowsHide: true });
      if (w.status !== 0) throw new Error("Le remplacement n'a pas pu démarrer.");
      quitter();
    } catch (e) { poser({ phase: "repos" }); throw e; }
  }
  return { verifier, installer, etat: () => etat };
}
module.exports = { creer, plusRecent };
