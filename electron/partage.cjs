// Donne l'application Android au téléphone, sur le Wi-Fi de la maison, pendant 15 minutes au plus.
const crypto = require("crypto");
const fs = require("fs");
const http = require("http");
const os = require("os");
let serveur = null;
let fin = null;
function adresse() {
  const l = Object.values(os.networkInterfaces()).flat().filter((a) => a.family === "IPv4" && !a.internal && !a.address.startsWith("169.254.")).map((a) => a.address);
  const rang = (a) => (a.startsWith("192.168.") ? 0 : a.startsWith("10.") ? 1 : a.startsWith("172.") ? 2 : 3);
  return l.sort((a, b) => rang(a) - rang(b))[0];
}
function arreter() {
  clearTimeout(fin);
  serveur?.close();
  serveur?.closeAllConnections();
  serveur = null;
}
async function partager(apk, nom) {
  if (!fs.existsSync(apk)) throw new Error("L'application Android n'est pas fournie avec cette version.");
  const ip = adresse();
  if (!ip) throw new Error("Ce PC n'est relié à aucun réseau.");
  arreter();
  const chemin = `/${crypto.randomBytes(6).toString("hex")}/${nom}.apk`;
  serveur = http.createServer((req, res) => {
    if (req.url !== chemin) return res.writeHead(404).end();
    res.writeHead(200, { "Content-Type": "application/vnd.android.package-archive", "Content-Length": fs.statSync(apk).size, "Content-Disposition": `attachment; filename="${nom}.apk"` });
    if (req.method === "HEAD") return res.end();
    fs.createReadStream(apk).pipe(res);
  });
  await new Promise((ok, ko) => serveur.once("error", ko).listen(0, "0.0.0.0", ok));
  fin = setTimeout(arreter, 15 * 60000);
  return `http://${ip}:${serveur.address().port}${chemin}`;
}
module.exports = { partager, arreter };
