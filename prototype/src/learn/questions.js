// Prepared questions about drilling (ROADMAP 1h.8): what can be shown for each of them. The questions and the answers are
// in src/i18n/locales/<lang>/assistant.json (answers.<id>), how people may ask in ./assistant/en.js and ru.js (questions).
// General explanations without numbers, ILLUSTRATIVE (Class C); rules for real work are never given.
//   item: [on land, at sea]     geology: a view of the ground (src/app/geology.js)
const item = (land, sea) => ({ item: [land, sea] }), ground = (geology) => ({ geology });

export const QUESTIONS = {
  mudWhy: item('hs-mud-tanks', 'hs-ju-mud-pits'), drilling: ground('bit'), cuttings: ground('core'),
  kick: item('hs-bop', 'hs-ju-bop'), blowout: item('hs-bop', 'hs-ju-bop'), casing: ground('hole'), cement: ground('hole'),
  trip: item('hs-racking-board', 'hs-ju-derrick'), connection: item('hs-iron-roughneck', 'hs-ju-roughneck'),
  weightOnBit: item('hs-driller-cabin', 'hs-ju-cabin'), drillingRate: item('hs-driller-cabin', 'hs-ju-cabin'),
  pumpPressure: item('hs-mud-pump-1', 'hs-ju-mud-pumps'), pressureDrop: item('hs-mud-pump-1', 'hs-ju-mud-pumps'),
  tankLevel: item('hs-mud-tanks', 'hs-ju-mud-pits'), losses: ground('hole'), mudWeight: item('hs-mixing-hopper', 'hs-ju-mud-pits'),
  holeCleaning: ground('hole'), stuckPipe: ground('hole'), oilOrigin: ground('block'), oilLake: ground('trap'), directional: ground('well'),
  afterDrilling: item(null, 'hs-wh-trees'), landAndSea: {}, airGap: item(null, 'hs-ju-jacking'), underLoad: item('hs-crane', 'hs-pedestal-crane'),
  protection: {}, dayAndNight: item('hs-camp', 'hs-ju-quarters'), testing: item('hs-bop', 'hs-ju-bop'), realism: {}, certificate: {},
};
/** What fits to the answer in this environment: { item } or { geology } or null. */
export function seeOf(id, sea) {
  const q = QUESTIONS[id] || {}, there = q.item && q.item[sea ? 1 : 0];
  return there ? { item: there } : q.geology ? { geology: q.geology } : null;
}
