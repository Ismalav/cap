// Recherche des prix par IA. Reçoit une consigne déjà prête (seulement les paramètres du voyage) et renvoie
// la réponse brute et les liens réellement vus. Aucun calcul ici ; la vérification est dans src/core/voyage.ts.
const { net, safeStorage } = require("electron");
const { spawn } = require("child_process");
const fs = require("fs"), os = require("os"), path = require("path");
const DELAI = 8 * 60000;
const SYSTEME = "Tu es un outil de recherche de prix de voyage. Tu n'utilises que la recherche web, et tu rends uniquement la réponse structurée demandée. N'ajoute aucune information sur la personne ou son ordinateur dans tes recherches.";
let enfant = null, controle = null;

const liensDe = (x, s = new Set()) => {
  for (const m of JSON.stringify(x ?? "").replace(/\\+"/g, '"').matchAll(/https?:\/\/[^\s"<>\\]+/g)) s.add(m[0].replace(/[).,\]]+$/, ""));
  return s;
};
function trouverClaude() {
  const noms = process.platform === "win32" ? ["claude.exe"] : ["claude"];
  for (const d of [path.join(os.homedir(), ".local", "bin"), ...(process.env.PATH ?? "").split(path.delimiter)]) for (const n of noms) {
    const f = path.join(d, n);
    if (d && fs.existsSync(f)) return f;
  }
  return null;
}
/** Avec l'abonnement Claude de l'utilisateur, par Claude Code. --safe-mode : ni souvenirs, ni fichiers personnels dans la demande. */
function abonnement({ consigne, schema }) {
  const exe = trouverClaude();
  if (!exe) throw new Error("Claude Code n'est pas installé sur ce PC. Tu peux saisir les prix à la main, ou utiliser une clé API.");
  const env = { ...process.env, CLAUDE_CODE_DISABLE_AUTO_MEMORY: "1" };
  // Sans ces variables, la recherche passe forcément par l'abonnement et jamais par une clé facturée.
  for (const k of Object.keys(env)) if (/^(ANTHROPIC_|CLAUDECODE$)/.test(k)) delete env[k];
  const dossier = fs.mkdtempSync(path.join(os.tmpdir(), "prix-"));
  const args = ["-p", "--safe-mode", "--system-prompt", SYSTEME, "--tools", "WebSearch", "--allowedTools", "WebSearch", "--max-turns", "30", "--model", "sonnet", "--setting-sources", "", "--strict-mcp-config", "--no-session-persistence", "--output-format", "stream-json", "--verbose", "--json-schema", JSON.stringify(schema)];
  return new Promise((ok, ko) => {
    const p = (enfant = spawn(exe, args, { cwd: dossier, env, windowsHide: true, stdio: ["pipe", "pipe", "pipe"] }));
    const liens = new Set();
    let reste = "", err = "", fin = null, trop = false;
    const t = setTimeout(() => { trop = true; p.kill(); }, DELAI);
    const lire = (l) => {
      let o;
      try { o = JSON.parse(l); } catch { return; }
      if (o.type === "user") for (const b of [o.message?.content ?? []].flat()) if (b.type === "tool_result") liensDe(b.content, liens);
      if (o.type === "result") fin = o;
    };
    p.stdout.setEncoding("utf8").on("data", (d) => { const l = (reste + d).split("\n"); reste = l.pop(); l.forEach(lire); });
    p.stderr.setEncoding("utf8").on("data", (d) => (err = (err + d).slice(-2000)));
    p.on("error", ko);
    p.on("close", () => {
      clearTimeout(t); enfant = null; lire(reste);
      try { fs.rmdirSync(dossier); } catch {}
      if (trop) return ko(new Error("La recherche a pris trop de temps. Réessaie plus tard."));
      const texte = String(fin?.result ?? "") + err;
      if (!fin || fin.is_error || !fin.structured_output) {
        console.error("Recherche de prix :", fin?.subtype, texte.slice(0, 500));
        if (/log ?in|authenticat|oauth|401/i.test(texte)) return ko(new Error("Claude Code n'est pas connecté. Ouvre-le une fois et connecte-toi, puis réessaie."));
        if (/limit|quota|429/i.test(texte)) return ko(new Error("La limite de ton abonnement Claude est atteinte pour l'instant. Réessaie plus tard."));
        return ko(new Error("La recherche n'a pas abouti. Tes derniers prix sont gardés."));
      }
      ok({ reponse: fin.structured_output, liens: [...liens], microUsd: 0, equivalentMicroUsd: Math.round((fin.total_cost_usd ?? 0) * 1e6) });
    });
    p.stdin.end(consigne);
  });
}

const TARIFS = { "claude-opus-5-6": [4, 20, 0.2], "claude-opus-5-5": [4, 20, 0.2], "claude-sonnet-5-6": [2, 10, 0.1] }; // $ par million : entrée, sortie, cache lu
function cout(r, modele) {
  const u = r.usage, [e, s, c] = TARIFS[r.model] ?? TARIFS[modele];
  return Math.ceil(u.input_tokens * e + (u.cache_creation_input_tokens ?? 0) * e * 2 + (u.cache_read_input_tokens ?? 0) * c + u.output_tokens * s + (u.server_tool_use?.web_search_requests ?? 0) * 10000);
}
/** Avec une clé API, facturée à l'usage. */
async function parCle({ consigne, schema, modele, budgetMicro }, cle, options = {}) {
  const { default: Anthropic } = await import("@anthropic-ai/sdk");
  const client = new Anthropic({ apiKey: cle, maxRetries: 1, ...options });
  controle = new AbortController();
  const messages = [{ role: "user", content: consigne + "\n\nQuand tu as fini, appelle une seule fois l'outil enregistrer_prix avec tous les éléments." }];
  const liens = new Set();
  let microUsd = 0;
  const sortir = (m) => { throw Object.assign(new Error(m), { microUsd }); };
  try {
    for (let tour = 0; tour < 8; tour++) {
      if (microUsd >= budgetMicro) sortir("Le plafond du mois est atteint, la recherche s'est arrêtée. Tes derniers prix sont gardés.");
      const r = await client.beta.messages.stream({
        model: modele, max_tokens: 16000, system: SYSTEME, messages,
        thinking: { type: "adaptive" }, output_config: { effort: "medium" },
        betas: ["server-side-fallback-2026-07-01"], fallbacks: "default",
        tools: [
          { type: "web_search_20260318", name: "web_search", max_uses: 14 },
          { name: "enregistrer_prix", description: "Enregistre les prix trouvés, avec leur source.", strict: true, eager_input_streaming: true, input_schema: schema },
        ],
      }, { signal: controle.signal, timeout: DELAI }).finalMessage();
      microUsd += cout(r, modele);
      for (const b of r.content) if (/tool_result$/.test(b.type)) liensDe(b.content, liens);
      if (r.stop_reason === "pause_turn") { messages.push({ role: "assistant", content: r.content }); continue; }
      const appel = r.stop_reason === "tool_use" && r.content.find((b) => b.type === "tool_use" && b.name === "enregistrer_prix");
      if (appel) return { reponse: appel.input, liens: [...liens], microUsd, equivalentMicroUsd: microUsd };
      if (r.stop_reason !== "end_turn") sortir("La recherche s'est arrêtée avant la fin. Tes derniers prix sont gardés.");
      messages.push({ role: "assistant", content: r.content }, { role: "user", content: "Appelle maintenant l'outil enregistrer_prix avec ce que tu as trouvé." });
    }
    sortir("La recherche n'a pas abouti. Tes derniers prix sont gardés.");
  } catch (e) {
    if (e instanceof Anthropic.AuthenticationError) e = new Error("Cette clé API est refusée. Vérifie-la dans les réglages de recherche.");
    else if (e instanceof Anthropic.RateLimitError) e = new Error("Trop de demandes pour cette clé en ce moment. Réessaie plus tard.");
    else if (e instanceof Anthropic.APIConnectionError) e = new Error("Pas de connexion. Tes derniers prix sont gardés.");
    else if (e instanceof Anthropic.APIError) { console.error(e); e = new Error("La recherche a été refusée par l'API. Tes derniers prix sont gardés."); }
    throw Object.assign(e, { microUsd: e.microUsd ?? microUsd });
  } finally { controle = null; }
}

/** Taux de change du jour, service public gratuit et sans clé (données de la Banque centrale européenne). */
async function taux(devise) {
  const r = await net.fetch(`https://api.frankfurter.dev/v1/latest?base=EUR&symbols=${encodeURIComponent(devise)}`, { signal: AbortSignal.timeout(15000) });
  const j = await r.json(), x = j?.rates?.[devise];
  if (!r.ok || !(x > 0) || !/^\d{4}-\d{2}-\d{2}$/.test(j.date)) throw new Error("Taux de change indisponible.");
  return { devise, pourUnEuro: Math.round(x * 10000), date: j.date, source: "Banque centrale européenne, par frankfurter.dev" };
}

function installer({ repondre, dossier }) {
  const fCle = path.join(dossier, "cle-ia.bin"); // chiffrée par Windows, hors des sauvegardes, de l'export et de la synchro
  const lireCle = () => { try { return safeStorage.decryptString(fs.readFileSync(fCle)); } catch { return null; } };
  let encours = null;
  repondre("cap:etat-ia", () => ({ claude: !!trouverClaude(), cle: !!lireCle() }));
  repondre("cap:poser-cle", (cle) => {
    if (!cle) return fs.rmSync(fCle, { force: true });
    if (!safeStorage.isEncryptionAvailable()) throw new Error("Windows ne peut pas protéger la clé sur ce compte.");
    fs.writeFileSync(fCle, safeStorage.encryptString(String(cle).trim()));
  });
  repondre("cap:taux", (d) => taux(d));
  repondre("cap:chercher-prix", async (q) => {
    if (encours) throw new Error("Une recherche est déjà en cours.");
    const faux = process.env.CAP_DATA_DIR && process.env.CAP_FAUX_PRIX;
    try {
      encours = faux ? Promise.resolve(JSON.parse(fs.readFileSync(faux, "utf8"))) : q.mode === "cle" ? parCle(q, lireCle() ?? (() => { throw new Error("Aucune clé API enregistrée sur ce PC."); })()) : abonnement(q);
      return await encours;
    } catch (e) {
      // Une erreur Electron perd ses champs : on renvoie le coût déjà engagé à part.
      return { erreur: e.message, microUsd: e.microUsd ?? 0 };
    } finally { encours = null; }
  });
}
const arreter = () => { enfant?.kill(); controle?.abort(); };
module.exports = { installer, arreter, abonnement, parCle, liensDe, taux };
