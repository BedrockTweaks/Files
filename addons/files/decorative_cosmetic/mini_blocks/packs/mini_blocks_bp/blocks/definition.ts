import type {
  BlockDocument,
  BlockPermutation,
  Vector3,
} from '@bedrock-core/bedrock-types';
import { identifier, type Decoration } from '@/mini_blocks_bp/lib/catalog';
import { modelKey } from '@/mini_blocks_rp/models/blocks/model';
import { textureKey } from '@/mini_blocks_rp/textures/atlas';

const walls: { side: string; rotation: number; translation: Vector3 }[] = [
  { side: 'north', rotation: 0, translation: [0, 0.25, 0.25] },
  { side: 'east', rotation: -90, translation: [-0.25, 0.25, 0] },
  { side: 'south', rotation: 180, translation: [0, 0.25, -0.25] },
  { side: 'west', rotation: 90, translation: [0.25, 0.25, 0] },
];

export function block(entry: Decoration): BlockDocument {
  const face = 'q.block_state(\'minecraft:block_face\')';
  const model = modelKey(entry);

  return {
    'format_version': '1.26.50',
    'minecraft:block': {
      description: {
        identifier: identifier(entry),
        traits: {
          'minecraft:placement_direction': {
            enabled_states: ['minecraft:sixteen_way_rotation'],
            y_rotation_offset: 180,
          },
          'minecraft:placement_position': { enabled_states: ['minecraft:block_face'] },
        },
      },
      components: {
        'minecraft:display_name': entry.name,
        'minecraft:collision_box': { origin: [-4, 0, -4], size: [8, 8, 8] },
        'minecraft:selection_box': { origin: [-4, 0, -4], size: [8, 8, 8] },
        'minecraft:destructible_by_explosion': { explosion_resistance: 5 },
        'minecraft:destructible_by_mining': { seconds_to_destroy: 1 },
        'minecraft:destruction_particles': { particle_count: 48, texture: 'soul_sand' },
        // Drop as an item when pushed by a piston.
        'minecraft:movable': { movement_type: 'popped' },
        'minecraft:liquid_detection': {
          detection_rules: [{
            liquid_type: 'water',
            can_contain_liquid: true,
            on_liquid_touches: 'popped',
          }],
        },
        'minecraft:sound': { sound: 'stone' },
        'minecraft:geometry': {
          identifier: model,
          n_way_visual_rotation: { y: 'minecraft:sixteen_way_rotation' },
        },
        'minecraft:material_instances': {
          '*': { texture: textureKey(entry), render_method: 'alpha_test' },
        },
        // Keep fences, walls, bars, and panes from connecting to these blocks.
        'minecraft:connection_rule': { accepts_connections_from: 'none' },
        // Keep natural snowfall from accumulating on these blocks.
        'minecraft:precipitation_interactions': { precipitation_behavior: 'none' },
      },
      permutations: [
        ...walls.map<BlockPermutation>(({ side, rotation, translation }) => ({
          condition: `${face} == '${side}'`,
          components: {
            'minecraft:geometry': model,
            'minecraft:transformation': { rotation: [0, rotation, 0], translation },
          },
        })),
        {
          condition: `${face} == 'down'`,
          components: { 'minecraft:transformation': { translation: [0, 0.5, 0] } },
        },
      ],
    },
  };
}
