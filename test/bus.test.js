import test from 'node:test';
import assert from 'node:assert/strict';
import { on, emit } from '../src/core/bus.js';

test('listeners receive payloads; one throwing listener does not stop others', () => {
  const seen = [];
  on('x', () => { throw new Error('boom'); });
  on('x', (p) => seen.push(p));
  emit('x', 42);
  assert.deepEqual(seen, [42]);
});

test('unsubscribe stops delivery', () => {
  const seen = [];
  const off = on('y', (p) => seen.push(p));
  off();
  emit('y', 1);
  assert.deepEqual(seen, []);
});
