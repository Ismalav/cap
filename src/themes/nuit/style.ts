// Nuit violette : la scène est tramée en deux violets, le même aspect que les estampes.
import type { Style } from "../moteur";
import { SCENES } from "./scenes";

const RENDU = /* glsl */ `
uniform sampler2D scene, fond; uniform vec2 taille, souris; uniform vec4 cadre; uniform float revele, balai, trait, large, avecFond; uniform vec3 c1, c2;
float b2(vec2 a){ a = floor(a); return fract(a.x / 2. + a.y * a.y * .75); }
float b8(vec2 a){ return (b2(.25 * a) * .25 + b2(.5 * a)) * .25 + b2(a); }
float lum(vec2 p){ return pow(dot(texture2D(scene, p / taille).rgb, vec3(.3, .55, .15)), .4545); }
void main(){
  vec2 p = gl_FragCoord.xy; float a = texture2D(scene, p / taille).a, v = lum(p);
  float e = abs(lum(p + vec2(1., 0.)) - lum(p - vec2(1., 0.))) + abs(lum(p + vec2(0., 1.)) - lum(p - vec2(0., 1.)));
  v += e * trait;
  if (avecFond > .5) {
    vec2 u = (p - cadre.xy) / cadre.zw;
    // relief : les parties claires glissent plus que le fond
    u -= souris * vec2(.022, -.022) * (.3 + texture2D(fond, u, 5.).r * 1.6);
    float f = texture2D(fond, u).r * step(0., u.x) * step(u.x, 1.) * step(0., u.y) * step(u.y, 1.);
    f *= mix(1., smoothstep(0., .42, u.x), large);
    v = mix(f, v, a);
  }
  float q = p.x / taille.x + (1. - p.y / taille.y) * .25 - balai;
  v *= 1. + .5 * step(abs(q), .07);
  float s = b8(p) + .008 + (1. - revele) * 1.1;
  vec3 c = v > .035 && v > s ? (v > .93 ? c2 : c1) : vec3(0.);
  gl_FragColor = vec4(c, 1.);
}`;

export const STYLE: Style = { pixel: () => 1.6, rendu: RENDU, scenes: SCENES };
