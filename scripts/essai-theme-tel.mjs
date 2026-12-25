// Avant : node scripts/android.cjs --essai
// Thème et icône sur un téléphone branché (efface les données de Cap sur cet appareil) : node scripts/essai-theme-tel.mjs
import { ouvrir, photo } from "./essai-telephone.mjs";
import { execFileSync } from "node:child_process"; import os from "node:os"; import path from "node:path";
const adb = (...a) => execFileSync(path.join(os.homedir(), "android-dev/sdk/platform-tools/adb.exe"), a, { encoding: "utf8" }).trim(), dormir = (ms) => new Promise((r) => setTimeout(r, ms));
const ok = (c, t) => { console.log((c ? "OK    " : "ECHEC ") + t); if (!c) process.exitCode = 1; };
const icone = () => adb("shell", "cmd", "package", "resolve-activity", "--brief", "-c", "android.intent.category.LAUNCHER", "local.cap.app").split("\n").pop().trim();
adb("install", "-r", "release/essai.apk"); adb("shell", "pm", "clear", "local.cap.app"); adb("shell", "pm", "grant", "local.cap.app", "android.permission.POST_NOTIFICATIONS");
const t = await ouvrir();
for (let i = 0; i < 30 && !(await t.js("document.querySelectorAll('button').length")); i++) await dormir(500);
for (let i = 0; i < 20 && !(await t.js("!!document.querySelector('.tache')")); i++) { const l = await t.js("[...document.querySelectorAll('button')].map(b=>b.innerText.trim())"); await t.clic(l.includes("Je ne sais pas encore") ? "Je ne sais pas encore" : l.find((x) => /Continuer|Commencer|parti/.test(x))); }
await dormir(3000); photo("t-and-accueil"); ok(await t.js("!!document.querySelector('.scene canvas')"), "3D affichée"); ok(/IconeNuit/.test(icone()), "icône violette : " + icone());
console.log("images par seconde du moteur :", await t.js("new Promise(r=>{let n=0;const t=performance.now();const f=()=>{n++;performance.now()-t<3000?requestAnimationFrame(f):r((n/3).toFixed(0))};f()})"));
await t.js("document.querySelectorAll('.tache')[0].click()"); await dormir(1500); photo("t-and-coche");
await t.js("location.hash='budget'"); await dormir(3000); photo("t-and-budget");
await t.js("location.hash='reglages/apparence'"); await dormir(1500); await t.clic("Classique"); await dormir(1500); ok(/IconeClassique/.test(icone()), "icône d'origine avec le thème Classique : " + icone()); ok(await t.js("document.documentElement.dataset.habillage==='classique'"), "l'appli reste ouverte");
photo("t-and-classique");
await t.clic("Heure bleue"); await dormir(1500); ok(/IconeBleue/.test(icone()), "icône bleue : " + icone()); ok(await t.js("document.documentElement.dataset.habillage==='bleue'"), "l'appli reste ouverte en Heure bleue");
for (const p of ["accueil", "semaine", "budget"]) { await t.js(`location.hash='${p}'`); await dormir(3500); photo("t-and-bleue-" + p); } ok(await t.js("!!document.querySelector('.scene canvas')"), "3D d'Heure bleue affichée");
await t.js("location.hash='reglages/apparence'"); await dormir(1500); await t.clic("Encre noire"); await dormir(1500); ok(/IconeEncre/.test(icone()), "icône noire : " + icone());
for (const p of ["accueil", "semaine", "reglages"]) { await t.js(`location.hash='${p}'`); await dormir(3500); photo("t-and-encre-" + p); } ok(await t.js("!!document.querySelector('.scene canvas')"), "planche d'Encre noire affichée"); ok(await t.js("/mise à jour/i.test(document.body.innerText)"), "réglage de mise à jour présent");
await t.js("location.hash='reglages/apparence'"); await dormir(1500); await t.clic("Nuit violette"); await dormir(1000); ok(/IconeNuit/.test(icone()), "retour à l'icône violette"); t.fermer();
