/** Block state rotation tables. Each cycle is listed counterclockwise seen from above. */
import type { Direction } from '@minecraft/server';

type StateValue = string | number;

export type Face = `${Direction}`;

export const FACES: readonly Face[] = ['Down', 'Up', 'North', 'South', 'West', 'East'];

/** The faces around each axis, clockwise seen from its positive end (up, south or east). */
const CLOCKWISE: readonly (readonly Face[])[] = [
  ['North', 'East', 'South', 'West'],
  ['Up', 'East', 'Down', 'West'],
  ['Up', 'North', 'Down', 'South'],
];

export interface Rotation {
  state: string;
  cycle: readonly StateValue[];
  /**
   * The state value for each of `FACES`. With it, the block turns a quarter
   * around the axis of the clicked face instead of stepping through `cycle`.
   */
  faces?: readonly StateValue[];
}

/** `facing_direction` values: 0 down, 1 up, 2 north, 3 south, 4 west, 5 east. */
const HOPPER_CYCLE = [0, 3, 5, 2, 4];
const ALL_FACES: Rotation = { state: 'facing_direction', cycle: [0, 1, 3, 5, 2, 4], faces: [0, 1, 2, 3, 4, 5] };
/** Pistons store the horizontal directions opposite to other blocks. */
const PISTON: Rotation = { ...ALL_FACES, faces: [0, 1, 3, 2, 5, 4] };
const CARDINAL: Rotation = { state: 'minecraft:cardinal_direction', cycle: ['north', 'west', 'south', 'east'] };

export const REDSTONE_ROTATIONS: Readonly<Record<string, Rotation>> = {
  'minecraft:unpowered_repeater': CARDINAL,
  'minecraft:powered_repeater': CARDINAL,
  'minecraft:unpowered_comparator': CARDINAL,
  'minecraft:powered_comparator': CARDINAL,
  'minecraft:observer': {
    state: 'minecraft:facing_direction',
    cycle: ['down', 'up', 'south', 'east', 'north', 'west'],
    faces: ['down', 'up', 'north', 'south', 'west', 'east'],
  },
  'minecraft:dispenser': ALL_FACES,
  'minecraft:dropper': ALL_FACES,
  'minecraft:piston': PISTON,
  'minecraft:sticky_piston': PISTON,
  // Hoppers cannot face up.
  'minecraft:hopper': { state: 'facing_direction', cycle: HOPPER_CYCLE },
  'minecraft:crafter': {
    state: 'orientation',
    cycle: [
      'down_north', 'down_west', 'down_south', 'down_east',
      'up_north', 'up_west', 'up_south', 'up_east',
      'north_up', 'west_up', 'south_up', 'east_up',
    ],
  },
};

const COLORS = [
  'white', 'orange', 'magenta', 'light_blue', 'yellow', 'lime', 'pink', 'gray',
  'silver', 'cyan', 'purple', 'blue', 'brown', 'green', 'red', 'black',
];

export const TERRACOTTA_ROTATIONS: Readonly<Record<string, Rotation>> = Object.fromEntries(
  COLORS.map(color => [`minecraft:${color}_glazed_terracotta`, { state: 'facing_direction', cycle: [2, 4, 3, 5] }]),
);

/**
 * The value one step after `current`, or before it with a step of -1. A value
 * outside the cycle restarts it.
 */
export function nextValue(cycle: readonly StateValue[], current: StateValue, step: 1 | -1 = 1): StateValue {
  const index = cycle.indexOf(current);

  return index < 0 ? cycle[0] : cycle[(index + step + cycle.length) % cycle.length];
}

/**
 * The facing a quarter turn around the axis of the clicked face, clockwise as
 * seen by someone looking at that face, or counterclockwise with a step of -1. A
 * facing on that axis has nowhere to turn.
 */
export function turnAround(facing: Face, clicked: Face, step: 1 | -1 = 1): Face | undefined {
  const axis = clicked === 'Up' || clicked === 'Down' ? 0 : clicked === 'North' || clicked === 'South' ? 1 : 2;
  const ring = CLOCKWISE[axis];
  const index = ring.indexOf(facing);

  // The faces on the negative end look at the ring from behind.
  const direction = clicked === 'Up' || clicked === 'South' || clicked === 'East' ? step : -step;

  return index < 0 ? undefined : ring[(index + direction + ring.length) % ring.length];
}

/** The state value after one wrench use on the `clicked` face, or undefined if the block stays as it is. */
export function nextState({ cycle, faces }: Rotation, current: StateValue, clicked: Face, step: 1 | -1 = 1): StateValue | undefined {
  if (!faces) {
    return nextValue(cycle, current, step);
  }

  const turned = turnAround(FACES[faces.indexOf(current)], clicked, step);

  return turned && faces[FACES.indexOf(turned)];
}
