// Tests of the game only: npm run test:outbreak (in prototype/). npm test never runs them.
import { defineConfig } from 'vitest/config';

export default defineConfig({ test: { include: ['dlc/outbreak/test/**/*.test.js'] } });
