// The small language of the episode data: conditions and door rules. Pure logic, no picture, no page.
//   'flag'  'item:card'  'note:n2'  'power:light'  'door:d-1=open'  'in:mess'  'zone:quarters'  'power=2' (that many lines on)
//   'kit:wedge' (at least one), 'trust:odell' (that person trusts the player), 'watch:c1' (this camera is on the screen), 'who:tarr=calm', 'rings'
//   'left:120' (no more seconds than that until the end), 'aim:kool' (the one the player looks for)
//   'threat:store' (the one who walks about is in that room)
//   'done:s-lines' (that spot has been used up), 'lies:part' (dropped somewhere)
//   'mark:tan=aboard' (the player has marked that person so on the board), 'value:word=salt' (what an effect has written down)
//   '!...' is the opposite; a list means all of them; { any: [...] } means one of them, { atLeast: 2, of: [...] } that many.

export function holds(cond, s) {
  if (cond === undefined || cond === null || cond === true) return true;
  if (cond === false) return false;
  if (Array.isArray(cond)) return cond.every((c) => holds(c, s));
  if (cond.any) return cond.any.some((c) => holds(c, s));
  if (cond.of) return cond.of.filter((c) => holds(c, s)).length >= cond.atLeast;
  if (cond[0] === '!') return !holds(cond.slice(1), s);
  if (cond.startsWith('power=')) return linesOn(s.power) === Number(cond.slice(6));
  if (cond === 'rings') return Boolean(s.fan && s.fan.id === 'ring');
  const cut = cond.indexOf(':');
  if (cut < 0) return Boolean(s.flags[cond]);
  const kind = cond.slice(0, cut), rest = cond.slice(cut + 1);
  if (kind === 'item') return s.items.includes(rest);
  if (kind === 'note') return s.notes.includes(rest);
  if (kind === 'power') return Boolean(s.power[rest]);
  if (kind === 'in') return s.place === rest;
  if (kind === 'zone') return s.zone === rest;
  if (kind === 'kit') return (s.kit[rest] || 0) > 0;
  if (kind === 'trust') return (s.trust[rest] || 0) > 0;
  if (kind === 'left') return s.left !== null && s.left <= Number(rest);
  if (kind === 'aim') return s.aim === rest;
  if (kind === 'threat') return s.threat.mode !== 'away' && s.threat.room === rest;
  if (kind === 'watch') return s.watch === rest;
  if (kind === 'done') return s.done.includes(rest);
  if (kind === 'lies') return Boolean(s.dropped[rest]);
  if (kind === 'hidden') return s.hidden === rest;
  if (kind === 'mark' || kind === 'value') { const [id, want] = rest.split('='); return (kind === 'mark' ? s.marks : s.values)[id] === want; }
  if (kind === 'who') { const [id, want] = rest.split('='); return Boolean(s.people[id]) && s.people[id].mode === want; }
  if (kind === 'door') { const [id, want] = rest.split('='); return Boolean(s.doors[id]) && s.doors[id].state === want; }
  return Boolean(s.flags[cond]); // a flag may carry a colon of its own ('met:saar')
}
/** list: [[value, condition], ...]: the value of the first line that holds. */
export const pick = (list, s) => (list.find(([, when]) => holds(when, s)) || [null])[0];
export const linesOn = (power) => Object.values(power).filter(Boolean).length;

/** What stands in the way of a door for the player: null, 'bar' (something lies across it), 'card', 'bolt' or 'never'. */
export function hindrance(def, s) {
  const d = s.doors[def.id];
  if (def.shut && holds(def.shut, s)) return 'bar';
  if (d.free || !def.lock) return null;
  if (def.lock === 'card') return s.items.includes(def.card) ? null : 'card';
  if (def.lock === 'bolt') return s.place === def.from ? null : 'bolt';
  return 'never';
}

/** The space of a zone in which a point lies: the first one in the list that has it, or null. */
export function spaceAt(spaces, zone, x, y, z) {
  const hit = spaces.find((p) => p.zone === zone && x >= p.x[0] && x <= p.x[1] && z >= p.z[0] && z <= p.z[1] && (!p.y || (y >= p.y[0] && y <= p.y[1])));
  return hit ? hit.id : null;
}

/** One tree of words over another: what the second has replaces what the first has. */
export function layered(a, b) {
  const o = { ...a };
  for (const [k, v] of Object.entries(b)) o[k] = v && typeof v === 'object' ? layered(a[k] || {}, v) : v;
  return o;
}
