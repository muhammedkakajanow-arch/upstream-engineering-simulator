// Entry of the page (ROADMAP 1e.1). Small on purpose: it brings the loading screen to life, then
// fetches the application itself. index.html shows the first screen before any script has arrived.
import './style.css';
import { createLoadTracker } from './core/loadTracker.js';
import { planOf } from './core/loadPlan.js';
import { getEnvironment } from './core/environments.js';
import { createLoadScreen } from './ui/loadScreen.js';

window.__USE_BOOTED = true;
const plan = planOf(getEnvironment());
const tracker = createLoadTracker(plan.stages, plan.tasks);
const screen = createLoadScreen(tracker, getEnvironment());
tracker.mark('boot', performance.now());
tracker.run('app', () => import('./main.js')).then((m) => m.start({ tracker, screen })).catch((e) => {
  console.error(e);
  screen.appFailed(e);
});
