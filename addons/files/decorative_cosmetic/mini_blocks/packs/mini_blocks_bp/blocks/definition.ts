import type {
  BlockDocument,
  BlockPermutation,
  Vector3,
} from '@bedrock-core/bedrock-types';
import { identifier, type Decoration } from '@mini_blocks_bp/lib/catalog';
import { modelKey } from '@mini_blocks_rp/models/blocks/model';
import { textureKey } from '@mini_blocks_rp/textures/atlas';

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
        'minecraft:destructible_by_mining': { seconds_to_destroy: 1 },
        'minecraft:destruction_particles': { texture: 'soul_sand' },
        'minecraft:geometry': {
          identifier: model,
          n_way_visual_rotation: { y: 'minecraft:sixteen_way_rotation' },
        },
        'minecraft:material_instances': {
          '*': { texture: textureKey(entry), render_method: 'alpha_test' },
        },
        'minecraft:placement_filter': {
          conditions: [{
            allowed_faces: ['down', 'up', 'north', 'south', 'west', 'east'],
          }],
        },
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
