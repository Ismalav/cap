// Les modèles 3D, construits à la main (aucun fichier 3D à télécharger). Chaque scène tient dans un rayon d'environ 1,2.
import * as THREE from "three";
import guerrier from "./accueil.jpg";
import vague from "./voyage.jpg";
import { cos, doux, etoile, extrude, groupe, m, mat, type NomScene, PI, plat, type Scene3D, sin } from "../outils3d";
import { bolDeNouilles } from "../bol";

function sablier(): Scene3D {
  const g = new THREE.Group(), bois = mat(0.75), sable = mat(1);
  const profil = Array.from({ length: 25 }, (_, i) => { const y = -0.95 + (i / 24) * 1.9; return new THREE.Vector2(0.07 + 0.58 * Math.pow(Math.abs(sin((y / 0.95) * PI * 0.5)), 1.15), y); });
  const verre = new THREE.LineSegments(new THREE.WireframeGeometry(new THREE.LatheGeometry(profil.filter((_, i) => i % 2 === 0), 14)), new THREE.LineBasicMaterial({ color: 0x5a5a5a }));
  g.add(verre);
  for (const y of [-1.05, 1.05]) g.add(m(new THREE.CylinderGeometry(0.86, 0.86, 0.13, 40), bois, 0, y));
  for (let i = 0; i < 3; i++) g.add(m(new THREE.CylinderGeometry(0.045, 0.045, 2.1, 10), bois, cos((i * 2 * PI) / 3) * 0.75, 0, sin((i * 2 * PI) / 3) * 0.75));
  const haut = m(new THREE.ConeGeometry(0.5, 0.8, 30), sable), bas = m(new THREE.ConeGeometry(0.56, 0.7, 30), sable);
  haut.rotation.x = PI; g.add(haut, bas);
  const N = 70, pos = new Float32Array(N * 3), fg = new THREE.BufferGeometry(); fg.setAttribute("position", new THREE.BufferAttribute(pos, 3));
  g.add(new THREE.Points(fg, new THREE.PointsMaterial({ color: 0xffffff, size: 0.05 })));
  return { objet: groupe(g), bouger(t) {
    const c = (t % 11) / 11, p = Math.min(1, c / 0.86), tour = doux((c - 0.86) / 0.14);
    haut.scale.setScalar(Math.max(0.001, Math.cbrt(1 - p * 0.97))); haut.position.y = 0.06 + 0.4 * haut.scale.y;
    bas.scale.setScalar(Math.max(0.001, Math.cbrt(0.03 + p * 0.97))); bas.position.y = -0.97 + 0.35 * bas.scale.y;
    for (let i = 0; i < N; i++) { const k = (i / N + t * 1.4) % 1; pos[i * 3] = sin(i * 9.1) * 0.022; pos[i * 3 + 1] = p < 1 ? 0.05 - k * 0.98 : 9; pos[i * 3 + 2] = cos(i * 5.3) * 0.022; }
    fg.attributes.position.needsUpdate = true;
    g.rotation.set(0.16, t * 0.35, tour * PI);
  } };
}

