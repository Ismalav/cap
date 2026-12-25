import { expect, test } from "vitest";
import * as V from "../src/core/voyage";
import japon from "../src/pays/japon.json";

const P = japon as V.Pays;
const AUJ = "2027-01-04";
const base: V.Voyage = { date: "2028-03-01", jours: 14, villes: [{ id: "tokyo", nuits: 13 }], personnes: 1, depart: "Paris", confort: "moyen", marge: 15 };
const T: V.Taux = { devise: "JPY", pourUnEuro: 1600000, date: AUJ, source: "test" }; // 160 yens
const px = (id: string, bas: number, moyen: number, haut: number, devise = "EUR", x = {}): [string, V.Prix] => [id, { id, bas, moyen, haut, devise, source: "s", lien: "https://a.fr/x", date: AUJ, estimation: false, mois: "2028-03", jours: null, note: null, ...x }];
const prix = new Map([
  px("vol|paris|tokyo", 60000, 80000, 110000), px("logement|tokyo|moyen", 9600, 12800, 19200, "JPY"), px("logement|osaka|moyen", 8000, 11200, 16000, "JPY"),
  px("transport", 800, 1200, 1600, "JPY"), px("trajet|osaka|tokyo", 9000, 14400, 14400, "JPY"), px("nourriture|moyen", 3200, 4800, 8000, "JPY"), px("activites|moyen", 1600, 3200, 6400, "JPY"),
  px("internet", 1000, 2000, 3000, "EUR", { jours: 14 }), px("assurance", 3000, 5000, 9000, "EUR", { jours: 14 }),
  px("logement|tokyo|economique", 3200, 4800, 6400, "JPY"), px("nourriture|economique", 1600, 2400, 3200, "JPY"), px("activites|economique", 0, 800, 1600, "JPY"),
]);

