import { identifier, type Decoration } from '@content/lib/catalog';
import { modelKey } from '@resources/models/blocks/model';
import { namespaceFor } from '@content/lib/identifiers';
import { textureKey } from '@resources/textures/atlas';

export function block(entry: Decoration): Block {
  const namespace = namespaceFor(entry.kind);
  const rotationState = namespace + ':rotation';
  const rotationComponent = namespace + ':head_rotation';
  const face = 'q.block_state(\'minecraft:block_face\')';
  const rotation = `q.block_state('${rotationState}')`;
  const visibility: Record<string, string> = { side: `${face} != 'up' && ${face} != 'down'` };

  for (const side of ['up', 'down']) {
    for (const [index, angle] of ['0', '22_5', '45', '67_5'].entries()) {
      visibility[`${side}_${angle}`] = `${face} == '${side}' && math.mod(${rotation}, 4) == ${index}`;
    }
  }

  return defineTemplate('bp/blocks', {
    'format_version': '1.26.50',
    'minecraft:block': {
      description: {
        identifier: identifier(entry), menu_category: { category: 'construction' },
        traits: { 'minecraft:placement_position': { enabled_states: ['minecraft:block_face'] } },
        states: { [rotationState]: { values: { min: 0, max: 15 } } },
      },
      components: {
        'minecraft:display_name': entry.name,
        'minecraft:loot': `loot_tables/${entry.kind}/${entry.id}.json`,
        'minecraft:collision_box': { origin: [-4, 0, -4], size: [8, 8, 8] },
        'minecraft:selection_box': { origin: [-4, 0, -4], size: [8, 8, 8] },
        'minecraft:destructible_by_mining': { seconds_to_destroy: 0.2 },
        'minecraft:geometry': { identifier: modelKey(entry), bone_visibility: visibility },
        'minecraft:material_instances': { '*': { texture: textureKey(entry), render_method: 'alpha_test' } },
        'minecraft:placement_filter': { conditions: [{ allowed_faces: ['down', 'up', 'north', 'south', 'west', 'east'] }] },
        [rotationComponent]: {},
      },
      permutations: [
        ...([{ minimum: 4, angle: -90, side: 'east' }, { minimum: 8, angle: 180, side: 'south' }, { minimum: 12, angle: 90, side: 'west' }]).map(({ minimum, angle, side }) => ({
          condition: `((${face} == 'up' || ${face} == 'down') && ${rotation} >= ${minimum}) || ${face} == '${side}'`,
          components: { 'minecraft:transformation': { rotation: [0, angle, 0] } },
        })),
        { condition: `${face} != 'up' && ${face} != 'down'`, components: {
          'minecraft:collision_box': { origin: [-4, 4, 0], size: [8, 8, 8] },
          'minecraft:selection_box': { origin: [-4, 4, 0], size: [8, 8, 8] },
        } },
        { condition: `${face} == 'down'`, components: {
          'minecraft:collision_box': { origin: [-4, 8, -4], size: [8, 8, 8] },
          'minecraft:selection_box': { origin: [-4, 8, -4], size: [8, 8, 8] },
        } },
      ],
    },
  });
}
