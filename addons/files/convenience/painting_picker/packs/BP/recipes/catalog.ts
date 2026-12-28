import type { ShapelessRecipeDocument } from '@bedrock-core/bedrock-types';
import catalog from '../../../data/paintings.json';

type Painting = typeof catalog[number];

function recipe(painting: Painting): ShapelessRecipeDocument {
  return {
    'format_version': '1.20.50',
    'minecraft:recipe_shapeless': {
      description: { identifier: `bt_painting:${painting.id}` }, tags: ['stonecutter'],
      unlock: [{ item: 'minecraft:painting' }],
      ingredients: [{ item: 'minecraft:painting' }], result: { item: `bt_painting:${painting.id}`, count: 1 },
    },
  };
}

export default [(entry: Painting) => entry.id, recipe, catalog];
