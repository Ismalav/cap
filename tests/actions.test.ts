import { expect, test } from "vitest";
import * as A from "../src/core/actions";
import { type Changement, construire, toutVider } from "../src/core/journal";
import { lireDonnees, suivre, tendancePoids } from "../src/core/modele";
import { plus } from "../src/core/dates";
import { statutDe } from "../src/core/contenu";

const L = "2027-01-04";
const rien = { sport: null, minutes: null, jour: null, depart: null, personnes: null, destination: null, epargneCts: null, epargneMoisCts: null };
function appli() {
  const cs: Changement[] = [];
  let n = 0;
  const ecrire = (e: A.Ecrit[] | A.Ecrit | string) => {
    if (typeof e === "string") throw new Error(e);
    for (const x of Array.isArray(e) ? e : [e]) cs.push({ ...x, t: String(++n).padStart(9, "0") });
  };
  const d = () => lireDonnees(construire(cs));
  const s = (id: string, auj: string) => suivre(d(), auj).find((x) => x.o.id === id)!;
  return { ecrire, d, s, coche: (id: string, j: string, auj = j) => A.basculer(d(), s(id, auj), j, auj) };
}

test("« je ne sais pas » met une valeur par défaut et la note à régler", () => {
  const a = appli();
  a.ecrire(A.demarrer({ ...rien, sport: 4 }, L, L));
  expect(a.s("sport", L).regle.fois).toBe(4);
  expect(a.s("japonais", L).regle.minutes).toBe(15);
  expect(a.d().reglages.destination).toBe("Tokyo");
  expect(a.d().reglages.aRegler).not.toContain("sport");
  expect(a.d().reglages.aRegler).toContain("minutes");
  a.ecrire(A.regler({ depart: "Lyon" }, a.d(), "depart"));
  expect(a.d().reglages.aRegler).not.toContain("depart");
});
test("cocher puis décocher revient à l'état de départ", () => {
  const a = appli();
  a.ecrire(A.demarrer(rien, L, L));
  for (const id of ["sport", "video", "japonais"]) {
    a.ecrire(a.coche(id, L));
    expect(a.s(id, L).faits.get(L)).toBe(1);
    a.ecrire(a.coche(id, L));
    expect(a.s(id, L).faits.get(L) ?? 0).toBe(0);
  }
});
test("cochée deux fois sur deux appareils : une seule validation", () => {
  const a = appli();
  a.ecrire(A.demarrer(rien, L, L));
  const x = a.coche("sport", L);
  a.ecrire(x);
  a.ecrire(x);
  expect(a.s("sport", L).faits.get(L)).toBe(1);
});
test("la veille oui, l'avant-veille et demain non", () => {
  const a = appli();
  a.ecrire(A.demarrer(rien, L, L));
  const auj = plus(L, 3);
  expect(a.coche("sport", plus(L, 2), auj)).toBeInstanceOf(Array);
  expect(a.coche("sport", plus(L, 1), auj)).toBe("interdit");
  expect(a.coche("sport", plus(L, 4), auj)).toBe("interdit");
});
test("japonais : le jour compte quand les minutes sont atteintes ; cocher complète", () => {
  const a = appli();
  a.ecrire(A.demarrer(rien, L, L));
  a.ecrire(A.enregistrer("japonais", "z", { date: L, minutes: 10, themes: [] }));
  expect(a.s("japonais", L).faits.get(L)).toBeUndefined();
  a.ecrire(a.coche("japonais", L));
  expect(a.s("japonais", L).faits.get(L)).toBe(1);
  expect(a.d().japonais.find((x) => x.rapide)!.minutes).toBe(5);
});
test("une séance détaillée ne se décoche pas par erreur", () => {
  const a = appli();
  a.ecrire(A.demarrer(rien, L, L));
  a.ecrire(A.enregistrer("seance", "z", { date: L, type: "Course", minutes: 30 }));
  expect(a.coche("sport", L)).toBe("details");
});
test("supprimer puis remettre un objectif garde la streak", () => {
  const a = appli();
  a.ecrire(A.demarrer(rien, L, L));
  for (const j of [L, plus(L, 1)]) a.ecrire(a.coche("japonais", j));
  a.ecrire(A.supprimerObjectif(a.d(), "japonais", plus(L, 2)));
  expect(a.s("japonais", plus(L, 10))).toBeUndefined();
  a.ecrire(A.remettreObjectif(a.d(), "japonais", plus(L, 20)));
  expect(a.s("japonais", plus(L, 20)).r.actuelle).toBe(2);
});
test("tendance du poids", () => {
  const p = [80000, 79500, 79000].map((g, i) => ({ id: "" + i, date: plus(L, i * 7), g }));
  expect(Math.round(tendancePoids(p)!.gParSemaine)).toBe(-500);
  expect(tendancePoids(p.slice(0, 1))).toBeNull();
});
test("remise à zéro : tout disparaît, puis le premier lancement repart sans vieux réglages", () => {
  const cs: Changement[] = []; let n = 0;
  const ecrire = (e: A.Ecrit[]) => e.forEach((x) => cs.push({ ...x, t: String(++n).padStart(9, "0") }));
  const d = () => lireDonnees(construire(cs));
  ecrire(A.demarrer({ ...rien, sport: 5 }, L, L));
  ecrire([A.regler({ rappelSoir: 1200, rappelMin: 30 }, d()), A.enregistrer("filme", L, { date: L })]);
  ecrire(toutVider(construire(cs)));
  expect(d().reglages.pret).toBeFalsy();
  expect(suivre(d(), L)).toEqual([]);
  expect(d().filmes).toEqual([]);
  expect(toutVider(construire(cs))).toEqual([]);
  ecrire(A.demarrer(rien, L, L));
  expect(d().reglages.pret).toBe(true);
  expect(d().reglages.rappelSoir ?? null).toBe(null);
  expect(d().reglages.rappelMin).toBe(10);
  expect(suivre(d(), L).find((s) => s.o.id === "sport")!.regle.fois).toBe(3);
});
test("stream ou vidéo : le nom suit le choix, la streak reste, un nom choisi ne bouge pas", () => {
  const a = appli();
  a.ecrire(A.demarrer(rien, L, L));
  expect(a.s("video", L).o.nom).toBe("Stream de la semaine");
  a.ecrire(a.coche("video", L) as A.Ecrit[]);
  expect(a.s("video", L).r.actuelle).toBe(1);
  a.ecrire(A.regler({ contenu: "video" }, a.d()));
  expect(a.s("video", L).o.nom).toBe("Vidéo de la semaine");
  expect(a.s("video", L).r.actuelle).toBe(1);
  a.ecrire(A.enregistrer("objectif", "video", { nom: "Mon live" }));
  expect(a.s("video", L).o.nom).toBe("Mon live");
  expect(statutDe("montage", { contenu: "stream" })).toBe("tournage");
});
