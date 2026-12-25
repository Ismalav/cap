import { expect, test } from "vitest";
import { enregistrer } from "../src/core/actions";
import * as B from "../src/core/budget";
import { euros } from "../src/core/argent";
import { type Changement, construire } from "../src/core/journal";
import { lireDonnees } from "../src/core/modele";
import type { Recurrente } from "../src/core/types";

const faire = (...e: any[]) => lireDonnees(construire(e.flat(9).map((x, i): Changement => ({ ...x, t: String(i).padStart(9, "0") }))));
const loyer: Recurrente = { id: "l", sens: "depense", cts: 50000, cat: "Logement", nom: "Loyer", rythme: "mois", du: "2027-01-10", au: null, jour: 31 };
const op = (id: string, date: string, cts: number, sens = "depense", cat = "Courses") => enregistrer("operation", id, { date, cts, sens, cat, note: null });

test("les récurrentes s'ajoutent seules, y compris le 31 des mois courts", () => {
  expect(B.occurrences(loyer, "2027-04-30")).toEqual(["2027-01-31", "2027-02-28", "2027-03-31", "2027-04-30"]);
  expect(B.occurrences({ ...loyer, rythme: "semaine", jour: 0 }, "2027-01-26")).toEqual(["2027-01-11", "2027-01-18", "2027-01-25"]);
  expect(B.occurrences({ ...loyer, rythme: "an", jour: 5 }, "2029-02-01")).toEqual(["2028-01-05", "2029-01-05"]);
});
test("modifier ou retirer une seule occurrence", () => {
  const d = faire(enregistrer("recurrente", "l", loyer as any), op("rec:l:2027-01-31", "2027-01-31", 52000), enregistrer("operation", "rec:l:2027-02-28", { annule: true, date: "2027-02-28" }));
  expect(B.operations(d, "2027-03-31").map((o) => [o.date, o.cts])).toEqual([["2027-03-31", 50000], ["2027-01-31", 52000]]);
});
test("changer une récurrente ne change pas le passé", () => {
  const { id, du, au, ...reste } = loyer;
  const d = faire(enregistrer("recurrente", "l", loyer as any), B.changerRecurrente(loyer, { ...reste, cts: 60000 }, "2027-03-01", "l2"));
  expect(B.operations(d, "2027-04-30").map((o) => o.cts)).toEqual([60000, 60000, 50000, 50000]);
  const e = faire(enregistrer("recurrente", "l", loyer as any), B.changerRecurrente(loyer, null, "2027-01-10", "z"));
  expect(B.operations(e, "2027-04-30")).toHaveLength(0);
});
test("totaux de la semaine et du mois au centime près", () => {
  const d = faire(op("a", "2027-01-04", 1010), op("b", "2027-01-10", 2020), op("c", "2027-01-11", 30), op("s", "2027-01-05", 150000, "revenu", "Salaire"), B.verser("v", "2027-01-06", { secours: 5000, japon: 0 }), B.verser("depart", "2027-01-06", { secours: 9900, japon: 100 }, { depart: true }));
  const ops = B.operations(d, "2027-01-31");
  expect(B.totaux(ops, d.versements, ...B.periode("semaine", "2027-01-08"))).toEqual({ gagne: 150000, depense: 3030, cote: 5000, reste: 141970 });
  expect(B.totaux(ops, d.versements, ...B.periode("mois", "2027-01-08")).depense).toBe(3060);
  expect(B.periode("mois", "2027-02-10")).toEqual(["2027-02-01", "2027-02-28"]);
  expect(B.solde(d.versements, "secours")).toBe(14900);
  expect(B.solde(d.versements, "japon")).toBe(100);
});
test("répartition : secours d'abord, puis partage, sans perdre un centime", () => {
  expect(B.repartir(10000, 0, null, {})).toEqual({ secours: 10000, japon: 0 });
  expect(B.repartir(10000, 95000, 100000, {})).toEqual({ secours: 6000, japon: 4000 });
  expect(B.repartir(333, 100000, 100000, { partSecours: 50 })).toEqual({ secours: 166, japon: 167 });
  expect(B.repartir(10000, 0, 100000, { repartition: "partage", partSecours: 30 })).toEqual({ secours: 3000, japon: 7000 });
});
test("l'objectif de secours vient des vraies dépenses quand il y en a assez", () => {
  expect(B.objectifSecours({}, B.operations(faire(op("a", "2027-01-01", 5000)), "2027-01-05"), "2027-01-05").cts).toBeNull();
  const o = B.objectifSecours({}, B.operations(faire(op("a", "2027-01-01", 5000), op("b", "2027-01-20", 5000)), "2027-01-30"), "2027-01-30");
  expect(o).toEqual({ cts: 10146, origine: "provisoire" });
  expect(B.objectifSecours({ objectifSecoursCts: 80000 }, [], "2027-01-30").cts).toBe(80000);
});
test("épargne réelle : sans l'argent de départ, et pas avant 4 semaines", () => {
  const d = faire(B.verser("depart", "2027-01-01", { secours: 100000, japon: 0 }, { depart: true }), B.verser("a", "2027-01-01", { secours: 0, japon: 10000 }), B.verser("b", "2027-02-01", { secours: 0, japon: 10000 }));
  expect(B.epargneReelle(d.versements, "2027-01-20")).toBeNull();
  expect(B.epargneReelle(d.versements, "2027-03-02")!.cts).toBe(Math.round((20000 * 30.4375) / 61));
});
test("import CSV : formats français, débit/crédit, pas de doublon", () => {
  const t = '\uFEFFDate;Libellé;Débit;Crédit\r\n05/01/2027;"CARTE ""CAFÉ"";PARIS";-4,50;\r\n05/01/2027;"CARTE ""CAFÉ"";PARIS";-4,50;\r\n06/01/2027;SALAIRE;;1 500,00\r\nSolde;;;\r\n';
  const [entete, ...l] = B.lireCsv(t);
  const { ops, ignorees } = B.preparerCsv(l, B.devinerColonnes(entete));
  expect(ops.map((o) => [o.date, o.sens, o.cts, o.note])).toEqual([["2027-01-05", "depense", 450, 'CARTE "CAFÉ";PARIS'], ["2027-01-05", "depense", 450, 'CARTE "CAFÉ";PARIS'], ["2027-01-06", "revenu", 150000, "SALAIRE"]]);
  expect(ignorees).toBe(1);
  expect(new Set(ops.map((o) => o.id)).size).toBe(3);
  expect(B.preparerCsv(l, B.devinerColonnes(entete)).ops.map((o) => o.id)).toEqual(ops.map((o) => o.id));
  expect(["1,234.56", "-1.234,5", "12", "abc", "−3,00 €"].map(B.lireMontantCsv)).toEqual([123456, -123450, 1200, null, -300]);
  expect(["31/02/2027", "2027-02-03", "3/2/27"].map(B.lireDateCsv)).toEqual([null, "2027-02-03", "2027-02-03"]);
});
test("affichage des montants", () => {
  expect(euros(125000).replace(/\s/g, " ")).toBe("1 250 €");
  expect(euros(1250).replace(/\s/g, " ")).toBe("12,50 €");
});
