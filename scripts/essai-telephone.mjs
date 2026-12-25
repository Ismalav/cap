// Pilote l'appli sur un téléphone (ou émulateur) branché : node scripts/essai-telephone.mjs <étape>
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
const adb = (...a) => execFileSync(path.join(os.homedir(), "android-dev/sdk/platform-tools/adb.exe"), a, { encoding: "utf8" }).trim();
const sh = (...a) => adb("shell", ...a);
const dormir = (ms) => new Promise((r) => setTimeout(r, ms));
const APP = "local.cap.app";
export async function ouvrir() {
  sh("am", "start", "-n", APP + "/.MainActivity");
  let pid = "";
  for (let i = 0; i < 30 && !pid; i++) { await dormir(500); try { pid = sh("pidof", APP); } catch {} }
  await dormir(3000);
  adb("forward", "tcp:9333", "localabstract:webview_devtools_remote_" + pid);
  let cible;
  for (let i = 0; i < 20 && !cible; i++) { try { cible = (await (await fetch("http://127.0.0.1:9333/json")).json()).find((x) => x.type === "page"); } catch {} if (!cible) await dormir(500); }
  const ws = new WebSocket(cible.webSocketDebuggerUrl);
  await new Promise((r) => (ws.onopen = r));
  let n = 0; const att = new Map();
  ws.onmessage = (e) => { const m = JSON.parse(e.data); att.get(m.id)?.(m); };
  const js = (expression) => new Promise((ok, ko) => { att.set(++n, (m) => (m.result?.exceptionDetails ? ko(new Error(JSON.stringify(m.result.exceptionDetails.exception?.description))) : ok(m.result?.result?.value))); ws.send(JSON.stringify({ id: n, method: "Runtime.evaluate", params: { expression, awaitPromise: true, returnByValue: true, userGesture: true } })); });
  const clic = async (t, sel = "button,a") => { if (!(await js(`(()=>{const e=[...document.querySelectorAll(${JSON.stringify(sel)})].find(x=>x.offsetParent&&(x.innerText.trim()===${JSON.stringify(t)}||x.getAttribute('aria-label')===${JSON.stringify(t)}));e?.click();return !!e})()`))) throw new Error("Introuvable : " + t); await dormir(400); };
  const remplir = (sel, v) => js(`(()=>{const e=document.querySelector(${JSON.stringify(sel)});Object.getOwnPropertyDescriptor(Object.getPrototypeOf(e),'value').set.call(e,${JSON.stringify(v)});e.dispatchEvent(new Event('input',{bubbles:true}))})()`);
  return { js, clic, remplir, fermer: () => ws.close(), etats: () => js(`[...document.querySelectorAll('.tache')].map(e=>e.getAttribute('aria-pressed')).join()`) };
}
export const photo = (nom) => { sh("screencap", "-p", "/sdcard/x.png"); adb("pull", "/sdcard/x.png", `captures/${nom}.png`); };
const ok = (c, t) => { console.log((c ? "OK    " : "ECHEC ") + t); if (!c) process.exitCode = 1; };
const etape = process.argv[2];
if (etape === "relier") {
  adb("install", "-r", "release/app.apk"); sh("pm", "clear", APP); sh("pm", "grant", APP, "android.permission.POST_NOTIFICATIONS"); sh("pm", "grant", APP, "android.permission.CAMERA");
  adb("reverse", "tcp:8787", "tcp:8787");
  const t = await ouvrir(); photo("51-tel-bienvenue");
  await t.clic("Relier à mon PC"); await dormir(800);
  await t.remplir("dialog input", "CAP1." + Buffer.alloc(32, 7).toString("base64url") + ".http://127.0.0.1:8787");
  await t.clic("Relier", "dialog button"); await dormir(3000); photo("52-tel-relie");
  ok((await t.js("document.body.innerText")).includes("0 sur 4 cette semaine"), "téléphone relié : réglages du PC repris"); t.fermer();
} else if (etape === "hors-ligne") {
  adb("reverse", "--remove", "tcp:8787"); sh("svc", "wifi", "disable"); sh("svc", "data", "disable"); await dormir(1500);
  const t = await ouvrir();
  await t.js("document.querySelectorAll('.tache')[0].click()"); await dormir(2500);
  ok((await t.etats()) === "true,false,false", "sans réseau : la séance se coche"); photo("53-tel-hors-ligne"); t.fermer();
  sh("input", "keyevent", "HOME"); await dormir(1500); sh("am", "kill", APP); await dormir(500);
  let vivant = true; try { vivant = !!sh("pidof", APP); } catch { vivant = false; }
  ok(!vivant, "appli complètement fermée");
  adb("reverse", "tcp:8787", "tcp:8787"); sh("svc", "wifi", "enable"); sh("svc", "data", "enable");
} else if (etape === "retour") {
  const t = await ouvrir(); await dormir(2500);
  ok((await t.etats()) === "true,false,true", "retour sur le téléphone : le changement du PC est arrivé"); photo("54-tel-retour"); t.fermer();
}

else if (etape === "rappel") {
  const t = await ouvrir();
  await t.js("location.hash='reglages'"); await dormir(1300); await t.clic("À l'heure"); await dormir(300);
  await t.js("location.hash='semaine'"); await dormir(1300); photo("55-tel-semaine"); await t.clic("Ajouter un créneau"); await t.clic("Autre chose");
  const h = new Intl.DateTimeFormat("en-GB", { timeZone: "Europe/Paris", hour: "2-digit", minute: "2-digit" }).format(Date.now() + 120000);
  await t.remplir("[aria-label='Nom du créneau']", "Essai de rappel"); await t.remplir("input[type=time]", h); await dormir(200); photo("56-tel-fiche"); await t.clic("Enregistrer"); await dormir(6500);
  await t.js("location.hash='voyage'"); await dormir(1300); await t.clic("Demander au PC d'actualiser"); await dormir(2500); photo("57-tel-voyage"); t.fermer();
  sh("input", "keyevent", "HOME"); await dormir(1500); sh("am", "kill", APP); await dormir(500);
  let vivant = true; try { vivant = !!sh("pidof", APP); } catch { vivant = false; } ok(!vivant, "appli fermée");
  let vu = false; for (let i = 0; i < 36 && !vu; i++) { await dormir(5000); vu = sh("dumpsys", "notification", "--noredact").includes("Essai de rappel"); }
  ok(vu, "rappel reçu, appli fermée"); sh("cmd", "statusbar", "expand-notifications"); await dormir(1500); photo("58-tel-notif"); sh("cmd", "statusbar", "collapse");
} else if (etape === "prix") {
  const t = await ouvrir(); await dormir(2500); await t.js("location.hash='voyage'"); await dormir(600);
  ok((await t.js("document.querySelector('.prix .total')?.innerText ?? ''")).includes("Total"), "l'estimation du PC est arrivée sur le téléphone"); photo("59-tel-voyage-prix");
  ok(!(await t.js("document.body.innerText")).includes("Clé API"), "pas de clé API sur le téléphone"); t.fermer();
}
