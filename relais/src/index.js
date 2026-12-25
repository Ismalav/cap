// Relais : garde des paquets chiffrés jusqu'à ce que l'autre appareil les récupère.
// Il ne connaît ni la clé, ni le contenu. Un seul coffre, protégé par un jeton (secret EMPREINTE = SHA-256 du jeton).
import { DurableObject } from "cloudflare:workers";

const ENTETES = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, content-type",
  "Access-Control-Allow-Methods": "GET, POST",
  "Access-Control-Max-Age": "86400",
  "Cache-Control": "no-store",
};
const json = (o, status = 200) => Response.json(o, { status, headers: ENTETES });
const hex = (b) => Array.from(new Uint8Array(b), (x) => x.toString(16).padStart(2, "0")).join("");
const egal = (a, b) => {
  if (a.length !== b.length) return false;
  let d = 0;
  for (let i = 0; i < a.length; i++) d |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return d === 0;
};

export default {
  async fetch(req, env) {
    if (req.method === "OPTIONS") return new Response(null, { status: 204, headers: ENTETES });
    const url = new URL(req.url);
    const jeton = (req.headers.get("authorization") ?? "").replace(/^Bearer /, "");
    const recu = hex(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(jeton)));
    if (!env.EMPREINTE || !egal(recu, env.EMPREINTE)) return json({ erreur: "refuse" }, 401);
    const coffre = env.COFFRE.get(env.COFFRE.idFromName(env.EMPREINTE));
    try {
      if (req.method === "GET" && url.pathname === "/recevoir") {
        const apres = Number(url.searchParams.get("apres") ?? 0);
        if (!Number.isSafeInteger(apres) || apres < 0) return json({ erreur: "demande invalide" }, 400);
        return json(await coffre.recevoir(apres));
      }
      if (req.method === "POST" && url.pathname === "/envoyer") {
        if (Number(req.headers.get("content-length") ?? 0) > 2_000_000) return json({ erreur: "trop gros" }, 413);
        const { paquets } = await req.json();
        const ok = Array.isArray(paquets) && paquets.length <= 500 && paquets.every((p) => typeof p?.i === "string" && p.i.length <= 64 && typeof p.d === "string" && p.d.length <= 400_000);
        return ok ? json(await coffre.envoyer(paquets)) : json({ erreur: "demande invalide" }, 400);
      }
    } catch (e) {
      return json({ erreur: "relais indisponible" }, 503);
    }
    return json({ erreur: "inconnu" }, 404);
  },
};

export class Coffre extends DurableObject {
  constructor(ctx, env) {
    super(ctx, env);
    this.sql = ctx.storage.sql;
    this.sql.exec("CREATE TABLE IF NOT EXISTS paquets (n INTEGER PRIMARY KEY AUTOINCREMENT, i TEXT NOT NULL UNIQUE, d TEXT NOT NULL)");
    this.sql.exec("CREATE TABLE IF NOT EXISTS infos (cle TEXT PRIMARY KEY, valeur TEXT NOT NULL)");
    this.sql.exec("INSERT OR IGNORE INTO infos VALUES ('ere', ?)", crypto.randomUUID());
    this.ere = this.sql.exec("SELECT valeur FROM infos WHERE cle = 'ere'").one().valeur;
  }
  envoyer(paquets) {
    this.ctx.storage.transactionSync(() => {
      for (const p of paquets) this.sql.exec("INSERT OR IGNORE INTO paquets (i, d) VALUES (?, ?)", p.i, p.d);
    });
    return { ere: this.ere, recus: paquets.length };
  }
  recevoir(apres) {
    const paquets = [];
    let taille = 0;
    let reste = false;
    for (const p of this.sql.exec("SELECT n, d FROM paquets WHERE n > ? ORDER BY n LIMIT 501", apres)) {
      if (paquets.length === 500 || (taille += p.d.length) > 4_000_000 && paquets.length) {
        reste = true;
        break;
      }
      paquets.push(p);
    }
    return { ere: this.ere, paquets, reste };
  }
}
