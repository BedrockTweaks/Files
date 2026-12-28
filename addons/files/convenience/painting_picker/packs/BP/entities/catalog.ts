import type { EntityDocument } from '@bedrock-core/bedrock-types';
import catalog from '../../../data/paintings.json';

type Painting = typeof catalog[number];

// Depth of a vanilla painting's hitbox. Hit test boxes are square, so it is also each box's width.
const hitboxDepth = 0.15625;

function entity(painting: Painting): EntityDocument {
  const count = painting.width * 16;
  // Spaces the boxes so the outermost ones end at the painting's edges.
  const offsets = Array.from({ length: count }, (_, index) =>
    (painting.width - hitboxDepth) * (index / (count - 1) - 0.5));

  return {
    'format_version': '1.21.0',
    'minecraft:entity': {
      description: { identifier: `bt_painting:${painting.id}`, is_spawnable: false, is_summonable: true },
      component_groups: {
        'bt_painting:wall_x': {
          'minecraft:custom_hit_test': {
            hitboxes: offsets.map(offset => ({
              pivot: [offset, painting.height / 2, 0],
              width: hitboxDepth, height: painting.height,
            })),
          },
        },
        'bt_painting:wall_z': {
          'minecraft:custom_hit_test': {
            hitboxes: offsets.map(offset => ({
              pivot: [0, painting.height / 2, offset],
              width: hitboxDepth, height: painting.height,
            })),
          },
        },
      },
      events: {
        'bt_painting:clear_hitbox': { remove: { component_groups: ['bt_painting:wall_x', 'bt_painting:wall_z'] } },
        'bt_painting:wall_x': { add: { component_groups: ['bt_painting:wall_x'] } },
        'bt_painting:wall_z': { add: { component_groups: ['bt_painting:wall_z'] } },
      },
      components: {
        'minecraft:type_family': { family: ['painting_picker'] },
        'minecraft:health': { value: 1, max: 1 },
        'minecraft:collision_box': { width: 0.1, height: 0.1 },
        'minecraft:physics': { has_gravity: false, has_collision: false },
        'minecraft:knockback_resistance': { value: 1 },
        'minecraft:persistent': {},
      },
    },
  };
}

export default [(entry: Painting) => entry.id, entity, catalog];
