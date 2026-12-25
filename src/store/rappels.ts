// Confie les prochains rappels au PC (cartes maison) ou au téléphone (notifications Android).
import { rappels, type Rappel } from "../core/planning";
import { mobile, pc } from "./stockage";
import { vueActuelle } from "./store";

let derniere = "";
const numero = (s: string) => { let h = 0; for (const c of s) h = (Math.imul(h, 31) + c.charCodeAt(0)) | 0; return Math.abs(h) % 2000000000; };
// Un plugin Capacitor répond à « then » : on ne le renvoie jamais seul depuis une fonction async.
const objet = async () => ({ p: (await import("@capacitor/local-notifications")).LocalNotifications });

export async function etatNotifs(): Promise<"oui" | "non" | "a-demander" | null> {
  if (!mobile) return null;
  const { display } = await (await objet()).p.checkPermissions();
  return display === "granted" ? "oui" : display === "denied" ? "non" : "a-demander";
}
export async function demanderNotifs() {
  if (!mobile || (await etatNotifs()) === "oui") return;
  await (await objet()).p.requestPermissions();
  derniere = "";
  await envoyerRappels();
}
async function surTelephone(l: Rappel[]) {
  const { p } = await objet();
  if ((await etatNotifs()) !== "oui") return;
  await p.createChannel({ id: "rappels", name: "Rappels", importance: 4 });
  const avant = await p.getPending();
  if (avant.notifications.length) await p.cancel({ notifications: avant.notifications.map((n) => ({ id: n.id })) });
  const futur = l.filter((r) => r.le > Date.now()).slice(0, 60);
  if (futur.length) await p.schedule({ notifications: futur.map((r) => ({ id: numero(r.cle), title: r.titre, body: r.texte, schedule: { at: new Date(r.le), allowWhileIdle: true }, channelId: "rappels", smallIcon: "ic_stat_cap", autoCancel: true, extra: { page: r.page } })) });
}
export async function envoyerRappels() {
  const { d, suivis, auj } = vueActuelle();
  const l = d.reglages.pret ? rappels(d, suivis, auj, Date.now(), mobile ? 13 : 2) : [];
  const theme = document.documentElement.dataset.theme ?? "light";
  const sig = JSON.stringify([l, theme]);
  if (sig === derniere) return;
  derniere = sig;
  if (pc) pc.rappels(l, theme);
  else if (mobile) await surTelephone(l);
}
export async function demarrerRappels() {
  const lancer = () => void envoyerRappels().catch((e) => console.error("Rappels impossibles", e));
  lancer();
  setInterval(lancer, 5000);
  pc?.surPage((page) => { location.hash = page; });
  if (mobile) (await objet()).p.addListener("localNotificationActionPerformed", (a) => { location.hash = a.notification.extra?.page ?? "accueil"; });
}
