// Les sons, fabriqués à la volée. Nuit violette : lame, métal, koto, tambour. Heure bleue : eau, piano électrique, verre. Encre noire : piano grave, tampon, voix.
import { type Habillage, lireHabillage } from ".";
import { estEveillee, suivreEveil } from "./eveil";

export const VOLUMES: [number, string][] = [[0, "Coupés"], [0.3, "Doux"], [0.75, "Forts"]];
export const lireVolume = () => { const v = Number(localStorage.getItem("cap.sons") ?? 0.3); return VOLUMES.some(([x]) => x === v) ? v : 0.3; };
export const poserVolume = (v: number) => localStorage.setItem("cap.sons", String(v));

let ctx: AudioContext | null = null, sortie: GainNode, bruit: AudioBuffer, repos = 0;
// Une sortie audio ouverte fait travailler le processeur même en silence : pause après le dernier son, fermeture quand Cap s'endort.
suivreEveil(() => { if (!estEveillee()) { ctx?.close(); ctx = null; } });
function pret() {
  if (!ctx) {
    ctx = new AudioContext();
    const limite = ctx.createDynamicsCompressor(); sortie = ctx.createGain(); sortie.connect(limite).connect(ctx.destination);
    bruit = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate); const d = bruit.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  }
  if (ctx.state === "suspended") ctx.resume();
  clearTimeout(repos); repos = window.setTimeout(() => ctx?.suspend(), 7000);
  return ctx;
}
const enveloppe = (c: AudioContext, t: number, force: number, montee: number, duree: number) => { const g = c.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(force, t + montee); g.gain.exponentialRampToValueAtTime(0.0001, t + duree); g.connect(sortie); return g; };
function souffle(t: number, duree: number, de: number, a: number, force: number) {
  const c = ctx!, s = c.createBufferSource(), f = c.createBiquadFilter(); s.buffer = bruit; f.type = "bandpass"; f.Q.value = 1.4; f.frequency.setValueAtTime(de, t); f.frequency.exponentialRampToValueAtTime(a, t + duree);
  s.connect(f).connect(enveloppe(c, t, force, duree * 0.45, duree)); s.start(t, Math.random() * 0.4, duree + 0.05);
}
function onde(t: number, type: OscillatorType, freq: number, force: number, duree: number, vers = freq) {
  const c = ctx!, o = c.createOscillator(); o.type = type; o.frequency.setValueAtTime(freq, t); if (vers !== freq) o.frequency.exponentialRampToValueAtTime(vers, t + duree * 0.6); o.connect(enveloppe(c, t, force, 0.004, duree)); o.start(t); o.stop(t + duree + 0.05);
}
const metal = (t: number, force: number) => [2093, 3322, 4790, 6871].forEach((f, i) => onde(t, "sine", f, force / (i + 1.4), 0.55 - i * 0.09));
const corde = (t: number, f: number, force: number) => { onde(t, "triangle", f, force, 0.9); onde(t, "sine", f * 2.01, force * 0.35, 0.5); onde(t, "sawtooth", f * 1.003, force * 0.12, 0.12); };
const tambour = (t: number, force: number) => { onde(t, "sine", 135, force, 0.6, 46); souffle(t, 0.07, 900, 200, force * 0.5); };
// Gamme japonaise « in » : ré, mi bémol, sol, la, si bémol.
const GAMME = [293.66, 311.13, 392, 440, 466.16, 587.33, 622.25, 783.99];

export type Son = "coupe" | "coche" | "decoche" | "palier" | "ouvre";
type Banque = Record<Son, (t: number, n: number) => void>;
/** Piano électrique : une onde pure dont la hauteur tremble très vite au début, d'où l'attaque de cloche. */
function piano(t: number, f: number, force: number, duree = 1.3) {
  const c = ctx!, o = c.createOscillator(), mod = c.createOscillator(), g = c.createGain(); o.frequency.value = f; mod.frequency.value = f * 2;
  g.gain.setValueAtTime(f * 1.5, t); g.gain.exponentialRampToValueAtTime(f * 0.08, t + duree * 0.35); mod.connect(g).connect(o.frequency); o.connect(enveloppe(c, t, force, 0.006, duree));
  for (const x of [o, mod]) { x.start(t); x.stop(t + duree + 0.05); }
}
const verre = (t: number, force: number) => { souffle(t, 0.22, 3000, 9000, force); for (let i = 0; i < 16; i++) onde(t + Math.random() * 0.5, "sine", 2400 + Math.random() * 5200, force * 0.13, 0.09 + Math.random() * 0.25); };
const claque = (t: number, force: number) => souffle(t, 0.06, 2200, 1500, force);
// Ré mineur pentatonique, avec la neuvième : la couleur jazz.
const BLEUES = [293.66, 349.23, 392, 440, 523.25, 587.33, 659.25, 698.46];

