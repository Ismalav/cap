// Écrit par scripts/gravures.mjs.
import ange from "./ange.webp";
import cavaliers from "./cavaliers.webp";
import chevalier from "./chevalier.webp";
import astre from "./astre.webp";
import epee from "./epee.webp";
import fleur from "./fleur.webp";
import casque from "./casque.webp";
import ballon from "./ballon.webp";
import lumiere from "./lumiere.webp";
import portrait from "./portrait.webp";

export const IMAGES = { ange, cavaliers, chevalier, astre, epee, fleur, casque, ballon, lumiere, portrait };
export type NomImage = keyof typeof IMAGES;
