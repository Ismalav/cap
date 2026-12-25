// Encre noire : une planche de manga imprimée. Chaque case est une gravure passée en noir et blanc pur ; tout le reste est du papier.
import type { Style } from "../moteur";
import { SCENES } from "./scenes";

const RENDU = /* glsl */ `
uniform sampler2D scene; uniform vec2 taille, souris; uniform float revele, balai, large, temps, ech, plein;
float h(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float bruit(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(h(i), h(i + vec2(1., 0.)), f.x), mix(h(i + vec2(0., 1.)), h(i + 1.), f.x), f.y); }
float b2(vec2 a){ a = floor(a); return fract(a.x / 2. + a.y * a.y * .75); }
float b8(vec2 a){ return (b2(.25 * a) * .25 + b2(.5 * a)) * .25 + b2(a); }
void main(){
  vec2 p = gl_FragCoord.xy, q = floor(p / ech);
  // de temps en temps, une bande de l'image se décale comme sur une mauvaise photocopie
  float coup = step(.965, sin(temps * .9)), bande = floor(q.y / 13.); p.x += coup * (h(vec2(bande, floor(temps * 12.))) - .5) * 26. * ech * step(.55, h(vec2(bande, 7.)));
  vec4 c = texture2D(scene, p / taille); float v = pow(dot(c.rgb, vec3(.3, .55, .15)), .4545);
  // encre pure, avec un peu de trame et de grain dans les gris
  float encre = step(mix(.5, b8(q) * .8 + .1, .55) + (h(q) - .5) * .16, v);
  float papier = 1. - .035 * h(q + 3.) - .025 * bruit(q * .03) - .5 * step(.9994, h(floor(q / 2.)));
  float usure = step(.985, bruit(q * .55) * .6 + bruit(q * .09) * .5);
  float ton = mix(papier, mix(.055 + .03 * h(q), papier, max(encre, usure)), step(.5, c.a));
  gl_FragColor = vec4(vec3(ton) * vec3(.94, .94, .925), 1.);
}`;
export const STYLE: Style = { pixel: () => 1 / Math.min(devicePixelRatio || 1, 1.5), rendu: RENDU, scenes: SCENES };
