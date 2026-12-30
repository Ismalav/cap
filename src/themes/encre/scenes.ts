// Les cases de la planche. Une case montre une gravure recadrée ; elle glisse lentement, puis coupe net vers un autre cadrage.
// Par-dessus, une étoile au pinceau en vraie 3D.
import * as THREE from "three";
import { cos, doux, extrude, groupe, m, type NomScene, PI, type Scene3D, sin } from "../outils3d";
import { IMAGES, type NomImage } from "./images";

/** Un cadrage : image, centre (0 à 1, y vers le bas) et hauteur visible (1 = toute l'image). */
type Plan = [NomImage, number, number, number];
const chargees = new Map<NomImage, THREE.Texture>();
function texture(n: NomImage) {
  let t = chargees.get(n);
  if (!t) { t = new THREE.TextureLoader().load(IMAGES[n]); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; chargees.set(n, t); }
  return t;
}
interface Case { x: number; y: number; w: number; h: number; plans: Plan[]; duree: number; depart: number }
function poserCase(c: Case) {
  const u = { t: { value: texture(c.plans[0][0]) }, cadre: { value: new THREE.Vector4(0, 0, 1, 1) }, neg: { value: 0 } };
  const k = new THREE.ShaderMaterial({ uniforms: u, vertexShader: "varying vec2 v; void main(){ v = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }", fragmentShader: "uniform sampler2D t; uniform vec4 cadre; uniform float neg; varying vec2 v; void main(){ vec3 c = texture2D(t, clamp(cadre.xy + v * cadre.zw, 0., 1.)).rgb; gl_FragColor = vec4(mix(c, 1. - c, neg), 1.); }" });
  const o = m(new THREE.PlaneGeometry(1, 1), k); o.scale.set(c.w, c.h, 1);
  return { o, bouger(t: number) {
    const n = Math.floor(t / c.duree + c.depart), f = (t / c.duree + c.depart) % 1, [nom, cx, cy, ht] = c.plans[n % c.plans.length], tex = texture(nom), i = tex.image as HTMLImageElement | undefined;
    u.t.value = tex; const ratio = i?.width ? i.width / i.height : 1, zoom = 1.08 - f * 0.14;
    // le cadre garde les proportions de la case et ne sort jamais de l'image
    let vh = Math.min(1, ht * zoom), vw = (vh * c.w) / c.h / ratio; if (vw > 1) { vh /= vw; vw = 1; }
    const x = Math.min(1 - vw, Math.max(0, cx - vw / 2 + (f - 0.5) * 0.04 * (n % 2 ? 1 : -1))), y = Math.min(1 - vh, Math.max(0, 1 - cy - vh / 2));
    u.cadre.value.set(x, y, vw, vh); u.neg.value = f < 0.028 && t > 1 ? 1 : 0;
    const a = doux((t - 0.12 - c.depart * 0.5) / 0.45), sens = c.depart * 10 % 2 < 1 ? 1 : -1; o.position.set(c.x, c.y + (1 - a) * sens * 6, 0);
  } };
}
/** L'étoile au pinceau : quatre branches de papier découpé, cernées d'un trait irrégulier. */
export function pinceau(epais = 0.06) {
  const g = new THREE.Group(), encre = new THREE.MeshBasicMaterial({ color: 0x000000 });
  const trait = (pts: [number, number][]) => { const c = new THREE.CatmullRomCurve3(pts.map(([x, y], i) => new THREE.Vector3(x, y, sin(i * 2.1) * 0.03))), geo = new THREE.TubeGeometry(c, 40, epais, 8), p = geo.attributes.position; for (let i = 0; i <= 40; i++) { const q = c.getPointAt(i / 40), k = (0.55 + 0.45 * sin((i / 40) * PI)) * (1 + 0.22 * sin(i * 0.55) + 0.1 * sin(i * 1.1 + 1)); for (let j = 0; j <= 8; j++) { const n = i * 9 + j; p.setXYZ(n, q.x + (p.getX(n) - q.x) * k, q.y + (p.getY(n) - q.y) * k, q.z + (p.getZ(n) - q.z) * k); } } g.add(m(geo, encre)); };
  const L = [1.25, 0.95, 1.25, 0.95]; for (let k = 0; k < 4; k++) { const a = (k * PI) / 2, b = a + PI / 2, P = (r: number, w: number): [number, number] => [sin(w) * r, cos(w) * r]; trait([P(L[k], a), P(0.55, a + 0.2), P(0.33, a + PI / 4), P(0.55, b - 0.2), P(L[(k + 1) % 4], b)]); }
  const s = new THREE.Shape(); for (let k = 0; k <= 4; k++) { const a = (k * PI) / 2, r = L[k % 4] * 1.04; if (!k) s.moveTo(0, r); else { const c = a - PI / 4; s.quadraticCurveTo(sin(c) * 0.2, cos(c) * 0.2, sin(a) * r, cos(a) * r); } }
  g.add(m(extrude(s, 0.05, 0), new THREE.MeshBasicMaterial({ color: 0xffffff })));
  return g;
}
const P = {
  ange: ["ange", 0.42, 0.22, 0.46], ange2: ["ange", 0.75, 0.42, 0.3], ange3: ["ange", 0.45, 0.45, 0.9], cavaliers: ["cavaliers", 0.6, 0.42, 0.42], cavaliers2: ["cavaliers", 0.66, 0.13, 0.26], mort: ["cavaliers", 0.3, 0.78, 0.4], chevalier: ["chevalier", 0.55, 0.22, 0.36], chevalier2: ["chevalier", 0.25, 0.5, 0.42],
  astre: ["astre", 0.4, 0.42, 0.75], astre2: ["astre", 0.26, 0.45, 0.4], epee: ["epee", 0.5, 0.42, 0.42], epee2: ["epee", 0.5, 0.5, 0.95], fleur: ["fleur", 0.52, 0.42, 0.4], fleur2: ["fleur", 0.5, 0.5, 0.95], casque: ["casque", 0.55, 0.38, 0.6], regard: ["casque", 0.55, 0.32, 0.26],
  ballon: ["ballon", 0.5, 0.35, 0.68], oeil: ["ballon", 0.48, 0.28, 0.26], lumiere: ["lumiere", 0.35, 0.4, 0.95], lumiere2: ["lumiere", 0.25, 0.25, 0.5], portrait: ["portrait", 0.5, 0.45, 0.85], yeux: ["portrait", 0.47, 0.5, 0.32],
} satisfies Record<string, Plan>;
/** Grande case à gauche, trois petites à droite ; sur téléphone, la grande au-dessus. Les cases suivent la taille du bandeau. */
function planche(grande: Plan[], petites: [Plan[], Plan[], Plan[]]): Scene3D {
  const g = new THREE.Group(), etoile = pinceau(), porte = groupe(etoile); let l: ReturnType<typeof poserCase>[] = [], taille = 1;
  return { objet: groupe(g, porte),
    placer(a, large, dw) {
      a.position.set(0, 0, 0); a.scale.setScalar(1); for (const c of l) { c.o.geometry.dispose(); (c.o.material as THREE.Material).dispose(); g.remove(c.o); }
      const H = 2 * Math.tan((16 * PI) / 180) * 8, W = 2 * dw, e = large ? H * 0.045 : W * 0.022, cases: Case[] = [];
      if (large) { const w0 = W * 0.46, w = (W - w0 - 3 * e) / 3; cases.push({ x: -W / 2 + w0 / 2, y: 0, w: w0, h: H, plans: grande, duree: 6.2, depart: 0 }); petites.forEach((plans, i) => cases.push({ x: -W / 2 + w0 + e + w / 2 + i * (w + e), y: 0, w, h: H, plans, duree: 4.3 + i * 0.9, depart: 0.13 + i * 0.1 })); taille = H * 0.34; porte.position.set(-W / 2 + w0 + e / 2, H * 0.06, 0.4); }
      else { const h0 = H * 0.6, h = H - h0 - e, w = (W - 2 * e) / 3; cases.push({ x: 0, y: H / 2 - h0 / 2, w: W, h: h0, plans: grande, duree: 6.2, depart: 0 }); petites.forEach((plans, i) => cases.push({ x: -W / 2 + w / 2 + i * (w + e), y: -H / 2 + h / 2, w, h, plans, duree: 4.3 + i * 0.9, depart: 0.13 + i * 0.1 })); taille = W * 0.17; porte.position.set(W / 2 - w - e / 2, H / 2 - h0 - e / 2, 0.4); }
      l = cases.map(poserCase); g.add(...l.map((c) => c.o));
    },
    bouger(t) { l.forEach((c) => c.bouger(t)); const k = doux((t - 0.75) / 0.35); porte.scale.setScalar(Math.max(0.001, taille * k * (1 + (1 - k) * 2))); etoile.rotation.set(sin(t * 0.5) * 0.3, sin(t * 0.8) * 0.75, sin(t * 0.3) * 0.2); } };
}
/** Plein écran : une page entière de cases claque autour du chiffre. */
function palier(): Scene3D {
  const plans: Plan[] = [P.ange, P.oeil, P.astre, P.portrait, P.cavaliers, P.epee, P.fleur, P.regard, P.lumiere], g = new THREE.Group(), e = pinceau(0.045); let l: ReturnType<typeof poserCase>[] = [], fait = 0;
  return { objet: groupe(g, e), plein: true,
    bouger(t) {
      const dw = Math.tan((16 * PI) / 180) * 8 * (innerWidth / innerHeight);
      if (dw !== fait) { fait = dw; for (const c of l) g.remove(c.o); const H = 4.59, W = 2 * dw, n = dw > 2.3 ? 3 : 2, r = dw > 2.3 ? 3 : 4, w = (W - 0.08 * (n - 1)) / n, h = (H - 0.08 * (r - 1)) / r; l = Array.from({ length: n * r }, (_, i) => poserCase({ x: -W / 2 + w / 2 + (i % n) * (w + 0.08), y: H / 2 - h / 2 - Math.floor(i / n) * (h + 0.08), w, h, plans: [plans[i % 9], plans[(i * 4 + 2) % 9]], duree: 3.1 + ((i * 7) % 5) * 0.6, depart: (i * 0.37) % 0.7 })); g.add(...l.map((c) => c.o)); }
      l.forEach((c) => c.bouger(t)); e.visible = false; e.rotation.y = cos(t);
    } };
}
export const SCENES: Record<NomScene, (valeur: number) => Scene3D> = {
  accueil: () => planche([P.ange, P.cavaliers, P.lumiere], [[P.oeil, P.astre2], [P.portrait, P.yeux], [P.epee, P.fleur]]),
  semaine: () => planche([P.astre, P.lumiere2], [[P.regard, P.casque], [P.cavaliers2, P.ange2], [P.ballon, P.oeil]]),
  objectifs: () => planche([P.cavaliers, P.mort], [[P.yeux, P.portrait], [P.astre2, P.astre], [P.chevalier, P.regard]]),
  budget: () => planche([P.fleur, P.fleur2], [[P.chevalier2, P.mort], [P.oeil, P.ballon], [P.epee2, P.epee]]),
  voyage: () => planche([P.lumiere, P.astre], [[P.ballon, P.oeil], [P.portrait, P.casque], [P.ange3, P.ange2]]),
  sport: () => planche([P.chevalier, P.ange], [[P.mort, P.cavaliers], [P.regard, P.yeux], [P.astre2, P.epee]]),
  repas: () => planche([P.fleur2, P.lumiere], [[P.ballon, P.portrait], [P.fleur, P.ange2], [P.oeil, P.chevalier2]]),
  video: () => planche([P.oeil, P.ballon], [[P.yeux, P.portrait], [P.fleur, P.lumiere2], [P.cavaliers2, P.chevalier]]),
  japonais: () => planche([P.yeux, P.portrait], [[P.epee, P.epee2], [P.astre2, P.ange], [P.casque, P.regard]]),
  bilan: () => planche([P.epee, P.regard], [[P.cavaliers, P.ange3], [P.ballon, P.astre2], [P.portrait, P.fleur]]),
  reglages: () => planche([P.casque, P.regard], [[P.chevalier2, P.chevalier], [P.fleur2, P.oeil], [P.lumiere2, P.ange2]]),
  palier,
};
