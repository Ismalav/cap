const { contextBridge, ipcRenderer } = require("electron");
const appel = (canal) => (...a) => ipcRenderer.invoke("cap:" + canal, ...a);
const ecoute = (canal) => (f) => ipcRenderer.on("cap:" + canal, (_e, ...a) => f(...a));
contextBridge.exposeInMainWorld("capPC", {
  charger: appel("charger"), ajouter: appel("ajouter"),
  aEnvoyer: appel("a-envoyer"), marquerEnvoyes: appel("marquer-envoyes"), toutRenvoyer: appel("tout-renvoyer"), recevoir: appel("recevoir"),
  lireInfo: appel("lire-info"), ecrireInfo: appel("ecrire-info"),
  sauvegardes: appel("sauvegardes"), sauver: appel("sauver"), lireSauvegarde: appel("lire-sauvegarde"), choisirFichier: appel("choisir-fichier"),
  avantRestauration: appel("avant-restauration"), exporter: appel("exporter"), ouvrirDossier: appel("ouvrir-dossier"),
  nouveauLien: appel("nouveau-lien"), partagerApk: appel("partager-apk"), arreterPartage: appel("arreter-partage"),
  etatIa: appel("etat-ia"), poserCle: appel("poser-cle"), taux: appel("taux"), chercherPrix: appel("chercher-prix"),
  demarrage: appel("demarrage"),
  verifierMaj: appel("verifier-maj"), installerMaj: appel("installer-maj"), surMaj: ecoute("maj"),
  rappels: (l, theme) => ipcRenderer.send("cap:rappels", l, theme),
  barre: (fond, boutons, theme) => ipcRenderer.send("cap:barre", fond, boutons, theme),
  dormir: (page) => ipcRenderer.send("cap:dormir", page),
  surPage: ecoute("page"), surVisible: ecoute("visible"),
  etatLien: (e) => ipcRenderer.send("cap:etat-lien", e),
  surCocher: ecoute("cocher"),
});