const NUIT: Banque = {
  coupe(t) { souffle(t, 0.3, 500, 4200, 0.55); metal(t + 0.17, 0.07); },
  coche(t, n) { souffle(t, 0.16, 1200, 6500, 0.4); metal(t + 0.06, 0.12); corde(t + 0.08, GAMME[Math.min(n, 7)], 0.4); },
  decoche(t) { corde(t, 146.83, 0.25); },
  ouvre(t) { souffle(t, 0.2, 700, 2600, 0.22); },
  palier(t) { souffle(t, 0.42, 350, 6000, 0.8); metal(t + 0.25, 0.22); tambour(t + 0.36, 0.95); tambour(t + 0.62, 0.6); tambour(t + 0.76, 0.95); GAMME.forEach((f, i) => corde(t + 0.95 + i * 0.075, f, 0.3)); },
};
const BLEUE: Banque = {
  coupe(t) { souffle(t, 0.34, 1800, 260, 0.6); onde(t, "sine", 1175, 0.09, 0.07); onde(t + 0.06, "sine", 1760, 0.09, 0.1); piano(t + 0.2, 220, 0.12, 0.5); },
  coche(t, n) { souffle(t, 0.1, 5200, 1400, 0.35); claque(t + 0.07, 0.5); const f = BLEUES[Math.min(n, 7)]; piano(t + 0.08, f, 0.4); piano(t + 0.17, f * 1.5, 0.26); },
  decoche(t) { piano(t, 196, 0.25, 0.6); },
  ouvre(t) { onde(t, "sine", 880, 0.1, 0.06); onde(t + 0.05, "sine", 1318.5, 0.1, 0.1); },
  palier(t) {
    souffle(t, 0.28, 300, 5000, 0.6); verre(t + 0.25, 0.75); tambour(t + 0.27, 0.8);
    [[0.75, [146.83, 349.23, 440, 523.25, 659.25]], [1.3, [98, 349.23, 440, 493.88, 659.25]], [1.85, [130.81, 329.63, 392, 493.88, 587.33]]].forEach(([d, l]) => (l as number[]).forEach((f, i) => piano(t + (d as number) + i * 0.018, f, i ? 0.17 : 0.34, d === 1.85 ? 2.4 : 0.9)));
    [1.03, 1.58].forEach((d) => claque(t + d, 0.6)); BLEUES.slice(3).forEach((f, i) => piano(t + 2.1 + i * 0.09, f * 2, 0.13, 0.9));
  },
};
/** Voix : trois ondes un peu désaccordées qui montent lentement. */
const voix = (t: number, f: number, force: number, duree: number) => { for (const k of [0.995, 1, 1.006]) { const c = ctx!, o = c.createOscillator(), p = c.createBiquadFilter(); o.type = "sawtooth"; o.frequency.value = f * k; p.type = "lowpass"; p.frequency.value = 900; p.Q.value = 2; o.connect(p).connect(enveloppe(c, t, force / 3, duree * 0.35, duree)); o.start(t); o.stop(t + duree + 0.05); } };
/** Le piano grave et les cordes d'un carton de titre. */
const choc = (t: number, force: number) => { tambour(t, force); for (const f of [55, 82.4, 110]) piano(t, f, force * 0.4, 1); };
const tampon = (t: number, force: number) => { onde(t, "sine", 170, force, 0.1, 60); souffle(t, 0.05, 1600, 500, force); };
const VOIX = [220, 261.63, 293.66, 329.63, 392, 440, 523.25, 587.33];
const ENCRE: Banque = {
  coupe(t) { choc(t, 0.6); tampon(t + 0.23, 0.6); souffle(t + 0.45, 0.2, 900, 3600, 0.22); },
  coche(t, n) { tampon(t, 0.75); piano(t + 0.06, VOIX[Math.min(n, 7)] * 2, 0.32); voix(t + 0.06, VOIX[Math.min(n, 7)], 0.34, 1); },
  decoche(t) { tampon(t, 0.4); },
  ouvre(t) { tampon(t, 0.3); souffle(t + 0.03, 0.12, 1800, 3800, 0.12); },
  palier(t) { [0, 0.18, 0.36].forEach((d, i) => choc(t + d, 0.5 + i * 0.2)); [110, 220, 329.63, 440, 493.88, 659.25].forEach((f, i) => voix(t + 0.5 + i * 0.12, f, 0.34, 3.4 - i * 0.12)); choc(t + 1.6, 0.6); },
};
const BANQUES: Partial<Record<Habillage, Banque>> = { nuit: NUIT, bleue: BLEUE, encre: ENCRE };

/** « n » : combien de tâches sont cochées ; la note monte à chaque fois. */
export function son(quoi: Son, n = 0) {
  const v = lireVolume(), banque = BANQUES[lireHabillage().id];
  if (!v || !banque) return;
  try { const t = pret().currentTime + 0.01; sortie.gain.value = v; banque[quoi](t, n); } catch { /* pas de son sur cet appareil */ }
}
