// Heure bleue : dessin animé en quatre bleus et un rouge, contour blanc, ombre décalée, reflets d'eau et bandes en diagonale.
import type { Style } from "../moteur";
import { SCENES } from "./scenes";

const RENDU = /* glsl */ `
uniform sampler2D scene; uniform vec2 taille, souris; uniform float revele, balai, large, temps, ech, plein;
const vec3 NUIT = vec3(.016, .043, .2), OMBRE = vec3(.035, .11, .5), ROI = vec3(.075, .3, .95), CIEL = vec3(.337, .804, .969), BLANC = vec3(1.), ROUGE = vec3(1., .12, .24);
vec2 alea(vec2 p){ return fract(sin(vec2(dot(p, vec2(127.1, 311.7)), dot(p, vec2(269.5, 183.3)))) * 43758.5); }
// Lignes de lumière au fond d'une piscine : la frontière entre des cellules qui bougent.
float eau(vec2 p){
  p += .25 * sin(p.yx * 1.7 + temps * .5);
  vec2 i = floor(p), f = fract(p); float a = 8., b = 8.;
  for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) {
    vec2 o = vec2(float(x), float(y)); float d = length(o + .5 + .42 * sin(temps * .7 + 6.28 * alea(i + o)) - f);
    if (d < a) { b = a; a = d; } else if (d < b) b = d;
  }
  return 1. - smoothstep(.02, .13, b - a);
}
float bande(float x, float de, float a){ float f = .003; return smoothstep(de - f, de + f, x) * (1. - smoothstep(a - f, a + f, x)); }
void main(){
  vec2 p = gl_FragCoord.xy, u = p / taille;
  float pente = (p.x + p.y * .36) / taille.y, bout = taille.x / taille.y;
  // fond
  vec3 c = mix(NUIT, OMBRE, smoothstep(.1, 1., u.x + u.y * .25));
  float ou = plein > .5 ? .55 : large > .5 ? smoothstep(.3, .8, u.x) * .75 : smoothstep(.25, .8, u.y) * .75;
  c = mix(c, ROI, eau(vec2(p.x * .8 + p.y * .5, p.y * 1.5) / taille.y * (plein > .5 ? 7. : large > .5 ? 4. : 3.) + souris * .3) * ou);
  if (plein < .5) {
    float m = large > .5 ? bout * .7 + .18 : bout * .55 + .22, v = sin(temps * .4) * .03 + souris.x * .08, l = large > .5 ? .42 : .2;
    c = mix(c, ROI, bande(pente, m - l - .16 - v, m + l * .4 - v));
    c = mix(c, CIEL, bande(pente, m - l * .5 + v, m + l + v));
    c = mix(c, BLANC, bande(pente, m + l + .05 + v * 2., m + l + .065 + v * 2.));
    vec2 k = floor(vec2(pente, u.y) * 26.); // liseré en damier, au bord de la bande claire
    c = mix(c, BLANC, bande(pente, m + l - .077 + v, m + l + v) * step(.5, mod(k.x + k.y, 2.)) * .9);
  } else c = mix(c, NUIT, smoothstep(.55, .0, length((u - .5) * vec2(1., .8))) * .6);
  // l'objet : ombre décalée, contour, puis aplats
  vec4 o = texture2D(scene, u); float bord = 0.;
  for (int i = 0; i < 12; i++) { float t = float(i) * .5236; bord = max(bord, texture2D(scene, (p + vec2(cos(t), sin(t)) * 2.6 * ech) / taille).a); }
  if (plein < .5) c = mix(c, NUIT, step(.5, texture2D(scene, (p + vec2(-9., 9.) * ech) / taille).a));
  c = mix(c, BLANC, smoothstep(.3, .7, bord) * (1. - plein));
  float g = pow(dot(o.rgb, vec3(.3, .55, .15)) / max(o.a, .001), .4545);
  vec3 q = g < .24 ? NUIT : g < .5 ? OMBRE : g < .68 ? ROI : g < .84 ? CIEL : BLANC;
  if (o.r > .12 && o.r > o.g * 3.) q = ROUGE * (o.r > .45 ? 1. : .62);
  float w = u.x + (1. - u.y) * .25;
  if (abs(w - balai) < .035) q = mix(q, BLANC, .55);
  c = mix(c, q, smoothstep(.35, .75, o.a));
  // volet d'arrivée en diagonale
  float r = revele * 1.55; c = w > r ? NUIT : w > r - .05 ? BLANC : w > r - .13 && revele < .999 ? CIEL : c;
  gl_FragColor = vec4(c, 1.);
}`;
export const STYLE: Style = { pixel: () => 1 / Math.min(devicePixelRatio || 1, 1.5), rendu: RENDU, place: [0.22, 0.28, 1.16], tel: [1.24, 0.86], scenes: SCENES };
