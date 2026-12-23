/** Block state rotation tables. Each cycle is counterclockwise seen from above. */

type StateValue = string | number;

export interface Rotation {
  state: string;
  cycle: readonly StateValue[];
}

/** `facing_direction` values: 0 down, 1 up, 2 north, 3 south, 4 west, 5 east. */
const ALL_FACES: Rotation = { state: 'facing_direction', cycle: [0, 1, 3, 5, 2, 4] };
const CARDINAL: Rotation = { state: 'minecraft:cardinal_direction', cycle: ['north', 'west', 'south', 'east'] };

export const REDSTONE_ROTATIONS: Readonly<Record<string, Rotation>> = {
  'minecraft:unpowered_repeater': CARDINAL,
  'minecraft:powered_repeater': CARDINAL,
  'minecraft:unpowered_comparator': CARDINAL,
  'minecraft:powered_comparator': CARDINAL,
  'minecraft:observer': { state: 'minecraft:facing_direction', cycle: ['down', 'up', 'south', 'east', 'north', 'west'] },
  'minecraft:dispenser': ALL_FACES,
  'minecraft:dropper': ALL_FACES,
  'minecraft:piston': ALL_FACES,
  'minecraft:sticky_piston': ALL_FACES,
  // Hoppers cannot face up.
  'minecraft:hopper': { state: 'facing_direction', cycle: [0, 3, 5, 2, 4] },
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

/** The value after `current`; a value outside the cycle restarts it. */
export function nextValue(cycle: readonly StateValue[], current: StateValue): StateValue {
  return cycle[(cycle.indexOf(current) + 1) % cycle.length];
}
