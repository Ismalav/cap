import { beforeEach, expect, test } from "vitest";
import { creerCoffre, lireCode, versB64, versCode } from "../src/core/chiffre";
import { type Changement, construire, Horloge, lister } from "../src/core/journal";
import { type MemoireSynchro, Synchro } from "../src/core/synchro";

const cle = versB64(new Uint8Array(32).fill(7));
const lien = { url: "https://x.workers.dev", cle };

/** Faux relais, même comportement que relais/src/index.js */
class Relais {
  ere = "a"; paquets: { n: number; i: string; d: string }[] = []; n = 0; coupe = false; perdReponse = false; page = 500;
  requete = async (url: string, o?: any) => {
    if (this.coupe) throw new TypeError("réseau");
    const u = new URL(url);
    if (o.headers.authorization !== "Bearer " + (await creerCoffre(cle)).jeton) return new Response("{}", { status: 401 });
    if (u.pathname === "/envoyer") {
      for (const p of JSON.parse(o.body).paquets) if (!this.paquets.some((x) => x.i === p.i)) this.paquets.push({ n: ++this.n, ...p });
      if (this.perdReponse) { this.perdReponse = false; throw new TypeError("réponse perdue"); }
      return Response.json({ ere: this.ere });
    }
    const l = this.paquets.filter((p) => p.n > Number(u.searchParams.get("apres")));
    return Response.json({ ere: this.ere, paquets: l.slice(0, this.page), reste: l.length > this.page });
  };
}
class Appareil implements MemoireSynchro {
  cs = new Map<string, { c: Changement; envoye: boolean }>(); infos = new Map<string, string>(); h: Horloge; s: Synchro;
  constructor(nom: string, r: Relais, maintenant?: () => number) { this.h = new Horloge(nom, maintenant); this.s = new Synchro(lien, this, r.requete as any); }
  ecrire(r: string, p: any) { const t = this.h.suivante(); this.cs.set(t, { c: { t, k: "x", r, p }, envoye: false }); }
  async aEnvoyer(m: number) { return [...this.cs.values()].filter((x) => !x.envoye).slice(0, m).map((x) => x.c); }
  async marquerEnvoyes(t: string[]) { t.forEach((x) => (this.cs.get(x)!.envoye = true)); }
  async toutRenvoyer() { this.cs.forEach((x) => (x.envoye = false)); }
  async recevoir(cs: Changement[]) { cs.forEach((c) => { this.h.voir(c.t); this.cs.set(c.t, { c, envoye: true }); }); }
  async lireInfo(k: string) { return this.infos.get(k) ?? null; }
  async ecrireInfo(k: string, v: string) { this.infos.set(k, v); }
  vue() { return lister<any>(construire([...this.cs.values()].map((x) => x.c)), "x").sort((a, b) => (a.id < b.id ? -1 : 1)); }
}
let r: Relais, pc: Appareil, tel: Appareil;
beforeEach(() => { r = new Relais(); pc = new Appareil("pc", r); tel = new Appareil("tel", r); });

test("jamais allumés en même temps : tout arrive", async () => {
  tel.ecrire("a", { v: 1 });
  await tel.s.echanger();
  await pc.s.echanger();
  expect(pc.vue()).toEqual([{ id: "a", v: 1 }]);
  pc.ecrire("b", { v: 2 });
  await pc.s.echanger();
  await tel.s.echanger();
  expect(tel.vue()).toEqual(pc.vue());
});
test("même donnée modifiée des deux côtés hors ligne : la plus récente gagne, l'autre reste dans l'historique", async () => {
  let now = 1000;
  pc = new Appareil("pc", r, () => now); tel = new Appareil("tel", r, () => now);
  pc.ecrire("a", { titre: "PC", lien: "L" });
  now = 2000;
  tel.ecrire("a", { titre: "Tel" });
  await tel.s.echanger(); await pc.s.echanger(); await tel.s.echanger();
  expect(pc.vue()).toEqual([{ id: "a", titre: "Tel", lien: "L" }]);
  expect(tel.vue()).toEqual(pc.vue());
  expect([...tel.cs.values()].some((x) => x.c.p.titre === "PC")).toBe(true);
});
test("coupure pendant l'envoi : ni perte ni doublon", async () => {
  tel.ecrire("a", { v: 1 });
  r.perdReponse = true;
  await expect(tel.s.echanger()).rejects.toMatchObject({ genre: "hors-ligne" });
  await tel.s.echanger();
  expect(r.paquets.length).toBe(1);
  await pc.s.echanger();
  expect(pc.cs.size).toBe(1);
});
test("hors ligne puis retour du réseau", async () => {
  r.coupe = true;
  tel.ecrire("a", { v: 1 });
  await expect(tel.s.echanger()).rejects.toThrow();
  r.coupe = false;
  expect(await tel.s.echanger()).toEqual({ recus: 0, envoyes: 1 });
});
test("gros retard : plusieurs pages", async () => {
  r.page = 100;
  for (let i = 0; i < 650; i++) tel.ecrire("f" + i, { v: i });
  await tel.s.echanger(); await pc.s.echanger();
  expect(pc.cs.size).toBe(650);
});
test("relais effacé : tout est renvoyé", async () => {
  tel.ecrire("a", { v: 1 });
  await tel.s.echanger(); await pc.s.echanger();
  r.paquets = []; r.n = 0; r.ere = "b";
  const neuf = new Appareil("neuf", r);
  await pc.s.echanger(); await neuf.s.echanger();
  expect(neuf.vue()).toEqual(pc.vue());
});
test("un paquet abîmé n'empêche pas les autres", async () => {
  r.paquets.push({ n: ++r.n, i: "z", d: versB64(new Uint8Array(40)) });
  tel.ecrire("a", { v: 1 });
  await tel.s.echanger(); await pc.s.echanger();
  expect(pc.vue().length).toBe(1);
});
test("le relais ne voit rien de lisible, et un mauvais code est refusé", async () => {
  tel.ecrire("seance", { note: "secret-musculation" });
  await tel.s.echanger();
  const vu = JSON.stringify(r.paquets);
  expect(vu).not.toContain("secret");
  expect(atob(r.paquets[0].d.replace(/-/g, "+").replace(/_/g, "/"))).not.toContain("secret");
  const intrus = new Synchro({ url: lien.url, cle: versB64(new Uint8Array(32).fill(8)) }, pc, r.requete as any);
  await expect(intrus.echanger()).rejects.toMatchObject({ genre: "refuse" });
});
test("code d'appairage", () => {
  expect(lireCode(versCode(lien))).toEqual(lien);
  expect(lireCode(" " + versCode(lien) + "\n")).toEqual(lien);
  expect(lireCode("CAP1." + cle + ".evil.com")).toBeNull();
  expect(lireCode("bonjour")).toBeNull();
});
test("beaucoup de photos : envoyées en plusieurs fois, sous la limite du relais", async () => {
  const image = "x".repeat(90_000), tailles: number[] = [], requete = r.requete;
  r.requete = async (url, options) => { if (options?.body) tailles.push(options.body.length); return requete(url, options); };
  tel = new Appareil("tel", r);
  for (let numero = 0; numero < 40; numero++) tel.ecrire("photo" + numero, { image });
  await tel.s.echanger();
  await pc.s.echanger();
  expect(pc.vue()).toHaveLength(40);
  expect(tailles.length).toBeGreaterThan(1);
  expect(Math.max(...tailles)).toBeLessThan(2_000_000);
});
