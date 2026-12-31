// The surfaces of the realism edition (GLSL, pure text). Added to materials that three.js already draws: paint that
// is not one flat colour, rust that runs down walls, dirt and standing water on floors, and in the rooms the shade
// in the corners and the trim between wall, floor and ceiling. ILLUSTRATIVE (Class C) looks, fiction.
// uDetail (made by blender/build.py): r grain of the paint (height), g rust, b dirt. uSteelN, uSteelA: see OUTSIDE.

const after = (source, chunk, code) => {
  if (!source.includes(`#include <${chunk}>`)) throw new Error('realism: shader chunk not found: ' + chunk);
  return source.replace(`#include <${chunk}>`, `#include <${chunk}>\n${code}`);
};

const HEAD = `
uniform sampler2D uDetail; uniform float uRust; uniform float uWet;
float rlHeight = 0.0, rlRough = 0.0, rlWet = 0.0;`;

/** The surface is turned by the grain of the picture: the slope on the screen is enough, no tangents are needed. */
const BUMP = `
  {
    vec3 rlX = dFdx(-vViewPosition), rlY = dFdy(-vViewPosition), rlA = cross(rlY, normal), rlB = cross(normal, rlX);
    float rlD = dot(rlX, rlA);
    vec2 rlS = vec2(dFdx(rlHeight), dFdy(rlHeight));
    if (abs(rlD) > 1e-12) normal = normalize(abs(rlD) * normal - sign(rlD) * (rlS.x * rlA + rlS.y * rlB));
  }`;

/**
 * Steel out in the weather. p, n: place and direction in the world. The pictures of blender/build.py lie on it from
 * three sides, 1.2 m to a repeat: uSteelN rg slope, b roughness; uSteelA r wear of the paint, g chips, b grime.
 */
const OUTSIDE = `
  {
    vec3 n = vFxNrm / max(length(vFxNrm), 1e-4), w = pow(abs(n), vec3(4.0));
    w /= max(w.x + w.y + w.z, 1e-4);
    vec3 p = vFxPos, q = p / 1.2;
    vec4 nx = texture2D(uSteelN, q.zy), ny = texture2D(uSteelN, q.xz), nz = texture2D(uSteelN, q.xy);
    vec3 a = texture2D(uSteelA, q.zy).rgb * w.x + texture2D(uSteelA, q.xz).rgb * w.y + texture2D(uSteelA, q.xy).rgb * w.z;
    float rough = nx.b * w.x + ny.b * w.y + nz.b * w.z;
    vec3 wide = texture2D(uDetail, p.zy / 5.3 + 0.37).rgb * w.x + texture2D(uDetail, p.xz / 5.3 + 0.37).rgb * w.y + texture2D(uDetail, p.xy / 5.3 + 0.37).rgb * w.z;
    // water runs down: the same rust, drawn out from top to bottom
    float run = (texture2D(uDetail, vec2(p.z / 2.1, p.y / 9.0)).g * w.x + texture2D(uDetail, vec2(p.x / 2.1, p.y / 9.0)).g * w.z) * (1.0 - w.y);
    float up = smoothstep(0.75, 0.95, n.y), under = smoothstep(0.5, 0.9, -n.y);
    float paint = step(uKind, 0.5), metal = step(0.5, uKind) * step(uKind, 1.5), own = step(2.5, uKind);
    vec2 sx = (nx.rg - 0.5), sy = (ny.rg - 0.5), sz = (nz.rg - 0.5);
    rlBend = (w.x * vec3(0.0, sx.y, sx.x) + w.y * vec3(sy.x, 0.0, sy.y) + w.z * vec3(sz.x, sz.y, 0.0)) * (paint * 0.95 + metal * 0.35 + step(1.5, uKind) * step(uKind, 2.5) * 0.3);
    // paint that has faded and been rubbed, as on a photographed plate
    diffuseColor.rgb *= mix(1.0, 0.62 + 0.76 * a.r, paint * 0.9 + metal * 0.35 + 0.1);
    diffuseColor.rgb *= 0.93 + 0.14 * wide.r;
    // chips down to the metal and the rust below it, gathered in some places only
    float chip = a.g * smoothstep(0.42, 0.66, wide.b) * paint * (1.0 - under);
    vec3 bare = mix(vec3(0.2, 0.19, 0.18), vec3(0.15, 0.062, 0.022), smoothstep(0.35, 0.65, wide.g));
    float rust = clamp(smoothstep(0.66, 0.95, run) * smoothstep(0.55, 0.82, wide.b), 0.0, 1.0) * uRust * (1.0 - under);
    diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.14, 0.058, 0.022) * (0.5 + a.r), rust * 0.6);
    diffuseColor.rgb = mix(diffuseColor.rgb, bare, chip);
    float dirt = smoothstep(0.5, 0.85, a.b * 0.6 + wide.b * 0.5);
    diffuseColor.rgb *= 1.0 - dirt * mix(0.22, 0.14, max(up, own));
    rlWet = up * smoothstep(0.5, 0.62, wide.b * 0.8 + wide.r * 0.3) * uWet;
    diffuseColor.rgb *= 1.0 - 0.38 * rlWet;
    rlBare = chip * (1.0 - smoothstep(0.35, 0.65, wide.g));
    rlPaint = paint * (1.0 - chip);
    rlRough = (rough - 0.5) * (paint * 0.55 + metal * 0.4 + 0.12) + rust * 0.35 + dirt * 0.22 + chip * 0.18;
  }`;

