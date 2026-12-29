// Wood and worn steel of the geological views (ROADMAP 1h.9d), drawn by the shader from the place on the part:
// no picture to load. Put into the standard materials of three.js. Fine detail: qualities 'high' and 'medium'.
const NOISE = /* glsl */`
  float sHash(vec3 p) { p = fract(p * vec3(0.1031, 0.1030, 0.0973)); p += dot(p, p.yxz + 33.33); return fract((p.x + p.y) * p.z); }
  float sNoise(vec3 p) {
    vec3 i = floor(p), f = p - i; f *= f * (3.0 - 2.0 * f);
    return mix(mix(mix(sHash(i), sHash(i + vec3(1, 0, 0)), f.x), mix(sHash(i + vec3(0, 1, 0)), sHash(i + vec3(1, 1, 0)), f.x), f.y),
      mix(mix(sHash(i + vec3(0, 0, 1)), sHash(i + vec3(1, 0, 1)), f.x), mix(sHash(i + vec3(0, 1, 1)), sHash(i + vec3(1, 1, 1)), f.x), f.y), f.z);
  }`;

function patch(material, key, vertex, fragment) {
  material.onBeforeCompile = (s) => {
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vAt, vFace; varying float vPart;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvAt = position; vFace = normal; vPart = 0.0;\n' + vertex);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vAt, vFace; varying float vPart; float geoMetal = 1.0;' + NOISE)
      .replace('#include <metalnessmap_fragment>', '#include <metalnessmap_fragment>\nmetalnessFactor *= geoMetal;')
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\n' + fragment);
  };
  material.customProgramCacheKey = () => 'geo-' + key;
  return material;
}

/** Sawn boards. The mesh is instanced: a unit cube scaled to each board; the grain runs along its longest side. */
export function sawnWood(material) {
  return patch(material, 'wood', /* glsl */`
    #ifdef USE_INSTANCING
      vec3 size = vec3(length(instanceMatrix[0].xyz), length(instanceMatrix[1].xyz), length(instanceMatrix[2].xyz));
      vAt = position * size; vPart = instanceMatrix[3].x * 3.7 + instanceMatrix[3].z * 5.3 + instanceMatrix[3].y;
      if (size.z > size.x) { vAt = vAt.zyx; vFace = vFace.zyx; }
    #endif`, /* glsl */`
    {
      vec3 q = vAt + vec3(vPart * 7.0, vPart * 3.0, 0.0);
      float cut = step(0.6, abs(vFace.x));                              // the end of a board: rings, darker
      float bend = sNoise(vec3(q.x * 0.55, q.yz * 2.2)) + 0.35 * sNoise(vec3(q.x * 1.7, q.yz * 6.0));
      float ring = 0.5 + 0.5 * sin((q.y * 1.3 + q.z) * mix(44.0, 60.0, cut) + bend * 11.0);
      float fibre = sNoise(vec3(q.x * 3.0, q.yz * 95.0));
      float knot = smoothstep(0.80, 0.93, sNoise(vec3(q.x * 1.25, q.yz * 3.4 + 9.0))) * (1.0 - cut);
      float tone = 0.74 + 0.30 * ring * ring + 0.20 * (fibre - 0.5) - 0.42 * knot - 0.26 * cut;
      tone *= 0.84 + 0.28 * sNoise(q * 1.4 + 4.0);                      // stained by water and mud
      diffuseColor.rgb = mix(diffuseColor.rgb, vec3(dot(diffuseColor.rgb, vec3(0.34))) * vec3(1.06, 1.0, 0.92), 0.30) * tone;
      roughnessFactor = clamp(roughnessFactor + 0.12 * (0.5 - ring), 0.55, 1.0);
    }`);
}

/** Steel that has been turning in rock: scored around its axis, dull and bright patches, a trace of dried mud. */
export function wornSteel(material) {
  return patch(material, 'steel', '', /* glsl */`
    {
      float around = atan(vAt.x, vAt.z), out1 = length(vAt.xz);
      float score = sNoise(vec3(around * 1.6, vAt.y * 74.0, out1 * 3.0)) * 0.6 + sNoise(vec3(around * 4.0, vAt.y * 190.0, 5.0)) * 0.4;
      float side = smoothstep(0.85, 0.35, abs(vFace.y));                // faces that rub on the wall
      float patchy = sNoise(vAt * 4.2) * 0.65 + sNoise(vAt * 11.0) * 0.35;
      vec3 m = vAt * vec3(3.1, 0.9, 3.1) + 7.0;                          // the mud flows upwards and leaves streaks
      float mud = smoothstep(0.50, 0.86, sNoise(m) * 0.45 + sNoise(m * 2.7) * 0.25 + sNoise(m * 7.3) * 0.17 + sNoise(m * 21.0) * 0.13);
      float bright = 0.80 + 0.34 * patchy + side * 0.44 * (score - 0.5);
      diffuseColor.rgb = mix(diffuseColor.rgb * bright, vec3(0.105, 0.094, 0.080), 0.75 * mud);
      roughnessFactor = clamp(mix(roughnessFactor + 0.34 * (0.5 - patchy) + side * 0.30 * (0.5 - score), 0.92, mud), 0.24, 1.0);
      geoMetal = 1.0 - 0.85 * mud;
    }`);
}
