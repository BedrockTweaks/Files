import { MinecraftItemTypes } from '@minecraft/vanilla-data';
import recipes from '../data/crafting.json' with { type: 'json' };
import trades from '../data/trades.json' with { type: 'json' };

const items = new Set<string>(Object.values(MinecraftItemTypes));

// Check the inputs before generation applies the aliases in data/bedrock-items.json.
// Recipe outputs and trade rewards are add-on items.
const used = new Set([
  ...recipes.map(recipe => recipe.ingredient),
  ...Object.values(trades)
    .flat()
    .flatMap(trade => trade.wants.map(want => want.item)),
]);
const unknownItems = [...used].filter(item => !items.has(item)).sort();

console.info(JSON.stringify(unknownItems, null, 2));
