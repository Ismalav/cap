import { afterEach, beforeEach, expect, test } from "vitest";
// @ts-ignore modules Node, utilisés seulement par les tests
import fs from "node:fs";
// @ts-ignore
import os from "node:os";
// @ts-ignore
import path from "node:path";
// @ts-ignore
import base from "../electron/db.cjs";

let dir: string;
beforeEach(() => (dir = fs.mkdtempSync(path.join(os.tmpdir(), "cap-test-"))));
afterEach(() => fs.rmSync(dir, { recursive: true, force: true }));
const c = (n: number) => ({ t: `${String(n).padStart(13, "0")}.00000.x`, k: "fait", r: "r" + n, p: { a: n } });

test("les changements restent après fermeture, sans doublon", () => {
  let b = base.ouvrir(dir);
  const id = b.appareil;
  b.ajouter([c(2), c(1)]);
  b.ajouter([c(1), c(3)]);
  b.fermer();
  b = base.ouvrir(dir);
  expect(b.lire()).toEqual([c(1), c(2), c(3)]);
  expect(b.appareil).toBe(id);
  b.fermer();
});
test("garde les 7 dernières sauvegardes", () => {
  const b = base.ouvrir(dir);
  b.ajouter([c(1)]);
  for (let i = 1; i <= 9; i++) fs.writeFileSync(path.join(b.dossier, `2026-01-0${i}.json`), "{}");
  b.sauver();
  const l = b.lister();
  expect(l.length).toBe(7);
  expect(l[6].date).toBe("2026-01-04");
  expect(b.lireSauvegarde(l[0].nom)).toEqual([c(1)]);
  expect(() => b.lireSauvegarde("../x.json")).toThrow();
  b.fermer();
});
test("fichier abîmé : mis de côté, dernière sauvegarde lisible reprise", () => {
  let b = base.ouvrir(dir);
  b.ajouter([c(1), c(2)]);
  b.fermer();
  fs.writeFileSync(path.join(dir, "donnees.db"), "n'importe quoi".repeat(500));
  b = base.ouvrir(dir);
  expect(b.lire().length).toBe(2);
  expect(b.message).toMatch(/abîmé/);
  expect(fs.readdirSync(dir).some((f: string) => f.startsWith("abimee-"))).toBe(true);
  b.fermer();
});
