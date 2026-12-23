import assert from 'node:assert/strict';
import test from 'node:test';
import { type Face, FACES, nextState, nextValue, REDSTONE_ROTATIONS, TERRACOTTA_ROTATIONS, turnAround } from '../lib/rotation.ts';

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

test('a backward step undoes a forward step', () => {
  for (const { cycle } of [...Object.values(REDSTONE_ROTATIONS), ...Object.values(TERRACOTTA_ROTATIONS)]) {
    for (const value of cycle) {
      assert.equal(nextValue(cycle, nextValue(cycle, value), -1), value);
    }
  }
});

test('covers all 16 glazed terracotta colors', () => {
  assert.equal(Object.keys(TERRACOTTA_ROTATIONS).length, 16);
});

const VECTORS: Record<Face, readonly [number, number, number]> = {
  Down: [0, -1, 0], Up: [0, 1, 0], North: [0, 0, -1], South: [0, 0, 1], West: [-1, 0, 0], East: [1, 0, 0],
};

/** A quarter turn of `v`, clockwise seen from the end of `a`, the outward normal of a face. */
function quarterTurn(v: readonly number[], a: readonly number[]): number[] {
  return [v[1] * a[2] - v[2] * a[1], v[2] * a[0] - v[0] * a[2], v[0] * a[1] - v[1] * a[0]].map(n => n + 0);
}

test('every facing turns around every clicked face, both ways', () => {
  for (const facing of FACES) {
    for (const clicked of FACES) {
      const axis = VECTORS[clicked].map(Math.abs);
      const onAxis = VECTORS[facing].map(Math.abs).join() === axis.join();

      for (const step of [1, -1] as const) {
        const turned = turnAround(facing, clicked, step);

        if (onAxis) {
          assert.equal(turned, undefined);
        } else {
          assert.ok(turned);
          assert.deepEqual([...VECTORS[turned]], quarterTurn(VECTORS[facing], VECTORS[clicked].map(n => n * step)));
        }
      }
    }
  }
});

test('only the six-way blocks turn around the clicked face', () => {
  const sixWay = Object.keys(REDSTONE_ROTATIONS).filter(id => REDSTONE_ROTATIONS[id].faces);

  assert.deepEqual(sixWay.sort(), ['dispenser', 'dropper', 'observer', 'piston', 'sticky_piston'].map(id => `minecraft:${id}`));

  for (const id of sixWay) {
    const rotation = REDSTONE_ROTATIONS[id];

    assert.deepEqual([...rotation.faces!].sort(), [...rotation.cycle].sort());

    for (const value of rotation.faces!) {
      for (const clicked of FACES) {
        const next = nextState(rotation, value, clicked);

        if (next !== undefined) {
          assert.equal(nextState(rotation, next, clicked, -1), value);
        }
      }
    }
  }
});
