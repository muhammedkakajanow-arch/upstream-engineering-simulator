// Entry of the page (ROADMAP 1e.1). Small on purpose: it brings the loading screen to life, then
// fetches the application itself. index.html shows the first screen before any script has arrived.
import './style.css';
import { createLoadTracker } from './core/loadTracker.js';
import { STAGES, TASKS } from './core/loadPlan.js';
import { createLoadScreen } from './ui/loadScreen.js';

window.__USE_BOOTED = true;
const tracker = createLoadTracker(STAGES, TASKS);
const screen = createLoadScreen(tracker);
tracker.mark('boot', performance.now());
tracker.run('app', () => import('./main.js')).then((m) => m.start({ tracker, screen })).catch((e) => {
  console.error(e);
  screen.appFailed(e);
});
