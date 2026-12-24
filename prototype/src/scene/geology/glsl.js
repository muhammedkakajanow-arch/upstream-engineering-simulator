// The geometry of src/geo/model.js written out as GLSL from the same constants, so that the pixels of
// the block and the numbers in the panels cannot drift apart. tools/check_geology.cjs compares both.
import { BLOCK, DATUM, FAULT, FIRST_OLD, FLUIDS, FOLD, STRAT_TOP, UNITS, UNIT_INDEX } from '../../geo/model.js';

const f = (v) => { const s = Number(v).toPrecision(9).replace(/\.?0+$/, ''); return /[.e]/.test(s) ? s : s + '.0'; };
const fold = (b) => `${f(b.height)} * exp(-((x - ${f(b.x)}) / ${f(b.width)}) * ((x - ${f(b.x)}) / ${f(b.width)})) * (1.0 - ${f(b.plunge)} * (y / ${f(BLOCK.y1)}) * (y / ${f(BLOCK.y1)}))`;
const old = UNITS.map((u, i) => i).filter((i) => i > FIRST_OLD);

export const GEOLOGY_GLSL = /* glsl */`
float gUplift(float x, float y) { return ${fold(FOLD.anticline)} + ${fold(FOLD.syncline)}; }
float gUnconformity(float x, float y) { return ${f(DATUM)} + 9.0 * sin(x * 0.006 + 1.0) + 5.0 * sin(x * 0.013 + y * 0.004); }
float gFaultX(float y, float d) { return ${f(FAULT.x)} + ${f(FAULT.strike)} * y + (d - ${f(DATUM)}) / ${f(Math.tan(FAULT.dip))}; }
// g: x east, y north, d depth. unit: index; s: metres down the pile of beds; along: metres along the bed;
// edge: metres to the nearest boundary of a unit; young: 1 above the unconformity
void geology(vec3 g, out int unit, out float s, out float along, out float edge, out float young) {
  float x = g.x, y = g.y, d = g.z, u = gUnconformity(x, y);
  along = x;
  edge = abs(d - u);
  if (d < u) {
    young = 1.0;
    s = d - x * 0.006;
    unit = ${FIRST_OLD - 1};
${UNITS.slice(0, FIRST_OLD - 1).map((_, k) => FIRST_OLD - 2 - k).map((i) => `    { float b = ${f(UNITS[i].base)} + x * ${f(0.006 * i)} + 3.0 * sin(x * 0.009 + ${f(i * 2)}); edge = min(edge, abs(d - b)); if (d < b) unit = ${i}; }`).join('\n')}
    return;
  }
  young = 0.0;
  if (x > gFaultX(y, d)) { x -= ${f(FAULT.dx)}; d -= ${f(FAULT.dd)}; }
  along = x;
  s = d - ${f(DATUM)} + gUplift(x, y);
  unit = ${FIRST_OLD};
${old.map((i) => `  { float e = s - ${f(STRAT_TOP[i])}; edge = min(edge, abs(e)); if (e >= 0.0) unit = ${i}; }`).join('\n')}
}
// 0 none, 1 gas, 2 oil, 3 water
float gFluid(int unit, vec3 g) {
  if (unit != ${UNIT_INDEX[FLUIDS.unit]}) return 0.0;
  if (g.x > ${f(FLUIDS.xMax)} || g.z > ${f(FLUIDS.oilWater)}) return 3.0;
  return g.z < ${f(FLUIDS.gasOil)} ? 1.0 : 2.0;
}`;
