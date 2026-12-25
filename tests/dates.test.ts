import { expect, test } from "vitest";
import { aujourdhui, dateLongue, estJour, jourMois, jourSemaine, lundi, numeroSemaine, plus } from "../src/core/dates";

test("aujourd'hui suit Paris, été comme hiver", () => {
  expect(aujourdhui(new Date("2027-01-04T22:59:00Z"))).toBe("2027-01-04");
  expect(aujourdhui(new Date("2027-01-04T23:01:00Z"))).toBe("2027-01-05");
  expect(aujourdhui(new Date("2027-07-01T21:59:00Z"))).toBe("2027-07-01");
  expect(aujourdhui(new Date("2027-07-01T22:01:00Z"))).toBe("2027-07-02");
});
test("changements d'heure : chaque jour se suit une seule fois", () => {
  expect(plus("2027-03-27", 1)).toBe("2027-03-28");
  expect(plus("2027-03-28", 1)).toBe("2027-03-29");
  expect(plus("2027-10-31", 1)).toBe("2027-11-01");
});
test("semaine du lundi au dimanche, à cheval sur deux années", () => {
  expect(jourSemaine("2027-01-04")).toBe(0);
  expect(jourSemaine("2027-01-03")).toBe(6);
  expect(lundi("2027-01-01")).toBe("2026-12-28");
  expect(plus("2027-12-31", 1)).toBe("2028-01-01");
  expect(plus("2028-02-28", 1)).toBe("2028-02-29");
});
test("numéro de semaine depuis la date choisie", () => {
  expect(numeroSemaine("2027-01-10", "2027-01-04")).toBe(1);
  expect(numeroSemaine("2027-01-11", "2027-01-06")).toBe(2);
  expect(numeroSemaine("2027-01-03", "2027-01-04")).toBe(0);
  expect(numeroSemaine("2028-01-03", "2027-01-04")).toBe(53);
});
test("dates invalides refusées", () => {
  expect(estJour("2027-02-30")).toBe(false);
  expect(estJour("2027-02-28")).toBe(true);
});
test("le premier du mois s'écrit 1er", () => {
  expect(jourMois("2028-03-01")).toBe("1er mars");
  expect(dateLongue("2027-01-01")).toBe("Vendredi 1er janvier");
  expect(jourMois("2028-03-21")).toBe("21 mars");
});