/** A material of the platform that has the additions of the simulator already (vFxPos, vFxNrm). */
export function patchOutside(shader) {
  let f = after(shader.fragmentShader, 'common', HEAD + '\nuniform sampler2D uSteelN; uniform sampler2D uSteelA; uniform float uKind;\nfloat rlBare = 0.0, rlPaint = 0.0; vec3 rlBend = vec3(0.0);');
  f = after(f, 'color_fragment', OUTSIDE);
  // sprayed paint on steel shines a little: lower than the flat value of the models
  f = after(f, 'roughnessmap_fragment', '  roughnessFactor = mix(clamp(mix(roughnessFactor, 0.36, rlPaint) + rlRough, 0.12, 1.0), 0.05, rlWet);');
  f = after(f, 'metalnessmap_fragment', '  metalnessFactor = mix(metalnessFactor, 0.85, rlBare);');
  f = after(f, 'normal_fragment_maps', '  normal = normalize(normal + (viewMatrix * vec4(rlBend * (1.0 - rlWet), 0.0)).xyz);');
  shader.fragmentShader = f;
}

/** The rooms (place/shader.js): vPlace, vSide are along the axes of the room, uRoom and uFloor say where it ends. */
const INSIDE = `
  {
    vec4 rlR = uRoom[vRoom];
    vec3 side = abs(vSide);
    float low = vPlace.y - uFloor[vRoom].x, high = uFloor[vRoom].y - vPlace.y;
    float dx = min(vPlace.x - rlR.x, rlR.y - vPlace.x), dz = min(vPlace.z - rlR.z, rlR.w - vPlace.z);
    float wall = 1.0 - step(0.4, side.y), floor_ = step(0.6, vSide.y) * step(low, 0.06);
    vec2 at = side.y > 0.6 ? vPlace.xz : side.x > side.z ? vPlace.zy : vPlace.xy;
    vec3 d = texture2D(uDetail, at / 1.9).rgb, far = texture2D(uDetail, at / 5.3 + 0.21).rgb;
    // the corners keep the light out
    float shade = 1.0;
    if (side.x < 0.6) shade *= 1.0 - 0.42 * (1.0 - smoothstep(0.0, 0.4, abs(dx)));
    if (side.z < 0.6) shade *= 1.0 - 0.42 * (1.0 - smoothstep(0.0, 0.4, abs(dz)));
    if (side.y < 0.6) shade *= (1.0 - 0.4 * (1.0 - smoothstep(0.0, 0.34, abs(low)))) * (1.0 - 0.32 * (1.0 - smoothstep(0.0, 0.3, abs(high))));
    diffuseColor.rgb *= shade * (0.97 + 0.06 * d.r);
    float atWall = step(min(side.x > side.z ? abs(dx) : abs(dz), 1.0), 0.07) * wall;
    if (atWall > 0.5) {
      float skirt = 1.0 - smoothstep(0.095, 0.101, low), lip = smoothstep(0.086, 0.092, low) * skirt, cornice = 1.0 - smoothstep(0.05, 0.056, high);
      diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.03, 0.033, 0.035), skirt * 0.9);
      diffuseColor.rgb += lip * 0.09 + cornice * 0.05;
      // where boots, bags and trolleys go by
      float scuff = smoothstep(0.55, 0.85, texture2D(uDetail, vec2(at.x / 1.3, at.y / 0.35)).b) * (1.0 - smoothstep(0.25, 1.1, low));
      diffuseColor.rgb *= 1.0 - 0.18 * scuff * (1.0 - skirt);
      // lining panels: a joint every 1.2 m
      float joint = 1.0 - smoothstep(0.003, 0.008, abs(fract(at.x / 1.2) - 0.5) * 1.2);
      diffuseColor.rgb *= 1.0 - 0.32 * joint * (1.0 - skirt);
    }
    // ceiling tiles in their frame, and seams of the floor covering
    float roof = step(0.6, -vSide.y) * step(high, 0.08);
    vec2 tile = abs(fract(vPlace.xz / 0.6) - 0.5) * 0.6, seam = abs(fract(vPlace.xz / 1.8) - 0.5) * 1.8;
    diffuseColor.rgb *= 1.0 - 0.3 * roof * (1.0 - smoothstep(0.006, 0.012, min(tile.x, tile.y)));
    diffuseColor.rgb *= 1.0 - 0.22 * floor_ * (1.0 - smoothstep(0.003, 0.007, min(seam.x, seam.y)));
    float worn = floor_ * smoothstep(0.45, 0.75, far.b * 0.7 + d.b * 0.4);
    diffuseColor.rgb *= 1.0 - 0.18 * worn;
    sRough = clamp(sRough + (d.r - 0.5) * 0.08 + worn * 0.18, 0.05, 1.0);
    rlHeight = d.r * 0.00025;
  }`;

