// Rend une scène 3D dans une image, puis la passe dans le rendu du thème (trame, dessin animé…).
import * as THREE from "three";
import { calme, type Habillage } from ".";
import type { NomScene, Scene3D } from "./outils3d";

/** « pixel » : taille d'un point du rendu, en pixels de l'écran. « rendu » : le programme qui colorie l'image. */
export interface Style { pixel: () => number; rendu: string; place?: [x: number, y: number, taille: number]; tel?: [y: number, taille: number]; scenes: Record<NomScene, (valeur: number) => Scene3D> }
const STYLES: Partial<Record<Habillage, () => Promise<{ STYLE: Style }>>> = { nuit: () => import("./nuit/style"), bleue: () => import("./bleue/style"), encre: () => import("./encre/style") };
const rgb = (h: number) => new THREE.Vector3((h >> 16) / 255, ((h >> 8) & 255) / 255, (h & 255) / 255);
export class Moteur {
  private r = new THREE.WebGLRenderer({ antialias: false, alpha: false, depth: false, powerPreference: "low-power" });
  private cible = new THREE.WebGLRenderTarget(4, 4, { samples: 4, type: THREE.HalfFloatType });
  private cam = new THREE.PerspectiveCamera(32, 1, 0.1, 60);
  private plat = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  private ecran = new THREE.Scene();
  private u = { scene: { value: this.cible.texture }, fond: { value: null as THREE.Texture | null }, taille: { value: new THREE.Vector2() }, souris: { value: new THREE.Vector2() }, cadre: { value: new THREE.Vector4(0, 0, 1, 1) }, revele: { value: 0 }, balai: { value: -1 }, trait: { value: 0.9 }, large: { value: 0 }, avecFond: { value: 0 }, temps: { value: 0 }, ech: { value: 1 }, plein: { value: 0 }, c1: { value: rgb(0xa488ff) }, c2: { value: rgb(0xdcd1ff) } };
  private arreter: (() => void) | null = null;

