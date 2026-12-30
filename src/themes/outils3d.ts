// Petits outils communs aux modèles 3D des thèmes.
import * as THREE from "three";

export type NomScene = "accueil" | "semaine" | "objectifs" | "budget" | "voyage" | "sport" | "repas" | "video" | "japonais" | "bilan" | "reglages" | "palier";
export interface Scene3D {
  objet: THREE.Object3D;
  bouger?: (t: number) => void;
  fond?: string; cadrage?: number; plein?: boolean;
  placer?: (ancre: THREE.Group, large: boolean, demiLargeur: number) => void;
}
export const { PI, sin, cos } = Math;
export const mat = (g: number, o: THREE.MeshLambertMaterialParameters = {}) => new THREE.MeshLambertMaterial({ color: new THREE.Color(g, g, g), ...o });
export const plat = (g: number) => new THREE.MeshBasicMaterial({ color: new THREE.Color(g, g, g) });
export const m = (g: THREE.BufferGeometry, k: THREE.Material, x = 0, y = 0, z = 0) => { const o = new THREE.Mesh(g, k); o.position.set(x, y, z); return o; };
export const groupe = (...o: THREE.Object3D[]) => { const g = new THREE.Group(); g.add(...o); return g; };
export const extrude = (s: THREE.Shape, depth: number, biseau = 0.02, courbe = 24) => { const g = new THREE.ExtrudeGeometry(s, { depth, bevelEnabled: biseau > 0, bevelSize: biseau, bevelThickness: biseau, bevelSegments: 2, curveSegments: courbe }); g.translate(0, 0, -depth / 2); return g; };
export const doux = (x: number) => { const k = Math.min(1, Math.max(0, x)); return k * k * (3 - 2 * k); };

export function etoile(r: number, ep: number) {
  const s = new THREE.Shape(), c = 0.12 * r;
  s.moveTo(0, r); s.quadraticCurveTo(c, c, r, 0); s.quadraticCurveTo(c, -c, 0, -r); s.quadraticCurveTo(-c, -c, -r, 0); s.quadraticCurveTo(-c, c, 0, r);
  return extrude(s, ep, 0.02, 10);
}
