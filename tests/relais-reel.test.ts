// S'exécute seulement avec un relais local : npx wrangler dev (dans relais/) puis RELAIS_URL=http://127.0.0.1:8787 npx vitest run relais-reel
import { expect, test } from "vitest";
import { creerCoffre, versB64 } from "../src/core/chiffre";
declare const process: any;
const url = process.env.RELAIS_URL;
test.skipIf(!url)("le vrai relais refuse les inconnus, garde l'ordre et ignore les doublons", async () => {
  const c = await creerCoffre(versB64(new Uint8Array(32).fill(7)));
  const h = { authorization: "Bearer " + c.jeton, "content-type": "application/json" };
  expect((await fetch(url + "/recevoir?apres=0")).status).toBe(401);
  const base = Date.now();
  const paquets = await Promise.all([0, 1, 2].map((i) => c.fermer({ t: `${base + i}.00000.x`, k: "x", r: "a", p: { i } })));
  for (let k = 0; k < 2; k++) expect((await fetch(url + "/envoyer", { method: "POST", headers: h, body: JSON.stringify({ paquets }) })).status).toBe(200);
  const r = await (await fetch(url + "/recevoir?apres=0", { headers: h })).json();
  const recus = (await Promise.all(r.paquets.map((p: any) => c.ouvrir(p.d)))).filter((x) => Number(x.t.slice(0, 13)) >= base);
  expect(recus.map((x) => x.p.i)).toEqual([0, 1, 2]);
  expect((await fetch(url + "/envoyer", { method: "POST", headers: h, body: JSON.stringify({ paquets: [{ i: 1 }] }) })).status).toBe(400);
  expect((await fetch(url + "/recevoir?apres=-1", { headers: h })).status).toBe(400);
});
