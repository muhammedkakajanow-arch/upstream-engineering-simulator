// The shift in the machinery module: six people, one list. Names and jobs are texts (locales/*/incident.json, crew).
export { MARKS } from '../incident/crew.js';

export const CREW = [
  { id: 'brandt', cabin: '1.1', proof: 'healthy', facts: [{ id: 'brandt2', when: 'met:brandt' }, { id: 'brandt3', when: 'secret:boat' }] },
  { id: 'ekdal', cabin: '2.2', proof: [{ when: 'lost:ekdal', is: 'missing' }, { is: 'healthy' }], facts: [{ id: 'ekdal1', when: 'met:brandt' }, { id: 'ekdal2', when: 'met:ekdal' }, { id: 'ekdal3', when: 'note:valvetag' }, { id: 'ekdal4', when: 'heard:tape' }] },
  { id: 'ilin', cabin: '2.2', proof: 'healthy', facts: [{ id: 'ilin1', when: 'met:ilin' }, { id: 'ilin2', when: 'given:drops' }] },
  { id: 'idris', cabin: '2.3', proof: 'healthy', facts: [{ id: 'idris1', when: 'met:idris' }] },
  { id: 'novy', cabin: '3.1', proof: 'suspected', facts: [{ id: 'novy1', when: 'met:novy' }, { id: 'novy2', when: 'note:burn' }, { id: 'novy3', when: 'note:bandage' }, { id: 'novy4', when: 'saw:hand' }, { id: 'novy5', when: 'given:drops' }] },
  { id: 'demir', cabin: '2.4', proof: 'healthy', facts: [{ id: 'demir1', when: 'met:brandt' }, { id: 'demir2', when: 'calm:demir' }] },
];
