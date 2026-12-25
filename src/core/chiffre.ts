// Chiffrement de bout en bout. Une clé de 32 octets, tirée au hasard, connue seulement de tes appareils.
// On en dérive : la clé de chiffrement (AES-GCM), le jeton d'accès au relais, et une clé pour les identifiants.
import { type Changement, estChangement } from "./journal";

export const versB64 = (b: Uint8Array) => {
  let s = "";
  for (let i = 0; i < b.length; i += 8192) s += String.fromCharCode(...b.subarray(i, i + 8192));
  return btoa(s).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
};
export const deB64 = (s: string) => Uint8Array.from(atob(s.replace(/-/g, "+").replace(/_/g, "/")), (c) => c.charCodeAt(0));
const enc = new TextEncoder();

export interface Lien { url: string; cle: string }
/** Code d'appairage et de secours : CAP1.<clé>.<adresse du relais> */
export const versCode = (l: Lien) => `CAP1.${l.cle}.${l.url.replace(/^https:\/\//, "")}`;
export function lireCode(s: string): Lien | null {
  const m = s.trim().match(/^CAP1\.([\w-]{43})\.(\S+)$/);
  if (!m) return null;
  try {
    const local = /^http:\/\/127\.0\.0\.1:\d+$/.test(m[2]);
    const u = new URL(local ? m[2] : "https://" + m[2]);
    if (!local && !u.hostname.endsWith(".workers.dev")) return null;
    return deB64(m[1]).length === 32 ? { cle: m[1], url: u.origin } : null;
  } catch {
    return null;
  }
}

export interface Coffre {
  jeton: string;
  fermer(c: Changement): Promise<{ i: string; d: string }>;
  ouvrir(d: string): Promise<Changement>;
}
export async function creerCoffre(cle: string): Promise<Coffre> {
  const base = await crypto.subtle.importKey("raw", deB64(cle), "HKDF", false, ["deriveBits", "deriveKey"]);
  const p = (info: string) => ({ name: "HKDF", hash: "SHA-256", salt: new Uint8Array(32), info: enc.encode("cap/1/" + info) });
  const aes = await crypto.subtle.deriveKey(p("contenu"), base, { name: "AES-GCM", length: 256 }, false, ["encrypt", "decrypt"]);
  const hmac = await crypto.subtle.deriveKey(p("identifiant"), base, { name: "HMAC", hash: "SHA-256", length: 256 }, false, ["sign"]);
  const jeton = versB64(new Uint8Array(await crypto.subtle.deriveBits(p("jeton"), base, 256)));
  return {
    jeton,
    async fermer(c) {
      const iv = crypto.getRandomValues(new Uint8Array(12));
      const txt = enc.encode(JSON.stringify({ t: c.t, k: c.k, r: c.r, p: c.p }));
      const boite = new Uint8Array(await crypto.subtle.encrypt({ name: "AES-GCM", iv }, aes, txt));
      const tout = new Uint8Array(12 + boite.length);
      tout.set(iv);
      tout.set(boite, 12);
      return { i: versB64(new Uint8Array(await crypto.subtle.sign("HMAC", hmac, enc.encode(c.t)))), d: versB64(tout) };
    },
    async ouvrir(d) {
      const b = deB64(d);
      const c = JSON.parse(new TextDecoder().decode(await crypto.subtle.decrypt({ name: "AES-GCM", iv: b.slice(0, 12) }, aes, b.slice(12))));
      if (!estChangement(c)) throw new Error("Changement illisible");
      return c;
    },
  };
}
