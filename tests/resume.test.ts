import { expect, test } from "vitest";
import * as A from "../src/core/actions";
import { verser } from "../src/core/budget";
import { plus } from "../src/core/dates";
import { construire } from "../src/core/journal";
import { lireDonnees, suivre } from "../src/core/modele";
import { choisis, elements } from "../src/core/resume";

const L = "2027-01-04";
const rien = { sport: null, minutes: null, jour: null, depart: null, personnes: null, destination: null, epargneCts: null, epargneMoisCts: null };
test("résumé de la semaine 1, poids et montants masqués par défaut", () => {
  const cs = [
    ...A.demarrer(rien, L, L),
    ...[0, 2, 4].map((i) => A.enregistrer("seance", "s" + i, { date: plus(L, i) })), A.enregistrer("seance", "apres", { date: plus(L, 7) }),
    ...[0, 1, 2, 3, 5].map((i) => A.enregistrer("japonais", "j" + i, { date: plus(L, i), minutes: 20 })),
    A.statutVideo({ id: "video:" + L, semaine: L }, "publiee", plus(L, 6)),
    A.enregistrer("pesee", "p", { date: L, g: 80000 }), ...verser("v", L, { secours: 0, japon: 5000 }),
  ].map((x, i) => ({ ...x, t: String(i).padStart(6, "0") }));
  const d = lireDonnees(construire(cs));
  const l = elements(d, suivre(d, plus(L, 9)), plus(L, 3));
  expect(choisis(l, null).map((e) => `${e.valeur} ${e.texte}`)).toEqual(["3 séances de sport", "✓ stream fait", "5 jours de japonais"]);
  expect(l.filter((e) => e.prive).map((e) => e.cle)).toEqual(["poids", "epargne", "cagnotte"]);
  expect(choisis(l, ["sport", "poids"]).map((e) => e.cle)).toEqual(["sport", "poids"]);
  expect(l.find((e) => e.cle === "minutes")!.valeur).toBe("100");
});
