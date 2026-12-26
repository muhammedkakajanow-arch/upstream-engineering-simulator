// Rock around the well from inside (ROADMAP 1h.2): the pictures of ./rocks.js on the pieces that
// ../subsurface.js builds. The attribute `layer` says which rock it is. ILLUSTRATIVE (Class C).
import * as THREE from 'three';
import { INTERVALS } from '../../geo/model.js';
import { yAt } from '../subsurface.js';
import { LIGHT_GLSL, TAIL_GLSL } from './rocks.js';

const EDGES = INTERVALS.slice(1).map((v) => yAt(v.from));

export function createWellRock({ rocks, rich = true }) {
  return new THREE.ShaderMaterial({
    side: THREE.DoubleSide,
    defines: rich ? { RICH: 1 } : {},
    uniforms: { rocks: { value: rocks }, edges: { value: EDGES } },
    vertexShader: /* glsl */`
      attribute float layer; varying vec3 vP; varying vec3 vN; varying float vLayer;
      void main() { vec4 w = modelMatrix * vec4(position, 1.0); vP = w.xyz; vN = mat3(modelMatrix) * normal; vLayer = layer; gl_Position = projectionMatrix * viewMatrix * w; }`,
    fragmentShader: /* glsl */`
      precision highp float; precision highp int; precision highp sampler2DArray;
      uniform sampler2DArray rocks; uniform float edges[${EDGES.length}];
      varying vec3 vP; varying vec3 vN; varying float vLayer;
      ${LIGHT_GLSL}
      vec4 rockAt(vec2 q, float l) { return texture(rocks, vec3(q / 6.2, l)); }
      void main() {
        float l = floor(vLayer + 0.5);
        vec3 n = normalize(vN), v = normalize(cameraPosition - vP);
        if (dot(n, v) < 0.0) n = -n;
        vec3 w = pow(abs(n), vec3(4.0)); w /= w.x + w.y + w.z;
        vec2 front = vP.xy + vec2(0.0, 0.05 * vP.z);
        vec4 a = rockAt(front, l) * w.z + rockAt(vP.zy + 1.7, l) * w.x + rockAt(vP.xz + 3.1, l) * w.y;
        vec3 c = a.rgb;
        #ifdef RICH
          vec4 b = texture(rocks, vec3(front / 23.0 + 0.31, l));
          c *= 0.70 + 0.52 * b.a;
          float base = rockAt(front, l).a;
          n = geoTilt(vP, n, rockAt(front + dFdx(front), l).a - base, rockAt(front + dFdy(front), l).a - base, 0.16 * w.z);
        #endif
        float px = fwidth(vP.y), seam = 0.0;
        for (int i = 0; i < ${EDGES.length}; i++) seam = max(seam, 1.0 - smoothstep(0.02 + px, 0.05 + 2.5 * px, abs(vP.y - edges[i])));
        c *= 1.0 - 0.6 * seam;
        float hole = step(length(vP.xz), 1.72) * step(vP.z, -0.01); // inside the bore it gets darker to the back
        float ao = mix(mix(0.55, 1.0, smoothstep(0.1, 0.75, a.a)), 0.42 + 0.3 * smoothstep(-1.6, 0.0, vP.z), hole);
        // the wall of rock fades out at the sides, the well stays in the light
        c *= mix(0.30, 1.0, 1.0 - smoothstep(7.0, 24.0, abs(vP.x)));
        gl_FragColor = vec4(geoLight(c, n, v, ao, 0.08 + 0.3 * hole), 1.0);
        ${TAIL_GLSL}
      }`,
  });
}
