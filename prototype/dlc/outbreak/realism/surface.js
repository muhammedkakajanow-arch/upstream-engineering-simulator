// The surfaces of the realism edition (GLSL, pure text). Added to materials that three.js already draws: paint that
// is not one flat colour, rust that runs down walls, dirt and standing water on floors, and in the rooms the shade
// in the corners and the trim between wall, floor and ceiling. ILLUSTRATIVE (Class C) looks, fiction.
// uDetail (made by blender/build.py): r grain of the paint (height), g rust, b dirt.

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

/** Steel out in the weather. p, n: place and direction in the world. */
const OUTSIDE = `
  {
    vec3 n = normalize(vFxNrm), w = pow(abs(n), vec3(4.0));
    w /= w.x + w.y + w.z;
    vec3 p = vFxPos;
    vec3 near = texture2D(uDetail, p.zy / 1.7).rgb * w.x + texture2D(uDetail, p.xz / 1.7).rgb * w.y + texture2D(uDetail, p.xy / 1.7).rgb * w.z;
    vec3 wide = texture2D(uDetail, p.zy / 7.3 + 0.37).rgb * w.x + texture2D(uDetail, p.xz / 7.3 + 0.37).rgb * w.y + texture2D(uDetail, p.xy / 7.3 + 0.37).rgb * w.z;
    // water runs down: the same rust, drawn out from top to bottom
    float run = (texture2D(uDetail, vec2(p.z / 2.1, p.y / 9.0)).g * w.x + texture2D(uDetail, vec2(p.x / 2.1, p.y / 9.0)).g * w.z) * (1.0 - w.y);
    float up = smoothstep(0.75, 0.95, n.y);
    // small patches where the paint has given up, only in some places, and thin runs below them
    // rarer on large flat faces than low down near the sea, and never on the underside of a deck
    float low = 1.0 - smoothstep(-12.0, 2.0, p.y), under = smoothstep(0.5, 0.9, -n.y);
    float spot = smoothstep(0.8, 0.95, near.g) * smoothstep(0.7 - 0.1 * low, 0.88, wide.g) * (1.0 - under);
    float rust = clamp(spot + smoothstep(0.66, 0.95, run) * smoothstep(0.55, 0.82, wide.b) * 0.45, 0.0, 1.0) * uRust;
    float dirt = smoothstep(0.52, 0.86, wide.b * 0.7 + near.b * 0.45);
    diffuseColor.rgb *= (0.94 + 0.12 * wide.r) * (0.95 + 0.1 * near.r);
    diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.14, 0.058, 0.022) * (0.55 + near.r), rust * 0.55);
    diffuseColor.rgb *= 1.0 - dirt * mix(0.1, 0.16, up);
    rlWet = up * smoothstep(0.5, 0.62, wide.b * 0.8 + wide.r * 0.3) * uWet;
    diffuseColor.rgb *= 1.0 - 0.38 * rlWet;
    rlRough = (near.r - 0.5) * 0.3 + rust * 0.32 + dirt * 0.14;
    rlHeight = (near.r * 0.0012 + rust * near.g * 0.0014) * (1.0 - rlWet);
  }`;

/** A material of the platform that has the additions of the simulator already (vFxPos, vFxNrm). */
export function patchOutside(shader) {
  let f = after(shader.fragmentShader, 'common', HEAD);
  f = after(f, 'map_fragment', OUTSIDE);
  f = after(f, 'roughnessmap_fragment', '  roughnessFactor = mix(clamp(roughnessFactor + rlRough, 0.12, 1.0), 0.06, rlWet);');
  f = after(f, 'normal_fragment_maps', BUMP);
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
    let f = after(shader.fragmentShader, 'common', HEAD + '\nvarying vec3 rlRest; varying vec3 rlSide;');
    // the figure's own colour and roughness come first (people/model.js): the weave goes on top of them
    const set = 'roughnessFactor = pRough;';
    if (!f.includes(set)) throw new Error('realism: the shader of the figures has changed');
    f = f.replace(set, `${set}\n${fabric}\n  roughnessFactor = clamp(roughnessFactor + rlRough, 0.2, 1.0);`);
    f = after(f, 'normal_fragment_maps', BUMP);
    shader.fragmentShader = f;
  };
}