test("le total est calculé par le code, au centime près", () => {
  const e = V.estimer(base, P, prix, T);
  expect(e.manquants).toHaveLength(0);
  // 800 + 13×80 + 14×7,50 + 14×30 + 14×20 + 20 + 50 = 2 715 €, plus 15 %
  expect(e.total.moyen).toBe(271500 + 40725);
  expect(e.lignes.find((l) => l.poste === "logement")!.total).toEqual({ bas: 78000, moyen: 104000, haut: 156000 });
  expect(e.total.bas).toBeLessThan(e.total.moyen);
});
test("« Tokyo 14 jours » vers « Tokyo + Osaka 21 jours » : tout est recalculé", () => {
  let v = { ...base, villes: V.ajouterVille(base, "osaka", "japon") };
  expect(v.villes.reduce((a, x) => a + x.nuits, 0)).toBe(13);
  v = { ...v, jours: 21, villes: V.ajuster(v.villes, 21) };
  expect(v.villes).toEqual([{ id: "tokyo", nuits: 10 }, { id: "osaka", nuits: 10 }]);
  const e = V.estimer(v, P, prix, T);
  // 800 + 10×80 + 10×70 + 21×7,50 + 2×90 + 21×30 + 21×20 + 30 + 75
  expect(e.total.moyen).toBe(379250 + Math.round(379250 * 0.15));
  expect(e.lignes.find((l) => l.poste === "trajet")!.details).toHaveLength(2);
});
test("nombre de personnes, chambres et marge", () => {
  const l = (n: number, id: string) => V.estimer({ ...base, personnes: n, marge: 0 }, P, prix, T).lignes.find((x) => x.poste === id)!.total.moyen;
  expect([l(2, "logement"), l(3, "logement"), l(2, "vol")]).toEqual([104000, 208000, 160000]);
  expect(V.estimer({ ...base, marge: 0 }, P, prix, T).marge.moyen).toBe(0);
});
test("un prix absent ou introuvable reste affiché comme manquant, et une saisie à la main passe devant", () => {
  const m = new Map(prix);
  m.delete("vol|paris|tokyo");
  m.set(...px("internet", 0, 0, 0, "EUR", { introuvable: true }));
  const e = V.estimer(base, P, m, T);
  expect(e.manquants.map((x) => x.poste)).toEqual(["vol", "internet"]);
  m.set(...px("main:vol|paris|tokyo", 70000, 70000, 70000));
  expect(V.estimer(base, P, m, T).lignes[0].total.moyen).toBe(70000);
  expect(V.estimer(base, P, prix, null).manquants.map((x) => x.poste)).toContain("logement");
  expect(V.estimer({ ...base, date: "2028-07-01" }, P, prix, T).lignes[0].details[0].perime).toBe(true);
});
test("nuits : toujours une par ville et le bon total", () => {
  for (const j of [3, 7, 14, 21, 90]) { const l = V.ajuster([{ id: "a", nuits: 5 }, { id: "b", nuits: 1 }, { id: "c", nuits: 9 }], j); expect(l.reduce((a, x) => a + x.nuits, 0)).toBe(j - 1); expect(l.every((x) => x.nuits >= 1)).toBe(true); }
  expect(V.changerNuits({ ...base, villes: [{ id: "tokyo", nuits: 7 }, { id: "osaka", nuits: 6 }] }, "osaka", 8)).toMatchObject({ jours: 16 });
  expect(V.ajouterVille(base, "japon", "japon")).toEqual([{ id: "japon", nuits: 13 }]);
  expect(V.voyageDe({ destination: "Japon en général" }, {}, P).villes).toEqual([{ id: "japon", nuits: 13 }]);
  expect(V.voyageDe({}, {}, P)).toMatchObject({ jours: 14, marge: 15, villes: [{ id: "tokyo", nuits: 13 }] });
});
const S: V.Situation = { auj: AUJ, japon: 0, secours: 100000, objectifSecours: 100000, parMois: 30000, reglages: { partSecours: 0 } };
test("verdict : bonne voie, serré, pas réaliste", () => {
  expect(V.juger(S, 312225, "2028-03-01").verdict).toBe("bonne-voie");
  expect(V.juger({ ...S, parMois: 20000 }, 312225, "2028-03-01").verdict).toBe("serre");
  const b = V.juger({ ...S, parMois: 10000 }, 312225, "2028-03-01");
  expect(b.verdict).toBe("pas-realiste");
  expect(b.semaines).toBe(60);
  expect(b.parSemaine).toBe(Math.ceil(312225 / 60));
  expect(b.possible! > "2029-06-01").toBe(true);
  expect(V.juger({ ...S, parMois: 0 }, 312225, "2028-03-01").possible).toBeNull();
});
test("le fonds de secours se remplit d'abord et n'est jamais compté pour le voyage", () => {
  const vide = { ...S, secours: 0 };
  const n = V.juger(S, 312225, "2028-03-01").projete - V.juger(vide, 312225, "2028-03-01").projete;
  expect(n).toBe(100000);
  expect(V.simuler({ ...S, objectifSecours: null }, 50)[50]).toBe(0);
});
test("les pistes proposées règlent vraiment le problème", () => {
  const s = { ...S, parMois: 15000 };
  const l = V.pistes(s, base, P, prix, T);
  expect(l.map((x) => x.genre)).toEqual(["decaler", "raccourcir", "confort", "epargner"]);
  const cout = V.estimer(base, P, prix, T).total.moyen;
  for (const x of l) {
    if (x.genre === "decaler") expect(V.juger(s, cout, x.date).verdict).toBe("bonne-voie");
    if (x.genre === "raccourcir") expect(V.juger(s, V.estimer({ ...base, jours: x.jours, villes: V.ajuster(base.villes, x.jours) }, P, prix, T).total.moyen, base.date).verdict).toBe("bonne-voie");
    if (x.genre === "epargner") { expect(V.juger({ ...s, parMois: s.parMois + x.cts }, cout, base.date).verdict).toBe("bonne-voie"); expect(V.juger({ ...s, parMois: s.parMois + x.cts - 200 }, cout, base.date).verdict).not.toBe("bonne-voie"); }
  }
  expect(V.pistes(S, base, P, prix, T)).toEqual([]);
});
test("dates trop lointaines : même période, déjà en vente, et marquée estimation", () => {
  expect(V.dateRecherche("2028-03-01", AUJ)).toEqual({ date: "2027-03-01", estimation: true });
  expect(V.dateRecherche("2027-06-01", AUJ)).toEqual({ date: "2027-06-01", estimation: false });
  const j = V.dateRecherche("2028-01-10", AUJ);
  expect(j.estimation).toBe(true);
  expect(j.date > "2027-01-20" && j.date <= "2027-11-30").toBe(true);
});
test("la demande ne contient que le voyage", () => {
  const r = V.demandes(base, P, AUJ, V.besoins(base, P));
  expect(r.liste).toHaveLength(7);
  expect(V.consigne(r)).not.toMatch(/épargne|poids|dépense/i);
});
test("la réponse de l'IA est vérifiée avant d'être enregistrée", () => {
  const r = V.demandes(base, P, AUJ, V.besoins(base, P));
  const ok = { trouve: true, bas: 600, moyen: 800.5, haut: 1100, devise: "EUR", source: "Site", lien: "https://www.site.fr/vols/?x=1", note: "n" };
  const lire = (x: any, vus: string[] | null = ["https://site.fr/vols"]) => V.lireReponse({ prix: [{ cle: "vol|paris|tokyo", ...ok, ...x }] }, r, base, AUJ, T, vus);
  expect(lire({}).prix[0]).toMatchObject({ cle: "vol|paris|tokyo", moyen: 80050, introuvable: false, estimation: true });
  expect(lire({}).prix[1]).toMatchObject({ introuvable: true });
  for (const x of [{ trouve: false }, { bas: 900 }, { moyen: "800" }, { devise: "USD" }, { lien: "pas un lien" }, { lien: "javascript:alert(1)" }, { source: "" }, { lien: "https://invente.fr/a" }, { bas: 1, moyen: 2, haut: 3 }]) expect(lire(x).prix[0], JSON.stringify(x)).toMatchObject({ introuvable: true, moyen: 0 });
  expect(V.lireReponse("n'importe quoi", r, base, AUJ, T, null).prix.every((x) => x.introuvable)).toBe(true);
});
test("plafond mensuel et déclenchement automatique", () => {
  const le = Date.parse("2027-01-03T10:00:00Z"), r = (microUsd: number, t = le) => ({ id: "x", le: t, mode: "cle" as const, microUsd, trouves: 1, demandes: 1 });
  expect(V.depenseMois([r(500000), r(200000, Date.parse("2026-12-31T22:59:00Z")), r(100000, Date.parse("2026-12-31T23:30:00Z"))], AUJ)).toBe(600000);
  expect(V.budgetRecherche([r(4500000)], { iaMode: "cle" }, AUJ).permis).toBe(false);
  expect(V.budgetRecherche([r(4500000)], { iaMode: "cle", iaPlafondCts: 1000 }, AUJ).permis).toBe(true);
  expect(V.budgetRecherche([r(4500000)], {}, AUJ).permis).toBe(true);
  expect(V.doitChercher([r(0)], {}, 0, le + 8 * 864e5)).toBe(false);
  expect(V.doitChercher([r(0)], { iaAuto: true }, 0, le + 8 * 864e5)).toBe(true);
  expect(V.doitChercher([r(0)], { iaAuto: true }, 0, le + 6 * 864e5)).toBe(false);
  expect(V.doitChercher([r(0)], {}, le + 1, le + 2)).toBe(true);
  expect(V.doitChercher([], { iaAuto: true }, 0, le)).toBe(false);
});
