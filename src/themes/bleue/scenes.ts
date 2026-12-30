// Les modèles 3D d'« Heure bleue », construits à la main. Le rendu les passe en aplats : seuls comptent le gris (clair ou foncé) et le rouge.
import * as THREE from "three";
import { cos, doux, etoile, extrude, groupe, m, mat, type NomScene, PI, plat, type Scene3D, sin } from "../outils3d";
import { bolDeNouilles } from "../bol";

const rouge = () => new THREE.MeshBasicMaterial({ color: 0xff1f3d });
const boite = (x: number, y: number, z: number) => new THREE.BoxGeometry(x, y, z);
const cyl = (r: number, h: number, n = 40, r2 = r) => new THREE.CylinderGeometry(r2, r, h, n);
const forme = (...p: [number, number][]) => new THREE.Shape(p.map(([x, y]) => new THREE.Vector2(x, y)));
/** Un trait allant du centre vers midi, pour les aiguilles. */
const aiguille = (l: number, e: number, k: THREE.Material, z: number) => { const g = extrude(forme([-e, -0.16], [e, -0.16], [e * 0.45, l], [-e * 0.45, l]), 0.03, 0); g.translate(0, 0, z); return m(g, k); };

function lune(r = 1, sombre = false) {
  const c = document.createElement("canvas"); c.width = 1024; c.height = 512; const x = c.getContext("2d")!;
  x.fillStyle = "#fff"; x.fillRect(0, 0, 1024, 512);
  for (let i = 0; i < 46; i++) { const a = (i * 197.3) % 1024, b = 70 + ((i * 91.7) % 370), t = 8 + ((i * 37) % 34); x.fillStyle = i % 3 ? "#c3c3c3" : "#9d9d9d"; x.beginPath(); x.ellipse(a, b, t * 1.15, t, 0, 0, 7); x.fill(); x.fillStyle = "#fff"; x.beginPath(); x.ellipse(a + t * 0.3, b + t * 0.25, t * 0.8, t * 0.72, 0, 0, 7); x.fill(); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  const k = new THREE.MeshLambertMaterial(sombre ? { map: t, color: new THREE.Color(0.5, 0.5, 0.5) } : { map: t, emissive: 0xffffff, emissiveMap: t, emissiveIntensity: 0.3 }); k.addEventListener("dispose", () => t.dispose());
  return m(new THREE.SphereGeometry(r, 48, 32), k);
}

/** La lune est une horloge à l'heure de l'appareil. */
function horloge(): Scene3D {
  const g = new THREE.Group(), l = lune(), h = aiguille(0.52, 0.06, plat(0.004), 1.06), mn = aiguille(0.86, 0.042, plat(0.004), 1.1), s = aiguille(1.12, 0.016, rouge(), 1.14);
  for (let i = 0; i < 60; i++) { const gros = i % 5 === 0, b = m(boite(gros ? 0.045 : 0.018, gros ? 0.17 : 0.08, 0.04), plat(1)), a = (i * PI) / 30; b.position.set(sin(a) * 1.3, cos(a) * 1.3, 0); b.rotation.z = -a; g.add(b); }
  g.add(l, h, mn, s, m(cyl(0.07, 0.05).rotateX(PI / 2), rouge(), 0, 0, 1.16));
  return { objet: groupe(g),
    placer(a, large, dw) { a.position.set(large ? dw * 0.44 : dw * 0.3, large ? 0.12 : 1.2, 0); a.scale.setScalar(large ? 1.36 : Math.min(0.72, dw * 0.45)); },
    bouger(t) {
      const d = new Date(), sec = d.getSeconds(), f = d.getMilliseconds() / 1000, bond = sec - 1 + Math.min(1, f * 7) + sin(Math.min(1, f * 4) * PI) * 0.12;
      s.rotation.z = (-bond * PI) / 30; mn.rotation.z = (-(d.getMinutes() + sec / 60) * PI) / 30; h.rotation.z = (-((d.getHours() % 12) + d.getMinutes() / 60) * PI) / 6;
      l.rotation.y = t * 0.08;
    } };
}

/** Sept cartes, une par jour, avec les phases de la lune. Celle du jour est sortie du jeu. */
function cartes(): Scene3D {
  const auj = (new Date().getDay() + 6) % 7, a = 0.34, b = 0.54, r = 0.07, s = new THREE.Shape();
  s.moveTo(-a + r, -b); s.lineTo(a - r, -b); s.quadraticCurveTo(a, -b, a, -b + r); s.lineTo(a, b - r); s.quadraticCurveTo(a, b, a - r, b); s.lineTo(-a + r, b); s.quadraticCurveTo(-a, b, -a, b - r); s.lineTo(-a, -b + r); s.quadraticCurveTo(-a, -b, -a + r, -b);
  const carton = extrude(s, 0.03, 0.008, 6);
  const phase = (p: number) => { const q = new THREE.Shape(), c = cos(p * 2 * PI), v = p < 0.5 ? 1 : -1; for (let i = 0; i <= 20; i++) { const w = (i / 20) * PI, x = v * sin(w) * 0.2, y = cos(w) * 0.2; i ? q.lineTo(x, y) : q.moveTo(x, y); } for (let i = 20; i >= 0; i--) { const w = (i / 20) * PI; q.lineTo(v * sin(w) * 0.2 * c, cos(w) * 0.2); } return new THREE.ShapeGeometry(q); };
  const jeu = Array.from({ length: 7 }, (_, i) => {
    const ici = i === auj, g = groupe(m(carton, mat(ici ? 1 : 0.34)), m(new THREE.CircleGeometry(0.235, 36), ici ? rouge() : plat(0.004), 0, 0.05, 0.032), m(phase((i + 0.6) / 7.4), plat(1), 0, 0.05, 0.04));
    for (let k = 0; k <= i; k++) g.add(m(boite(0.035, 0.035, 0.01), plat(ici ? 0.004 : 1), (k - i / 2) * 0.075, -0.36, 0.034));
    return g;
  });
  return { objet: groupe(...jeu), bouger(t) { jeu.forEach((g, i) => {
    const ouvert = doux((t - 0.4) / 0.9), an = (i - 3) * 0.235 * ouvert, R = 1.95 + (i === auj ? 0.32 * doux((t - 1.2) / 0.5) : 0) + sin(t * 1.4 - i * 0.6) * 0.03;
    g.position.set(sin(an) * R, cos(an) * R - 2.05, i * 0.05 + (i === auj ? 0.25 : 0)); g.rotation.set(0, sin(t * 0.8) * 0.16, -an);
  }); } };
}

/** Un escalier en colimaçon : une bille monte marche après marche vers l'étoile. */
function escalier(atteint: number): Scene3D {
  const g = new THREE.Group(), N = 24, pos = (i: number) => new THREE.Vector3(cos(i * 0.46) * 0.6, -1.4 + i * 0.1, sin(i * 0.46) * 0.6);
  g.add(m(cyl(0.09, 2.75, 20), mat(0.3), 0, -0.05), m(cyl(0.95, 0.09, 44), mat(0.5), 0, -1.48));
  for (let i = 0; i < N; i++) { const b = m(boite(0.8, 0.055, 0.25), mat(i % 2 ? 1 : 0.42)); b.position.copy(pos(i)); b.rotation.y = -i * 0.46; g.add(b); }
  const bille = m(new THREE.SphereGeometry(0.1, 20, 14), rouge()), but = m(etoile(atteint ? 0.5 : 0.36, 0.1), atteint ? plat(1) : mat(0.8), 0, 1.55); g.add(bille, but);
  return { objet: groupe(g), placer(a, large, dw) { a.position.set(large ? dw * 0.24 : dw * 0.2, large ? 0.02 : 1.14, 0); a.scale.setScalar(large ? 1.12 : Math.min(0.62, dw * 0.4)); },
    bouger(t) { const k = atteint ? N - 1 : (t * 1.7) % (N + 1.5), i = Math.min(N - 1, Math.floor(k)), f = Math.min(1, (k - i) * 1.5), p = pos(i).lerp(pos(Math.min(N - 1, i + 1)), f); bille.position.set(p.x, p.y + 0.14 + (atteint ? Math.abs(sin(t * 4)) * 0.16 : sin(f * PI) * 0.17), p.z); g.rotation.y = -t * 0.35; but.rotation.y = t * 1.6; } };
}

function pieces(part: number): Scene3D {
  const euro = new THREE.TorusGeometry(0.44, 0.075, 10, 40, 4.5); euro.rotateZ(0.9);
  const piece = () => {
    const o = groupe(m(cyl(1, 0.14, 56).rotateX(PI / 2), mat(0.55)));
    for (const z of [-0.08, 0.08]) { const f = groupe(m(new THREE.TorusGeometry(0.9, 0.055, 8, 56), plat(1)), m(euro, plat(1)), m(boite(0.52, 0.075, 0.06), plat(1), -0.3, 0.09), m(boite(0.46, 0.075, 0.06), plat(1), -0.33, -0.09)); f.position.z = z; if (z < 0) f.rotation.y = PI; o.add(f); }
    return o;
  };
  const n = Math.round(2 + Math.min(1, Math.max(0, part)) * 9), pile = new THREE.Group(), grande = piece();
  const l = Array.from({ length: n }, (_, i) => { const p = m(cyl(0.6, 0.12, 44), i === n - 1 ? rouge() : mat(i % 2 ? 1 : 0.35), sin(i * 4.7) * 0.07, 0, cos(i * 3.1) * 0.05); pile.add(p); return p; });
  pile.position.set(1, 0, -0.2); pile.rotation.x = 0.3;
  return { objet: groupe(pile, grande), bouger(t) {
    grande.rotation.set(0.1, t * 0.95, 0.14); grande.position.set(-0.55, 0.1 + sin(t * 1.3) * 0.07, 0);
    l.forEach((p, i) => { const k = Math.min(1, Math.max(0, t - 0.6 - i * 0.1) / 0.4); p.position.y = -1.2 + i * 0.135 + (1 - k * k) * 3.4; });
  } };
}

function avion(): Scene3D {
  const g = new THREE.Group(), blanc = mat(1), bleu = mat(0.33), fuselage = m(new THREE.CapsuleGeometry(0.2, 1.9, 12, 28).rotateZ(PI / 2), blanc);
  g.add(fuselage, m(new THREE.ConeGeometry(0.2, 0.75, 28).rotateZ(PI / 2), blanc, -1.35, 0.05));
  const aile = extrude(forme([0.42, 0], [-0.1, 0], [-0.72, 1.5], [-0.42, 1.5]), 0.04, 0.012), petite = extrude(forme([0.18, 0], [-0.16, 0], [-0.42, 0.55], [-0.24, 0.55]), 0.03, 0.008);
  for (const c of [1, -1]) {
    const a = m(aile, blanc, 0.1, -0.06, c * 0.12), b = m(petite, blanc, -1.25, 0.08, c * 0.08); a.rotation.x = b.rotation.x = c * 1.5; if (c < 0) a.rotation.x = b.rotation.x = -1.5; g.add(a, b);
    g.add(m(cyl(0.11, 0.42, 22, 0.13).rotateZ(PI / 2), bleu, 0.05, -0.2, c * 0.62));
  }
  g.add(m(extrude(forme([0.2, 0], [-0.32, 0], [-0.62, 0.62], [-0.36, 0.62]), 0.04, 0.01), rouge(), -1.2, 0.12));
  for (let i = 0; i < 9; i++) for (const c of [1, -1]) g.add(m(boite(0.07, 0.075, 0.02), plat(0.004), 0.75 - i * 0.19, 0.06, c * 0.195));
  const soleil = m(new THREE.CircleGeometry(0.98, 60), rouge(), 0.35, 0.18, -2);
  const nuages = Array.from({ length: 7 }, (_, i) => m(new THREE.CapsuleGeometry(0.07 + (i % 3) * 0.03, 0.7 + (i % 2) * 0.7, 6, 16).rotateZ(PI / 2), plat(i % 2 ? 1 : 0.4), 0, -1.15 + ((i * 0.63) % 1.9), i % 2 ? 0.9 : -1.4));
  return { objet: groupe(soleil, g, ...nuages), bouger(t) {
    g.position.set((1 - doux(t / 1.6)) * -4, sin(t * 1.1) * 0.09, 0); g.rotation.set(0.42 + sin(t * 0.7) * 0.16, -0.42 + sin(t * 0.4) * 0.12, 0.24 + sin(t * 1.1 + 1) * 0.04);
    nuages.forEach((n, i) => { n.position.x = 3 - ((i * 0.9 + t * (0.55 + (i % 3) * 0.25)) % 6); });
  } };
}

function kettlebell(): Scene3D {
  const boule = new THREE.SphereGeometry(0.8, 48, 36), p = boule.attributes.position; for (let i = 0; i < p.count; i++) p.setY(i, Math.max(p.getY(i), -0.66)); boule.computeVertexNormals();
  const anse = new THREE.CatmullRomCurve3([[-0.42, 0.4], [-0.52, 0.85], [-0.36, 1.2], [0, 1.28], [0.36, 1.2], [0.52, 0.85], [0.42, 0.4]].map(([x, y]) => new THREE.Vector3(x, y, 0)));
  const k = groupe(m(boule, mat(0.42)), m(new THREE.TubeGeometry(anse, 50, 0.115, 16), mat(1)), m(new THREE.TorusGeometry(0.795, 0.05, 10, 60).rotateX(PI / 2), rouge()), m(etoile(0.34, 0.05), plat(1), 0, 0.32, 0.74));
  k.position.y = -1.35; const pivot = groupe(k); pivot.position.y = 1.15;
  const sol = m(cyl(1, 0.02, 50), plat(0.004), 0, -1.3);
  return { objet: groupe(pivot, sol), bouger(t) { const a = sin(t * 2.1) * 0.55; pivot.rotation.z = a; k.rotation.y = t * 0.6; sol.position.x = sin(a) * 1.35; sol.scale.set(0.72 - Math.abs(a) * 0.35, 1, 0.3); } };
}

function clap(): Scene3D {
  const rayures = () => { const g = groupe(m(boite(2, 0.28, 0.12), plat(1))); for (let i = 0; i < 5; i++) g.add(m(extrude(forme([-0.1, -0.142], [0.1, -0.142], [0.24, 0.142], [0.04, 0.142]), 0.13, 0), plat(0.004), -0.86 + i * 0.4)); return g; };
  const bas = rayures(), haut = rayures(), bras = groupe(haut), g = groupe(m(boite(2, 1.15, 0.1), mat(0.32), 0, -0.45), bas, bras);
  bas.position.y = 0.26; haut.position.set(1, 0.15, 0); bras.position.set(-1, 0.41, 0);
  for (const y of [-0.12, -0.62]) g.add(m(boite(1.8, 0.025, 0.02), plat(1), 0, y - 0.05, 0.06)); g.add(m(boite(0.025, 0.42, 0.02), plat(1), 0.35, -0.42, 0.06));
  const lire = m(extrude(forme([-0.14, -0.17], [0.2, 0], [-0.14, 0.17]), 0.05, 0.01), rouge(), 0.68, -0.42, 0.08); g.add(lire);
  for (let i = 0; i < 3; i++) g.add(m(boite(0.8 - i * 0.18, 0.05, 0.02), plat(0.35), -0.42 - i * 0.09, -0.3 - i * 0.12, 0.06));
  const traits = Array.from({ length: 7 }, (_, i) => { const o = m(boite(0.3, 0.035, 0.02), plat(1)); o.rotation.z = -0.5 + i * 0.35; return o; });
  return { objet: groupe(g, ...traits), bouger(t) {
    const k = ((t + 1.2) % 2.8) / 2.8, choc = (k - 0.5) * 2.8; bras.rotation.z = k < 0.44 ? 0.62 * doux(k / 0.3) : 0.62 * Math.max(0, 1 - Math.pow((k - 0.44) / 0.06, 2));
    const s = choc > 0 && choc < 0.4 ? 1 - choc / 0.4 : 0; g.position.y = -0.05 - s * 0.06; g.rotation.set(0.08, -0.38 + sin(t * 0.6) * 0.25, 0.1); lire.scale.setScalar(1 + s * 0.4);
    traits.forEach((o, i) => { const a = -0.5 + i * 0.35 + 0.1, d = 1.25 + (1 - s) * 0.5; o.visible = s > 0; o.position.set(0.1 + cos(a) * d, 0.45 + sin(a) * d * 0.8, 0.3); o.scale.set(s, 1, 1); });
  } };
}

function casque(): Scene3D {
  const g = new THREE.Group(), arc = m(new THREE.TorusGeometry(0.88, 0.085, 14, 60, PI), mat(1), 0, 0.12); arc.scale.y = 1.12;
  const mousse = m(new THREE.TorusGeometry(0.8, 0.07, 12, 40, PI * 0.6), mat(0.3), 0, 0.2); mousse.rotation.z = PI * 0.2; g.add(arc, mousse);
  for (const c of [-1, 1]) { const o = groupe(m(cyl(0.42, 0.2).rotateZ(PI / 2), mat(1), c * 0.1), m(cyl(0.4, 0.2).rotateZ(PI / 2), mat(0.3), -c * 0.08), m(cyl(0.25, 0.03).rotateZ(PI / 2), rouge(), c * 0.21)); o.position.set(c * 0.9, -0.2, 0); o.rotation.z = c * 0.08; g.add(o); }
  const ondes = Array.from({ length: 6 }, (_, i) => { const o = m(new THREE.TorusGeometry(0.45, 0.018, 6, 44), plat(1)); o.rotation.y = PI / 2; o.userData = { c: i % 2 ? 1 : -1, d: Math.floor(i / 2) / 3 }; return o; });
  const tout = groupe(g, ...ondes);
  return { objet: tout, bouger(t) {
    tout.rotation.set(0.08, sin(t * 0.6) * 0.5 - 0.2, sin(t * 2.2) * 0.05);
    ondes.forEach((o) => { const k = (t * 0.6 + o.userData.d) % 1; o.position.set(o.userData.c * (1.2 + k * 0.7), -0.2, 0); o.scale.setScalar((0.5 + k * 0.75) * (k > 0.96 ? 0 : 1)); });
  } };
}

function colonnes(): Scene3D {
  const H = [0.55, 0.85, 0.72, 1.15, 1.4, 1.62, 2.1], l = H.map((h, i) => { const der = i === 6, geo = boite(0.27, 1, 0.27); geo.translate(0, 0.5, 0); const b = m(geo, der ? mat(1) : mat(0.2 + i * 0.07), -1.14 + i * 0.38, -1.05); b.userData.h = h; return b; });
  const socle = m(boite(2.9, 0.09, 0.62), mat(0.8), 0, -1.1), but = m(etoile(0.24, 0.05), rouge()), g = groupe(socle, but, ...l);
  return { objet: g, bouger(t) {
    l.forEach((b, i) => { const k = Math.min(1, Math.max(0, (t - 0.5 - i * 0.12) / 0.6)), e = 1 - Math.pow(1 - k, 3) + sin(k * PI) * 0.12; b.scale.y = Math.max(0.01, b.userData.h * e * (1 + sin(t * 1.6 - i * 0.8) * 0.03)); });
    but.position.set(1.14, -1.05 + l[6].scale.y + 0.32, 0); but.rotation.y = t * 1.8; g.rotation.set(0.24, -0.5 + sin(t * 0.45) * 0.3, 0);
  } };
}

function gyroscope(): Scene3D {
  const anneau = (r: number, e: number, k: THREE.Material) => { const o = groupe(m(new THREE.TorusGeometry(r, e, 12, 72), k)); for (let i = 0; i < 24; i++) { const a = (i * PI) / 12; o.add(m(boite(0.03, 0.03, 0.03), plat(0.004), cos(a) * (r + e), sin(a) * (r + e))); } return o; };
  const a = anneau(1.18, 0.07, mat(1)), b = anneau(0.94, 0.06, mat(0.35)), c = anneau(0.72, 0.055, mat(1)), toupie = groupe(m(cyl(0.44, 0.13, 44), mat(0.5)), m(new THREE.TorusGeometry(0.44, 0.05, 8, 44).rotateX(PI / 2), plat(1)), m(cyl(0.035, 1.4, 12), rouge()));
  c.add(toupie); b.add(c); a.add(b);
  return { objet: groupe(a), bouger(t) { a.rotation.set(0.25, sin(t * 0.5) * 0.7, 0.2); b.rotation.x = t * 0.75; c.rotation.y = t * 1.1; toupie.rotation.y = t * 5; } };
}

/** Plein écran : la nuit vole en éclats, les papillons montent devant la lune. */
function palier(): Scene3D {
  const N = 110, d = new THREE.Object3D(), l = lune(2.1, true), geo = extrude(forme([-0.5, -0.35], [0.55, -0.12], [-0.05, 0.6]), 0.04, 0), eclats = new THREE.InstancedMesh(geo, mat(1), N);
  l.position.set(0, 0.55, -5);
  const s = new THREE.Shape(); s.moveTo(0, 0); s.bezierCurveTo(0.1, 0.5, 0.75, 0.75, 0.72, 0.28); s.bezierCurveTo(0.7, 0.05, 0.35, 0, 0.3, -0.03); s.bezierCurveTo(0.6, -0.1, 0.5, -0.55, 0.22, -0.42); s.bezierCurveTo(0.08, -0.35, 0.02, -0.15, 0, 0);
  const aile = new THREE.ShapeGeometry(s, 10), clair = new THREE.MeshBasicMaterial({ color: new THREE.Color(0.42, 0.42, 0.42), side: THREE.DoubleSide });
  const vol = Array.from({ length: 16 }, () => { const g = groupe(m(aile, clair), m(aile, clair)); g.scale.setScalar(0.28); return g; });
  return { objet: groupe(l, eclats, ...vol), plein: true, bouger(t) {
    l.rotation.y = t * 0.1;
    for (let i = 0; i < N; i++) {
      const a = i * 2.399, r = 0.5 + ((i * 0.7549) % 1) * 3.4, k = 1 - Math.exp(-Math.max(0, t - 0.25) * 2.6), e = 1.2 + k * 1.4 + t * 0.03;
      d.position.set(cos(a) * r * e, sin(a) * r * e * 0.8, -1 + k * ((i * 0.5698) % 1) * 5.4 + sin(t * 0.4 + i) * 0.1); d.rotation.set(i + k * 5 + t * 0.25, i * 2 + k * 4 + t * 0.2, a); d.scale.setScalar((0.16 + ((i * 0.71) % 1) * 0.42) * Math.min(1, t * 6)); d.updateMatrix(); eclats.setMatrixAt(i, d.matrix);
    }
    eclats.instanceMatrix.needsUpdate = true;
    vol.forEach((g, i) => { const k = (t * (0.09 + (i % 4) * 0.018) + i * 0.13) % 1, x = -3.4 + ((i * 0.618) % 1) * 6.8, f = 0.25 + Math.abs(sin(t * (7 + (i % 3)) + i)) * 1.15; g.visible = t > 0.5; g.position.set(x + sin(t * 0.8 + i) * 0.4, -3 + k * 6.2, 0.5 + (i % 3) * 0.5); g.rotation.set(-0.5, 0, sin(t + i) * 0.35); g.children[0].rotation.y = -f; g.children[1].rotation.y = PI + f; });
  } };
}

export const SCENES: Record<NomScene, (valeur: number) => Scene3D> = {
  accueil: horloge, semaine: cartes, objectifs: escalier, budget: pieces, voyage: avion, sport: kettlebell, repas: () => bolDeNouilles(rouge()), video: clap, japonais: casque, bilan: colonnes, reglages: gyroscope, palier,
};
