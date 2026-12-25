// Prépare une nouvelle version :  npm run release -- minor "Ce qui change"   (ou patch, major, 1.4.0)
// Cap installé sur ce PC propose alors « Mettre à jour ». Puis :  npm run release -- envoyer
// met en ligne ce qui vient d'être fabriqué, et le téléphone le propose à son tour. Seuls l'application et l'APK sont envoyés, jamais les données.
const { execFileSync, execSync } = require("child_process");
const fs = require("fs"), path = require("path");
const R = path.join(__dirname, ".."), cfg = require("../app.config.json"), avant = require("../package.json").version;
const [genre, notes] = process.argv.slice(2).filter((a) => !a.startsWith("--")), [a, b, c] = avant.split(".").map(Number);
if (genre === "envoyer") { envoyer(); process.exit(0); }
const version = /^\d+\.\d+\.\d+$/.test(genre ?? "") ? genre : { major: `${a + 1}.0.0`, minor: `${a}.${b + 1}.0`, patch: `${a}.${b}.${c + 1}` }[genre];
if (!version || !notes) { console.error('Utilisation : npm run release -- patch|minor|major|1.2.3 "Ce qui change"  puis : npm run release -- envoyer'); process.exit(1); }
const run = (l) => { console.log("> " + l); execSync(l, { stdio: "inherit", cwd: R }); }, sortie = path.join(R, "release"), app = path.join(sortie, "win-unpacked");
fs.rmSync(path.join(sortie, "version.json"), { force: true }); // rien n'est proposé pendant la fabrication
run(`npm version ${version} --allow-same-version --no-git-tag-version`);
run("npm run dist:android");
run("npm run dist:pc");
fs.mkdirSync(path.join(app, "telephone"), { recursive: true });
fs.copyFileSync(path.join(sortie, "app.apk"), path.join(app, "telephone", "app.apk"));
/** Met en ligne l'appli et l'APK déjà fabriqués (et essayés). */
function envoyer() {
  const sortie = path.join(R, "release"), app = path.join(sortie, "win-unpacked"), { version, notes } = JSON.parse(fs.readFileSync(path.join(sortie, "version.json"), "utf8"));
  const zip = path.join(sortie, `${cfg.name}-${version}-win.zip`), apk = path.join(sortie, `${cfg.name}-${version}.apk`);
  fs.rmSync(zip, { force: true }); fs.copyFileSync(path.join(sortie, "app.apk"), apk);
  execFileSync(path.join(process.env.SystemRoot || "C:\\Windows", "System32/tar.exe"), ["-a", "-c", "-f", zip, "-C", app, "."], { stdio: "inherit" });
  execFileSync("gh", ["release", "create", "v" + version, zip, apk, "--repo", cfg.depot, "--title", `${cfg.name} ${version}`, "--notes", notes], { stdio: "inherit" });
}
fs.writeFileSync(path.join(sortie, "version.json"), JSON.stringify({ version, notes, date: new Date().toISOString() }, null, 2));
console.log(`${cfg.name} ${version} est prêt : l'application installée proposera la mise à jour.`);
