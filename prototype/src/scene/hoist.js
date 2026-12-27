// Drill pipe with its joints, drill lines and rotary hose of a rig: they follow the traveling block.
// Shared by the land rig (./rig.js) and the jack-up rig (./offshore/jackup.js). Presentation only.
import * as THREE from 'three';
import { STAND } from './standPose.js';

const JOINT = STAND.length / 3; // from one joint to the next: three pipes make a stand

/** layout: { floorY, crownY, gooseneck, topDrive: { hoseEnd, sheaveY, nominalY } } in metres. */
export function createHoist({ parent, layout, wireMat }) {
  const pipeMat = new THREE.MeshStandardMaterial({ color: 0x3d4450, metalness: 0.6, roughness: 0.45 });
  const pipe = new THREE.Mesh(new THREE.CylinderGeometry(0.064, 0.064, 1, 10), pipeMat), string = new THREE.Group();
  pipe.castShadow = true;
  parent.add(string);
  string.add(pipe);
  // thicker ends of the pipes; the white marks show that the string turns
  const joints = Array.from({ length: 4 }, (_, i) => {
    const j = new THREE.Group();
    const body = new THREE.Mesh(new THREE.CylinderGeometry(0.088, 0.088, 0.5, 14), pipeMat);
    const mark = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.34, 0.012), new THREE.MeshStandardMaterial({ color: 0xe8e6de, roughness: 0.7 }));
    mark.position.z = 0.088;
    body.castShadow = true;
    j.add(body, mark);
    if (i) { const pin = new THREE.Mesh(new THREE.CylinderGeometry(0.088, 0.088, STAND.pin, 14), pipeMat); pin.position.y = 0.25 + STAND.pin / 2; j.add(pin); } // lower end of the pipe above
    string.add(j);
    return j;
  });
  const lines = [];
  for (let i = 0; i < 6; i++) {
    const l = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 1, 5), wireMat);
    l.userData.z = -0.5 + 0.2 * i;
    lines.push(l);
    parent.add(l);
  }
  const g = new THREE.Vector3(...layout.gooseneck);
  const h = new THREE.Vector3(...layout.topDrive.hoseEnd).add(new THREE.Vector3(0, layout.topDrive.nominalY, 0));
  const hoseAt = (y) => {
    const end = new THREE.Vector3(h.x, y + layout.topDrive.hoseEnd[1], h.z), low = Math.max(layout.floorY + 2.6, Math.min(g.y, end.y) - 5.2);
    return new THREE.CatmullRomCurve3([g, new THREE.Vector3(g.x + 0.3, g.y - (g.y - low) * 0.8, g.z + 0.5), new THREE.Vector3((g.x + end.x) / 2, low, (g.z + end.z) / 2), new THREE.Vector3(end.x - 0.6, end.y - (end.y - low) * 0.75, end.z - 0.45), end]);
  };
  const curve = hoseAt(layout.topDrive.nominalY);
  let hoseY = layout.topDrive.nominalY;
  const hose = new THREE.Mesh(new THREE.TubeGeometry(curve, 48, 0.07, 8), new THREE.MeshStandardMaterial({ color: 0x1e1f21, roughness: 0.8 }));
  hose.castShadow = true;
  parent.add(hose);

  return {
    curve, string, // string: pipe and joints, to be left out where nothing hangs in the well
    /** block: height of the block; string: top of the drill string; turn: its angle in radians. */
    update(block, string, turn) {
      if (Math.abs(block - hoseY) > 0.12) { // the hose follows the block
        hoseY = block;
        hose.geometry.dispose();
        hose.geometry = new THREE.TubeGeometry(hoseAt(block), 48, 0.07, 8);
      }
      const bottom = layout.floorY + 0.2;
      pipe.scale.y = Math.max(0.01, string - bottom);
      pipe.position.set(0, (string + bottom) / 2, 0);
      joints.forEach((j, i) => {
        j.position.y = string - 0.25 - i * JOINT;
        j.visible = j.position.y > bottom + 0.1;
        j.rotation.y = turn;
      });
      const sheave = block + layout.topDrive.sheaveY, crown = layout.crownY + 0.75;
      for (const l of lines) {
        l.scale.y = crown - sheave;
        l.position.set(-0.1, (crown + sheave) / 2, l.userData.z);
      }
    },
  };
}