/** Le daruma : on peint un œil en se fixant un objectif, l'autre quand il est atteint. Le visage est dessiné puis plaqué sur la forme. */
function daruma(atteint: number): Scene3D {
  const c = document.createElement("canvas"); c.width = 2048; c.height = 1024; const x = c.getContext("2d")!, X = 512;
  x.fillStyle = "#8d8d8d"; x.fillRect(0, 0, 2048, 1024); x.lineCap = x.lineJoin = "round";
  x.fillStyle = "#fff"; x.beginPath(); x.ellipse(X, 420, 262, 200, 0, 0, 7); x.fill(); x.lineWidth = 16; x.strokeStyle = "#000"; x.stroke();
  const trait = (e: number, coul: string, p: number[]) => [-1, 1].forEach((s) => { x.strokeStyle = coul; x.lineWidth = e; x.beginPath(); x.moveTo(X + s * p[0], p[1]); for (let k = 2; k < p.length; k += 4) x.quadraticCurveTo(X + s * p[k], p[k + 1], X + s * p[k + 2], p[k + 3]); x.stroke(); });
  // sourcils en grue, barbe en tortue : longue vie
  trait(34, "#000", [34, 318, 90, 236, 168, 262, 232, 288, 214, 340]); trait(20, "#000", [60, 338, 120, 280, 186, 318]);
  trait(26, "#000", [58, 536, 130, 520, 196, 470]); trait(22, "#000", [66, 570, 150, 562, 218, 510]); trait(18, "#000", [80, 602, 160, 600, 214, 556]);
  [-1, 1].forEach((s) => { x.beginPath(); x.arc(X + s * 104, 408, 66, 0, 7); x.fillStyle = "#fff"; x.fill(); x.lineWidth = 15; x.strokeStyle = "#000"; x.stroke(); if (s < 0 || atteint) { x.beginPath(); x.arc(X + s * 98, 410, 34, 0, 7); x.fillStyle = "#000"; x.fill(); } });
  trait(13, "#000", [0, 474, 26, 478, 30, 456]); trait(17, "#000", [0, 540, 34, 540, 52, 520]);
  // dorures du corps
  trait(24, "#fff", [70, 690, 150, 800, 280, 720, 400, 640, 360, 500]); trait(24, "#fff", [130, 830, 300, 880, 420, 760, 520, 640, 470, 460]); trait(20, "#fff", [0, 690, 34, 740, 0, 800]);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  const corps = new THREE.SphereGeometry(1.14, 64, 48), p = corps.attributes.position;
  for (let i = 0; i < p.count; i++) { const y = p.getY(i), k = 1 - 0.1 * Math.max(0, y); p.setXYZ(i, p.getX(i) * k, Math.max(y * 1.06, -1), p.getZ(i) * k); }
  corps.computeVertexNormals();
  const k = new THREE.MeshLambertMaterial({ map: t }); k.addEventListener("dispose", () => t.dispose());
  const g = m(corps, k, 0, 1), pied = groupe(g); pied.position.y = -1;
  return { objet: groupe(pied), bouger(s) { const q = s % 5; pied.rotation.z = Math.exp(-q * 0.85) * sin(q * 5.2) * 0.42; pied.rotation.y = sin(s * 0.5) * 0.35 - 0.12; } };
}

function pieces(part: number): Scene3D {
  const s = new THREE.Shape(); s.absarc(0, 0, 1, 0, 2 * PI); const trou = new THREE.Path(); trou.moveTo(-0.25, -0.25); trou.lineTo(-0.25, 0.25); trou.lineTo(0.25, 0.25); trou.lineTo(0.25, -0.25); s.holes.push(trou);
  const geo = extrude(s, 0.09, 0.025, 48), metal = mat(0.62), clair = mat(1);
  const piece = () => {
    const o = groupe(m(geo, metal));
    for (const z of [-0.075, 0.075]) {
      o.add(m(new THREE.TorusGeometry(0.93, 0.05, 8, 56), clair, 0, 0, z));
      for (let i = 0; i < 4; i++) {
        const a = (i * PI) / 2, b = m(new THREE.BoxGeometry(0.66, 0.06, 0.06), clair, sin(a) * 0.31, cos(a) * 0.31, z); b.rotation.z = -a; o.add(b);
        for (let j = 0; j < 3; j++) { const x = m(new THREE.BoxGeometry(0.26 - (j % 2) * 0.1, 0.045, 0.05), clair, sin(a) * (0.52 + j * 0.115), cos(a) * (0.52 + j * 0.115), z); o.add(x); }
      }
    }
    return o;
  };
  const g = new THREE.Group(), pile = new THREE.Group(), n = Math.round(2 + Math.min(1, Math.max(0, part)) * 9);
  const petites = Array.from({ length: n }, (_, i) => { const p = piece(); p.scale.setScalar(0.62); p.rotation.x = PI / 2; p.rotation.z = i * 0.7; p.position.set(sin(i * 4.7) * 0.05, -1.2 + i * 0.088, cos(i * 3.1) * 0.05); pile.add(p); return p; });
  pile.position.set(0.95, 0, -0.2); const grande = piece(); g.add(pile, grande);
  return { objet: g, bouger(t) {
    grande.rotation.set(0.12, t * 0.9, 0.1); grande.position.set(-0.5, 0.1 + sin(t * 1.3) * 0.07, 0);
    petites.forEach((p, i) => { const k = Math.min(1, Math.max(0, t - 0.5 - i * 0.12) / 0.45); p.position.y = -1.2 + i * 0.088 + (1 - k * k) * 3; });
    pile.rotation.x = 0.28;
  } };
}

