// Fabrique l'application Android : npm run dist:android  ->  release/app.apk
// La clé de signature vit dans ~/android-dev, hors du projet. Sans elle, le téléphone refuserait les mises à jour : ne pas la perdre.
// Avec --essai : version de test (les outils peuvent s'y connecter), dans release/essai.apk.
const { execFileSync, execSync } = require("child_process");
const fs = require("fs");
const os = require("os");
const path = require("path");
const R = path.join(__dirname, "..");
const cfg = require("../app.config.json");
const { version } = require("../package.json");
const run = (c, o = {}) => execSync(c, { stdio: "inherit", cwd: R, ...o });
const remplacer = (f, ...l) => {
  f = path.join(R, f);
  fs.writeFileSync(f, l.reduce((s, [a, b]) => s.replace(a, b), fs.readFileSync(f, "utf8")));
};
// Nom et version : une seule source, app.config.json et package.json
remplacer("capacitor.config.json", [/"appName": "[^"]*"/, `"appName": ${JSON.stringify(cfg.name)}`]);
const nomXml = cfg.name.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/'/g, "\\'");
remplacer("android/app/src/main/res/values/strings.xml", [/(name="app_name">)[^<]*/, `$1${nomXml}`], [/(name="title_activity_main">)[^<]*/, `$1${nomXml}`]);
const [a, b, c] = version.split(".").map(Number);
remplacer("android/app/build.gradle", [/versionCode \d+/, `versionCode ${a * 10000 + b * 100 + c}`], [/versionName "[^"]*"/, `versionName "${version}"`]);
run("npx vite build");
run("npx cap sync android");
const outils = path.join(os.homedir(), "android-dev");
const crypto = require("crypto"), cle = path.join(outils, "cap-cle.jks"), mdpF = path.join(outils, "cap-cle.txt"), essai = process.argv.includes("--essai");
if (!fs.existsSync(cle)) {
  const m = crypto.randomBytes(24).toString("hex");
  fs.writeFileSync(mdpF, m, { mode: 0o600 });
  execFileSync(path.join(outils, "jdk21/bin/keytool.exe"), ["-genkeypair", "-keystore", cle, "-alias", "cap", "-keyalg", "RSA", "-keysize", "3072", "-validity", "20000", "-dname", "CN=Cap", "-storepass:file", mdpF, "-keypass:file", mdpF]);
}
const env = { ...process.env, CAP_CLE: cle, CAP_CLE_MDP: fs.readFileSync(mdpF, "utf8").trim(), JAVA_HOME: path.join(outils, "jdk21"), ANDROID_HOME: path.join(outils, "sdk") };
const dir = path.join(R, "android");
run(`"${path.join(dir, "gradlew.bat")}" assemble${essai ? "Debug" : "Release"} --console=plain -q`, { cwd: dir, env });
fs.mkdirSync(path.join(R, "release"), { recursive: true });
fs.copyFileSync(path.join(dir, `app/build/outputs/apk/${essai ? "debug/app-debug" : "release/app-release"}.apk`), path.join(R, essai ? "release/essai.apk" : "release/app.apk"));
console.log("APK prêt");
