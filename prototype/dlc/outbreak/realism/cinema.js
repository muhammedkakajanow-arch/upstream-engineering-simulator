// The picture as a film camera would take it, for the realism edition: lamps and lit glass glow into the night air,
// contact shading where the tier allows it, and a grade of the finished picture (calmer colours, cool shadows, warm
// light, darker corners, a fine grain, colour fringes at the edges of the lens). The scene itself is not touched.
// ILLUSTRATIVE (Class C) looks.
import * as THREE from 'three';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import { ShaderPass } from 'three/examples/jsm/postprocessing/ShaderPass.js';

/** How strong each part is, by tier of the game. glow: of the lamps; fringe: of the lens, in parts of the picture. */
export const CINEMA = {
  medium: { samples: 2, glow: 0.5, radius: 0.55, threshold: 1.2, grain: 0.022, fringe: 0.0012, ao: false },
  high: { samples: 4, glow: 0.6, radius: 0.6, threshold: 1.1, grain: 0.02, fringe: 0.0016, ao: true },
};

/** The grade, on the finished picture (after tone mapping, in the colours of the screen). */
export const GRADE = {
  uniforms: { tDiffuse: { value: null }, uTime: { value: 0 }, uGrain: { value: 0.02 }, uFringe: { value: 0.0015 }, uAspect: { value: 1 } },
  vertexShader: 'varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
  fragmentShader: /* glsl */ `
    uniform sampler2D tDiffuse; uniform float uTime, uGrain, uFringe, uAspect; varying vec2 vUv;
    float hash(vec2 p) { p = fract(p * vec2(443.897, 441.423)); p += dot(p, p.yx + 19.19); return fract((p.x + p.y) * p.x); }
    void main() {
      vec2 c = vUv - 0.5, d = c * vec2(uAspect, 1.0);
      float r = length(d);
      // the lens: red and blue a little apart towards the edges
      vec2 shift = c * uFringe * r * 4.0;
      vec3 col = vec3(texture2D(tDiffuse, vUv + shift).r, texture2D(tDiffuse, vUv).g, texture2D(tDiffuse, vUv - shift).b);
      // calmer colours, a soft S of contrast
      float l = dot(col, vec3(0.2126, 0.7152, 0.0722));
      col = mix(vec3(l), col, 0.88);
      col = mix(col, col * col * (3.0 - 2.0 * col), 0.22);
      // cool in the shadows, warm in the light
      col *= mix(vec3(0.93, 0.98, 1.06), vec3(1.04, 1.0, 0.95), smoothstep(0.08, 0.7, l));
      // darker corners
      col *= 1.0 - 0.34 * smoothstep(0.38, 1.05, r);
      // fine grain, most in the dark
      float g = hash(gl_FragCoord.xy + fract(uTime * 7.31) * 113.0) - 0.5;
      col += g * uGrain * (1.2 - l);
      gl_FragColor = vec4(clamp(col, 0.0, 1.0), 1.0);
    }`,
};

/** Things that take no part in contact shading: they would throw dark frames. */
const seeThrough = (o) => o.isPoints || o.isLine || (o.material && (o.material.transparent || o.material.isShaderMaterial));

const CLEAN = 'vec4 cleanTexel(vec4 c, float top) { bvec4 bad = bvec4(!(c.r >= 0.0 && c.r < 6e4), !(c.g >= 0.0 && c.g < 6e4), !(c.b >= 0.0 && c.b < 6e4), false); return vec4(min(mix(c.rgb, vec3(0.0), vec3(bad.rgb)), vec3(top)), 1.0); }\n';
/** Puts the cleaning in front of the one line that reads the picture. */
export function usable(material, line, clean) {
  const s = material.fragmentShader;
  if (!s.includes(line)) throw new Error('the pass reads its picture in another way');
  material.fragmentShader = s.replace('void main()', CLEAN + 'void main()').replace(line, clean);
  material.needsUpdate = true;
}

/** renderer, scene, camera of the shell; tierName of the game; ao: the tier may shade contacts (a real graphics card). */
export async function createCinema({ renderer, scene, camera, tierName, ao = false }) {
  const look = CINEMA[tierName];
  if (!look) return null;
  const target = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples: look.samples });
  const composer = new EffectComposer(renderer, target);
  composer.addPass(new RenderPass(scene, camera));
  let shade = null;
  if (look.ao && ao) {
    const { GTAOPass } = await import('three/examples/jsm/postprocessing/GTAOPass.js');
    shade = new GTAOPass(scene, camera, 4, 4);
    shade.updateGtaoMaterial({ radius: 0.55, distanceExponent: 1.4, thickness: 1.2, scale: 1.15, samples: 12 });
    shade.updatePdMaterial({ lumaPhi: 10, depthPhi: 2, normalPhi: 3, radius: 5, rings: 2, samples: 12 });
    shade.blendIntensity = 0.95;
    const hidden = [];
    shade.overrideVisibility = () => { scene.traverseVisible((o) => { if (seeThrough(o)) hidden.push(o); }); for (const o of hidden) o.visible = false; };
    shade.restoreVisibility = () => { for (const o of hidden) o.visible = true; hidden.length = 0; };
    composer.addPass(shade);
  }
  const glow = new UnrealBloomPass(new THREE.Vector2(4, 4), look.glow, look.radius, look.threshold);
  composer.addPass(glow);
  const output = new OutputPass();
  composer.addPass(output);
  // a flame brighter than the format can hold, or a point that is not a number, would be smeared over the whole
  // picture by the glow and turn it black: both passes read only usable numbers, and no single point outshines
  // the glow of a lamp (the coarse steps of the glow would show as squares)
  usable(glow.materialHighPassFilter, 'vec4 texel = texture2D( tDiffuse, vUv );', 'vec4 texel = cleanTexel( texture2D( tDiffuse, vUv ), 4.0 );');
  usable(output.material, 'gl_FragColor = texture2D( tDiffuse, vUv );', 'gl_FragColor = cleanTexel( texture2D( tDiffuse, vUv ), 64.0 );');
  const grade = new ShaderPass(GRADE);
  grade.uniforms.uGrain.value = look.grain;
  grade.uniforms.uFringe.value = look.fringe;
  composer.addPass(grade);
  const size = new THREE.Vector2(), started = performance.now();
  let last = 0, slow = 0, long = 0;
  return {
    passes: composer.passes.length,
    /** True once the device has been too slow for these passes for some seconds on end: then the shell draws as before. */
    get tooSlow() { return slow > 6; },
    render() {
      const now = performance.now(), dt = last ? now - last : 0;
      last = now;
      if (dt > 0 && dt < 1000) { long += dt; if (long > 1000) { slow = dt > 48 ? slow + 1 : 0; long = 0; } } // about once a second
      renderer.getDrawingBufferSize(size);
      if (size.x !== target.width || size.y !== target.height || composer._width !== size.x) {
        composer.setPixelRatio(1);
        composer.setSize(size.x, size.y);
        glow.setSize(Math.max(1, size.x >> 1), Math.max(1, size.y >> 1)); // the glow is soft: half the picture is enough
      }
      grade.uniforms.uAspect.value = size.x / Math.max(1, size.y);
      grade.uniforms.uTime.value = (performance.now() - started) / 1000;
      composer.render();
    },
    dispose() { composer.dispose(); glow.dispose(); grade.dispose(); if (shade) shade.dispose(); target.dispose(); },
  };
}
