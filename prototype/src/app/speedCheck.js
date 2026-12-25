// «Speed test» in the settings (ROADMAP 1d.9): shows nine views for a few seconds each and draws one
// table, so that a test on a phone takes one tap and one screenshot. Nothing is stored or sent.
import { h } from '../ui/dom.js';
import { t } from '../i18n/i18n.js';
import { getEnvironment, setEnvironment } from '../core/environments.js';
import { SPEED_TRIALS, createSampler, limits, screenRate, verdict, viewsFrom } from '../core/speedTest.js';

const tr = (key, p) => t('ui.speed.' + key, p);
const LOAD_S = 90;

/** goto: { clear, overview, walk, dive, platform, rocks }: ways to the views, supplied by explore.js. */
export function createSpeedCheck({ scene, diag, goto, show, close, btn, enter, wait = (ms) => new Promise((r) => setTimeout(r, ms)) }) {
  let run = 0, box = null, last = null;
  const director = scene && scene.director;
  const shield = (text, share) => {
    if (!box) {
      box = h('div', { class: 'speed-box', role: 'status' }, h('div', { class: 'speed-card' }, h('p', {}), h('i', { class: 'speed-bar' }, h('i')), btn(tr('stop'), stop, '', 'close')));
      document.body.append(box);
    }
    box.querySelector('p').textContent = text;
    box.querySelector('.speed-bar > i').style.width = Math.round(share * 100) + '%';
  };
  const lift = () => { if (box) box.remove(); box = null; };
  const until = async (mine, ok, seconds = LOAD_S) => { for (let i = 0; i < seconds * 10; i++) { if (mine !== run) return false; if (ok()) return true; await wait(100); } return false; };
  let times; // shorter in tools/check_speed.cjs
  const sample = (mine, options, turn) => new Promise((resolve) => {
    const s = createSampler(times);
    scene.measure((dt, ms) => {
      if (mine !== run) return resolve(null);
      turn(dt);
      if (s.push(dt, ms)) resolve(s.result());
    }, options);
  });
  const turnCamera = () => { director.controls.autoRotate = true; director.controls.autoRotateSpeed = 2.4; };
  const turnHead = (dt) => director.look(dt * 0.55, 0);

  async function start() {
    const mine = ++run, home = getEnvironment(), time = scene.time;
    const list = viewsFrom(home), total = list.length + SPEED_TRIALS.length, rows = {};
    let base = null, n = 0, size = null, ratio = null;
    close();
    enter();
    try {
      for (const v of list) {
        shield(tr('running', { n: ++n, total }), (n - 1) / total);
        if (getEnvironment() !== v.environment) { goto.clear(); setEnvironment(v.environment); }
        if (!await until(mine, () => scene.environment === v.environment && scene.isReady() && diag.assets === 'ready')) { if (mine !== run) return; continue; }
        goto.clear();
        scene.setTime(v.time || 'day', 0);
        const there = await goto[v.view]();
        if (mine !== run) return;
        if (there === false || !await until(mine, () => there === true || there())) { if (mine !== run) return; continue; }
        rows[v.id] = await sample(mine, {}, v.view === 'walk' ? turnHead : turnCamera);
        if (mine !== run) return;
        if (v.view === 'overview' && !base) {
          base = rows[v.id];
          size = scene.size;
          ratio = scene.pixelRatio;
          for (const x of SPEED_TRIALS) {
            shield(tr('running', { n: ++n, total }), (n - 1) / total);
            rows[x.id] = await sample(mine, x, turnCamera);
            if (mine !== run) return;
          }
        }
      }
      last = { rows, list, base, size, ratio };
    } finally {
      if (mine === run) finish(home, time);
    }
    if (mine === run && last) draw();
  }
  function finish(home, time) {
    scene.measure(null);
    director.controls.autoRotate = false;
    lift();
    goto.clear();
    if (getEnvironment() !== home) setEnvironment(home);
    scene.setTime(time, 0);
    goto.overview();
  }
  let homeWas = null;
  function stop() { const h0 = homeWas; run += 1; finish(h0 ? h0.home : getEnvironment(), h0 ? h0.time : 'day'); }

  function draw() {
    const { rows, list, base, size, ratio } = last;
    const line = (id, r) => h('tr', { class: verdict(r) }, h('th', { scope: 'row' }, tr('view.' + id)), ...(r ? [h('td', {}, String(r.fps)), h('td', {}, r.late + ' %'), h('td', {}, tr('ms', { n: r.slow })), h('td', {}, tr('ms', { n: r.work }))] : [h('td', { colspan: '4' }, tr('missing'))]));
    const hz = screenRate(Object.values(rows)), why = limits(base, rows.still, rows.coarse);
    show('speed', tr('kicker'), [
      h('h2', {}, tr('title')), h('p', { class: 'note strong' }, tr('shoot')),
      h('p', { class: 'device' }, tr('device', { quality: t('ui.set.q.' + scene.quality.tier), ratio: ratio ? ratio.toFixed(2) : '–', size: size ? size.join(' × ') : '–', hz: hz ? tr('hz', { n: hz }) : tr('hzUnknown'), gpu: String(scene.gpu).slice(0, 70) })),
      h('table', { class: 'speed' }, h('thead', {}, h('tr', {}, h('th', {}), ...['fps', 'late', 'slow', 'work'].map((k) => h('th', { scope: 'col' }, tr('col.' + k))))),
        h('tbody', {}, list.map((v) => line(v.id, rows[v.id])), h('tr', { class: 'head' }, h('th', { colspan: '5' }, tr('trials'))), SPEED_TRIALS.map((x) => line(x.id, rows[x.id])))),
      why ? h('p', { class: 'note' }, tr('why.' + why)) : null,
      h('p', { class: 'note' }, tr('legend')),
    ], [btn(tr('again'), () => begin(), '', 'orbit'), btn(t('ui.close'), close, 'main', 'check')], draw);
  }
  function begin(given) { times = given && given.measure ? given : undefined; homeWas = { home: getEnvironment(), time: scene.time }; return start().catch((e) => { diag.speedError = String((e && e.message) || e); stop(); }); }
  return { begin, stop, get running() { return box !== null; }, get last() { return last; } };
}
