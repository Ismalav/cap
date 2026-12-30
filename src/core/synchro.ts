// Échange des changements avec le relais. Aucun état fragile : tout peut être rejoué sans risque.
import type { Changement } from "./journal";
import { type Coffre, creerCoffre, type Lien } from "./chiffre";

export interface MemoireSynchro {
  aEnvoyer(max: number): Promise<Changement[]>;
  marquerEnvoyes(t: string[]): Promise<void>;
  toutRenvoyer(): Promise<void>;
  /** Enregistre des changements venus du relais (déjà marqués comme envoyés). */
  recevoir(cs: Changement[]): Promise<void>;
  lireInfo(cle: string): Promise<string | null>;
  ecrireInfo(cle: string, v: string): Promise<void>;
}
export class ErreurSynchro extends Error {
  constructor(readonly genre: "hors-ligne" | "refuse" | "relais", m: string) {
    super(m);
  }
}
/** Le relais refuse les envois de plus de 2 Mo : les photos partent en plusieurs fois. */
const TAILLE_ENVOI = 1_000_000;
function limiterTaille(changements: Changement[]) {
  let taille = 0;
  const fin = changements.findIndex((changement, index) => (taille += JSON.stringify(changement).length) > TAILLE_ENVOI && index > 0);
  return fin < 0 ? changements : changements.slice(0, fin);
}
type Requete = (url: string, o?: RequestInit) => Promise<Response>;

export class Synchro {
  private coffre?: Promise<Coffre>;
  constructor(readonly lien: Lien, private mem: MemoireSynchro, private requete: Requete = (u, o) => fetch(u, o)) {}
  obtenirCoffre() {
    return (this.coffre ??= creerCoffre(this.lien.cle));
  }
  private async appel(chemin: string, corps?: unknown) {
    const { jeton } = await this.obtenirCoffre();
    let r: Response;
    try {
      r = await this.requete(this.lien.url + chemin, {
        method: corps ? "POST" : "GET",
        headers: { authorization: "Bearer " + jeton, ...(corps ? { "content-type": "application/json" } : {}) },
        body: corps ? JSON.stringify(corps) : undefined,
        signal: AbortSignal.timeout(20000),
      });
    } catch {
      throw new ErreurSynchro("hors-ligne", "Pas de connexion");
    }
    if (r.status === 401) throw new ErreurSynchro("refuse", "Le relais refuse ce code");
    if (!r.ok) throw new ErreurSynchro("relais", `Relais indisponible (${r.status})`);
    return r.json();
  }
  /** Si le relais a été recréé, on repart de zéro : tout est renvoyé et relu, sans doublon. */
  private async verifierEre(ere: string) {
    if ((await this.mem.lireInfo("synchro.ere")) === ere) return true;
    await this.mem.toutRenvoyer();
    await this.mem.ecrireInfo("synchro.curseur", "0");
    await this.mem.ecrireInfo("synchro.ere", ere);
    return false;
  }
  async paquets(max = 200) {
    const coffre = await this.obtenirCoffre();
    const cs = limiterTaille(await this.mem.aEnvoyer(max));
    return { cs, paquets: await Promise.all(cs.map((c) => coffre.fermer(c))) };
  }
  async echanger(): Promise<{ recus: number; envoyes: number }> {
    const coffre = await this.obtenirCoffre();
    let recus = 0;
    let envoyes = 0;
    for (;;) {
      const curseur = Number((await this.mem.lireInfo("synchro.curseur")) ?? 0);
      const r = await this.appel(`/recevoir?apres=${curseur}`);
      if (!(await this.verifierEre(r.ere))) continue;
      if (!r.paquets.length) break;
      const cs: Changement[] = [];
      for (const p of r.paquets) {
        try {
          cs.push(await coffre.ouvrir(p.d));
        } catch {
          // Un paquet illisible ne doit pas bloquer les autres.
          console.warn("Paquet illisible ignoré", p.n);
        }
      }
      await this.mem.recevoir(cs); // enregistré avant d'avancer le curseur : une coupure ne perd rien
      await this.mem.ecrireInfo("synchro.curseur", String(r.paquets.at(-1).n));
      recus += cs.length;
      if (!r.reste) break;
    }
    for (;;) {
      const { cs, paquets } = await this.paquets();
      if (!cs.length) break;
      const r = await this.appel("/envoyer", { paquets });
      if (!(await this.verifierEre(r.ere))) continue;
      await this.mem.marquerEnvoyes(cs.map((c) => c.t));
      envoyes += cs.length;
    }
    return { recus, envoyes };
  }
}
