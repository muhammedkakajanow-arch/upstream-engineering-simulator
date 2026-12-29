// All training modules of working equipment (ROADMAP 1e.5 - 1e.7).
import { mudPump } from './modules/mudPump.js';
import { circulation } from './modules/circulation.js';
import { tanks } from './modules/tanks.js';
import { hopper } from './modules/hopper.js';
import { shaker } from './modules/shaker.js';
import { solids } from './modules/solids.js';
import { hoist } from './modules/hoist.js';
import { connection } from './modules/connection.js';
import { bop } from './modules/bop.js';
import { closing } from './modules/closing.js';
import { manifold } from './modules/manifold.js';
import { cabin } from './modules/cabin.js';
import { crane } from './modules/crane.js';
import { jackup } from './modules/jackup.js';
import { wells } from './modules/wells.js';
import { separator } from './modules/separator.js';
import { exporting } from './modules/export.js';
import { power } from './modules/power.js';
import { safety } from './modules/safety.js';
import { muster } from './modules/muster.js';
import { helideck } from './modules/helideck.js';
import { compressor } from './modules/compressor.js';
import { t } from '../i18n/i18n.js';

/** In the order in which a beginner would take them: along the way of the mud, then the rig floor; then what belongs to the sea. */
export const MODULES = [mudPump, circulation, tanks, hopper, shaker, solids, hoist, connection, bop, closing, manifold, cabin, power, jackup, crane, wells, separator, exporting, compressor, safety, muster, helideck];
/** Modules of one environment; those without a word about it belong to the land rig. */
export const modulesOf = (environment) => MODULES.filter((m) => (m.environment || 'onshore') === environment);

export const moduleById = (id) => MODULES.find((m) => m.id === id) || null;
/** Module that belongs to an entry of the equipment catalogue, or null. */
export const moduleFor = (itemId) => MODULES.find((m) => m.items.includes(itemId)) || null;

/** Texts for a list of lessons: { id, title, purpose, note, lessons: [{ id, mode, modeName, title, intro }] }. */
export const moduleView = (module) => ({
  id: module.id, title: t(`ops.${module.id}.title`), purpose: t(`ops.${module.id}.purpose`), note: t(`ops.${module.id}.note`),
  lessons: module.lessons.map((l) => ({ id: l.id, mode: l.mode, modeName: t('ops.common.modes.' + l.mode), title: t(`ops.${module.id}.lessons.${l.id}.title`), intro: t(`ops.${module.id}.lessons.${l.id}.intro`) })),
});