  constructor(private style: Style) {
    this.r.setClearColor(0, 0);
    this.ecran.add(new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({ uniforms: this.u, vertexShader: "void main(){ gl_Position = vec4(position.xy, 0., 1.); }", fragmentShader: style.rendu, depthTest: false, depthWrite: false })));
  }

  monter(hote: HTMLElement, nom: NomScene, valeur: number) {
    this.arreter?.();
    const s = this.style.scenes[nom](valeur), scene = new THREE.Scene(), ancre = new THREE.Group(), fixe = calme();
    ancre.add(s.objet);
    const cle = new THREE.DirectionalLight(0xffffff, 2.6), contre = new THREE.DirectionalLight(0xffffff, 1.5);
    cle.position.set(-3, 4, 5); contre.position.set(4, 1, -3);
    scene.add(ancre, cle, contre, new THREE.AmbientLight(0xffffff, 0.12));
    this.u.trait.value = s.fond ? 0.35 : 0.9;
    this.u.avecFond.value = 0; this.u.plein.value = s.plein ? 1 : 0;
    this.cam.position.set(0, 0, 8);
    hote.append(this.r.domElement);
    let W = 1, H = 1, img: THREE.Texture | null = null, vu = true, id = 0, attente = 0, fini = false;
    const but = { x: 0, y: 0 }, pos = { x: 0, y: 0 };
    let debut = performance.now();
    const cadrer = () => {
      const b = hote.getBoundingClientRect(), px = this.style.pixel();
      W = Math.max(8, Math.round(b.width / px)); H = Math.max(8, Math.round(b.height / px));
      this.u.ech.value = 1 / px; this.r.setSize(W, H, false); this.cible.setSize(W, H); this.u.taille.value.set(W, H);
      this.cam.aspect = W / H; this.cam.updateProjectionMatrix();
      const large = W / H > 1.9, dw = Math.tan((16 * Math.PI) / 180) * 8 * (W / H);
      this.u.large.value = large ? 1 : 0;
      if (!s.plein) { const [ty, tk] = this.style.tel ?? [1, 1], [x, y, k] = this.style.place ?? [0.27, 0.05, 1.3]; ancre.position.set(large ? dw * x : dw * 0.12, large ? y : ty, 0); ancre.scale.setScalar(large ? k : tk * Math.min(0.84, dw * 0.46)); s.placer?.(ancre, large, dw); }
      if (img) {
        const i = img.image as HTMLImageElement, k = large ? Math.max((W * 0.8) / i.width, (H * 1.06) / i.height) : Math.max((W * 1.06) / i.width, (H * 1.06) / i.height);
        const w = i.width * k, h = i.height * k, x = large ? W - w + W * 0.03 : (W - w) / 2, haut = (H - h) * (s.cadrage ?? 0.4);
        this.u.cadre.value.set(x, H - haut - h, w, h);
      }
    };
    const dessiner = (n: number) => {
      const t = fixe ? 4 : Math.max(0, n - debut) / 1000;
      pos.x += (but.x - pos.x) * 0.08; pos.y += (but.y - pos.y) * 0.08;
      this.u.souris.value.set(pos.x, pos.y); this.u.temps.value = t;
      this.u.revele.value = fixe ? 1 : 1 - Math.pow(1 - Math.min(1, t / (s.plein ? 0.35 : 1.5)), 3);
      this.u.balai.value = fixe || s.plein ? -1 : ((t / 6.5) % 1) * 1.7 - 0.3;
      if (!s.plein) ancre.rotation.set(pos.y * 0.35, pos.x * 0.6, 0);
      s.bouger?.(t);
      this.r.setRenderTarget(this.cible); this.r.clear(); this.r.render(scene, this.cam);
      this.r.setRenderTarget(null); this.r.render(this.ecran, this.plat);
    };
    const cachee = () => document.documentElement.dataset.cachee !== undefined;
    // Trente images par seconde, même sur un écran à 300 Hz ; dix quand on travaille dans une autre fenêtre.
    // Fenêtre cachée ou bandeau hors de vue : la boucle s'arrête pour de bon, « reprendre » la relance.
    const reprendre = () => { if (!id && !attente && !fini && !fixe && vu && !cachee()) id = requestAnimationFrame(boucle); };
    const boucle = (n: number) => { id = 0; if (!vu || cachee()) return; dessiner(n); attente = window.setTimeout(() => { attente = 0; reprendre(); }, document.hasFocus() ? 26 : 95); };
    const souris = (e: PointerEvent) => { but.x = e.clientX / innerWidth - 0.5; but.y = e.clientY / innerHeight - 0.5; };
    const taille = new ResizeObserver(() => { cadrer(); dessiner(performance.now()); });
    const oeil = new IntersectionObserver((l) => { vu = l[l.length - 1].isIntersecting; reprendre(); });
    cadrer(); taille.observe(hote); oeil.observe(hote);
    if (s.fond) new THREE.TextureLoader().load(s.fond, (x) => { if (fini) return x.dispose(); img = x; this.u.fond.value = x; this.u.avecFond.value = 1; debut = performance.now(); cadrer(); dessiner(debut); });
    if (fixe) { dessiner(0); [500, 2000].forEach((d) => setTimeout(() => fini || dessiner(0), d)); /* le temps que les images arrivent */ } else { addEventListener("pointermove", souris); addEventListener("cap:vue", reprendre); id = requestAnimationFrame(boucle); }
    const fin = () => {
      if (fini) return;
      fini = true; cancelAnimationFrame(id); clearTimeout(attente); removeEventListener("pointermove", souris); removeEventListener("cap:vue", reprendre); taille.disconnect(); oeil.disconnect(); this.r.domElement.remove(); img?.dispose();
      // Tout ce que la page avait mis sur la carte graphique est rendu, images comprises : three.js ne le fait pas seul.
      scene.traverse((o) => {
        const m = o as THREE.Mesh; m.geometry?.dispose(); if (o instanceof THREE.InstancedMesh) o.dispose();
        if (m.material) for (const x of [m.material].flat()) { for (const v of Object.values(x)) if (v instanceof THREE.Texture) v.dispose(); x.dispose(); }
      });
      this.u.fond.value = null; this.r.renderLists.dispose();
      if (this.arreter === fin) this.arreter = null;
    };
    this.arreter = fin;
    return fin;
  }
  jeter() { this.arreter?.(); this.cible.dispose(); this.r.dispose(); this.r.forceContextLoss(); }
}

let principal: { id: Habillage; moteur: Moteur } | null = null;
/** Bandeau des pages : un seul moteur, déplacé de page en page ; il est refait quand le thème change. */
export async function monterBandeau(id: Habillage, n: NomScene, v: number) {
  const { STYLE } = await STYLES[id]!();
  return (h: HTMLElement) => {
    if (principal?.id !== id) { principal?.moteur.jeter(); principal = { id, moteur: new Moteur(STYLE) }; }
    return principal.moteur.monter(h, n, v);
  };
}
/** Application cachée : le moteur rend toute sa mémoire. Il est refait en rouvrant. */
export function rendreMoteur() { principal?.moteur.jeter(); principal = null; }
/** Plein écran des paliers : un moteur à part, jeté à la fermeture. */
export async function monterPalier(id: Habillage) {
  const { STYLE } = await STYLES[id]!();
  return (h: HTMLElement) => { const m = new Moteur(STYLE); m.monter(h, "palier", 0); return () => m.jeter(); };
}
