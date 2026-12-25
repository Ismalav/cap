// Met en ligne le relais de synchro sur TON compte Cloudflare gratuit :  npm run relais
// 1. connexion dans le navigateur (une seule fois)  2. mise en ligne  3. vérification  4. transmission à l'appli
const { spawnSync } = require("child_process");
const crypto = require("crypto");
const fs = require("fs");
const os = require("os");
const path = require("path");
const { DatabaseSync } = require("node:sqlite");
const cfg = require("../app.config.json");

const relais = path.join(__dirname, "..", "relais");
const donnees = process.env.CAP_DATA_DIR || path.join(process.env.APPDATA, cfg.dataDir);
const wrangler = path.join(__dirname, "..", "node_modules", "wrangler", "bin", "wrangler.js");
const lancer = (args, o = {}) => spawnSync(process.execPath, [wrangler, ...args], { cwd: relais, stdio: "inherit", ...o });
const arret = (m) => {
  console.error("\n" + m);
  process.exit(1);
};

function lienActuel() {
  try {
    const db = new DatabaseSync(path.join(donnees, "donnees", "donnees.db"), { readOnly: true });
    const v = db.prepare("SELECT valeur FROM infos WHERE cle = 'synchro.lien'").get()?.valeur;
    db.close();
    return v ? JSON.parse(v) : null;
  } catch {
    return null;
  }
}

(async () => {
  const qui = lancer(["whoami"], { stdio: "pipe", encoding: "utf8" });
  if (/not authenticated/i.test(qui.stdout + qui.stderr) || qui.status) {
    console.log("Connexion à Cloudflare : une page va s'ouvrir dans ton navigateur.");
    if (lancer(["login"]).status) arret("Connexion annulée. Relance la commande quand tu veux.");
  }
  const cle = lienActuel()?.cle ?? crypto.randomBytes(32).toString("base64url");
  const jeton = Buffer.from(crypto.hkdfSync("sha256", Buffer.from(cle, "base64url"), Buffer.alloc(32), "cap/1/jeton", 32)).toString("base64url");
  const empreinte = crypto.createHash("sha256").update(jeton).digest("hex");

  const sortie = path.join(os.tmpdir(), `cap-relais-${process.pid}.ndjson`);
  if (lancer(["deploy"], { env: { ...process.env, WRANGLER_OUTPUT_FILE_PATH: sortie } }).status) arret("La mise en ligne a échoué. Le message au-dessus dit pourquoi.");
  const texte = fs.readFileSync(sortie, "utf8");
  fs.rmSync(sortie, { force: true });
  const url = texte.match(/https:\/\/[\w.-]+\.workers\.dev/)?.[0];
  if (!url) arret("Adresse du relais introuvable dans la réponse de Cloudflare.");
  if (lancer(["secret", "put", "EMPREINTE"], { input: empreinte, stdio: ["pipe", "inherit", "inherit"] }).status) arret("Le code d'accès n'a pas pu être enregistré.");

  process.stdout.write("Vérification du relais");
  for (let i = 0; i < 40; i++) {
    try {
      const r = await fetch(url + "/recevoir?apres=0", { headers: { authorization: "Bearer " + jeton } });
      if (r.ok) {
        const refuse = await fetch(url + "/recevoir?apres=0");
        if (refuse.status !== 401) arret("Le relais accepte des inconnus : installation arrêtée.");
        fs.mkdirSync(donnees, { recursive: true });
        fs.writeFileSync(path.join(donnees, "relais.json"), JSON.stringify({ url, cle }));
        console.log(`\n\nC'est prêt. Ouvre ${cfg.name} : la synchro s'active toute seule.`);
        return;
      }
    } catch {}
    process.stdout.write(".");
    await new Promise((r) => setTimeout(r, 3000));
  }
  arret("Le relais ne répond pas encore. Attends 5 minutes puis relance la commande.");
})();
