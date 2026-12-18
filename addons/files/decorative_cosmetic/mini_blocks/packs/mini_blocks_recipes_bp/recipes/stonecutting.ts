import type { ShapelessRecipeDocument } from '@bedrock-core/bedrock-types';
import type { ManyTemplate } from '@bedrock-core/builder-generator/templates';
import { catalog, namespace } from '@/mini_blocks_bp/lib/catalog';

const crafting = catalog.flatMap(({ id, recipe }) => recipe ? [{ id, ...recipe }] : []);

export function recipe(entry: (typeof crafting)[number]): ShapelessRecipeDocument {
  return {
    'format_version': '1.20.10',
    'minecraft:recipe_shapeless': {
      description: { identifier: `${namespace}:stonecutting_${entry.id}` },
      tags: ['stonecutter'],
      ingredients: [{ item: entry.ingredient }],
      result: { item: `${namespace}:${entry.id}`, count: entry.count },
      unlock: [{ item: entry.ingredient }],
    },
  };
}

export default [
  entry => entry.id,
  recipe,
  crafting,
] satisfies ManyTemplate<(typeof crafting)[number], ShapelessRecipeDocument>;
