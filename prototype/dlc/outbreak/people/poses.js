// What the body does in a situation: plain numbers that the motion (motion.js) moves towards, so every
// change is smooth. Radians and metres. swing: arm forwards, out: away from the body, roll: elbow
// inwards, elbow: bend, palm: turn of the hand (0 thumb forwards .. 1.5 back of the hand forwards), wrist: bend of the hand, grip: 0 open hand .. 1 fist.
const arm = (swing, out, roll, elbow, more = {}) => ({ swing, out, roll, elbow, palm: 0.75, wrist: 0, grip: 0.35, ...more });
const both = (a, b = a) => ({ left: a, right: b });

export const NEUTRAL = {
  crouch: 0, lean: 0, side: 0, twist: 0, curl: 0.04, pitch: 0, yaw: 0, roll: 0, shrug: 0,
  ...both(arm(0.03, 0.10, 0.10, 0.22), arm(0.01, 0.11, 0.12, 0.26)),
  jaw: 0, lid: 0, brow: 0, // face: mouth open, eyes shut, brows up (+) or down (-)
  breath: 1, sway: 1, shiver: 0, swingArms: 1, wide: 0, limp: 0, gesture: 0,
};
const pose = (p) => ({ ...NEUTRAL, ...p });

export const POSES = {
  idle: pose({}),
  // at a desk or a panel: both hands in front, the head down
  work: pose({ lean: 0.10, curl: 0.14, pitch: 0.24, ...both(arm(0.40, 0.14, 0.42, 1.12, { palm: 1.15, grip: 0.4 }), arm(0.44, 0.16, 0.40, 1.05, { palm: 1.15, grip: 0.4 })) }),
  talk: pose({ gesture: 1, ...both(arm(0.10, 0.12, 0.25, 0.62, { grip: 0.25 }), arm(0.16, 0.14, 0.3, 0.85, { grip: 0.2 })) }),
  // arms folded over the chest
  wait: pose({ curl: 0.08, ...both(arm(0.42, 0.10, 1.0, 1.72, { grip: 0.3 }), arm(0.36, 0.12, 1.05, 1.80, { grip: 0.3 })) }),
  fear: pose({ crouch: 0.05, lean: -0.06, curl: 0.22, shrug: 0.10, brow: 0.9, lid: -0.25, jaw: 0.10, breath: 2.2, shiver: 0.6, ...both(arm(0.55, 0.10, 0.75, 2.0, { grip: 0.8 }), arm(0.45, 0.10, 0.85, 1.9, { grip: 0.7 })) }),
  panic: pose({ lean: 0.10, curl: 0.12, shrug: 0.12, brow: 1, lid: -0.3, jaw: 0.25, breath: 3, shiver: 0.4, ...both(arm(0.3, 0.2, 0.5, 1.6, { grip: 0.1 })) }),
  // out of breath, hands on the knees
  spent: pose({ crouch: 0.10, lean: 0.62, curl: 0.35, pitch: 0.30, jaw: 0.18, breath: 3, lid: 0.35, wide: 0.05, ...both(arm(0.72, 0.16, 0.35, 0.30)) }),
  ill: pose({ lean: 0.06, curl: 0.34, pitch: 0.28, roll: 0.10, shrug: 0.06, lid: 0.45, brow: 0.4, breath: 1.7, shiver: 0.25, ...both(arm(0.28, 0.06, 0.95, 1.55, { grip: 0.3 }), arm(0.02, 0.10, 0.2, 0.28)) }),
  // keeps somebody away with both hands
  ward: pose({ lean: -0.10, curl: 0.06, shrug: 0.08, brow: 0.5, lid: -0.15, breath: 1.6, wide: 0.03, ...both(arm(0.95, 0.12, 0.25, 0.75, { palm: 1.5, wrist: -0.9, grip: 0.05 }), arm(1.05, 0.14, 0.25, 0.65, { palm: 1.5, wrist: -0.9, grip: 0.05 })) }),
  // stands too still
  still: pose({ curl: 0.02, pitch: 0.06, sway: 0.12, breath: 0.4, lid: -0.05, ...both(arm(0.0, 0.05, 0.03, 0.07, { grip: 0.12 })) }),
  // a hand lifted beside the head and kept there
  hail: pose({ curl: 0.02, sway: 0.12, breath: 0.4, left: arm(0.0, 0.05, 0.03, 0.07, { grip: 0.12 }), right: arm(1.0, 0.12, -0.5, 1.85, { palm: 1.2, grip: 0.02 }) }),
  // shows the palm of the left hand
  show: pose({ curl: 0.04, pitch: 0.10, sway: 0.12, breath: 0.4, lid: -0.05, left: arm(0.62, 0.10, 0.35, 0.95, { palm: -1.25, wrist: -0.25, grip: 0.0 }), right: arm(0.0, 0.05, 0.03, 0.07, { grip: 0.12 }) }),
  // lies in bed
  bed: pose({ curl: 0, pitch: 0.05, lid: 0.55, brow: 0.2, breath: 1.7, sway: 0.3, ...both(arm(0.10, 0.14, 0.95, 1.15, { grip: 0.25, palm: 1.0 }), arm(-0.08, 0.12, 0.05, 0.06)) }),
  // stands with the face to the wall and does not move
  wall: pose({ curl: 0.16, pitch: 0.48, sway: 0.25, breath: 0.35, lid: 0.0, ...both(arm(-0.02, 0.05, 0.02, 0.06, { grip: 0.10 })) }),
  // the one in the corridor
  stray: pose({ lean: 0.08, curl: 0.24, side: 0.09, pitch: 0.12, roll: 0.30, yaw: 0.12, sway: 0.45, breath: 0.6, lid: 0.05, jaw: 0.10, limp: 1, swingArms: 0.25, ...both(arm(0.02, 0.07, 0.05, 0.10, { grip: 0.12 }), arm(0.20, 0.10, 0.45, 0.85, { wrist: 0.7, grip: 0.2 })) }),
  hark: pose({ lean: 0.02, curl: 0.12, side: -0.05, pitch: -0.10, roll: -0.42, sway: 0.1, breath: 0.2, lid: -0.15, jaw: 0.14, limp: 1, ...both(arm(-0.05, 0.10, 0.05, 0.12, { grip: 0.05 }), arm(0.12, 0.12, 0.3, 0.6, { wrist: 0.5, grip: 0.1 })) }),
  chase: pose({ lean: 0.34, curl: 0.20, pitch: -0.30, roll: 0.12, jaw: 0.42, lid: -0.3, brow: -0.8, breath: 2, limp: 0.35, swingArms: 0.5, ...both(arm(0.75, 0.22, 0.25, 0.62, { grip: -0.1 }), arm(0.95, 0.20, 0.30, 0.55, { grip: -0.1 })) }),
  sneak: pose({ crouch: 0.26, lean: 0.34, curl: 0.18, pitch: -0.28, swingArms: 0.35, wide: 0.04, ...both(arm(0.25, 0.20, 0.35, 1.15), arm(0.35, 0.18, 0.35, 1.25)) }),
  hide: pose({ crouch: 0.46, lean: 0.42, curl: 0.45, pitch: -0.25, shrug: 0.08, breath: 1.8, lid: -0.1, ...both(arm(0.55, 0.10, 0.6, 1.7)) }),
  // the right hand holds a lamp before the body
  torch: pose({ ...both(arm(0.03, 0.10, 0.10, 0.25), arm(0.22, 0.10, 0.30, 1.38, { grip: 0.95, palm: 0.1 })) }),
};
