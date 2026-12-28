import type { ItemDocument } from '@bedrock-core/bedrock-types';
import catalog from '../../../data/paintings.json';

declare module '@bedrock-core/bedrock-types' {
  interface ItemComponentRegistry {
    'bt_painting:place': Record<string, never>;
  }
}

type Painting = typeof catalog[number];

function item(painting: Painting): ItemDocument {
  const name = painting.id.split('_').map(word => word[0].toUpperCase() + word.slice(1)).join(' ');
  const artist = painting.id === 'wither'
    ? 'Jens Bergensten'
    : ['baroque', 'dennis', 'humble', 'meditative', 'prairie_ride', 'unpacked'].includes(painting.id)
        ? 'Sarah Boeving'
        : 'Kristoffer Zetterstrand';

  return {
    'format_version': '1.26.70',
    'minecraft:item': {
      description: {
        identifier: `bt_painting:${painting.id}`,
        menu_category: { category: 'items', group: 'bt_painting:itemGroup.name.paintings' },
      },
      components: {
        'minecraft:icon': { textures: { default: `painting_picker_${painting.id}` } },
        'minecraft:display_name': {
          value: `Painting\n§e${name}\n§7${artist}\n§f${painting.width}x${painting.height}`,
        },
        'minecraft:max_stack_size': 64,
        'minecraft:tags': { tags: ['bt_painting:variant'] },
        'bt_painting:place': {},
      },
    },
  };
}

export default [(entry: Painting) => entry.id, item, catalog];
