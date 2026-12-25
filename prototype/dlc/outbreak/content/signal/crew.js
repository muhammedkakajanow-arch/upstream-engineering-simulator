// The list of the third chapter: whom the vessel takes on board and whom it locks into a cabin. Only people of whom the
// player knows that they are there. Names and jobs are texts (locales/*/incident.json, crew).
import { CREW as ALL } from '../incident/crew.js';

/** Whoever has no mark stays. */
export const MARKS = ['aboard', 'cabin'];
/** Those who are not who they say; Ekdal only when it is the other one. */
export const COPIES = ['tan', 'novy', 'perin', 'rand'];
export const ILL = ['kool', 'lund', 'havlik'];

const late = (id) => ({ id: 'late', when: 'checked:' + id }), live = (id) => ({ id: 'live', when: 'checked:' + id }), full = { id: 'full', when: 'note:plates' }, fever = { id: 'fever', when: 'told:fever' };
const KNOWN = {
  brandt: [{ id: 'brandt1', when: 'secret:boat' }, { id: 'brandt4', when: 'told:blue' }], saar: [{ id: 'saar1' }], vild: [{ id: 'vild1', when: 'met:vild' }],
  odell: [{ id: 'odell3' }], rand: [{ id: 'rand6' }], falk: [{ id: 'falk5', when: 'real:falk' }, live('falk')], moe: [{ id: 'moe1', when: 'told:wands' }],
  kool: [fever, { id: 'kool1' }], lund: [{ id: 'lund2', when: 'met:lund' }, fever], havlik: [{ id: 'havlik1', when: 'met:havlik' }, fever],
  reis: [{ id: 'reis2', when: 'met:reis' }], tarr: [{ id: 'tarr3', when: 'met:tarr' }], santos: [{ id: 'santos4', when: 'met:santos' }], demir: [{ id: 'demir3' }], idris: [{ id: 'idris2', when: 'met:idris' }], ilin: [{ id: 'ilin3', when: 'met:ilin' }],
  aune: [{ id: 'aune1', when: 'met:aune' }, { id: 'aune2', when: 'note:plates' }, { id: 'aune3', when: 'told:aune' }, live('aune')],
  perin: [{ id: 'perin2', when: 'met:perin' }, { id: 'perin3', when: 'told:mask' }, { id: 'perin4', when: 'saw:perin' }, full, late('perin')],
  novy: [{ id: 'novy6', when: 'met:novy' }, { id: 'novy7', when: 'met:ilin' }, { id: 'novy8', when: 'saw:hand' }, full, late('novy')],
  tan: [{ id: 'tan3', when: 'met:tan' }, full, late('tan')],
  ekdal: [{ id: 'ekdal5', when: ['met:ekdal', 'ekdal:real'] }, { id: 'ekdal6', when: ['met:ekdal', 'ekdal:copy'] }, { id: 'full', when: ['note:plates', 'ekdal:copy'] }, { id: 'late', when: ['checked:ekdal', 'ekdal:copy'] }, { id: 'live', when: ['checked:ekdal', 'ekdal:real'] }],
};
const proofs = (id) => (id === 'ekdal' ? [{ when: 'ekdal:copy', is: 'stays' }, { is: 'aboard' }] : COPIES.includes(id) ? 'stays' : ILL.includes(id) ? 'cabin' : 'aboard');
export const CREW = ALL.map(({ id, cabin }) => ({ id, cabin, when: id === 'thiel' ? false : id === 'saar' || id === 'vild' ? true : id === 'rand' ? 'rand:in' : 'here:' + id, proof: proofs(id), facts: KNOWN[id] || [] }));
