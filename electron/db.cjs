// Base de données du PC : un fichier SQLite qui contient le journal des changements,
// et une sauvegarde lisible (JSON) par jour, les 7 dernières étant conservées.
const fs = require("fs");
const path = require("path");
const crypto = require("crypto");
const { DatabaseSync } = require("node:sqlite");

const GARDER = 7;
const AVANT = /^avant-restauration-[\dTZ-]+\.json$/;
const jourParis = (le = Date.now()) => new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Paris", year: "numeric", month: "2-digit", day: "2-digit" }).format(le);
const tampon = () => new Date().toISOString().replace(/[:.]/g, "-");

function ecrireFichier(file, texte) {
  const tmp = file + ".tmp";
  const fd = fs.openSync(tmp, "w");
  try {
    fs.writeFileSync(fd, texte);
    fs.fsyncSync(fd);
  } finally {
    fs.closeSync(fd);
  }
  fs.renameSync(tmp, file);
}

function lireSauvegarde(file) {
  const j = JSON.parse(fs.readFileSync(file, "utf8"));
  if (j?.format !== "cap-journal-1" || !Array.isArray(j.changements)) throw new Error("Ce fichier n'est pas une sauvegarde de l'application.");
  for (const c of j.changements) {
    if (typeof c?.t !== "string" || typeof c.k !== "string" || typeof c.r !== "string" || !c.p || typeof c.p !== "object") throw new Error("Cette sauvegarde est abîmée.");
  }
  return j.changements;
}

