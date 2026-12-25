// Les montants sont toujours des centimes entiers. On lit le texte sans passer par un nombre à virgule.
export function lireCentimes(s: string): number | null {
  const m = s.replace(/[\s\u00a0\u202f€]/g, "").match(/^(\d{1,9})(?:[.,](\d{0,2}))?$/);
  return m ? Number(m[1]) * 100 + Number((m[2] ?? "").padEnd(2, "0")) : null;
}
export const texteCentimes = (c: number | null | undefined) =>
  c == null ? "" : `${Math.trunc(c / 100)}${c % 100 ? "," + String(Math.abs(c % 100)).padStart(2, "0") : ""}`;

const fmt = (d: number) => new Intl.NumberFormat("fr-FR", { style: "currency", currency: "EUR", minimumFractionDigits: d, maximumFractionDigits: d });
const f0 = fmt(0), f2 = fmt(2);
/** « 1 250 € » ou « 12,50 € » : les centimes ne s'affichent que s'il y en a. */
export const euros = (c: number) => (c % 100 ? f2 : f0).format(c / 100);
/** Arrondi à l'euro, pour les estimations. */
export const eurosRonds = (c: number) => f0.format(Math.round(c / 100));