function globe(): Scene3D {
  const R = 1, A = PI / 180, pt = (la: number, lo: number, r = R) => new THREE.Vector3(r * cos(la * A) * sin(lo * A), r * sin(la * A), r * cos(la * A) * cos(lo * A));
  const v: THREE.Vector3[] = [];
  for (let lo = 0; lo < 360; lo += 20) for (let la = -90; la < 90; la += 6) v.push(pt(la, lo), pt(la + 6, lo));
  for (let la = -60; la <= 60; la += 20) for (let lo = 0; lo < 360; lo += 6) v.push(pt(la, lo), pt(la, lo + 6));
  const g = groupe(m(new THREE.SphereGeometry(0.985, 40, 30), mat(0.1)), new THREE.LineSegments(new THREE.BufferGeometry().setFromPoints(v), new THREE.LineBasicMaterial({ color: 0x9a9a9a })));
  const a = pt(48.9, 2.4), b = pt(35.7, 139.7), w = a.angleTo(b);
  const pts = Array.from({ length: 41 }, (_, i) => { const s = i / 40; return a.clone().multiplyScalar(sin((1 - s) * w) / sin(w)).add(b.clone().multiplyScalar(sin(s * w) / sin(w))).normalize().multiplyScalar(1.02 + 0.2 * sin(s * PI)); });
  const courbe = new THREE.CatmullRomCurve3(pts), tube = new THREE.TubeGeometry(courbe, 80, 0.022, 6), total = tube.index!.count;
  const mobile = m(etoile(0.17, 0.03), plat(1)); g.add(m(tube, plat(1)), mobile);
  for (const p of [a, b]) { const e = m(etoile(p === b ? 0.24 : 0.14, 0.03), plat(1)); e.position.copy(p).multiplyScalar(1.03); e.lookAt(p.clone().multiplyScalar(3)); g.add(e); }
  const inc = groupe(g); inc.rotation.x = 0.42;
  return { objet: inc, fond: vague, cadrage: 0.4,
    placer(an, large, dw) { an.position.set(large ? dw * 0.58 : dw * 0.36, large ? 0.5 : 1.15, 0); an.scale.setScalar(large ? 1.15 : 0.72); },
    bouger(t) { g.rotation.y = -1.25 + sin(t / 3.8) * 0.5; const k = Math.min(1, ((t / 3) % 1.6)); tube.setDrawRange(0, Math.floor((k * total) / 36) * 36); mobile.position.copy(courbe.getPoint(k)); mobile.lookAt(mobile.position.clone().multiplyScalar(3)); mobile.visible = k < 1; } };
}

function haltere(): Scene3D {
  const g = new THREE.Group(), fer = mat(0.5), clair = mat(1);
  const barre = m(new THREE.CylinderGeometry(0.085, 0.085, 3, 20), clair); barre.rotation.z = PI / 2; g.add(barre);
  for (const c of [-1, 1]) [[0.78, 0.92, 0.2], [1.02, 0.74, 0.17], [1.22, 0.5, 0.15]].forEach(([x, r, e]) => {
    const d = m(new THREE.CylinderGeometry(r, r, e, 44), fer, c * x), j = m(new THREE.TorusGeometry(r * 0.94, 0.035, 8, 44), clair, c * (x + e / 2)), k = m(new THREE.TorusGeometry(r * 0.45, 0.03, 8, 30), clair, c * (x + e / 2));
    d.rotation.z = PI / 2; j.rotation.y = k.rotation.y = PI / 2; g.add(d, j, k);
  });
  for (let i = -5; i <= 5; i++) { const a = m(new THREE.TorusGeometry(0.09, 0.014, 6, 18), mat(0.25), i * 0.085); a.rotation.y = PI / 2; g.add(a); }
  g.scale.setScalar(0.86);
  return { objet: g, bouger(t) { const k = (t % 3.6) / 3.6, h = k < 0.35 ? doux(k / 0.35) : 1 - doux((k - 0.45) / 0.55); g.position.y = -0.32 + h * 0.6; g.rotation.set(t * 0.8, -0.62 + sin(t * 0.4) * 0.25, 0.14 - h * 0.12); } };
}

