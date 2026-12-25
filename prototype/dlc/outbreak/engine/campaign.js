// What is kept of the ways to play and which of them are open (pure logic). all: the entry of the game in the store of the
// simulator; ways: content/levels.js. Every way has a place of its own there, { save, best }: starting, finishing or
// replaying one of them never touches another. The first chapter keeps the place it had before there were chapters.

/** What is kept of one way: { save, best }. */
export const partOf = (all, way) => (way.store ? (all || {})[way.store] : all) || {};
/** The entry with `more` written down for that way; everything else stays. */
export const withPart = (all, way, more) => (way.store ? { ...all, [way.store]: { ...((all || {})[way.store] || {}), ...more } } : { ...all, ...more });
/** A chapter opens when the one before it has a result, also one of an older version. */
export const isOpen = (all, ways, way) => !way.after || Boolean(partOf(all, ways.find((w) => w.id === way.after)).best);
/** The flags with which a new game of this chapter begins: what the one before it hands on. */
export const carryOf = (all, ways, way) => (way.after ? way.hand(partOf(all, ways.find((w) => w.id === way.after)).best || {}) : []);
/** The chapter whose place is loaded first: the latest one with a save, otherwise the latest that is open. */
export function nextUp(ways, { open, saved }) {
  const list = ways.filter((w) => w.chapter && open(w)).reverse();
  return list.find(saved) || list[0];
}
