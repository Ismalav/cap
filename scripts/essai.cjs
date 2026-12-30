// Essai de bout en bout dans la vraie application, avec un dossier de données jetable.
//   npx electron scripts/essai.cjs            -> captures/ + résultat dans la console
const { app, BrowserWindow } = require("electron");
const fs = require("fs"), os = require("os"), path = require("path");
const mode = process.argv.find((a) => a.startsWith("--mode="))?.slice(7) ?? "neuf";
const dir = path.join(os.tmpdir(), "cap-essai-" + mode);
if (mode !== "relance" && !/^synchro[23]$/.test(mode)) fs.rmSync(dir, { recursive: true, force: true });
process.env.CAP_DATA_DIR = mode === "relance" ? path.join(os.tmpdir(), "cap-essai-neuf") : /^synchro[23]$/.test(mode) ? path.join(os.tmpdir(), "cap-essai-synchro1") : dir;
if (mode === "synchro1" || mode === "temoin") { fs.mkdirSync(dir, { recursive: true }); fs.writeFileSync(path.join(dir, "relais.json"), JSON.stringify({ url: "http://127.0.0.1:8787", cle: Buffer.alloc(32, 7).toString("base64url") })); }
const jour = (n) => new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Paris" }).format(Date.now() + n * 864e5);
if (mode === "synchro3") {
  const p = (cle, moyen, devise) => ({ cle, trouve: true, bas: moyen, moyen, haut: moyen, devise, source: "Essai", lien: "https://exemple.fr/p", note: "Prix d'essai" });
  process.env.CAP_FAUX_PRIX = path.join(os.tmpdir(), "cap-faux-prix.json");
  fs.writeFileSync(process.env.CAP_FAUX_PRIX, JSON.stringify({ liens: ["https://exemple.fr/p"], microUsd: 0, reponse: { prix: [p("vol|paris|tokyo", 900, "EUR"), p("logement|tokyo|moyen", 15000, "JPY"), p("transport", 1200, "JPY"), p("nourriture|moyen", 5000, "JPY"), p("activites|moyen", 2000, "JPY"), p("internet", 15, "EUR"), p("assurance", 45, "EUR")] } }));
}
if (mode === "rempli" || mode === "v5" || mode === "theme" || mode === "demo" || mode === "repas" || mode === "encrage" || mode === "temoin") {
  const { ouvrir } = require("../electron/db.cjs");
  const b = ouvrir(path.join(dir, "donnees"));
  let n = 0; const cs = [];
  const w = (k, r, p) => cs.push({ t: `${String(1.7e12 + n++).padStart(13, "0")}.00000.essai`, k, r, p });
  const dow = (new Date(jour(0) + "T00:00Z").getUTCDay() + 6) % 7;
  const debut = -dow - 77;
  [["sport", "Sport", "sport", 2, "semaine", 3, null], ["video", "Vidéo de la semaine", "video", 3, "semaine", 1, null], ["japonais", "Japonais", "japonais", 1, "jour", 7, 15]].forEach(([id, nom, genre, couleur, type, fois, minutes], i) => {
    w("objectif", id, { nom, genre, couleur, ordre: i + 1, creeLe: jour(debut), archive: false });
    w("regle", `${id}:${jour(debut)}`, { obj: id, du: jour(debut), type, fois, repos: id === "japonais" ? [6] : [], minutes });
  });
  w("reglages", "moi", { pret: true, semaine1: "2027-01-04", jourPublication: 6, aRegler: ["epargneCts"], suiviPoids: true, tailleCm: 178, poidsObjectifG: 76000 });
  for (let j = debut; j < 0; j++) {
    const d = (j - debut) % 7;
    if ([0, 2, 5].includes(d) && j !== debut + 30) w("seance", "s" + j, { date: jour(j), type: ["Musculation", "Course", "Vélo"][Math.abs(j) % 3], minutes: 40 + (Math.abs(j) % 3) * 10, ressenti: 1 + (Math.abs(j) % 5) });
    if (d !== 6 && j !== debut + 50) w("japonais", "j" + j, { date: jour(j), minutes: 15 + (Math.abs(j) % 3) * 5, themes: ["Vocabulaire"], ressource: "Manuel" });
    if (d === 6) { w("video", "video:" + jour(j - 6), { semaine: jour(j - 6), titre: "Récap " + jour(j), statut: "publiee", publieeLe: jour(j) }); w("pesee", jour(j), { date: jour(j), g: 82000 + j * 45 + (Math.abs(j) % 4) * 250 }); }
    if (d % 2 === 0) w("filme", jour(j), { date: jour(j) });
  }
  b.ajouter(cs); b.fermer();
}
const erreurs = [];
// CAP_THEME=bleue : les modes « theme » et « palier » essaient ce thème, captures en b-…
const habit = process.env.CAP_THEME, pre = habit ? habit[0] + "-" : "";
app.commandLine.appendSwitch("disable-features", "CalculateNativeWinOcclusion");
app.commandLine.appendSwitch("disable-renderer-backgrounding");
app.on("web-contents-created", (_e, wc) => wc.on("console-message", (e) => (e.level === "error" || e.level === "warning" ? erreurs.push(e.message) : /écartés/.test(e.message) && console.log(e.message))));
require("../electron/main.cjs");
const dormir = (ms) => new Promise((r) => setTimeout(r, ms));
app.whenReady().then(async () => {
  let code = 0;
  try {
    await dormir(1500);
    const win = BrowserWindow.getAllWindows()[0];
    win.webContents.debugger.attach("1.3");
    const js = (s) => win.webContents.executeJavaScript(s);
    const clic = async (txt, sel = "button,a") => { const ok = await js(`(()=>{const e=[...document.querySelectorAll(${JSON.stringify(sel)})].find(x=>x.offsetParent!==null&&(x.innerText.trim()===${JSON.stringify(txt)}||x.getAttribute('aria-label')===${JSON.stringify(txt)}));if(e)e.click();return !!e})()`); if (!ok) throw new Error("Introuvable : " + txt); await dormir(250); };
    const photo = async (nom) => { await dormir(450); fs.writeFileSync(path.join(__dirname, "..", "captures", pre + nom + ".png"), Buffer.from((await win.webContents.debugger.sendCommand("Page.captureScreenshot", { format: "png" })).data, "base64")); const d = await js(`document.documentElement.scrollWidth>innerWidth||[...document.querySelectorAll('main,.page')].some(e=>e.scrollWidth>e.clientWidth+1)`); if (d) erreurs.push("débordement horizontal : " + nom + " " + (await js(`[...document.querySelectorAll("main *")].filter(e=>e.getBoundingClientRect().right>document.querySelector("main").clientWidth+1).slice(0,4).map(e=>e.className||e.tagName).join()`))); };
    const texte = () => js("document.body.innerText");
    const verifier = async (cond, quoi) => { console.log((cond ? "OK    " : "ECHEC ") + quoi); if (!cond) code = 1; };
    const page = async (h) => { await js(`location.hash=${JSON.stringify(h)}`); await dormir(900); };
    const etats = () => js(`[...document.querySelectorAll('.tache')].map(e=>e.getAttribute('aria-pressed')).join()`);
    if (mode === "neuf") {
      await photo("01-bienvenue");
      await clic("4"); await clic("Continuer");
      for (let i = 0; i < 7; i++) await clic("Je ne sais pas encore");
      await photo("02-accueil-neuf");
      await verifier((await texte()).includes("0 sur 4 cette semaine"), "la réponse du premier lancement est prise en compte");
      await verifier((await texte()).includes("À préciser quand tu sauras"), "les questions passées restent à préciser");
      await js("document.querySelectorAll('.tache').forEach(e=>e.click())"); await dormir(400);
      await verifier((await etats()) === "true,true,true", "cocher en un geste");
      await js("document.querySelectorAll('.tache')[1].click()"); await dormir(300);
      await verifier((await etats()) === "true,false,true", "décocher en un geste");
      await clic("Continuer").catch(() => {});
    } else if (mode === "v3") {
      const taper = async (sel, v) => { await js(`(()=>{const e=document.querySelector(${JSON.stringify(sel)});e.focus();Object.getOwnPropertyDescriptor(Object.getPrototypeOf(e),'value').set.call(e,${JSON.stringify(v)});e.dispatchEvent(new Event('input',{bubbles:true}))})()`); await dormir(150); };
      const souris = async (type, x, y) => { await win.webContents.debugger.sendCommand("Input.dispatchMouseEvent", { type, x, y, button: "left", buttons: type === "mouseReleased" ? 0 : 1, clickCount: 1, pointerType: "mouse" }); await dormir(60); };
      const boite = (sel) => js(`(()=>{const r=document.querySelector(${JSON.stringify(sel)}).getBoundingClientRect();return {x:r.left+r.width/2,y:r.top+r.height/2,h:r.height,w:r.width,l:r.left,t:r.top}})()`);
      await clic("3"); await clic("Continuer");
      for (let i = 0; i < 5; i++) await clic("Je ne sais pas encore");
      await taper("form input", "350"); await clic("Continuer"); await clic("Je ne sais pas encore");
      await page("semaine"); await photo("60-semaine-vide");
      await clic("Proposer une semaine type"); await photo("61-semaine");
      const nb = () => js("document.querySelectorAll('.cr').length");
      await verifier((await nb()) > 0 && !(await texte()).includes("À replacer"), "semaine type proposée, rien de raté d'office");
      await clic("Semaine suivante"); await verifier((await nb()) === 11, "elle se répète la semaine suivante");
      await js("document.querySelector('.cr').scrollIntoView({block:'center'})"); await dormir(200);
      const b = await boite(".cr"), avant = await js("document.querySelector('.cr').getAttribute('aria-label')");
      const col = await boite(".agenda-c");
      await souris("mousePressed", b.x, b.t + 12); await souris("mouseMoved", b.x + 20, b.t + 20); await souris("mouseMoved", b.x + col.w, b.t + 12 - 92); await photo("62-glisse"); await souris("mouseReleased", b.x + col.w, b.t + 12 - 92); await dormir(300);
      const labels = await js("[...document.querySelectorAll('.cr')].map(e=>e.getAttribute('aria-label'))");
      await verifier(!labels.includes(avant) && labels.includes("Sport, mardi à 16 h"), "glisser à la souris : " + avant + " vers mardi 16 h");
      await verifier(!(await js("!!document.querySelector('dialog')")), "glisser n'ouvre pas la fiche");
      const c2 = await boite("[aria-label='Sport, mardi à 16 h']"); await souris("mousePressed", c2.x, c2.t + c2.h - 3); await souris("mouseMoved", c2.x, c2.t + c2.h + 10); await souris("mouseMoved", c2.x, c2.t + c2.h - 3 + 23); await souris("mouseReleased", c2.x, c2.t + c2.h + 20);
      await verifier(Math.abs((await boite("[aria-label='Sport, mardi à 16 h']")).h - 69) < 1, "étirer : 1 h 30");
      await clic("Cette semaine"); await verifier(!(await js("!!document.querySelector('[aria-label=\"Sport, mardi à 16 h\"]')")), "la semaine type n'a pas bougé");
      const idx = (new Date(jour(0) + "T00:00Z").getUTCDay() + 6) % 7, J = ["lundi", "mardi", "mercredi", "jeudi", "vendredi", "samedi", "dimanche"][idx];
      if (!(await js(`!!document.querySelector('[aria-label^="Japonais, ${J}"]')`))) { await clic("Ajouter un créneau"); await clic("Japonais", "dialog button"); await clic("Enregistrer", "dialog button"); }
      await js(`document.querySelector('[aria-label^="Japonais, ${J}"]').click()`); await dormir(300); await photo("63-fiche-creneau"); await clic("C'est fait");
      await verifier(await js(`!!document.querySelector('[aria-label^="Japonais, ${J}"].fait')`), "créneau validé");
      await page("accueil"); await photo("64-accueil"); await verifier((await etats()).endsWith("true"), "l'objectif lié avance sur l'accueil");
      await clic("Dépense"); await photo("65-depense"); await verifier(await js("document.activeElement.className==='montant'"), "le montant est prêt à être tapé");
      await win.webContents.debugger.sendCommand("Input.insertText", { text: "12,50" }); await clic("Enregistrer", "dialog button");
      await page("budget"); await verifier((await texte()).replace(/\s/g, " ").includes("12,50 €"), "dépense notée");
      await clic("Les ranger"); await photo("66-ranger"); await clic("Enregistrer", "dialog button");
      await clic("Mettre de côté"); await taper(".montant", "100"); await clic("Enregistrer", "dialog button");
      await verifier((await js("document.querySelector('.pot b').innerText")).replace(/\s/g, " ") === "450 €", "fonds de secours : 350 de départ + 100");
      await clic("Mettre de côté"); await taper(".montant", "80,01"); await taper("dialog input:not(.montant)", "30"); await clic("Enregistrer", "dialog button");
      await verifier((await js("document.querySelectorAll('.pot b')[1].innerText")).replace(/\s/g, " ") === "50,01 €", "cagnotte Japon séparée : 50,01 €");
      await clic("Récurrente"); await taper(".montant", "500"); await taper("dialog input:not(.montant)", "Loyer"); await clic("Enregistrer", "dialog button");
      await verifier((await texte()).includes("Logement") || (await texte()).includes("Loyer"), "récurrente ajoutée toute seule");
      await photo("67-budget"); await js("document.querySelector('main').scrollTo(0,9999)"); await photo("68-budget-bas");
      await page("reglages"); await clic("Classique"); await clic("Sombre"); await page("semaine"); await photo("69-semaine-sombre"); await page("budget"); await photo("69-budget-sombre");
      win.setSize(400, 820); await dormir(300);
      for (const p of ["accueil", "semaine", "budget", "plus"]) { await page(p); await photo("70-tel-" + p); }
    } else if (mode === "v4") {
      const champ = async (label, v) => { await js(`(()=>{const l=[...document.querySelectorAll('.champ')].find(x=>x.innerText.startsWith(${JSON.stringify(label)}));const e=l.querySelector('input');e.focus();Object.getOwnPropertyDescriptor(Object.getPrototypeOf(e),'value').set.call(e,${JSON.stringify(v)});e.dispatchEvent(new Event('input',{bubbles:true}));e.blur()})()`); await dormir(400); };
      const choisir = async (label, v) => { await js(`(()=>{const e=document.querySelector('select[aria-label=${JSON.stringify(label)}]');Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype,'value').set.call(e,${JSON.stringify(v)});e.dispatchEvent(new Event('change',{bubbles:true}))})()`); await dormir(400); };
      const total = () => js("document.querySelector('.prix .total td:nth-child(3)')?.innerText.replace(/\\D/g,'')");
      const titre = () => js("document.querySelector('.verdict h2').innerText");
      for (let i = 0; i < 6; i++) await clic("Je ne sais pas encore");
      await js("(()=>{const e=document.querySelector('form input');Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set.call(e,'350');e.dispatchEvent(new Event('input',{bubbles:true}))})()"); await clic("Continuer");
      await js("(()=>{const e=document.querySelector('form input');Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set.call(e,'180');e.dispatchEvent(new Event('input',{bubbles:true}))})()"); await clic("Commencer");
      await page("budget"); await clic("Régler"); await champ("Objectif du fonds", "800"); await clic("Fermer");
      await page("voyage"); await photo("80-voyage-vide");
      const attendre = async () => { const t = Date.now(); while (Date.now() - t < 9 * 60000 && (await texte()).includes("Recherche en cours")) await dormir(1000); return Math.round((Date.now() - t) / 1000); };
      await clic("Chercher les prix"); await dormir(300); console.log("recherche 1 : " + (await attendre()) + " s"); console.log("avis : " + (await js("document.querySelector('.avis')?.innerText")));
      await js("document.querySelectorAll('.poste button').forEach(e=>e.click())"); await dormir(300);
      console.log(await js("document.querySelector('.prix').innerText"));
      await photo("81-voyage"); await js("document.querySelector('.prix').scrollIntoView()"); await photo("82-voyage-prix");
      const t1 = await total(), v1 = await titre();
      await choisir("Ajouter une ville", "osaka"); await champ("Durée en jours", "21");
      await verifier((await js("document.querySelector('.tete p').innerText")).startsWith("Tokyo, Osaka, 21 jours"), "Tokyo + Osaka, 21 jours");
      const t2 = await total(); await verifier(t1 !== t2, `total recalculé tout de suite : ${t1} vers ${t2}`);
      if ((await texte()).includes("Chercher seulement ce qui manque")) { await clic("Chercher seulement ce qui manque"); await dormir(300); console.log("recherche 2 : " + (await attendre()) + " s"); }
      const t3 = await total(); console.log(`14 j : ${t1} (${v1}), 21 j : ${t3} (${await titre()})`);
      await js("document.querySelector('main').scrollTo(0,0)"); await photo("83-voyage-21");
      await js("document.querySelector('.recherche summary').click()"); await js("document.querySelector('main').scrollTo(0,99999)"); await photo("84-voyage-reglages");
      await page("accueil"); await photo("85-accueil-voyage"); await page("reglages"); await clic("Classique"); await clic("Sombre"); await page("voyage"); win.setSize(400, 820); await dormir(300); await photo("86-tel-voyage"); await js("document.querySelector('.prix').scrollIntoView()"); await photo("87-tel-prix");
    } else if (mode === "theme") {
      if (habit) { await js(`localStorage.setItem('cap.habillage','${habit}');location.reload()`); await dormir(1500); }
      const { join } = require("path"), rel = () => js("(()=>{const c=document.querySelector('.scene canvas');return !!c&&c.width>50})()");
      win.setSize(1280, 860); await dormir(2500); await photo("t-accueil"); await verifier(await rel(), "la scène 3D de l'accueil est affichée");
      for (const p of ["semaine", "objectifs/japonais", "budget", "voyage", "sport", "video", "japonais", "bilan", "reglages"]) { await page(p); await dormir(2300); await photo("t-" + p.split("/")[0]); await verifier(await rel(), "scène 3D : " + p); }
      for (const [p, titre] of [["accueil", "Vendredi"], ["bilan", "Résumé"], ["japonais", "Japonais"], ["semaine", "Semaine"]]) { await js("document.querySelector('main').scrollTo(0,9999)"); await page(p); const r = await js("[document.querySelector('main').scrollTop,document.querySelector('h1').innerText].join()"); await verifier(r.startsWith("0,") && (p === "accueil" || r.toLowerCase().includes(titre.toLowerCase())), "on arrive en haut de la page " + p + " (" + r.replace(/\n/g, " ") + ")"); }
      await verifier((await js("document.querySelectorAll('.scene canvas').length")) === 1, "un seul moteur 3D pour toutes les pages");
      await page("accueil"); await js("document.querySelectorAll('.tache')[0].click()"); await dormir(100); await js("document.querySelectorAll('.tache')[2].click()"); await dormir(1300); await photo("t-coche");
      await verifier(await js("!document.querySelector('.lame,.eclat,.coupe')"), "les effets se nettoient");
      await page("reglages/apparence"); await verifier(/sons/i.test(await texte()), "réglage des sons présent"); await clic("Coupés"); await verifier((await js("localStorage.getItem('cap.sons')")) === "0", "sons coupés et retenus"); await clic("Doux"); await js("document.querySelector('.themes').scrollIntoView()"); await photo("t-themes");
      await page("accueil"); await js("document.querySelectorAll('.tache')[1].click()"); await dormir(400); await js("document.querySelector('.fete .principal')?.click()");
      if (habit) { await page("semaine"); await clic("Proposer une semaine type"); await photo("t-proposee"); }
      win.setSize(400, 820); await dormir(1800);
      for (const p of ["accueil", "semaine", "objectifs/japonais", "budget", "voyage", "japonais", "plus"]) { await page(p); await dormir(2000); await photo("t-tel-" + p.split("/")[0]); }
      win.setSize(1280, 860); await page("reglages/apparence");
      if (habit) { await clic("Nuit violette"); await dormir(1500); await photo("t-change"); await verifier((await js("document.querySelectorAll('.scene canvas').length")) === 1 && await rel(), "changer de thème refait la scène 3D"); }
      await clic("Classique"); await page("accueil"); await photo("t-classique"); await verifier(await js("!document.querySelector('.scene')&&document.documentElement.dataset.habillage==='classique'"), "retour au thème classique, sans 3D");
    } else if (mode === "encrage") {
      win.webContents.setAudioMuted(true); win.setSize(1280, 860); await js("localStorage.setItem('cap.sons','0');localStorage.setItem('cap.habillage','encre');location.reload()"); await dormir(2500);
      for (const largeur of [1280, 400]) {
        win.setSize(largeur, 860); await dormir(1200);
        for (const p of ["semaine", "repas", "budget"]) {
          const [trait, titre] = await js(`new Promise(ok=>{location.hash="${p}";addEventListener("hashchange",()=>setTimeout(()=>{const a=document.querySelector(".encrage i")?.getAnimations()[0];if(a){a.pause();a.currentTime=165}ok([!!a,document.querySelector("h1").innerText])},60),{once:true})})`);
          await photo(`encrage-${largeur}-${p}`); await js("document.querySelector('.encrage i')?.getAnimations()[0]?.play()"); await dormir(400);
          await verifier(trait && !(await js("!!document.querySelector('.encrage')")), `${largeur} px, ${p} : le trait passe puis disparaît (${titre.replace(/\n/g, " ")})`);
        }
      }
    } else if (mode === "temoin") {
      // Le relais local doit tourner (voir synchro1) ; la coupure du réseau est simulée par Electron.
      win.webContents.setAudioMuted(true); await js("localStorage.setItem('cap.sons','0')");
      const reseau = (offline) => win.webContents.debugger.sendCommand("Network.emulateNetworkConditions", { offline, latency: 0, downloadThroughput: -1, uploadThroughput: -1 });
      await win.webContents.debugger.sendCommand("Network.enable");
      for (const h of ["nuit", "bleue", "encre", "classique"]) {
        await js(`localStorage.setItem('cap.habillage','${h}');location.reload()`); win.setSize(1280, 860); await dormir(3000);
        const libelle = () => js("document.querySelector('nav .temoin')?.innerText");
        await verifier((await libelle()) === "Synchronisé", h + " : synchronisé"); await photo(`temoin-${h}-ok`);
        win.setSize(400, 820); await dormir(3000); await reseau(true); await dormir(700);
        await verifier(await js("getComputedStyle(document.querySelector('.temoin-passage')).display==='flex'&&!!document.querySelector('.souci')"), h + " : coupure signalée sur téléphone"); await photo(`temoin-${h}-coupe-tel`);
        await dormir(2600); await verifier(await js("!document.querySelector('.temoin-passage')"), h + " : l'étiquette s'efface");
        win.setSize(1280, 860); await dormir(800); await photo(`temoin-${h}-coupe`); await reseau(false); await dormir(1200);
        await verifier((await libelle()) === "Synchronisé", h + " : reconnecté tout seul");
      }
    } else if (mode === "repas") {
      win.webContents.setAudioMuted(true); win.setSize(1280, 860);
      const taper = (sel, v) => js(`(()=>{const e=document.querySelector(${JSON.stringify(sel)});Object.getOwnPropertyDescriptor(Object.getPrototypeOf(e),'value').set.call(e,${JSON.stringify(v)});e.dispatchEvent(new Event('input',{bubbles:true}))})()`);
      const liste = () => js("document.querySelector('.page').innerText");
      const ouvrirRepas = async (nom) => { await js(`[...document.querySelectorAll('.liste button')].find(b=>b.innerText.includes(${JSON.stringify(nom)})).click()`); await dormir(300); };
      const donnerPhoto = (largeur, hauteur) => js(`new Promise(ok=>{const c=document.createElement('canvas');c.width=${largeur};c.height=${hauteur};const x=c.getContext('2d'),d=x.createImageData(c.width,c.height);for(let i=0;i<d.data.length;i+=4){const v=Math.random()*70;d.data[i]=150+v+60*Math.sin(i/9e4);d.data[i+1]=90+v;d.data[i+2]=40+v;d.data[i+3]=255}x.putImageData(d,0,0);c.toBlob(b=>{const e=document.querySelector('dialog input[type=file]'),t=new DataTransfer();t.items.add(new File([b],'plat.jpg',{type:'image/jpeg'}));e.files=t.files;e.dispatchEvent(new Event('change',{bubbles:true}));ok(b.size)},'image/jpeg',.95)})`);
      await page("repas"); await clic("Noter un repas"); await taper("dialog input[required]", "Ramen maison"); await taper("dialog [name=description]", "Bouillon miso, bien relevé"); await taper("dialog [name=ingredients]", "Nouilles\n2 œufs\nPâte miso"); await taper("dialog [name=recette]", "1. Chauffer le bouillon.\n2. Cuire les nouilles.");
      await verifier((await js("[...document.querySelectorAll('dialog [aria-label=Moment] [aria-pressed=true]')].length")) === 1, "moment proposé selon l'heure"); await clic("Matin"); await clic("4 sur 5"); console.log("photo d'origine :", await donnerPhoto(4000, 3000), "octets"); await dormir(4000);
      const photo1 = await js("(()=>{const i=document.querySelector('.champ-photo img');return i&&[i.src.length,i.naturalWidth,i.naturalHeight,i.src.slice(0,15)].join()})()"); await verifier(!!photo1 && +photo1.split(",")[0] <= 90000, "photo de 12 Mpx réduite : " + photo1);
      await photo("r-fiche"); await clic("Enregistrer");
      await clic("Noter un repas"); await clic("Hier"); await taper("dialog input[required]", "Pâtes au pesto"); await clic("Enregistrer");
      await verifier(/Aujourd'hui[\s\S]*Ramen[\s\S]*Pâtes/i.test(await liste()) && (await js("document.querySelectorAll('.liste img').length")) === 1, "photo dans la liste, repas sans photo accepté");
      await ouvrirRepas("Ramen"); await photo("r-lecture"); await verifier(/, matin/.test(await js("document.querySelector('.fiche-repas .note').innerText")), "moment affiché dans la fiche"); await verifier((await js("document.querySelectorAll('.fiche-repas li').length")) === 3 && /Cuire les nouilles/.test(await js("document.querySelector('.fiche-repas').innerText")), "ingrédients et recette affichés");
      const nombre = () => js("capPC.charger().then(r=>r.changements.filter(c=>c.k==='photo').length)"), avantPhoto = await nombre();
      await clic("Modifier"); await taper("dialog input[required]", "Ramen du soir"); await clic("Enregistrer"); await verifier((await nombre()) === avantPhoto && (await liste()).includes("Ramen du soir"), "modifier le texte ne réécrit pas la photo");
      await js("location.reload()"); await dormir(1800); await page("repas"); await verifier((await js("document.querySelector('.liste img')?.naturalWidth")) > 0, "photo toujours là après relance");
      await ouvrirRepas("Pâtes"); await clic("Supprimer"); await verifier(!(await liste()).includes("Pâtes"), "repas supprimé");
      await page("accueil"); await clic("Repas", ".cagnotte button"); await clic("Midi"); await taper("dialog input[required]", "Tarte aux pommes"); await clic("Enregistrer");
      for (const h of ["nuit", "bleue", "encre", "classique"]) {
        await js(`localStorage.setItem('cap.sons','0');localStorage.setItem('cap.habillage','${h}');location.reload()`); await dormir(1500);
        for (const p of ["repas", "japonais", "accueil"]) { await page(p); await dormir(2500); await photo(`r-${h}-${p}`); }
        win.setSize(400, 820); await page("repas"); await dormir(2300); await photo(`r-${h}-tel`); win.setSize(1280, 860);
      }
      await verifier((await liste()).length > 0, "les quatre thèmes s'affichent");
    } else if (mode === "demo") { // « Voir les animations » et « Repartir de zéro »
      if (habit) { await js(`localStorage.setItem('cap.habillage','${habit}');location.reload()`); await dormir(1500); }
      win.setSize(1280, 860); const compte = () => js("capPC.charger().then(r=>r.changements.length)"); await page("reglages/apparence"); await dormir(800); const n0 = await compte();
      await clic("30 jours"); await dormir(2200); await photo("d-palier"); await verifier(await js("document.querySelector('.fete')?.innerText.includes('30')"), "palier montré"); await clic("Continuer");
      await js("document.querySelector('.reglages .tache').scrollIntoView({block:'center'})"); await js("document.querySelector('.reglages .tache').click()"); await dormir(900); await photo("d-essai");
      await clic("Voir la semaine remplie"); await dormir(1200); await photo("d-semaine"); await js("document.querySelector('.fenetre [aria-label=Fermer]').click()"); await dormir(300);
      for (const h of ["nuit", "bleue", "encre"]) { await js(`localStorage.setItem('cap.habillage','${h}');location.reload()`); await dormir(1500); for (const p of ["accueil", "video", "reglages", "voyage"]) { await page(p); await dormir(1600); await photo(`l-${h}-${p}`); } }
      if (habit) { await js(`localStorage.setItem('cap.habillage','${habit}');localStorage.setItem('cap.taille','1.25');location.reload()`); await dormir(1500); await page("accueil"); await dormir(1500); await photo("l-grand"); await js("localStorage.setItem('cap.taille','1');location.reload()"); await dormir(1500); }
      await verifier((await compte()) === n0, "les animations n'enregistrent rien");
      await page("reglages/donnees"); await clic("Remettre à zéro"); await dormir(500); await photo("d-zero"); await js("document.querySelector('.fenetre .principal').click()"); await dormir(1500); await photo("d-bienvenue");
      await verifier(/Question 1 sur/.test(await texte()), "les questions du début reviennent");
      for (let i = 0; i < 12 && !(await js("!!document.querySelector('.tache')")); i++) await clic("Je ne sais pas encore"); await dormir(1200); await photo("d-neuf");
      await verifier(await js("[...document.querySelectorAll('.streak b')].every(b=>b.innerText==='0')"), "toutes les streaks repartent de zéro");
      await page("reglages/donnees"); await dormir(500); await js("[...document.querySelectorAll('.sauv li')].find(l=>/sécurité/.test(l.innerText)).querySelector('button').click()"); await dormir(500); await js("document.querySelector('.fenetre .principal').click()"); await dormir(1500); await page("accueil"); await dormir(1000);
      await verifier(await js("[...document.querySelectorAll('.streak b')].some(b=>+b.innerText>5)"), "la copie de sécurité remet tout");
    } else if (mode === "palier") {
      if (habit) { await js(`localStorage.setItem('cap.habillage','${habit}');location.reload()`); await dormir(1500); }
      for (let i = 0; i < 40 && !(await js("!!document.querySelector('.tache')")); i++) { const t = await js("[...document.querySelectorAll('button')].map(b=>b.innerText.trim())"); await clic(t.includes("Je ne sais pas encore") ? "Je ne sais pas encore" : t.find((x) => /Continuer|Commencer|C'est parti/.test(x))); }
      win.setSize(1280, 860); await dormir(1500); await photo("p-neuf");
      const entendu = async (h) => { await win.webContents.executeJavaScript(`location.hash=${JSON.stringify(h)}`, true); let o = false; for (let i = 0; i < 20; i++) { await dormir(50); o ||= win.webContents.isCurrentlyAudible(); } await dormir(2500); return o; };
      await verifier(await entendu("budget"), "un son accompagne le changement de page"); await js("localStorage.setItem('cap.sons','0')"); await verifier(!(await entendu("accueil")), "aucun son quand ils sont coupés"); await js("localStorage.removeItem('cap.sons')");
      { const { desktopCapturer } = require("electron"), l = await desktopCapturer.getSources({ types: ["window"], thumbnailSize: { width: 1280, height: 860 } }), x = l.find((s) => s.id === win.getMediaSourceId()); if (x) fs.writeFileSync(path.join(__dirname, "..", "captures", "p-barre.png"), x.thumbnail.toPNG()); }
      const L = `cap-essai`; // 7 jours de japonais : six notés, le septième coché
      await js(`(async()=>{const r=await capPC.charger();let n=0;const cs=[];for(let j=6;j>0;j--){const d=new Date(Date.now()-j*864e5).toLocaleDateString('en-CA',{timeZone:'Europe/Paris'});cs.push({t:String(Date.now()-1e6+n++).padStart(13,'0')+'.00000.'+r.appareil,k:'japonais',r:'z'+j,p:{date:d,minutes:20,themes:[],ressource:null,note:null,rapide:true}})}cs.push({t:String(Date.now()-9e5).padStart(13,'0')+'.00000.'+r.appareil,k:'objectif',r:'japonais',p:{creeLe:cs[0].p.date}});await capPC.ajouter(cs);location.reload()})()`); await dormir(2500);
      await js("[...document.querySelectorAll('.tache')].find(e=>/japonais/i.test(e.innerText)).click()"); await dormir(150);
      const vu = async (nom) => fs.writeFileSync(path.join(__dirname, "..", "captures", pre + nom + ".png"), Buffer.from((await win.webContents.debugger.sendCommand("Page.captureScreenshot", { format: "png" })).data, "base64"));
      await vu("p-1"); await dormir(150); await vu("p-2"); await dormir(1500); await vu("p-3");
      await verifier(await js("!!document.querySelector('.fete .scene canvas')"), "le palier s'affiche en 3D");
      await clic("Continuer"); await verifier(await js("!document.querySelector('.fete')"), "le palier se ferme");
      if (habit) for (const [h, d] of [["voyage", 60], ["japonais", 330]]) { await js(`location.hash="${h}"`); await dormir(d); await vu("p-coupe-" + h); await dormir(1500); }
    } else if (mode === "v5") {
      win.webContents.session.on("will-download", (_e, it) => it.setSavePath(path.join(__dirname, "..", "captures", "export-" + it.getFilename())));
      await page("bilan"); await clic("Semaine précédente"); await photo("90-resume");
      await verifier(!(await js("document.querySelector('.resume-image canvas').getAttribute('aria-label')")).includes("kg"), "poids masqué par défaut");
      await clic("Exporter en PNG"); await clic("9:16, vertical"); await dormir(300); await photo("91-resume-vertical"); await clic("Exporter en PNG"); await dormir(1200);
      for (const [f, w, h] of [["16x9", 1920, 1080], ["9x16", 1080, 1920]]) { const n = fs.readdirSync(path.join(__dirname, "..", "captures")).find((x) => x.startsWith("export-") && x.includes(f)); const b = n && fs.readFileSync(path.join(__dirname, "..", "captures", n)); await verifier(b && b.readUInt32BE(16) === w && b.readUInt32BE(20) === h, "PNG exporté " + w + " × " + h); }
      win.setSize(400, 820); await photo("92-tel-resume");
    } else if (mode === "synchro3") {
      await dormir(12000); await page("voyage");
      await verifier((await js("!!document.querySelector('.prix .total')")) && (await texte()).includes("Prix du"), "PC allumé : la recherche demandée par le téléphone est partie toute seule"); await dormir(1500);
    } else if (mode === "rappel") {
      for (let i = 0; i < 8; i++) await clic("Je ne sais pas encore");
      if (new Date().getHours() < 6) { await js("capPC.rappels([{cle:'nuit',le:Date.now()+1500,titre:'Essai de rappel',texte:'La nuit, sans créneau',page:'semaine'}],'dark')"); win.close(); } else {
      await page("reglages"); await clic("À l'heure"); await page("semaine"); await clic("Ajouter un créneau"); await clic("Autre chose");
      const poser = (sel, v) => js(`(()=>{const e=document.querySelector(${JSON.stringify(sel)});Object.getOwnPropertyDescriptor(Object.getPrototypeOf(e),'value').set.call(e,${JSON.stringify(v)});e.dispatchEvent(new Event('input',{bubbles:true}))})()`);
      await poser("[aria-label='Nom du créneau']", "Essai de rappel"); await poser("input[type=time]", new Intl.DateTimeFormat("en-GB", { timeZone: "Europe/Paris", hour: "2-digit", minute: "2-digit" }).format(Date.now() + 60000)); await clic("Enregistrer"); win.close(); }
      let c; for (let i = 0; i < 90 && !c; i++) { await dormir(1000); c = BrowserWindow.getAllWindows().find((w) => w !== win); }
      await verifier(!!c, "rappel affiché sur le PC, fenêtre fermée"); await dormir(800);
      if (c) { c.webContents.debugger.attach("1.3"); fs.writeFileSync(path.join(__dirname, "..", "captures", "98-rappel-pc.png"), Buffer.from((await c.webContents.debugger.sendCommand("Page.captureScreenshot", { format: "png" })).data, "base64")); }
    } else if (mode === "v6") {
      // Reste ouvert pendant que scripts/essai-carnet.cjs pilote Carnet
      for (let i = 0; i < 8; i++) await clic("Je ne sais pas encore");
      win.close(); await dormir(300);
      const { port, jeton } = JSON.parse(fs.readFileSync(path.join(dir, "lien.json"), "utf8"));
      const st = async (h) => (await fetch(`http://127.0.0.1:${port}/etat`, { headers: h })).status;
      await verifier((await st({})) === 401 && (await st({ authorization: "Bearer " + jeton, origin: "https://site.fr" })) === 401 && (await st({ authorization: "Bearer " + jeton })) === 200, "guichet fermé aux inconnus et aux sites web");
      fs.writeFileSync(path.join(dir, "pret"), "");
      for (let i = 0; i < 80 && !fs.existsSync(path.join(dir, "fin")); i++) await dormir(500);
      await verifier((await etats()) === "true,false,false", "Cap : la tâche cochée dans Carnet est là, rien d'autre n'a bougé");
      await verifier(win.isVisible(), "« Ouvrir Cap » a montré la fenêtre");
    } else if (mode === "synchro1") {
      await clic("4"); await clic("Continuer");
      for (let i = 0; i < 7; i++) await clic("Je ne sais pas encore");
      await dormir(2500); await page("reglages");
      await verifier((await texte()).includes("À jour"), "PC : relais activé tout seul et à jour"); await photo("50-synchro-pc");
    } else if (mode === "synchro2") {
      await dormir(2500);
      await verifier((await etats()) === "true,false,false", "PC rallumé : la séance cochée sur le téléphone est là");
      await js("document.querySelectorAll('.tache')[2].click()"); await dormir(2500);
    } else if (mode === "relance") {
      await verifier((await etats()) === "true,false,true", "après fermeture et relance, tout est là");
      await page("reglages"); await verifier((await texte()).includes("Restaurer"), "une sauvegarde du jour existe");
      await clic("Sauvegarder maintenant");
      await page("accueil"); await js("document.querySelectorAll('.tache')[0].click()"); await dormir(300);
      await verifier((await etats()) === "false,false,true", "changement après la sauvegarde");
      await page("reglages"); await clic("Restaurer"); await clic("Restaurer", "dialog button"); await dormir(600);
      await page("accueil"); await verifier((await etats()) === "true,false,true", "la restauration remet l'état sauvegardé");
    } else {
      await photo("10-accueil");
      await js("document.querySelectorAll('.tache').forEach(e=>e.click())"); await photo("11-accueil-coche");
      if (await js("!!document.querySelector('.fete')")) { await photo("12-fete"); await js("document.querySelector('.fete button').click()"); }
      for (const p of ["objectifs/japonais", "objectifs/sport", "sport", "video", "japonais", "reglages"]) { await page(p); await photo("20-" + p.replace("/", "-")); }
      await page("sport"); await js("document.querySelector('main').scrollTo(0,9999)"); await photo("21-poids");
      await clic("Noter une séance"); await photo("22-seance"); await clic("Fermer");
      await page("objectifs"); await clic("Modifier"); await photo("23-modifier"); await clic("Annuler");
      await clic("Mettre en pause"); await verifier((await texte()).includes("En pause"), "mise en pause"); await clic("Reprendre");
      await clic("Supprimer"); await clic("Supprimer", "dialog button"); await verifier((await texte()).includes("Objectifs supprimés"), "suppression réversible"); await clic("Remettre");
      await page("reglages"); await clic("Classique"); await clic("Sombre");
      for (const p of ["accueil", "objectifs/sport", "japonais"]) { await page(p); await photo("30-sombre-" + p.replace("/", "-")); }
      win.setSize(400, 820); await dormir(300);
      for (const p of ["accueil", "objectifs/japonais", "video", "sport", "japonais", "reglages"]) { await page(p); await photo("40-tel-" + p.replace("/", "-")); }
    }
  } catch (e) { console.log("ECHEC " + (e.stack || e)); code = 1; }
  console.log(erreurs.length ? "Messages : " + [...new Set(erreurs)].join(" | ") : "Aucun message d'erreur");
  process.exitCode = code; app.quit();
});