function camera(): Scene3D {
  const g = new THREE.Group(), gris = mat(0.42), clair = mat(1);
  g.add(m(new THREE.BoxGeometry(1.5, 0.95, 0.7), gris), m(new THREE.BoxGeometry(1.52, 0.06, 0.72), clair, 0, 0.3), m(new THREE.BoxGeometry(0.3, 0.3, 0.3), gris, 0.85, 0.2));
  [[0.62, 0.3, 0.32], [0.86, 0.36, 0.16], [0.4, 0, 0]].slice(0, 2).forEach(([x, r, e]) => { const c = m(new THREE.CylinderGeometry(r, r * 0.92, e, 32), mat(0.65), -x - 0.25, -0.05); c.rotation.z = PI / 2; g.add(c); });
  const oeil = m(new THREE.TorusGeometry(0.33, 0.04, 10, 36), clair, -1.2, -0.05); oeil.rotation.y = PI / 2; g.add(oeil);
  const s = new THREE.Shape(); s.absarc(0, 0, 0.52, 0, 2 * PI); for (let i = 0; i < 5; i++) { const h = new THREE.Path(), a = (i * 2 * PI) / 5; h.absarc(cos(a) * 0.3, sin(a) * 0.3, 0.125, 0, 2 * PI, true); s.holes.push(h); }
  const bob = extrude(s, 0.14, 0.02, 30), b1 = m(bob, mat(0.8), -0.42, 0.95), b2 = m(bob, mat(0.8), 0.58, 0.88); b2.scale.setScalar(0.88); g.add(b1, b2);
  for (let i = 0; i < 3; i++) { const a = (i * 2 * PI) / 3 + 0.5, p = m(new THREE.CylinderGeometry(0.035, 0.03, 1.5, 8), clair, cos(a) * 0.35, -1.1, sin(a) * 0.35); p.rotation.set(-sin(a) * 0.45, 0, cos(a) * 0.45); g.add(p); }
  g.scale.setScalar(0.82); g.position.y = 0.05;
  return { objet: groupe(g), bouger(t) { b1.rotation.z = -t * 1.7; b2.rotation.z = -t * 2; g.rotation.y = 0.45 + sin(t * 0.45) * 0.45; } };
}

