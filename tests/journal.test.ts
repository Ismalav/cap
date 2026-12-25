import { expect, test } from "vitest";
import { type Changement, construire, ecartVers, estChangement, Horloge, lister } from "../src/core/journal";

const c = (t: string, p: any, r = "a"): Changement => ({ t, k: "x", r, p });
const vue = (cs: Changement[]) => lister(construire(cs), "x");

test("rejouer ou mélanger les changements donne le même résultat", () => {
  const cs = [c("1", { a: 1, b: 1 }), c("2", { a: 2 }), c("3", { b: 3 }), c("4", { _del: false, z: 1 }, "b")];
  const ref = vue(cs);
  expect(vue([...cs, ...cs])).toEqual(ref);
  const inverse = vue([...cs].reverse());
  expect(inverse.find((x) => x.id === "a")).toEqual(ref.find((x) => x.id === "a"));
});
test("deux appareils modifient des champs différents : rien n'est perdu", () => {
  expect(vue([c("1", { titre: "A", lien: "" }), c("2.pc", { titre: "B" }), c("2.tel", { lien: "L" })])).toEqual([{ id: "a", titre: "B", lien: "L" }]);
});
test("l'horloge avance toujours, même si l'heure du PC recule", () => {
  let now = 1000;
  const h = new Horloge("pc", () => now);
  const a = h.suivante();
  now = 500;
  const b = h.suivante();
  expect(b > a).toBe(true);
  h.voir("0000000009000.00002.tel");
  expect(h.suivante() > "0000000009000.00002.tel").toBe(true);
  expect(estChangement({ t: a, k: "x", r: "a", p: {} })).toBe(true);
});
test("restaurer revient au contenu voulu sans effacer l'historique", () => {
  const avant = [c("1", { a: 1 }), c("2", { a: 5 }, "b")];
  const apres = [...avant, c("3", { a: 2, n: 1 }), c("4", { _del: true }, "b"), c("5", { a: 9 }, "nouveau")];
  const diff = ecartVers(construire(apres), construire(avant));
  const final = [...apres, ...diff.map((d, i) => ({ ...d, t: "9" + i }))];
  expect(vue(final).map(({ id, a }: any) => [id, a]).sort()).toEqual([["a", 1], ["b", 5]]);
  expect(ecartVers(construire(final), construire(avant))).toEqual([]);
});