function ouvrir(dir) {
  fs.mkdirSync(dir, { recursive: true });
  const dossier = path.join(dir, "sauvegardes");
  fs.mkdirSync(dossier, { recursive: true });
  const file = path.join(dir, "donnees.db");
  let message = null;

  const connecter = () => {
    const db = new DatabaseSync(file);
    try {
      const ok = db.prepare("PRAGMA quick_check").get();
      if (Object.values(ok)[0] !== "ok") throw new Error("Base de données abîmée");
      db.exec(`PRAGMA journal_mode = WAL; PRAGMA synchronous = FULL;
        CREATE TABLE IF NOT EXISTS changements (n INTEGER PRIMARY KEY AUTOINCREMENT, t TEXT NOT NULL UNIQUE, k TEXT NOT NULL, r TEXT NOT NULL, p TEXT NOT NULL);
        CREATE TABLE IF NOT EXISTS infos (cle TEXT PRIMARY KEY, valeur TEXT NOT NULL);`);
      // V2 : suivi de ce qui a déjà été envoyé au relais
      if (!db.prepare("PRAGMA table_info(changements)").all().some((c) => c.name === "envoye")) db.exec("ALTER TABLE changements ADD COLUMN envoye INTEGER NOT NULL DEFAULT 0");
      db.exec("CREATE INDEX IF NOT EXISTS a_envoyer ON changements (n) WHERE envoye = 0");
      return db;
    } catch (e) {
      db.close();
      throw e;
    }
  };
  const quotidiennes = () => fs.readdirSync(dossier).filter((f) => /^\d{4}-\d{2}-\d{2}\.json$/.test(f)).sort().reverse();

  let db;
  let aRestaurer = null;
  try {
    db = connecter();
  } catch (e) {
    // Seul un fichier vraiment abîmé est mis de côté. S'il est juste occupé ou illisible, on n'y touche pas.
    if (!/malformed|not a database|abîmée/i.test(e.message)) throw e;
    for (const ext of ["", "-wal", "-shm"]) if (fs.existsSync(file + ext)) fs.renameSync(file + ext, path.join(dir, `abimee-${tampon()}.db${ext}`));
    db = connecter();
    message = "Le fichier de données était abîmé. Il a été mis de côté";
    for (const f of quotidiennes()) {
      try {
        aRestaurer = lireSauvegarde(path.join(dossier, f));
        message += ` et la sauvegarde du ${f.slice(0, 10)} a été reprise.`;
        break;
      } catch {}
    }
    if (!aRestaurer) message += ", et aucune sauvegarde lisible n'a été trouvée.";
  }

  const ins = db.prepare("INSERT OR IGNORE INTO changements (t, k, r, p, envoye) VALUES (?, ?, ?, ?, ?)");
  function ajouter(cs, envoye = 0) {
    db.exec("BEGIN IMMEDIATE");
    try {
      for (const c of cs) ins.run(c.t, c.k, c.r, JSON.stringify(c.p), envoye);
      db.exec("COMMIT");
    } catch (e) {
      db.exec("ROLLBACK");
      throw e;
    }
    if (cs.length) modifie = true;
  }
  let modifie = true;
  if (aRestaurer) ajouter(aRestaurer);

  let appareil = db.prepare("SELECT valeur FROM infos WHERE cle = 'appareil'").get()?.valeur;
  if (!appareil) {
    appareil = "pc-" + crypto.randomBytes(4).toString("hex");
    db.prepare("INSERT INTO infos VALUES ('appareil', ?)").run(appareil);
  }

  const lire = () => db.prepare("SELECT t, k, r, p FROM changements ORDER BY t").all().map((x) => ({ t: x.t, k: x.k, r: x.r, p: JSON.parse(x.p) }));
  const contenu = () => JSON.stringify({ format: "cap-journal-1", date: new Date().toISOString(), changements: lire() });

  function sauver(force = false) {
    const f = path.join(dossier, jourParis() + ".json");
    if (!force && fs.existsSync(f) && !modifie) return;
    const vide = db.prepare("SELECT COUNT(*) AS n FROM changements").get().n === 0;
    if (vide) return; // ne jamais remplacer une vraie sauvegarde par du vide
    ecrireFichier(f, contenu());
    modifie = false;
    for (const vieux of quotidiennes().slice(GARDER)) fs.rmSync(path.join(dossier, vieux), { force: true });
  }

  return {
    aEnvoyer: (max) => db.prepare("SELECT t, k, r, p FROM changements WHERE envoye = 0 ORDER BY n LIMIT ?").all(max).map((x) => ({ t: x.t, k: x.k, r: x.r, p: JSON.parse(x.p) })),
    marquerEnvoyes(ts) {
      const m = db.prepare("UPDATE changements SET envoye = 1 WHERE t = ?");
      db.exec("BEGIN IMMEDIATE");
      for (const t of ts) m.run(t);
      db.exec("COMMIT");
    },
    toutRenvoyer: () => db.exec("UPDATE changements SET envoye = 0"),
    recevoir: (cs) => ajouter(cs, 1),
    lireInfo: (cle) => db.prepare("SELECT valeur FROM infos WHERE cle = ?").get(cle)?.valeur ?? null,
    ecrireInfo: (cle, v) => void db.prepare("INSERT INTO infos VALUES (?, ?) ON CONFLICT (cle) DO UPDATE SET valeur = excluded.valeur").run(cle, v),
    appareil, message, dossier, lire, ajouter, sauver,
    exporter: (dest) => ecrireFichier(dest, contenu()),
    avantRestauration() {
      ecrireFichier(path.join(dossier, `avant-restauration-${tampon()}.json`), contenu());
      const l = fs.readdirSync(dossier).filter((f) => f.startsWith("avant-restauration-")).sort().reverse();
      for (const v of l.slice(10)) fs.rmSync(path.join(dossier, v), { force: true });
    },
    lister: () => [
      ...quotidiennes().map((f) => ({ nom: f, date: f.slice(0, 10), le: fs.statSync(path.join(dossier, f)).mtimeMs })),
      ...fs.readdirSync(dossier).filter((f) => AVANT.test(f)).sort().reverse().map((f) => { const le = fs.statSync(path.join(dossier, f)).mtimeMs; return { nom: f, date: jourParis(le), le, avant: true }; }),
    ],
    lireSauvegarde(nom) {
      if (!/^\d{4}-\d{2}-\d{2}\.json$/.test(nom) && !AVANT.test(nom)) throw new Error("Sauvegarde inconnue");
      return lireSauvegarde(path.join(dossier, nom));
    },
    fermer() {
      sauver();
      db.close();
    },
  };
}
module.exports = { ouvrir, lireSauvegarde };
