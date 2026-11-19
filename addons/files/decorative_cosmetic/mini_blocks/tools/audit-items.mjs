import { readFile } from 'node:fs/promises';
import { MinecraftItemTypes } from '@minecraft/vanilla-data';
const read = async file => JSON.parse(await readFile(new URL(`../data/${file}.json`, import.meta.url), 'utf8'));
const recipes = await read('crafting');
const trades = await read('trades');
const items = new Set(Object.values(MinecraftItemTypes));
const used = [...recipes.map(recipe => recipe.ingredient), ...Object.values(trades).flat().flatMap(trade => trade.wants.map(want => want.item))];
console.info(JSON.stringify([...new Set(used)].filter(item => !items.has(item)).sort(), null, 2));
