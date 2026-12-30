// Le bol de nouilles de la page Repas, commun aux thèmes 3D. « accent » colore le liseré et le poisson.
import * as THREE from "three";
import { cos, groupe, m, mat, PI, plat, type Scene3D, sin } from "./outils3d";

const HAUTEUR_BOUILLON = 0.2;

function creerBol(accent: THREE.Material) {
  const profil = [[0.36, -0.88], [0.42, -0.72], [0.8, -0.42], [1.05, 0], [1.13, 0.34], [1.06, 0.34], [0.98, 0.05]].map(([rayon, hauteur]) => new THREE.Vector2(rayon, hauteur));
  const lisere = m(new THREE.TorusGeometry(1.085, 0.05, 10, 60).rotateX(PI / 2), accent, 0, 0.32);
  const bouillon = m(new THREE.CircleGeometry(1, 48).rotateX(-PI / 2), mat(0.22), 0, HAUTEUR_BOUILLON);
  return groupe(m(new THREE.LatheGeometry(profil, 60), mat(0.62, { side: THREE.DoubleSide })), lisere, bouillon);
}
function creerNouilles() {
  const pate = mat(0.95);
  return groupe(...Array.from({ length: 9 }, (_, index) => {
    const angle = index * 2.4, boucle = m(new THREE.TorusGeometry(0.26 + (index % 3) * 0.09, 0.035, 8, 36).rotateX(PI / 2), pate, cos(angle) * 0.36 - 0.12, HAUTEUR_BOUILLON + 0.03 + index * 0.008, sin(angle) * 0.36);
    boucle.rotation.z = sin(angle) * 0.12;
    return boucle;
  }));
}
function creerOeuf() {
  const oeuf = groupe(m(new THREE.SphereGeometry(0.27, 28, 20), plat(1)), m(new THREE.SphereGeometry(0.14, 20, 14), mat(0.45), 0, 0.17));
  oeuf.scale.y = 0.62; oeuf.position.set(0.5, HAUTEUR_BOUILLON + 0.08, 0.38);
  return oeuf;
}
function creerNarutomaki(accent: THREE.Material) {
  const spirale = new THREE.CatmullRomCurve3(Array.from({ length: 24 }, (_, index) => new THREE.Vector3(cos(index * 0.5) * index * 0.0075, 0.045, sin(index * 0.5) * index * 0.0075)));
  const tranche = groupe(m(new THREE.CylinderGeometry(0.24, 0.24, 0.07, 28), plat(1)), m(new THREE.TubeGeometry(spirale, 60, 0.02, 6), accent));
  tranche.position.set(-0.45, HAUTEUR_BOUILLON + 0.14, 0.5); tranche.rotation.x = 0.35;
  return tranche;
}
function creerBaguettes() {
  return groupe(...[-0.1, 0.1].map((ecart) => {
    const baguette = m(new THREE.CylinderGeometry(0.045, 0.026, 2.3, 12), mat(0.85), ecart + 0.5, 1, -0.35);
    baguette.rotation.set(-0.35, 0, -0.55 + ecart * 0.5);
    return baguette;
  }));
}
function creerVapeur() {
  return Array.from({ length: 5 }, (_, index) => {
    const volute = m(new THREE.SphereGeometry(0.075, 12, 10), plat(0.8));
    volute.userData = { decalage: index / 5, largeur: -0.5 + index * 0.2 };
    return volute;
  });
}

export function bolDeNouilles(accent: THREE.Material): Scene3D {
  const baguettes = creerBaguettes(), vapeur = creerVapeur();
  const bol = groupe(creerBol(accent), creerNouilles(), creerOeuf(), creerNarutomaki(accent), baguettes, ...vapeur);
  return {
    objet: groupe(bol),
    bouger(temps) {
      bol.position.y = -0.3 + sin(temps * 1.1) * 0.04;
      bol.rotation.set(0.5, sin(temps * 0.4) * 0.5, 0);
      baguettes.position.y = Math.abs(sin(temps * 1.6)) * 0.12;
      for (const volute of vapeur) {
        const { decalage, largeur } = volute.userData, montee = (temps * 0.28 + decalage) % 1;
        volute.position.set(largeur + sin(temps * 1.5 + decalage * 9) * 0.09, 0.45 + montee * 1.15, -0.2);
        volute.scale.set(1, 2.1, 1).multiplyScalar(sin(montee * PI));
      }
    },
  };
}
