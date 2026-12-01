import test from 'node:test';
import assert from 'node:assert/strict';

// Node 22 sanity check: the runtime tests rely on built-in helpers only.
// This test imports nothing from `src/` — the modules there are browser code.
test('runtime provides structuredClone', () => {
  assert.equal(typeof structuredClone, 'function');
});
