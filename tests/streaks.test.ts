import { describe, expect, test } from "vitest";
import { plus } from "../src/core/dates";
import { calculer, palierFranchi, type Regle } from "../src/core/streaks";

const L = "2027-01-04"; // un lundi
const jour = (repos: number[] = [], du = L): Regle => ({ du, type: "jour", fois: 7, repos });
const hebdo = (fois: number, du = L): Regle => ({ du, type: "semaine", fois, repos: [] });
const suite = (n: number, de = L) => Array.from({ length: n }, (_, i) => plus(de, i));
const faits = (...j: string[]) => new Map(j.map((x) => [x, 1]));
const S = (n: number, i = 0) => plus(L, n * 7 + i); // semaine n, jour i

describe("objectif quotidien", () => {
  const calc = (f: Map<string, number>, auj: string, regles = [jour()], pauses: any[] = []) => calculer({ creeLe: L, regles, pauses, faits: f, aujourdhui: auj });

  test("compte les jours, aujourd'hui non fait ne casse rien", () => {
    expect(calc(faits(...suite(3)), S(0, 2)).actuelle).toBe(3);
    expect(calc(faits(...suite(3)), S(0, 3)).actuelle).toBe(3);
  });
  test("hier oublié : encore rattrapable, puis perdu le lendemain", () => {
    const r = calc(faits(...suite(3)), S(0, 4));
    expect(r.actuelle).toBe(3);
    expect(r.aRattraper).toBe(true);
    const r2 = calc(faits(...suite(3)), S(0, 5));
    expect(r2.actuelle).toBe(0);
    expect(r2.record.jour).toBe(3);
  });
  test("un jour de repos prévu ne casse jamais la streak et ne l'augmente pas", () => {
    const f = faits(...suite(6), ...suite(3, S(1)));
    const r = calc(f, S(1, 2), [jour([6])]);
    expect(r.actuelle).toBe(9);
    expect(r.jours.get(S(0, 6))).toBe("repos");
  });
  test("une pause est neutre", () => {
    const r = calc(faits(...suite(3), S(2)), S(2), [jour()], [{ du: S(0, 3), au: S(1, 6) }]);
    expect(r.actuelle).toBe(4);
  });
  test("4 semaines parfaites = 1 joker, qui protège un jour manqué", () => {
    expect(calc(faits(...suite(28)), S(3, 6)).jokers).toBe(1);
    const r = calc(faits(...suite(28), S(4, 1)), S(4, 2));
    expect(r.jours.get(S(4))).toBe("joker");
    expect(r.jokers).toBe(0);
    expect(r.actuelle).toBe(29); // le jour protégé ne compte pas
  });
  test("sans joker la streak repart, le record reste", () => {
    const r = calc(faits(...suite(10), ...suite(2, S(2))), S(2, 1));
    expect(r.actuelle).toBe(2);
    expect(r.record.jour).toBe(10);
  });
  test("pas de joker gaspillé quand il n'y a pas de streak", () => {
    const r = calc(faits(...suite(28)), S(4, 6)); // plusieurs jours manqués
    expect(r.jokers).toBe(0);
    expect(r.actuelle).toBe(0);
    const r2 = calc(faits(...suite(56)), S(10));
    expect(r2.jokers).toBe(0); // 2 jokers utilisés, puis streak perdue
    expect(r2.record.jour).toBe(56);
  });
  test("changer les repos ne réécrit pas le passé", () => {
    const r = calc(faits(...suite(6), ...suite(2, S(1))), S(1, 1), [jour([6]), jour([], S(1))]);
    expect(r.jours.get(S(0, 6))).toBe("repos");
    expect(r.actuelle).toBe(8);
  });
});

describe("objectif hebdomadaire", () => {
  const calc = (f: Map<string, number>, auj: string, regles = [hebdo(3)], creeLe = L, pauses: any[] = []) => calculer({ creeLe, regles, pauses, faits: f, aujourdhui: auj });
  const sem = (n: number, k = 3) => suite(k, S(n));

  test("compte des semaines", () => {
    const r = calc(faits(...sem(0), ...sem(1), S(2)), S(2, 1));
    expect(r.unite).toBe("semaine");
    expect(r.actuelle).toBe(2);
    expect(r.semaine).toEqual({ fait: 1, cible: 3, atteint: false });
  });
  test("deux séances le même jour comptent pour deux", () => {
    expect(calc(new Map([[L, 2], [S(0, 3), 1]]), S(0, 3)).actuelle).toBe(1);
  });
  test("lundi, la semaine passée est encore rattrapable ; mardi elle est jouée", () => {
    const f = faits(...sem(0), ...sem(1, 2));
    expect(calc(f, S(2)).aRattraper).toBe(true);
    expect(calc(f, S(2)).actuelle).toBe(1);
    expect(calc(f, S(2, 1)).actuelle).toBe(0);
  });
  test("semaine de départ incomplète : ni perdue ni comptée", () => {
    const r = calc(faits(...sem(1)), S(1, 4), [hebdo(3, S(0, 4))], S(0, 4));
    expect(r.semaines.get(L)).toBe("libre");
    expect(r.actuelle).toBe(1);
  });
  test("réserve de 2 jokers maximum", () => {
    const f = faits(...Array.from({ length: 16 }, (_, i) => sem(i)).flat());
    const r = calc(f, S(15, 6));
    expect(r.jokers).toBe(2);
    expect(r.progresJoker).toBe(0);
    const apres = calc(f, S(18)); // semaines 16 et 17 manquées (17 encore rattrapable)
    expect(apres.jokers).toBe(1);
    expect(apres.actuelle).toBe(16);
  });
  test("semaine en pause : neutre", () => {
    const r = calc(faits(...sem(0), ...sem(2)), S(2, 3), [hebdo(3)], L, [{ du: S(1, 1), au: S(1, 6) }]);
    expect(r.actuelle).toBe(2);
  });
  test("passage à la nouvelle année", () => {
    const d = "2027-12-20";
    const f = faits(...[0, 7, 14].map((x) => plus(d, x)));
    expect(calculer({ creeLe: d, regles: [hebdo(1, d)], faits: f, aujourdhui: "2028-01-04" }).actuelle).toBe(3);
  });
  test("changer de rythme garde les records", () => {
    const r = calc(faits(...suite(7), S(1)), S(1), [jour(), hebdo(1, S(1))]);
    expect(r.record).toEqual({ jour: 7, semaine: 1 });
    expect(r.actuelle).toBe(1);
  });
});

test("paliers", () => {
  expect(palierFranchi("jour", 6, 7)).toBe(7);
  expect(palierFranchi("jour", 7, 8)).toBe(null);
  expect(palierFranchi("semaine", 3, 4)).toBe(4);
});
