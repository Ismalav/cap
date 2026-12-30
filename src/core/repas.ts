import { minutesParis } from "./dates";
import type { MomentRepas, Repas } from "./types";

export const MOMENTS: [MomentRepas, string][] = [["matin", "Matin"], ["midi", "Midi"], ["soir", "Soir"]];
const FIN_MATIN = 11 * 60;
const FIN_MIDI = 17 * 60;

export function momentSelonHeure(instant: number): MomentRepas {
  const minutes = minutesParis(instant);
  if (minutes < FIN_MATIN) return "matin";
  return minutes < FIN_MIDI ? "midi" : "soir";
}
export const nomMoment = (moment?: MomentRepas | null) => MOMENTS.find(([cle]) => cle === moment)?.[1];

/** Les repas notés avant l'ajout du moment sont rangés d'après l'heure de leur saisie. */
const rang = (repas: Repas) => MOMENTS.findIndex(([cle]) => cle === (repas.moment ?? momentSelonHeure(repas.le)));
export const duPlusRecent = (a: Repas, b: Repas) => (a.date === b.date ? rang(b) - rang(a) || b.le - a.le : a.date < b.date ? 1 : -1);
