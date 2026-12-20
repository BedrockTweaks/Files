import assert from 'node:assert/strict';
import { Buffer } from 'node:buffer';
import test from 'node:test';
import { strToU8, zipSync } from 'fflate';
import { importArchive } from '../tools/import-vt.ts';

function texture(hash: string): string {
  return Buffer.from(JSON.stringify({
    textures: { SKIN: { url: `https://textures.minecraft.net/texture/${hash}` } },
  })).toString('base64');
}

function recipe(
  name: string | { translate: string; fallback: string },
  ingredient: string,
  hash: string,
): Uint8Array {
  return strToU8(JSON.stringify({
    type: 'minecraft:stonecutting',
    ingredient,
    result: {
      id: 'minecraft:player_head',
      count: 8,
      components: {
        'minecraft:item_name': name,
        'minecraft:profile': { properties: [{ name: 'textures', value: texture(hash) }] },
      },
    },
  }));
}

function trade(pool: string, name: string, hash: string): Uint8Array {
  return strToU8([
    `data modify storage wandering_trades:catalog ${pool} append value `,
    '{buy:{id:"minecraft:emerald"},sell:{id:"minecraft:player_head",count:1,components:{',
    `"minecraft:item_name":${JSON.stringify(name)},`,
    `"minecraft:profile":{properties:[{name:"textures",value:"${texture(hash)}"}]}`,
    '}},maxUses:3}',
  ].join(''));
}

test('imports translated names and multiple ingredients for the same head', () => {
  const name = { translate: 'mini_block.vanillatweaks.chest', fallback: 'Mini Chest' };
  const archive = zipSync({
    'mini blocks test.zip': zipSync({
      'data/mini_blocks/recipe/chest.json': recipe(name, 'minecraft:chest', 'a1'),
      'data/mini_blocks/recipe/trapped_chest.json':
        recipe(name, 'minecraft:trapped_chest', 'a1'),
      'data/mini_blocks/recipe/stone.json': recipe('Mini Stone', 'minecraft:stone', 'b2'),
    }),
    'more mob heads test.zip': zipSync({
      'data/more_mob_heads/loot_table/entities/cow.json': strToU8(JSON.stringify({
        pools: [{ entries: [{ components: {
          'minecraft:item_name': 'Cow Head',
          'minecraft:profile': {
            properties: [{ name: 'textures', value: texture('c3') }],
          },
        } }] }],
      })),
    }),
    'wandering trades test.zip': zipSync({
      'data/wandering_trades/function/catalog.mcfunction':
        trade('blocks', 'Mini Chest', 'a1'),
    }),
    'wandering trades hermit edition test.zip': zipSync({
      'data/wandering_trades/function/catalog.mcfunction':
        trade('hermits', 'Hermit', 'd4'),
    }),
  });

  const { catalog } = importArchive(archive);
  const chest = catalog.entries.find(entry => entry.id === 'mini_chest');

  assert.equal(chest?.name, 'Mini Chest');
  assert.deepEqual(chest?.recipes, [
    { ingredient: 'minecraft:chest', count: 8 },
    { ingredient: 'minecraft:trapped_chest', count: 8 },
  ]);
  assert.equal(chest?.offers?.length, 1);
  const stone = catalog.entries.find(entry => entry.id === 'mini_stone');

  assert.equal(stone?.name, 'Mini Stone');
});
