// Ce qui se passe quand on coche une tâche ou qu'on change de page : sabre et étoiles, ou trait rouge et éclats de verre.
import { calme, lireHabillage } from ".";
import { son } from "./sons";
const NS = "http://www.w3.org/2000/svg", ETOILE = "M50 0C53 34 66 47 100 50C66 53 53 66 50 100C47 66 34 53 0 50C34 47 47 34 50 0Z";
/** Des coups de pinceau jaillissent autour de l'étoile. */
function rayonner(ligne: HTMLElement) {
  const r = (ligne.querySelector(".coche") ?? ligne).getBoundingClientRect();
  for (let i = 0; i < 13; i++) {
    const s = document.createElement("i"), a = (i / 13) * 360 + Math.random() * 14, l = 20 + Math.random() * 30; s.className = "trait-p"; s.style.cssText = `width:${l}px;height:${4 + Math.random() * 5}px;left:${r.x + r.width / 2 - l / 2}px;top:${r.y + r.height / 2 - 3}px`; document.body.append(s);
    s.animate([{ transform: `rotate(${a}deg) translateX(30px) scaleX(0)` }, { transform: `rotate(${a}deg) translateX(66px)`, offset: 0.35 }, { transform: `rotate(${a}deg) translateX(92px) scaleX(0)` }], { duration: 420 + Math.random() * 160, easing: "cubic-bezier(.16,1,.3,1)" }).onfinish = () => s.remove();
  }
}
export function trancher(ligne: HTMLElement) {
  if (calme()) return;
  const { id } = lireHabillage(), bleue = id === "bleue";
  if (id === "encre") return rayonner(ligne);
  const lame = document.createElement("i"); lame.className = "lame"; ligne.append(lame); setTimeout(() => lame.remove(), 600);
  const r = (ligne.querySelector(".coche") ?? ligne).getBoundingClientRect();
  for (let i = 0; i < 14; i++) {
    const s = document.createElementNS(NS, "svg"), p = document.createElementNS(NS, "path"), z = 8 + Math.random() * 20, a = Math.random() * 6.28, d = 50 + Math.random() * 130;
    s.setAttribute("viewBox", "0 0 100 100"); s.setAttribute("class", "eclat"); p.setAttribute("d", bleue ? `M${Math.random() * 40} 0L100 ${30 + Math.random() * 50}L${Math.random() * 30} 100Z` : ETOILE); if (bleue) s.style.fill = ["#fff", "#56cdf7", "#1f5cff"][i % 3]; s.append(p);
    s.style.cssText += `;width:${z}px;left:${r.x + r.width / 2 - z / 2}px;top:${r.y + r.height / 2 - z / 2}px`; document.body.append(s);
    s.animate([{ transform: "scale(1)" }, { transform: `translate(${Math.cos(a) * d}px,${Math.sin(a) * d}px) rotate(180deg) scale(0)` }], { duration: 600 + Math.random() * 500, easing: "cubic-bezier(.16,1,.3,1)" }).onfinish = () => s.remove();
  }
}
/** Encre noire : un trait d'encre passe sur la page déjà changée et la dévoile, comme une impression. Muet et court. */
function imprimer(changer: () => void) {
  changer();
  const page = document.querySelector("main")?.getBoundingClientRect();
  if (calme() || !page) return;
  document.querySelector(".encrage")?.remove();
  const encrage = document.createElement("div"), feuille = document.createElement("i");
  encrage.className = "encrage";
  encrage.style.cssText = `left:${page.left}px;top:${page.top}px;width:${page.width}px;height:${page.height}px`;
  encrage.append(feuille); document.body.append(encrage);
  feuille.animate([{ transform: "translateX(0)" }, { transform: "translateX(100%)" }], { duration: 340, easing: "cubic-bezier(.45,0,.25,1)", fill: "forwards" }).onfinish = () => encrage.remove();
}
/** La page est tranchée en deux, ou balayée par des bandes ; « changer » est appelé quand l'écran est couvert. */
export function couper(changer: () => void) {
  const { id } = lireHabillage();
  if (id === "encre") return imprimer(changer);
  son("coupe");
  if (calme()) return changer();
  document.querySelector(".coupe")?.remove();
  const volet = document.createElement("div"); volet.className = "coupe coupe-" + id;
  for (let i = 0; i < (id === "bleue" ? 4 : 2); i++) volet.append(document.createElement("i"));
  document.body.append(volet);
  setTimeout(changer, 270); setTimeout(() => volet.remove(), 680);
}
