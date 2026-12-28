import catalog from '../../../data/paintings.json';

type Painting = typeof catalog[number];

export default [
  (painting: Painting) => `change_${painting.id}`,
  (painting: Painting) => ({
    'format_version': '1.20.50',
    'minecraft:recipe_shapeless': {
      description: { identifier: `bt_painting:change_${painting.id}` },
      tags: ['stonecutter'],
      unlock: [{ item: 'minecraft:painting' }],
      ingredients: [{ tag: 'bt_painting:variant' }],
      result: { item: `bt_painting:${painting.id}`, count: 1 },
    },
  }),
  catalog,
];
