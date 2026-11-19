import type { RecipeShapeless } from '@minecraft/bedrock-schemas/bp/recipes';
import { defineTemplate as defineDocument } from '@bedrock-core/builder-generator/templates';
import crafting from '@data/crafting.json';
import { namespace } from '@content/lib/identifiers';
import { bedrockItem } from '@content/lib/items';

export function recipe(entry: (typeof crafting)[number]): RecipeShapeless {
  return defineDocument('bp/recipes', { 'format_version': '1.20.10', 'minecraft:recipe_shapeless': {
    description: { identifier: `${namespace}:stonecutting_${entry.id}` }, tags: ['stonecutter'],
    ingredients: [{ item: bedrockItem(entry.ingredient) }], result: { item: `${namespace}:${entry.id}`, count: entry.count },
    unlock: [{ item: bedrockItem(entry.ingredient) }],
  } });
}

export default [entry => entry.id, recipe, crafting] satisfies Many<(typeof crafting)[number], RecipeShapeless>;
