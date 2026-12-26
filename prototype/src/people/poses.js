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
  // at a desk, a panel or a machine: the head down, the hands are led by the work (acts.js)
  work: pose({ lean: 0.10, curl: 0.14, pitch: 0.24, wide: 0.03, ...both(arm(0.40, 0.14, 0.42, 1.12, { palm: 1.15, grip: 0.4 }), arm(0.44, 0.16, 0.40, 1.05, { palm: 1.15, grip: 0.4 })) }),
  // over something that stands low
  bend: pose({ crouch: 0.10, lean: 0.42, curl: 0.30, pitch: 0.10, wide: 0.08, brow: -0.2, ...both(arm(0.80, 0.14, 0.30, 0.40, { grip: 0.7 })) }),
  squat: pose({ crouch: 0.40, lean: 0.36, curl: 0.34, pitch: 0.05, wide: 0.09, ...both(arm(0.75, 0.16, 0.35, 0.7, { grip: 0.5 })) }),
  // lifts from the floor with bent knees; carries beside the leg, or with both arms before the body
  lift: pose({ crouch: 0.46, lean: 0.4, curl: 0.16, pitch: 0.20, wide: 0.07, ...both(arm(0.70, 0.16, 0.3, 0.5, { grip: 0.4 })) }),
  load: pose({ side: -0.07, lean: 0.03, shrug: 0.02, swingArms: 0.7 }),
  loadBoth: pose({ lean: -0.05, curl: 0.02, wide: 0.02, swingArms: 0, sway: 0.4 }),
  talk: pose({ gesture: 1, ...both(arm(0.10, 0.12, 0.25, 0.62, { grip: 0.25 }), arm(0.16, 0.14, 0.3, 0.85, { grip: 0.2 })) }),
  // arms folded over the chest
  wait: pose({ curl: 0.06, wide: 0.03, ...both(arm(0.42, 0.10, 1.0, 1.72, { grip: 0.3 }), arm(0.36, 0.12, 1.05, 1.80, { grip: 0.3 })) }),
  // the thumbs in the belt
  hips: pose({ curl: 0.02, wide: 0.04, ...both(arm(-0.24, 0.42, 0.55, 1.35, { palm: 1.4, wrist: 0.5, grip: 0.5 })) }),
  sit: pose({ curl: 0.10, pitch: 0.12, wide: 0.06, sway: 0.4, ...both(arm(0.55, 0.12, 0.35, 1.2, { palm: 1.2, grip: 0.3 })) }),
  // reads or writes: the board in the left hand
  note: pose({ curl: 0.12, pitch: 0.34, lean: 0.02 }),
  // looks up to what hangs on the hook
  guide: pose({ curl: -0.02, pitch: -0.12, wide: 0.04 }),
};
