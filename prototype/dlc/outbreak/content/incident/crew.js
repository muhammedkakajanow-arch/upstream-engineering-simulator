// The board of the platform «Meridian-7»: 22 tags. Names and jobs are texts (locales/*/incident.json, crew).
// facts: what the player can find out about a person, each shown once `when` holds.
// proof: the mark the evidence of this episode supports, or a list of { when, is }; people without one stay open.
export const MARKS = ['healthy', 'ill', 'suspected', 'isolated', 'missing'];

export const CREW = [
  { id: 'brandt', cabin: '1.1', facts: [{ id: 'brandt1', when: 'note:boats' }] },
  { id: 'saar', cabin: '2.4', proof: 'healthy', facts: [{ id: 'saar1', when: 'met:saar' }] },
  { id: 'odell', cabin: '0.0', proof: 'isolated', facts: [{ id: 'odell1', when: 'met:odell' }, { id: 'odell2', when: 'note:masks' }] },
  { id: 'vild', cabin: '3.2', proof: 'healthy', facts: [{ id: 'vild1', when: 'met:vild' }] },
  { id: 'rand', cabin: '2.1', proof: 'suspected', facts: [{ id: 'rand1', when: 'note:log' }, { id: 'rand2', when: 'med:rand' }, { id: 'rand3', when: 'askedHand' }, { id: 'rand4', when: 'asked:song' }, { id: 'rand5', when: 'asked:debt' }] },
  { id: 'thiel', cabin: '0.2', proof: 'missing', facts: [{ id: 'thiel1', when: 'met:saar' }, { id: 'thiel2', when: 'note:diary' }, { id: 'thiel3', when: 'contact' }, { id: 'thiel4', when: 'cam:north' }, { id: 'thiel5', when: 'note:voices' }] },
  { id: 'falk', cabin: '0.4', proof: 'missing', facts: [{ id: 'falk1', when: 'note:log' }, { id: 'falk2', when: 'note:bunks' }, { id: 'falk3', when: 'note:letter' }, { id: 'falk4', when: 'note:coverall' }] },
  { id: 'kool', cabin: '0.1', proof: 'ill', facts: [{ id: 'kool1', when: 'met:kool' }] },
  { id: 'reis', cabin: '1.3', facts: [{ id: 'reis1', when: 'note:portions' }] },
  { id: 'perin', cabin: '0.1', proof: 'isolated', facts: [{ id: 'perin1', when: 'met:odell' }] },
  { id: 'lund', cabin: '1.2', proof: 'isolated', facts: [{ id: 'lund1', when: 'met:odell' }] },
  { id: 'ekdal', cabin: '2.2' }, { id: 'ilin', cabin: '2.2' }, { id: 'tarr', cabin: '3.1', proof: 'healthy', facts: [{ id: 'tarr1', when: 'met:tarr' }, { id: 'tarr2', when: 'saw:coverall' }] }, { id: 'idris', cabin: '2.3' },
  { id: 'aune', cabin: '3.3' }, { id: 'havlik', cabin: '3.3' }, { id: 'demir', cabin: '2.4' }, { id: 'novy', cabin: '3.1' },
  { id: 'santos', cabin: '3.4', proof: [{ when: 'lost:santos', is: 'missing' }, { when: 'met:santos', is: 'healthy' }, { is: null }], facts: [{ id: 'santos1', when: 'note:sketches' }, { id: 'santos2', when: 'met:santos' }, { id: 'santos3', when: 'lost:santos' }] },
  { id: 'tan', cabin: '1.4', proof: 'suspected', facts: [{ id: 'tan1', when: 'met:tan' }, { id: 'tan2', when: ['met:tan', 'dark'] }] },
  { id: 'moe', cabin: '3.4' },
];
