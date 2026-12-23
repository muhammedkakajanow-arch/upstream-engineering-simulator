// Contact shading on the screen (ground-truth ambient occlusion) for the high tier (ROADMAP 1e.3).
// Fetched only when that tier is used. Smoke, glass, lights and other see-through things take no
// part in the shading pass; they would throw dark frames.
import * as THREE from 'three';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { GTAOPass } from 'three/examples/jsm/postprocessing/GTAOPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';

const seeThrough = (o) => o.isPoints || o.isLine || (o.material && (o.material.transparent || o.material.isShaderMaterial));

export function createPost(renderer, scene, camera) {
  const target = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples: 4 });
  const composer = new EffectComposer(renderer, target);
  const ao = new GTAOPass(scene, camera, 4, 4);
  ao.updateGtaoMaterial({ radius: 0.55, distanceExponent: 1.4, thickness: 1.2, scale: 1.15, samples: 12 });
  ao.updatePdMaterial({ lumaPhi: 10, depthPhi: 2, normalPhi: 3, radius: 5, rings: 2, samples: 12 });
  ao.blendIntensity = 0.95;
  const hidden = [];
  ao.overrideVisibility = () => { scene.traverseVisible((o) => { if (seeThrough(o)) hidden.push(o); }); for (const o of hidden) o.visible = false; };
  ao.restoreVisibility = () => { for (const o of hidden) o.visible = true; hidden.length = 0; };
  composer.addPass(new RenderPass(scene, camera));
  composer.addPass(ao);
  composer.addPass(new OutputPass());
  const size = new THREE.Vector2();
  return {
    render() {
      renderer.getDrawingBufferSize(size);
      if (size.x !== target.width || size.y !== target.height || composer._width !== size.x) {
        composer.setPixelRatio(1);
        composer.setSize(size.x, size.y);
      }
      composer.render();
    },
    dispose() { composer.dispose(); ao.dispose(); },
  };
}
