// The only file of the game that imports files of the simulator. When the simulator changes, this is
// where the game is adapted (docs/SYNC.md); test/boundaries.test.js keeps it that way.
export { createLoadTracker } from '../../src/core/loadTracker.js';
export { decodeNavGrid, floorAt } from '../../src/nav/navGrid.js';
