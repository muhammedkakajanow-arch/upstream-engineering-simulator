// Desander, desilter and centrifuge (ROADMAP 1h.7b): what the picture shows. The hands: panels.test.js.
import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import * as THREE from 'three';
import { moduleById } from '../src/ops/index.js';
import { OPS_VIEWS } from '../src/scene/opsBinding.js';
import { TIP_LOOK, createSolidsFlow } from '../src/scene/solidsFlow.js';
import { ASSETS } from './glb.js';

const solids = moduleById('solids');
const infoOf = (name) => JSON.parse(readFileSync(ASSETS + `equipment/${name}.json`, 'utf8'));

describe('the picture of the cleaning', () => {
  it('has a place for every part, and a model behind it', () => {
    for (const id of solids.parts) { const at = OPS_VIEWS.solids.parts[id].at, [model, name] = at.split(':'); expect(OPS_VIEWS.solids.models).toContain(model); expect(infoOf(model).anchors[name], at).toBeTruthy(); }
  });
  const flow = createSolidsFlow(infoOf('hydrocyclones').flow, infoOf('centrifuge').flow), NONE = { tip1: 'none', tip2: 'none', flow1: 0, flow2: 0, cake: 0 };
  const settle = (fx, n = 200) => { for (let i = 0; i < n; i++) flow.set({ ...NONE, ...fx }, 1 / 30); };
  const width = (mesh) => { const p = mesh.geometry.attributes.position.array; let r = 0; for (let i = 0; i < p.length; i += 3) r = Math.max(r, Math.hypot(p[i], p[i + 2])); return r; };
  it('shows a wide spray, a thin rope, and nothing while the pumps stand', () => {
    const [big, small] = flow.parts.bank;
    settle({ tip1: 'spray', flow1: 1 });
    const spray = width(big.mesh);
    expect(big.mesh.visible).toBe(true);
    expect(small.mesh.visible).toBe(false);
    settle({ tip1: 'rope', flow1: 1 });
    expect(width(big.mesh)).toBeLessThan(spray * 0.6);
    settle({});
    expect(big.mesh.visible || flow.parts.trough.mesh.visible || flow.paste.bed[0].mesh.visible).toBe(false);
    expect(flow.parts.grit.mesh.count).toBe(0);
  });
  it('knows a look for every state of a tip', () => {
    for (const how of ['spray', 'rope', 'wet', 'plugged']) expect(TIP_LOOK[how], how).toBeTruthy();
  });
  it('lets the paste slide down the chute into the bin, never beside it', () => {
    settle({ cake: 1 });
    const m = new THREE.Matrix4(), p = new THREE.Vector3(), { lumps } = flow.paste, chute = infoOf('centrifuge').flow.chute;
    expect(lumps.mesh.count).toBeGreaterThan(20);
    let low = Infinity;
    for (let i = 0; i < lumps.mesh.count; i++) {
      lumps.mesh.getMatrixAt(i, m);
      p.setFromMatrixPosition(m);
      expect(Math.abs(p.x - chute[0][0])).toBeLessThan(0.16);
      expect(p.z).toBeGreaterThan(chute[0][2] - 0.01);
      expect(p.z).toBeLessThan(chute[2][2] + 0.2);
      low = Math.min(low, p.y);
    }
    expect(low).toBeLessThan(chute[2][1]);
  });
});
