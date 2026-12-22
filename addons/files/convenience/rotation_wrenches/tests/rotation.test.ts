import assert from 'node:assert/strict';
import test from 'node:test';
import { nextValue, REDSTONE_ROTATIONS, TERRACOTTA_ROTATIONS } from '../lib/rotation.ts';

test('a cycle visits every value once and returns to the start', () => {
  for (const { cycle } of [...Object.values(REDSTONE_ROTATIONS), ...Object.values(TERRACOTTA_ROTATIONS)]) {
    const seen = [cycle[0]];

    for (let step = 1; step < cycle.length; step++) {
      seen.push(nextValue(cycle, seen[step - 1]));
    }

    assert.equal(new Set(seen).size, cycle.length);
    assert.equal(nextValue(cycle, seen[seen.length - 1]), cycle[0]);
  }
});

test('covers all 16 glazed terracotta colors', () => {
  assert.equal(Object.keys(TERRACOTTA_ROTATIONS).length, 16);
});
