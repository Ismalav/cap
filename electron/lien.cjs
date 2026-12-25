// Petit guichet local pour Carnet : lire les tâches du jour, cocher, ouvrir Cap. Rien d'autre.
// Il n'écoute que ce PC, sur un port libre ; l'adresse et le mot de passe du moment sont dans lien.json.
const http = require("http"), fs = require("fs"), path = require("path"), crypto = require("crypto");

function demarrer({ dossier, nom, lancer, etat, cocher, ouvrir }) {
  const fichier = path.join(dossier, "lien.json");
  const jeton = crypto.randomBytes(32).toString("hex");
  const attendu = Buffer.from("Bearer " + jeton);
  const srv = http.createServer((req, res) => {
    const dire = (code, corps) => { res.writeHead(code, { "content-type": "application/json", "cache-control": "no-store" }); res.end(JSON.stringify(corps ?? {})); };
    const recu = Buffer.from(req.headers.authorization ?? "");
    // Un site web ouvert dans un navigateur envoie toujours « Origin » : refusé.
    if (req.headers.origin || !/^127\.0\.0\.1:\d+$/.test(req.headers.host ?? "") || recu.length !== attendu.length || !crypto.timingSafeEqual(recu, attendu)) return dire(401);
    if (req.method === "GET" && req.url === "/etat") return dire(200, etat());
    if (req.method !== "POST") return dire(404);
    let corps = "";
    req.on("data", (d) => { corps += d; if (corps.length > 2000) req.destroy(); });
    req.on("end", async () => {
      try {
        if (req.url === "/ouvrir") { ouvrir(); return dire(200); }
        if (req.url === "/cocher") {
          const { id, fait } = JSON.parse(corps);
          if (typeof id !== "string" || typeof fait !== "boolean") return dire(400);
          await cocher(id, fait);
          return dire(200, etat());
        }
        dire(404);
      } catch { dire(400); }
    });
  });
  srv.on("error", (e) => console.error("Lien avec Carnet indisponible", e));
  // « lancer » reste après la fermeture : Carnet peut ainsi rouvrir l'application.
  const ecrire = (o) => { try { fs.writeFileSync(fichier, JSON.stringify({ nom, lancer, ...o })); } catch (e) { console.error(e); } };
  srv.listen(0, "127.0.0.1", () => ecrire({ port: srv.address().port, jeton }));
  return () => { srv.close(); srv.closeAllConnections?.(); ecrire({}); };
}
module.exports = { demarrer };
