import { useEffect, useRef, useState } from "react";
import { versCode } from "../core/chiffre";
import { couper, lireLien, relier, synchroniser } from "../store/liaison";
import { mobile, pc } from "../store/stockage";
import { avis, useVue } from "../store/store";
import { Champ, Choix, Fenetre } from "./base";

export function Qr({ texte, label }: { texte: string; label: string }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => { import("qrcode").then((q) => ref.current && q.default.toCanvas(ref.current, texte, { width: 230, margin: 2, errorCorrectionLevel: "M" })); }, [texte]);
  return <canvas className="qr" ref={ref} role="img" aria-label={label} />;
}

function Scanner({ sur }: { sur: (t: string) => void }) {
  const video = useRef<HTMLVideoElement>(null);
  const [ko, setKo] = useState("");
  useEffect(() => {
    let fini = false;
    let flux: MediaStream | undefined;
    (async () => {
      try {
        flux = await navigator.mediaDevices.getUserMedia({ video: { facingMode: { ideal: "environment" } }, audio: false });
      } catch { return setKo("La caméra n'est pas disponible. Autorise-la dans les paramètres Android, ou colle le code."); }
      if (fini) return flux.getTracks().forEach((t) => t.stop());
      const v = video.current!;
      v.srcObject = flux;
      await v.play().catch(() => {});
      const jsQR = (await import("jsqr")).default;
      const c = document.createElement("canvas");
      const x = c.getContext("2d", { willReadFrequently: true })!;
      const lire = () => {
        if (fini) return;
        if (v.readyState >= 2) {
          c.width = 640; c.height = Math.round((v.videoHeight / v.videoWidth) * 640);
          x.drawImage(v, 0, 0, c.width, c.height);
          const r = jsQR(x.getImageData(0, 0, c.width, c.height).data, c.width, c.height, { inversionAttempts: "dontInvert" });
          if (r?.data.startsWith("CAP1.")) { fini = true; navigator.vibrate?.(60); return sur(r.data); }
        }
        setTimeout(lire, 120);
      };
      lire();
    })();
    return () => { fini = true; flux?.getTracks().forEach((t) => t.stop()); };
  }, []);
  return ko ? <p className="erreur">{ko}</p> : <video className="scan" ref={video} playsInline muted />;
}

export function Relier() {
  const [ouvert, setOuvert] = useState(false);
  const [code, setCode] = useState("");
  const [ko, setKo] = useState("");
  const [attente, setAttente] = useState(false);
  const essayer = async (c: string) => {
    setAttente(true); setKo("");
    try { await relier(c); setOuvert(false); avis("Appareil relié. Tes données sont à jour."); }
    catch (e: any) { setKo(e.genre === "refuse" ? "Le relais refuse ce code." : e.genre === "hors-ligne" ? "Pas de connexion internet." : e.message); }
    setAttente(false);
  };
  return <>
    <button type="button" className="bouton" onClick={() => setOuvert(true)}>{pc ? "Entrer un code de secours" : "Relier à mon PC"}</button>
    {ouvert && <Fenetre titre={pc ? "Code de secours" : "Relier à mon PC"} fermer={() => setOuvert(false)}>
      {!pc && <p className="note">Sur le PC : Réglages, Synchro, « Relier le téléphone ».</p>}
      {mobile && !attente && !ko && <Scanner sur={essayer} />}
      <Champ label="Ou colle le code"><input value={code} spellCheck={false} autoCapitalize="off" autoComplete="off" onChange={(e) => setCode(e.target.value)} /></Champ>
      {ko && <p className="erreur" role="alert">{ko}</p>}
      <div className="rang actions"><button type="button" className="principal" disabled={!code || attente} onClick={() => essayer(code)}>{attente ? "Connexion…" : "Relier"}</button>{ko && mobile && <button type="button" className="bouton" onClick={() => setKo("")}>Scanner à nouveau</button>}</div>
    </Fenetre>}
  </>;
}

