// Runs one optional add-on at a time and keeps the simulator safe from it (ROADMAP, section OUTBREAK, D1).
// Every call into an add-on is guarded: when it throws, or reports a failure itself, it is closed, its
// screen is taken away and onClose() brings the simulator back. It has no access to the training
// progress: its store is one entry of its own, 'use.dlc.<id>'.
//
// add-on module: open(host) -> { step(dt), frame(dt), close() }, each of them optional.
//   step(dt)  fixed steps, for the rules        frame(dt)  once per picture        close()  frees what it made
import { FIXED_DT } from '../sim/circulation.js';

const PREFIX = 'use.dlc.';
const browserStorage = () => { try { return globalThis.localStorage || null; } catch (e) { return null; } };
/** The saves of one add-on: an object or null; a damaged or blocked entry reads as null. */
export function createAddonStore(id, storage = browserStorage()) {
  const key = PREFIX + id;
  return {
    read() { try { const v = JSON.parse(storage.getItem(key)); return v && typeof v === 'object' && !Array.isArray(v) ? v : null; } catch (e) { return null; } },
    write(value) { try { storage.setItem(key, JSON.stringify(value)); return true; } catch (e) { return false; } },
    clear() { try { storage.removeItem(key); return true; } catch (e) { return false; } },
  };
}

/**
 * list: src/core/addons.js. makeHost(item, { exit, fail }) -> what the add-on may use.
 * onOpen(item) before its first call; onClose(item, error or null, host) once, whatever happened.
 */
export function createAddons({ list, makeHost, onOpen = () => {}, onClose = () => {} }) {
  let now = null, rest = 0; // now: { item, host, game, over }
  function end(session, error = null) {
    if (session.over) return;
    session.over = true;
    if (now === session) now = null;
    if (error) console.error('add-on ' + session.item.id, error);
    release(session);
    onClose(session.item, error, session.host);
  }
  function release(session) {
    const g = session.game;
    session.game = null;
    try { if (g && g.close) g.close(); } catch (e) { console.error('add-on ' + session.item.id + ' did not close', e); }
  }
  const guarded = (session, fn) => { try { fn(); return true; } catch (e) { end(session, e || new Error('unknown')); return false; } };

  /** Resolves to true when the add-on runs, false when it could not be opened or was left meanwhile. */
  async function open(id) {
    const item = list.find((a) => a.id === id);
    if (!item || now) return false;
    const session = (now = { item, host: null, game: null, over: false });
    rest = 0;
    try {
      const module = await item.load(); // nothing of the simulator has changed yet
      if (session.over) return false;
      onOpen(item);
      session.host = makeHost(item, { exit: () => end(session), fail: (e) => end(session, e || new Error('unknown')) });
      session.game = (await module.open(session.host)) || {};
      if (session.over) release(session); // left while it was still loading
    } catch (e) { end(session, e || new Error('unknown')); }
    return !session.over;
  }
  /** One picture: the fixed steps that are due, frame(), then draw(). */
  function run(dt, draw = () => {}) {
    const session = now;
    if (!session) return;
    guarded(session, () => {
      const g = session.game;
      if (g) {
        rest += dt;
        while (rest >= FIXED_DT - 1e-9 && !session.over) { rest -= FIXED_DT; if (g.step) g.step(FIXED_DT); }
        if (g.frame && !session.over) g.frame(dt);
      }
      if (!session.over) draw();
    });
  }
  return {
    list, open, run, close() { if (now) end(now); },
    get active() { return Boolean(now); }, get id() { return now ? now.item.id : null; }, get running() { return Boolean(now && now.game); },
  };
}
