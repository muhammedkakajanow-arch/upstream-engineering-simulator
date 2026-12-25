// The surfaces of the rooms, drawn by the graphics card when the game starts (GLSL, pure text): nothing to download.
// One square tile for every layer of LAYERS (mesh.js), in the same order; every tile fits to itself at its edges.
// The result holds: r brightness / 1.5, g b direction of the surface, a roughness. The last layer is dirt: r stains,
// g scratches, b runs of water, a puddles. Original patterns, ILLUSTRATIVE (Class C).
import { LAYERS } from './mesh.js';

export const SURFACES = Object.keys(LAYERS), GRIME = SURFACES.indexOf('grime');

export const SURFACE_VERTEX = 'varying vec2 vAt; void main() { vAt = position.xy * 0.5 + 0.5; gl_Position = vec4(position.xy, 0.0, 1.0); }';
export const SURFACE_FRAGMENT = `precision highp float;
varying vec2 vAt;
uniform float uLayer, uSize;
float hash(vec2 p) { p = fract(p * vec2(0.1031, 0.1030)); p += dot(p, p.yx + 33.33); return fract((p.x + p.y) * p.x * 7.31 + p.y); }
vec2 hash2(vec2 p) { return vec2(hash(p + 3.7), hash(p + 71.3)); }
float noise(vec2 p, vec2 per) { // smooth noise on a grid that repeats after per cells
  vec2 i = floor(p), f = p - i; f = f * f * (3.0 - 2.0 * f);
  vec2 a = mod(i, per), b = mod(i + 1.0, per);
  return mix(mix(hash(a), hash(vec2(b.x, a.y)), f.x), mix(hash(vec2(a.x, b.y)), hash(b), f.x), f.y);
}
float fbm(vec2 u, float n) { float s = 0.0, k = 0.5; for (int i = 0; i < 5; i++) { s += k * noise(u * n + float(i) * 0.0, vec2(n)); n *= 2.0; k *= 0.5; } return s / 0.97; }
vec2 cells(vec2 u, float n) { // distance to the nearest and the second point
  vec2 p = u * n, i = floor(p); float a = 9.0, b = 9.0;
  for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) { vec2 c = i + vec2(x, y); float d = length(c + 0.15 + 0.7 * hash2(mod(c, n)) - p); if (d < a) { b = a; a = d; } else b = min(b, d); }
  return vec2(a, b);
}
float line(vec2 u, float n, float wide) { // thin straight scratches across the cells of a grid
  float s = 0.0;
  for (int k = 0; k < 2; k++) { vec2 p = u * n + float(k) * 0.5, i = floor(p), f = p - i - 0.5; vec2 id = mod(i, n) + float(k) * 19.0; float w = hash(id) * 6.28, on = step(0.55, hash(id + 5.0)); float d = abs(f.x * sin(w) + f.y * cos(w) + (hash(id + 9.0) - 0.5) * 0.4); s = max(s, on * (1.0 - smoothstep(wide * 0.4, wide, d)) * smoothstep(0.5, 0.25, length(f))); }
  return s;
}
// x brightness (1 = as painted), y height in mm, z roughness
vec3 surf(vec2 u) {
  int k = int(uLayer + 0.5);
  float a = 1.0, h = 0.0, r = 0.7;
  if (k == 0) { // painted steel: the skin of a paint roller, a few chips
    float skin = noise(u * 150.0, vec2(150.0)) * 0.6 + noise(u * 300.0, vec2(300.0)) * 0.4, old = fbm(u, 3.0);
    vec2 c = cells(u, 9.0); float chip = smoothstep(0.075, 0.05, c.x + noise(u * 90.0, vec2(90.0)) * 0.06) * step(0.74, hash(floor(u * 3.0)));
    a = 0.965 + 0.07 * old - 0.34 * chip; h = skin * 0.11 - chip * 0.22; r = 0.56 + 0.16 * old + 0.2 * chip;
  } else if (k == 1) { // sheet flooring: flecks, worn paths, welded seams
    float fleck = noise(u * 340.0, vec2(340.0)), two = noise(u * 190.0 + 7.0, vec2(190.0)), old = fbm(u, 3.0), seam = min(u.x, 1.0 - u.x) * 2000.0;
    a = 0.95 + 0.07 * smoothstep(0.6, 0.85, fleck) - 0.06 * smoothstep(0.62, 0.9, two) + 0.05 * old; float s = 1.0 - smoothstep(1.5, 4.0, seam);
    a -= 0.2 * s; h = -0.35 * s + 0.02 * fleck + 0.35 * noise(u * 5.0, vec2(5.0)); r = 0.3 + 0.34 * smoothstep(0.35, 0.7, old) + 0.05 * fleck;
  } else if (k == 2) { // ceiling: panels in a frame, small holes
    vec2 g = abs(fract(u * 2.0) - 0.5) * 600.0; float edge = 300.0 - max(g.x, g.y), bar = 1.0 - smoothstep(9.0, 11.0, edge);
    vec2 q = fract(u * 80.0) - 0.5; float hole = (1.0 - smoothstep(0.13, 0.2, length(q))) * (1.0 - bar) * step(26.0, edge);
    a = 1.0 - 0.42 * hole - 0.07 * smoothstep(0.5, 0.8, fbm(u, 4.0)) + 0.05 * bar + 0.05 * (hash(floor(u * 2.0) + 4.0) - 0.5) - 0.3 * (1.0 - smoothstep(0.0, 2.0, abs(edge - 10.0))); h = 1.6 * bar - 0.5 * hole; r = 0.85 - 0.35 * bar;
  } else if (k == 3) { // veneer
    float bend = fbm(u * vec2(1.0, 1.0), 2.0), grain = noise(vec2(u.x * 6.0, u.y * 90.0 + bend * 9.0), vec2(6.0, 90.0)), vein = 0.5 + 0.5 * sin((u.y * 11.0 + bend * 1.3) * 6.2832), pore = noise(vec2(u.x * 22.0, u.y * 320.0), vec2(22.0, 320.0));
    a = 0.80 + 0.2 * grain + 0.17 * pow(vein, 3.0) - 0.16 * smoothstep(0.68, 0.9, pore); h = 0.05 * grain - 0.07 * smoothstep(0.7, 0.9, pore); r = 0.42 + 0.14 * grain;
  } else if (k == 4) { // cloth
    vec2 w = u * 110.0; float over = step(0.5, fract((floor(w.x) + floor(w.y)) * 0.5)), x = sin(fract(w.x) * 3.1416), y = sin(fract(w.y) * 3.1416), t = over > 0.5 ? x : y, thread = noise(vec2(w.x * 0.5, u.y * 7.0), vec2(55.0, 7.0)) + noise(vec2(u.x * 7.0, w.y * 0.5), vec2(7.0, 55.0));
    a = 0.76 + 0.2 * t + 0.1 * thread; h = 0.42 * t + 2.0 * noise(u * 5.0, vec2(5.0)); r = 0.95;
  } else if (k == 5) { // brushed steel
    float b = noise(vec2(u.x * 5.0, u.y * 380.0), vec2(5.0, 380.0)), old = fbm(u, 4.0), sc = line(u, 7.0, 0.012);
    a = 0.9 + 0.12 * b + 0.08 * old - 0.1 * sc; h = 0.03 * b - 0.04 * sc + 0.3 * noise(u * 4.0, vec2(4.0)); r = 0.27 + 0.14 * b + 0.16 * old + 0.15 * sc;
  } else if (k == 6) { // tiles of 15 cm
    vec2 g = fract(u * 6.0), e = min(g, 1.0 - g) * 150.0, id = mod(floor(u * 6.0), 6.0); float d = min(e.x, e.y), in_ = smoothstep(1.5, 2.6, d);
    a = mix(0.56 + 0.15 * noise(u * 60.0, vec2(60.0)), 0.95 + 0.09 * hash(id) - 0.05 * fbm(u, 6.0), in_); h = 1.3 * smoothstep(1.2, 4.0, d) + (hash(id + 3.0) - 0.5) * 0.9 * (g.x - 0.5) + (hash(id + 8.0) - 0.5) * 0.9 * (g.y - 0.5); r = mix(0.88, 0.2 + 0.13 * fbm(u, 5.0), in_);
  } else if (k == 7) { // cardboard
    float flute = sin(u.x * 6.2832 * 120.0), fibre = noise(vec2(u.x * 60.0, u.y * 160.0), vec2(60.0, 160.0));
    a = 0.92 + 0.02 * flute + 0.1 * fibre + 0.08 * (fbm(u, 4.0) - 0.5); h = 0.03 * flute + 1.2 * noise(u * 4.0, vec2(4.0)); r = 0.92;
  } else if (k == 8) { float n = noise(u * 120.0, vec2(120.0)), old = fbm(u, 4.0); a = 0.97 + 0.05 * old; h = 0.03 * n; r = 0.38 + 0.2 * old; } // smooth plastic
  else if (k == 9) { // rubber with studs
    vec2 q = fract(u * 16.0) - 0.5; float s = 1.0 - smoothstep(0.24, 0.33, length(q)); a = 0.86 + 0.16 * s + 0.12 * (fbm(u, 5.0) - 0.5); h = 0.9 * s; r = 0.86 - 0.18 * s;
  } else if (k == 10) { vec2 c = cells(u, 42.0); float w = smoothstep(0.0, 0.3, c.y - c.x), old = fbm(u, 4.0); a = 0.82 + 0.16 * w + 0.12 * old; h = 0.3 * w + 1.4 * old; r = 0.46 + 0.22 * old; } // leather
  return vec3(a, h, r);
}
vec4 grime(vec2 u) {
  vec2 bent = u + 0.07 * vec2(fbm(u + 0.13, 5.0) - 0.5, fbm(u + 0.61, 5.0) - 0.5);
  float big = fbm(bent, 4.0), mid = fbm(bent + 0.37, 9.0), spot = smoothstep(0.2, 0.05, cells(u, 14.0).x) * step(0.66, hash(floor(u * 7.0) + 2.0));
  float stain = clamp(smoothstep(0.42, 0.78, big * 0.6 + mid * 0.45) * 0.75 + spot * 0.55 * mid, 0.0, 1.0);
  float runs = noise(vec2(u.x * 70.0, u.y * 3.0), vec2(70.0, 3.0)) * noise(vec2(u.x * 23.0, u.y * 2.0), vec2(23.0, 2.0)); runs = smoothstep(0.3, 0.75, runs * 1.3);
  float marks = max(line(u, 4.0, 0.006), line(u + 0.31, 7.0, 0.008) * 0.6), pool = smoothstep(0.545, 0.6, fbm(bent + 0.7, 3.0));
  return vec4(stain, marks, runs, pool);
}
void main() {
  if (uLayer > ${GRIME}.0 - 0.5) { gl_FragColor = grime(vAt); return; }
  float e = 1.0 / 512.0, mm = uSize * 1000.0 * e; // the same step on every size of picture
  vec3 c = surf(vAt); float x = surf(fract(vAt + vec2(e, 0.0))).y, y = surf(fract(vAt + vec2(0.0, e))).y;
  vec2 n = clamp(vec2(c.y - x, c.y - y) / mm * 1.6, -1.0, 1.0);
  gl_FragColor = vec4(clamp(c.x / 1.5, 0.0, 1.0), n * 0.5 + 0.5, clamp(c.z, 0.04, 1.0));
}`;
