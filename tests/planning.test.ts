import { expect, test } from "vitest";
import * as A from "../src/core/actions";
import { instantParis, plus, plusMois } from "../src/core/dates";
import { type Changement, construire } from "../src/core/journal";
import { lireDonnees, suivre } from "../src/core/modele";
import * as P from "../src/core/planning";

const L = "2027-01-04";
const rien = { sport: null, minutes: null, jour: null, depart: null, personnes: null, destination: null, epargneCts: null, epargneMoisCts: null };
function appli() {
  const cs: Changement[] = [];
  let n = 0;
  const ecrire = (e: any) => { if (!e || typeof e === "string") throw new Error(String(e)); for (const x of [e].flat()) cs.push({ ...x, t: String(++n).padStart(9, "0") }); };
  const d = () => lireDonnees(construire(cs));
  ecrire(A.demarrer(rien, L, L));
  const sem = (l = L) => P.creneauxSemaine(d(), l);
  return { ecrire, d, sem, suivis: (j: string) => suivre(d(), j) };
}
const B = { jour: 0, debut: 1080, duree: 60, obj: "sport", titre: "Sport" };

test("la semaine type revient chaque semaine, une modification ponctuelle ne touche qu'une semaine", () => {
  const a = appli();
  a.ecrire(P.poserType("x", L, B));
  expect(a.sem("2026-12-28")).toHaveLength(0);
  expect(a.sem(plus(L, 70))[0]).toMatchObject({ date: plus(L, 70), debut: 1080 });
  a.ecrire(P.modifierCreneau(a.sem()[0], { date: plus(L, 2), debut: 600 }));
  expect(a.sem()).toHaveLength(1);
  expect(a.sem()[0]).toMatchObject({ date: plus(L, 2), debut: 600 });
  expect(a.sem(plus(L, 7))[0].debut).toBe(1080);
  a.ecrire(P.retirerCreneau(a.sem()[0]));
  expect(a.sem()).toHaveLength(0);
  expect(a.sem(plus(L, 7))).toHaveLength(1);
});
test("changer ou arrêter la semaine type ne réécrit pas le passé", () => {
  const a = appli();
  a.ecrire(P.poserType("x", L, B));
  a.ecrire(P.poserType("x", plus(L, 14), { ...B, jour: 3 }));
  a.ecrire(P.arreterType({ racine: "x", ...B }, plus(L, 28)));
  expect(a.sem(plus(L, 7))[0].date).toBe(plus(L, 7));
  expect(a.sem(plus(L, 21))[0].date).toBe(plus(L, 24));
  expect(a.sem(plus(L, 28))).toHaveLength(0);
});
test("valider un créneau fait avancer l'objectif, sans double comptage", () => {
  const a = appli();
  a.ecrire([P.poserType("x", L, B), P.poserType("j", L, { ...B, obj: "japonais", duree: 15 })]);
  const c = () => a.sem().find((x) => x.obj === "sport")!;
  a.ecrire(P.valider(a.d(), c(), L));
  expect(c().fait).toBe(true);
  expect(a.suivis(L).find((s) => s.o.id === "sport")!.r.semaine.fait).toBe(1);
  a.ecrire(P.devalider(a.d(), c(), L));
  expect(c().fait).toBe(false);
  expect(a.suivis(L).find((s) => s.o.id === "sport")!.r.semaine.fait).toBe(0);
  // Coché depuis l'accueil : le créneau est fait aussi, et se décoche à sa source
  a.ecrire(A.basculer(a.d(), a.suivis(L).find((s) => s.o.id === "sport")!, L, L));
  expect(c().fait).toBe(true);
  expect(P.devalider(a.d(), c(), L)).toBe("details");
  a.ecrire(P.valider(a.d(), a.sem().find((x) => x.obj === "japonais")!, L));
  expect(a.suivis(L).find((s) => s.o.id === "japonais")!.r.actuelle).toBe(1);
  expect(P.valider(a.d(), a.sem(plus(L, 7))[0], L)).toBeNull();
});
test("deux créneaux le même jour : une seule séance n'en valide qu'un", () => {
  const a = appli();
  a.ecrire([P.poserType("x", L, B), P.poserType("y", L, { ...B, debut: 480 })]);
  a.ecrire(P.valider(a.d(), a.sem().find((c) => c.racine === "x")!, L));
  expect(a.sem().filter((c) => c.fait).map((c) => c.racine)).toEqual(["x"]);
});
test("proposer une semaine le soir ne crée pas de créneau déjà raté", () => {
  const a = appli();
  let n = 0;
  a.ecrire(P.proposer(a.d(), a.suivis(L), L, () => "p" + n++, L, 1300));
  expect(a.sem().every((c) => c.date > L)).toBe(true);
  expect(a.sem(plus(L, 7)).filter((c) => c.date === plus(L, 7))).toHaveLength(2);
});
test("un créneau raté est à replacer, sauf si l'objectif de la semaine est tenu", () => {
  const a = appli();
  a.ecrire(P.poserType("x", L, B));
  const mar = plus(L, 1);
  expect(P.aReplacer(a.sem(), a.suivis(L), L, 1100)).toHaveLength(0);
  expect(P.aReplacer(a.sem(), a.suivis(L), L, 1140)).toHaveLength(1);
  expect(P.aReplacer(a.sem(), a.suivis(mar), mar, 0)).toHaveLength(1);
  a.ecrire(P.modifierCreneau(a.sem()[0], { date: plus(L, 3) }));
  expect(P.aReplacer(a.sem(), a.suivis(mar), mar, 0)).toHaveLength(0);
  a.ecrire([P.modifierCreneau(a.sem()[0], { date: L }), ...[1, 2, 3].map((i) => A.enregistrer("seance", "s" + i, { date: mar }))]);
  expect(P.aReplacer(a.sem(), a.suivis(mar), mar, 0)).toHaveLength(0);
});
test("rien n'est raté avant d'avoir été prévu, et un jour passé ne se rattrape pas", () => {
  const a = appli();
  const mer = plus(L, 2);
  a.ecrire([P.poserType("x", L, B, mer), P.poserType("j", L, { ...B, obj: "japonais" })]);
  expect(a.sem().map((c) => c.racine)).toEqual(["j"]);
  expect(a.sem(plus(L, 7))).toHaveLength(2);
  expect(P.aReplacer(a.sem(), a.suivis(mer), mer, 0)).toHaveLength(0);
});
test("une semaine type proposée suit les objectifs", () => {
  const a = appli();
  let n = 0;
  a.ecrire(P.proposer(a.d(), a.suivis(L), L, () => "p" + n++));
  expect(a.sem().filter((c) => c.obj === "sport")).toHaveLength(3);
  expect(a.sem().filter((c) => c.obj === "japonais")).toHaveLength(7);
  expect(a.sem().filter((c) => c.obj === "video").map((c) => c.date)).toEqual([plus(L, 6)]);
});
test("rappels à l'heure de Paris, changements d'heure compris", () => {
  expect(new Date(instantParis("2027-01-04", 1080)).toISOString()).toBe("2027-01-04T17:00:00.000Z");
  expect(new Date(instantParis("2027-03-28", 1080)).toISOString()).toBe("2027-03-28T16:00:00.000Z");
  expect(new Date(instantParis("2027-10-31", 1080)).toISOString()).toBe("2027-10-31T17:00:00.000Z");
  expect(new Date(instantParis("2027-10-31", 60)).toISOString()).toMatch(/^2027-10-30T23:00/);
  const a = appli();
  a.ecrire(P.poserType("x", L, B));
  const t = instantParis(L, 600);
  expect(P.rappels(a.d(), a.suivis(L), L, t, 2).map((r) => r.le)).toEqual([instantParis(L, 1070)]);
  a.ecrire(A.regler({ rappelMin: null, rappelSoir: 1200 }));
  expect(P.rappels(a.d(), a.suivis(L), L, t, 1).map((r) => r.texte)).toEqual(["À faire aujourd'hui : Japonais", "À faire aujourd'hui : Japonais"]);
});
test("ajouter des mois garde un jour valable", () => {
  expect(plusMois("2027-01-31", 1)).toBe("2027-02-28");
  expect(plusMois("2027-12-31", 2)).toBe("2028-02-29");
  expect(plusMois("2027-03-15", -3)).toBe("2026-12-15");
});