function torii(): Scene3D {
  const g = new THREE.Group(), bois = mat(0.72), fonce = mat(0.32);
  for (const c of [-1, 1]) { const p = m(new THREE.CylinderGeometry(0.095, 0.125, 2.3, 20), bois, c * 0.86, -0.12); p.rotation.z = c * 0.045; g.add(p, m(new THREE.CylinderGeometry(0.17, 0.19, 0.2, 20), fonce, c * 0.92, -1.18)); }
  g.add(m(new THREE.BoxGeometry(2.25, 0.15, 0.13), bois, 0, 0.5), m(new THREE.BoxGeometry(0.24, 0.32, 0.1), mat(1), 0, 0.76));
  const toit = (l: number, e: number, y: number, k: THREE.Material, p: number) => { const s = new THREE.Shape(); s.moveTo(-l, 0.2); s.quadraticCurveTo(0, -0.1, l, 0.2); s.lineTo(l + 0.06, 0.2 + e * 1.25); s.quadraticCurveTo(0, e - 0.1, -l - 0.06, 0.2 + e * 1.25); return m(extrude(s, p, 0.01), k, 0, y); };
  g.add(toit(1.33, 0.14, 0.9, bois, 0.2), toit(1.46, 0.11, 1.06, fonce, 0.34));
  const corde = new THREE.CatmullRomCurve3(Array.from({ length: 9 }, (_, i) => new THREE.Vector3(-0.8 + i * 0.2, 0.4 - 0.16 * sin((i * PI) / 8), 0.12))); g.add(m(new THREE.TubeGeometry(corde, 30, 0.04, 8), mat(1)));
  for (const x of [-0.42, 0, 0.42]) for (let i = 0; i < 3; i++) { const b = m(new THREE.BoxGeometry(0.1, 0.12, 0.01), plat(0.9), x + (i % 2) * 0.05, 0.14 - i * 0.1 + Math.abs(x) * 0.12, 0.14); b.rotation.z = i % 2 ? 0.5 : -0.5; g.add(b); }
  for (let i = 0; i < 4; i++) g.add(m(new THREE.BoxGeometry(2.5 + i * 0.35, 0.08, 0.6 + i * 0.35), mat(0.24 + i * 0.06), 0, -1.3 - i * 0.08, 0.1 + i * 0.12));
  const lune = m(new THREE.CircleGeometry(1.12, 60), plat(0.13), 0.45, 0.35, -1.6), N = 46, pg = etoile(0.05, 0.005), petales = new THREE.InstancedMesh(pg, plat(1), N), d = new THREE.Object3D();
  return { objet: groupe(lune, g, petales), bouger(t) {
    g.rotation.y = sin(t * 0.35) * 0.42;
    for (let i = 0; i < N; i++) { const k = (i * 0.137 + t * (0.05 + (i % 5) * 0.008)) % 1; d.position.set(2.3 - k * 4.8 + sin(i) * 0.4, 1.7 - k * 2.2 - ((i * 0.61) % 1) * 1.4 + sin(t + i) * 0.1, sin(i * 7) * 1.1); d.rotation.set(t + i, t * 0.7 + i, 0); d.updateMatrix(); petales.setMatrixAt(i, d.matrix); }
    petales.instanceMatrix.needsUpdate = true;
  } };
}

function fuji(): Scene3D {
  const prof = Array.from({ length: 40 }, (_, i) => { const k = i / 39; return new THREE.Vector2(0.17 + Math.pow(1 - k, 1.75) * 2.1, -0.95 + k * 1.85); }), geo = new THREE.LatheGeometry(prof, 120), p = geo.attributes.position, c = new Float32Array(p.count * 3);
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i), a = Math.atan2(z, x), n = sin(a * 9 + sin(a * 4) * 2) * 0.5 + sin(a * 23) * 0.3, h = (y + 0.95) / 1.85, k = 1 + n * 0.075 * (1 - h * 0.4);
    p.setXYZ(i, x * k, y + (h > 0.97 ? sin(a * 5) * 0.03 : 0), z * k); c.fill(h > 0.6 + n * 0.16 ? 1 : 0.17, i * 3, i * 3 + 3);
  }
  geo.setAttribute("color", new THREE.BufferAttribute(c, 3)); geo.computeVertexNormals();
  const mont = m(geo, new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide })), soleil = m(new THREE.CircleGeometry(0.72, 60), plat(0.34), 0.75, 0.2, -2.4);
  const nuages = Array.from({ length: 6 }, (_, i) => { const e = m(new THREE.CapsuleGeometry(0.07 + (i % 3) * 0.02, 1 + (i % 2) * 0.6, 6, 14), mat(0.9), 0, -0.55 + (i % 4) * 0.22, 1 + (i % 2) * 0.5); e.rotation.z = PI / 2; e.scale.z = 0.4; return e; });
  return { objet: groupe(soleil, mont, ...nuages), bouger(t) { mont.rotation.y = t * 0.12; soleil.position.y = 0.1 + 0.75 * doux(t / 3.5); nuages.forEach((n, i) => { n.position.x = ((i * 1.1 + t * (0.07 + i * 0.012)) % 5.4) - 2.7; }); } };
}

