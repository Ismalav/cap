// Dates sous forme de texte « AAAA-MM-JJ ». Les calculs se font en UTC sur des jours entiers :
// les changements d'heure n'ont donc aucun effet. Seul « aujourd'hui » dépend du fuseau de Paris.
export type Jour = string;
const MS = 86400000;
const parisFmt = new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Paris", year: "numeric", month: "2-digit", day: "2-digit" });

export const aujourdhui = (now: Date | number = Date.now()): Jour => {
  const p = Object.fromEntries(parisFmt.formatToParts(now).map((x) => [x.type, x.value]));
  return `${p.year}-${p.month}-${p.day}`;
};
const num = (j: Jour) => Math.round(Date.parse(j + "T00:00:00Z") / MS);
const txt = (n: number): Jour => new Date(n * MS).toISOString().slice(0, 10);

export const plus = (j: Jour, n: number): Jour => txt(num(j) + n);
export const ecart = (a: Jour, b: Jour) => num(b) - num(a);
/** 0 = lundi … 6 = dimanche */
export const jourSemaine = (j: Jour) => (((num(j) + 3) % 7) + 7) % 7;
export const lundi = (j: Jour): Jour => plus(j, -jourSemaine(j));
export const estJour = (s: unknown): s is Jour => typeof s === "string" && /^\d{4}-\d{2}-\d{2}$/.test(s) && !isNaN(Date.parse(s + "T00:00:00Z")) && txt(num(s)) === s;
/** Semaine 1 = semaine qui contient la date de départ. 0 ou moins : avant le départ. */
export const numeroSemaine = (j: Jour, debut: Jour) => ecart(lundi(debut), lundi(j)) / 7 + 1;

const f = (o: Intl.DateTimeFormatOptions) => new Intl.DateTimeFormat("fr-FR", { timeZone: "UTC", ...o });
const fLong = f({ weekday: "long", day: "numeric", month: "long" });
const fCourt = f({ day: "numeric", month: "short" });
const fMois = f({ month: "long", year: "numeric" });
const d = (j: Jour) => new Date(num(j) * MS);
const maj = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
const premier = (s: string) => s.replace(/(^|\s)1 (?=\p{L})/u, "$11er ");
export const dateLongue = (j: Jour) => premier(maj(fLong.format(d(j))));
export const dateCourte = (j: Jour) => premier(fCourt.format(d(j)));
const fJourMois = f({ day: "numeric", month: "long" });
/** « 24 décembre » : pour les fins de phrase, sans point d'abréviation. */
export const jourMois = (j: Jour) => premier(fJourMois.format(d(j)));
export const moisAnnee = (j: Jour) => maj(fMois.format(d(j)));
export const JOURS = ["lundi", "mardi", "mercredi", "jeudi", "vendredi", "samedi", "dimanche"];
export const JOURS_1 = ["L", "M", "M", "J", "V", "S", "D"];

export const premierDuMois = (j: Jour): Jour => j.slice(0, 8) + "01";
/** Même jour n mois plus tard ; le 31 devient le dernier jour des mois plus courts. */
export function plusMois(j: Jour, n: number, jourVoulu = Number(j.slice(8))): Jour {
  const m = Number(j.slice(0, 4)) * 12 + Number(j.slice(5, 7)) - 1 + n;
  const deb = `${String(Math.floor(m / 12)).padStart(4, "0")}-${String((m % 12) + 1).padStart(2, "0")}-01`;
  const fin = new Date(Date.UTC(Math.floor(m / 12), (m % 12) + 1, 0)).getUTCDate();
  return deb.slice(0, 8) + String(Math.min(jourVoulu, fin)).padStart(2, "0");
}
const fHeure = new Intl.DateTimeFormat("en-GB", { timeZone: "Europe/Paris", hour: "2-digit", minute: "2-digit", hourCycle: "h23" });
/** Minutes écoulées depuis minuit, à Paris. */
export const minutesParis = (ms: number) => { const [h, m] = fHeure.format(ms).split(":").map(Number); return h * 60 + m; };
/** Heure de Paris (jour + minutes) vers un instant réel, changements d'heure compris. */
export function instantParis(j: Jour, minutes: number): number {
  const vise = num(j) * MS + minutes * 60000;
  const lu = (ms: number) => num(aujourdhui(ms)) * MS + minutesParis(ms) * 60000;
  let ms = vise;
  for (let i = 0; i < 2; i++) ms += vise - lu(ms);
  return ms;
}
export const heure = (min: number) => `${Math.floor(min / 60)} h${min % 60 ? " " + String(min % 60).padStart(2, "0") : ""}`;
export const versHHMM = (min: number) => `${String(Math.floor(min / 60)).padStart(2, "0")}:${String(min % 60).padStart(2, "0")}`;
export const deHHMM = (s: string) => { const m = s.match(/^(\d{1,2}):(\d{2})$/); return m && +m[1] < 24 && +m[2] < 60 ? +m[1] * 60 + +m[2] : null; };
