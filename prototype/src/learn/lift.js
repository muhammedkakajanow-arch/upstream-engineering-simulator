// Motion of the three artificial-lift systems of the production area (ROADMAP 1i). Pure functions: no three.js, no DOM.
// ILLUSTRATIVE (Class C): a teaching motion. Nothing here computes a rate, a load, a pressure or an efficiency.

/**
 * Beam pumping unit: beam angle for a crank angle (rad). linkage from srp_unit.json (extra.linkage):
 * saddle [x, y], front (saddle to horsehead face), eq [x, y] (saddle to equalizer bearing at rest), crank_at [x, y],
 * crank (radius), pitman (length). x towards the well, y up. Returns the beam angle phi (+ = horsehead up), the crank
 * pin, the equalizer bearing and the rise of the polished rod (m, front * phi: the rope runs on the arc of the horsehead).
 */
export function beamPose(L, theta) {
  const [sx, sy] = L.saddle, [qx, qy] = L.eq, [ox, oy] = L.crank_at;
  const px = ox + L.crank * Math.cos(theta), py = oy + L.crank * Math.sin(theta);
  let phi = 0;
  for (let i = 0; i < 30; i++) {
    const c = Math.cos(phi), s = Math.sin(phi);
    const ex = sx + qx * c - qy * s, ey = sy + qx * s + qy * c;
    const d = Math.hypot(ex - px, ey - py);
    const f = d - L.pitman;
    const dex = -qx * s - qy * c, dey = qx * c - qy * s;
    const df = ((ex - px) * dex + (ey - py) * dey) / Math.max(1e-9, d);
    const step = f / df;
    phi -= step;
    if (Math.abs(step) < 1e-10) break;
  }
  const c = Math.cos(phi), s = Math.sin(phi);
  return { phi, pin: [px, py], eq: [sx + qx * c - qy * s, sy + qx * s + qy * c], rod: L.front * phi };
}

/** Stroke of the polished rod over one turn of the crank: [lowest, highest] rise (m). */
export function beamStroke(L, n = 360) {
  let lo = Infinity, hi = -Infinity;
  for (let i = 0; i < n; i++) { const r = beamPose(L, (i / n) * Math.PI * 2).rod; lo = Math.min(lo, r); hi = Math.max(hi, r); }
  return [lo, hi];
}

/**
 * Down-hole rod pump for a crank phase 0..1 (0 = bottom of the stroke). up: the plunger rises. On the upstroke the
 * travelling valve is shut (it carries the column above the plunger) and the standing valve is open (well fluid fills the
 * barrel below the plunger); on the downstroke it is the other way round. k: 0..1 position of the plunger in its stroke.
 */
export function rodPumpPhase(c) {
  const u = ((c % 1) + 1) % 1;
  const k = 0.5 - 0.5 * Math.cos(u * Math.PI * 2);
  const up = u < 0.5;
  return { k, up, travelling: up ? 0 : 1, standing: up ? 1 : 0 };
}

/** Point at share t (0..1) along a polyline [[x, y, z], ...]. */
export function along(pts, t) {
  const seg = [];
  let total = 0;
  for (let i = 1; i < pts.length; i++) { const d = Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1], pts[i][2] - pts[i - 1][2]); seg.push(d); total += d; }
  let s = Math.max(0, Math.min(1, t)) * total;
  for (let i = 0; i < seg.length; i++) {
    if (s <= seg[i] || i === seg.length - 1) {
      const k = seg[i] > 0 ? Math.min(1, s / seg[i]) : 0;
      const a = pts[i], b = pts[i + 1];
      return [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k];
    }
    s -= seg[i];
  }
  return pts[pts.length - 1].slice();
}
