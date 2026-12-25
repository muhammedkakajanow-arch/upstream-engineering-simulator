// The ways to play the game: the chapters of the campaign and, beside them, Survival (ROADMAP, section OUTBREAK).
// A place is loaded only when somebody plays in it: its rooms, its light and its words are files of their own.
import * as incident from './incident/index.js';

/** Everything that belongs to one place: () -> its pack. The first one is always there. */
export const PACKS = { incident: () => incident };

/**
 * pack: where it is played; store: the place of its save in the entry of the add-on ('' is the entry itself: that is where the
 * first version kept its save, so older saves go on); chapter: its number in the campaign; after: the chapter that has to be
 * finished first; hand(result) -> what a finished chapter hands on to the next one, as flags for its new game.
 */
export const WAYS = [
  { id: 'investigation', pack: 'incident', store: '', chapter: 1 },
  { id: 'survival', pack: 'incident', store: 'survival' },
];
export const wayOf = (id) => WAYS.find((w) => w.id === id);