/** A room material, after patchRoom of place/shader.js. */
export function patchInside(shader) {
  let f = after(shader.fragmentShader, 'common', HEAD);
  // after the surfaces of the game, and before roughness and direction are taken over
  if (!f.includes('#include <roughnessmap_fragment>')) throw new Error('realism: shader chunk not found: roughnessmap_fragment');
  f = f.replace('#include <roughnessmap_fragment>', `${INSIDE}\n#include <roughnessmap_fragment>`);
  f = after(f, 'normal_fragment_maps', BUMP);
  shader.fragmentShader = f;
}

/** A figure (people/model.js): vKind says what a point is: skin, cloth, leather. */
export function patchPerson(fabric) {
  return function patchFigure(shader) {
    shader.vertexShader = after(after(shader.vertexShader, 'common', 'varying vec3 rlRest; varying vec3 rlSide;'), 'begin_vertex', '  rlRest = position; rlSide = objectNormal;');
    let f = after(shader.fragmentShader, 'common', HEAD + '\nvarying vec3 rlRest; varying vec3 rlSide; uniform float uGloves;');
    // the figure's own colour and roughness come first (people/model.js): the weave goes on top of them
    const set = 'roughnessFactor = pRough;';
    if (!f.includes(set)) throw new Error('realism: the shader of the figures has changed');
    f = f.replace(set, `${set}\n${fabric}\n  roughnessFactor = clamp(roughnessFactor + rlRough, 0.2, 1.0);`);
    f = after(f, 'normal_fragment_maps', BUMP);
    shader.fragmentShader = f;
  };
}