function engrenages(): Scene3D {
  const roue = (n: number, r: number) => { const s = new THREE.Shape(); for (let i = 0; i < n; i++) for (const [k, q] of [[0, r], [0.22, r], [0.3, r + 0.17], [0.62, r + 0.17], [0.7, r]]) { const a = ((i + k) * 2 * PI) / n; i + k ? s.lineTo(cos(a) * q, sin(a) * q) : s.moveTo(q, 0); } const h = new THREE.Path(); h.absarc(0, 0, r * 0.42, 0, 2 * PI, true); s.holes.push(h); return groupe(m(extrude(s, 0.26, 0.025), mat(0.55)), m(new THREE.TorusGeometry(r * 0.72, 0.035, 8, 50), mat(1), 0, 0, 0.16)); };
  const a = roue(14, 0.84), b = roue(9, 0.52); a.position.set(-0.4, -0.12, 0); b.position.set(1.0, 0.5, 0); const g = groupe(a, b); g.rotation.set(0.25, -0.45, 0);
  return { objet: groupe(g), bouger(t) { a.rotation.z = t * 0.4; b.rotation.z = (-t * 0.4 * 14) / 9 + 0.2; } };
}

function katana() {
  const s = new THREE.Shape(); s.moveTo(0, -0.08); s.quadraticCurveTo(2, 0.02, 3.9, 0.42); s.lineTo(4.15, 0.62); s.quadraticCurveTo(2, 0.22, 0, 0.1);
  const g = groupe(m(extrude(s, 0.03, 0.012), plat(0.95)));
  const garde = m(new THREE.CylinderGeometry(0.3, 0.3, 0.07, 36), mat(1)); garde.rotation.z = PI / 2; g.add(garde);
  const manche = m(new THREE.CylinderGeometry(0.095, 0.105, 1.35, 18), mat(0.3), -0.7); manche.rotation.z = PI / 2; g.add(manche);
  for (let i = 0; i < 7; i++) { const o = m(new THREE.OctahedronGeometry(0.085), mat(1), -0.16 - i * 0.18, 0, 0.075); o.scale.set(1, 0.75, 0.4); g.add(o); }
  g.children.forEach((o) => (o.position.x -= 1.6));
  return groupe(g);
}
/** Plein écran : le sabre tranche, puis les éclats foncent vers toi comme des lignes de vitesse. */
function palier(): Scene3D {
  const sabre = katana(), N = 230, d = new THREE.Object3D(), geo = new THREE.OctahedronGeometry(1); geo.scale(0.02, 0.02, 0.75);
  const eclats = new THREE.InstancedMesh(geo, plat(0.6), N), lame = m(new THREE.PlaneGeometry(30, 0.05), plat(1)); lame.rotation.z = 0.38;
  return { objet: groupe(eclats, sabre, lame), plein: true, bouger(t) {
    const k = t / 0.62; sabre.visible = k < 1.4; sabre.position.set(-7 + k * 12, -2.8 + k * 4.8, 1.5); sabre.rotation.set(k * 5, 0.2, 0.38);
    const l = (t - 0.22) / 0.55; lame.visible = l > 0 && l < 1; lame.scale.set(1, Math.max(0.01, 1 - l) * 2.4, 1);
    for (let i = 0; i < N; i++) { const a = i * 2.399, r = 1.55 + ((i * 0.618) % 1) * 2.9, z = -22 + (((i * 0.377 + t * 0.75) % 1) * 30), s = doux((t - 0.35) / 0.4); d.position.set(cos(a) * r, sin(a) * r, z); d.scale.set(s, s, s * 1.8); d.updateMatrix(); eclats.setMatrixAt(i, d.matrix); }
    eclats.instanceMatrix.needsUpdate = true;
  } };
}

export const SCENES: Record<NomScene, (valeur: number) => Scene3D> = {
  accueil: () => ({ objet: new THREE.Group(), fond: guerrier, cadrage: 0.2 }),
  semaine: sablier, objectifs: daruma, budget: pieces, voyage: globe, sport: haltere, repas: () => bolDeNouilles(plat(1)), video: camera, japonais: torii, bilan: fuji, reglages: engrenages, palier,
};
