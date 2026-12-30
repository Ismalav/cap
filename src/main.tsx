import { createRoot } from "react-dom/client";
import "@fontsource-variable/bricolage-grotesque";
import "./styles.css";
import "./themes/nuit/nuit.css";
import "./themes/bleue/bleue.css";
import "./themes/encre/encre.css";
import App from "./App";
import { appliquerTaille, appliquerTheme } from "./ui/theme";
import { demarrerStore } from "./store/store";

if (window.capPC) {
  document.documentElement.dataset.pc = "";
  if (location.search === "?cachee") document.documentElement.dataset.cachee = ""; // lancé avec Windows
  const barre = document.createElement("div");
  barre.className = "barre";
  document.body.prepend(barre);
  window.capPC.surVisible((oui) => { if (oui) delete document.documentElement.dataset.cachee; else document.documentElement.dataset.cachee = ""; dispatchEvent(new Event("cap:vue")); });
}
appliquerTheme();
appliquerTaille();
const racine = createRoot(document.getElementById("root")!);
demarrerStore().then(
  () => racine.render(<App />),
  (e) => racine.render(<div className="secours"><h1>Impossible de lire tes données</h1><p>Rien n'a été effacé. Relance l'application ; si ça continue, garde ce message : {String(e?.message ?? e)}</p></div>)
);
