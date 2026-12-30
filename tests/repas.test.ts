import { expect, test } from "vitest";
import { duPlusRecent, momentSelonHeure } from "../src/core/repas";
import type { MomentRepas, Repas } from "../src/core/types";

const instant = (heure: string) => Date.parse(`2026-12-30T${heure}:00+01:00`);
const creer = (id: string, le: number, moment?: MomentRepas): Repas => ({ id, date: "2026-12-30", le, moment, nom: id, description: null, note: null });

test("le moment proposé suit l'heure", () => {
  expect(["08:10", "12:30", "20:00"].map((heure) => momentSelonHeure(instant(heure)))).toEqual(["matin", "midi", "soir"]);
});
test("un petit déjeuner noté le soir reste sous le dîner, un ancien repas suit son heure", () => {
  const liste = [creer("petit-dej", instant("21:00"), "matin"), creer("diner", instant("20:00"), "soir"), creer("ancien", instant("12:30"))];
  expect(liste.sort(duPlusRecent).map((repas) => repas.id)).toEqual(["diner", "ancien", "petit-dej"]);
});
