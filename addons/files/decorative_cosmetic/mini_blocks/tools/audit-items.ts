import { MinecraftItemTypes } from '@minecraft/vanilla-data';
import vanillaTweaks from '../data/upstream/vanilla-tweaks.json' with { type: 'json' };

const items = new Set<string>(Object.values(MinecraftItemTypes));

// Check the source items before the pack generators apply Bedrock aliases.
// Recipe outputs and trade rewards are add-on items.
const used = new Set(vanillaTweaks.catalog.entries.flatMap(({ recipes, offers }) => [
  ...(recipes ?? []).map(recipe => recipe.ingredient),
  ...(offers ?? []).flatMap(offer => offer.wants.map(want => want.item)),
]));
const unknownItems = [...used].filter(item => !items.has(item)).sort();

console.info(JSON.stringify(unknownItems, null, 2));
