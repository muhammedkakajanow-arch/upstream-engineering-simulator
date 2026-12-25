// Optional add-ons of the application (ROADMAP, section OUTBREAK, D1). The list is empty in the normal
// build: the flag is a constant for the bundler, so neither the card nor the code behind it reaches the
// files of the simulator. `npm run build:outbreak` makes the edition that has the game.
// This is the only file of the simulator that knows the folder dlc/ (test/addons.test.js).
// An add-on: { id, title and about per language, load() -> module with open(host) }; see src/app/addons.js.
import card from '../../dlc/outbreak/card.json';

export const ADDONS = import.meta.env.VITE_OUTBREAK === '1' ? [{ id: 'outbreak', ...card, load: () => import('../../dlc/outbreak/index.js') }] : [];