const TEXTES = { coupee: "", ok: "À jour", encours: "Synchro en cours…", "hors-ligne": "Pas de connexion. Tes changements partiront tout seuls.", refuse: "Le relais refuse l'accès. Relance l'installation du relais ou relie à nouveau cet appareil.", relais: "Le relais ne répond pas. Nouvel essai dans une minute." };
export function Synchro() {
  const { synchro } = useVue();
  const [code, setCode] = useState<string | null>(null);
  const [apk, setApk] = useState<string | null>(null);
  const [auto, setAuto] = useState<boolean | null>(null);
  const [aCouper, setACouper] = useState(false);
  useEffect(() => { pc?.demarrage().then(setAuto); }, []);
  const active = synchro.genre !== "coupee";
  return (
    <section><h2>Synchro</h2>
      {active ? <>
        <p>{TEXTES[synchro.genre]}{synchro.dernier > 0 && <small className="depuis">Dernière synchro : {new Date(synchro.dernier).toLocaleString("fr-FR", { dateStyle: "medium", timeStyle: "short" })}</small>}</p>
        <div className="rang actions"><button className="bouton" onClick={() => synchroniser()}>Synchroniser</button><button className="bouton" onClick={async () => { const l = await lireLien(); if (l) setCode(versCode(l)); }}>{pc ? "Relier le téléphone" : "Voir le code de secours"}</button><button className="discret" onClick={() => setACouper(true)}>Couper la synchro</button></div>
      </> : <>
        <p className="note">{pc ? "Pas encore activée. Il faut d'abord installer ton relais gratuit avec la commande « npm run relais »." : "Pas encore activée. Tout marche déjà sur ce téléphone, sans le PC."}</p>
        <Relier />
      </>}
      {pc && <div className="rang actions"><button className="bouton" onClick={() => pc!.partagerApk().then(setApk, (e) => avis(String(e.message).replace(/^.*Error: /, ""), true))}>Installer l'application sur le téléphone</button></div>}
      {auto !== null && <div className="champ demarrage"><span>Ouvrir avec Windows, en arrière-plan</span><Choix label="Démarrage" valeur={auto ? 1 : 0} options={[[1, "Oui"], [0, "Non"]]} sur={(v) => pc!.demarrage(!!v).then(setAuto)} /><small>Nécessaire pour les rappels et une synchro toujours à jour.</small></div>}
      {code && <Fenetre titre="Relier un appareil" fermer={() => setCode(null)}><p>Sur l'autre appareil, choisis « Relier à mon PC » et scanne ce code.</p><Qr texte={code} label="Code d'appairage" /><p className="note">Garde aussi ce code de secours dans un endroit sûr. Sans lui et sans tes appareils, personne ne peut lire les données du relais, toi compris. Ne le montre pas dans une vidéo.</p><p className="code">{code}</p><button className="bouton" onClick={() => navigator.clipboard.writeText(code).then(() => avis("Code copié."))}>Copier le code</button></Fenetre>}
      {apk && <Fenetre titre="Installer sur le téléphone" fermer={() => { setApk(null); pc?.arreterPartage(); }}><p>Téléphone et PC sur le même Wi-Fi, scanne ce code avec l'appareil photo. Ouvre ensuite le fichier téléchargé et autorise l'installation.</p><Qr texte={apk} label="Adresse de téléchargement" /><p className="note">Si Windows le demande, autorise l'accès aux réseaux privés. Le lien s'arrête quand tu fermes cette fenêtre.</p><p className="code">{apk}</p></Fenetre>}
      {aCouper && <Fenetre titre="Couper la synchro ?" fermer={() => setACouper(false)}><p>Tes données restent sur cet appareil. Il ne recevra plus les changements de l'autre.</p><div className="rang actions"><button className="principal" onClick={() => { couper(); setACouper(false); }}>Couper</button><button className="bouton" onClick={() => setACouper(false)}>Annuler</button></div></Fenetre>}
    </section>
  );
}
