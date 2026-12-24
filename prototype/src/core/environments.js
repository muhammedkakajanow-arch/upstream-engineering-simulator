// The two environments of the application (ROADMAP 1g.1): the land rig (onshore) and the rig and
// platform at sea (offshore). One application, one choice, independent of the language and of the
// learning mode. Pure logic: what is chosen, remembered on the device and announced to listeners;
// loading and drawing follow in src/scene/shell.js.
export const ENVIRONMENTS = [{ id: 'onshore' }, { id: 'offshore' }];
export const DEFAULT_ENVIRONMENT = 'onshore';
export const STORAGE_KEY = 'use.environment';

const known = (id) => ENVIRONMENTS.some((e) => e.id === id);
const listeners = new Set();
function stored() {
  try { const v = localStorage.getItem(STORAGE_KEY); return known(v) ? v : null; } catch (e) { return null; }
}
// a new installation, blocked storage and an unknown value all start onshore
let current = stored() || DEFAULT_ENVIRONMENT;

export const getEnvironment = () => current;
/** Chooses an environment and remembers it on the device. Returns false when nothing changed. */
export function setEnvironment(id, { persist = true } = {}) {
  if (!known(id) || id === current) return false;
  current = id;
  if (persist) { try { localStorage.setItem(STORAGE_KEY, id); } catch (e) { /* blocked storage: the choice lasts until the page is closed */ } }
  for (const fn of [...listeners]) fn(id);
  return true;
}
/** fn(id) after every change; returns a function that ends the subscription. */
export function onEnvironment(fn) { listeners.add(fn); return () => listeners.delete(fn); }
