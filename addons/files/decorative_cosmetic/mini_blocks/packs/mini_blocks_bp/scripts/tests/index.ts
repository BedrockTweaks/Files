import { getLoot, type LootModifier } from '@bedrock-core/server-runtime/loot';
import {
  BlockPermutation,
  Difficulty,
  Direction,
  EnchantmentType,
  EntityDamageCause,
  EquipmentSlot,
  GameMode,
  ItemStack,
  system,
  world,
  type Vector3,
} from '@minecraft/server';
import * as gametest from '@minecraft/server-gametest';
import { catalog, identifier, namespace } from '@/mini_blocks_bp/lib/catalog';
import manifest from '@/more_mob_heads_bp/manifest.json';
import { headModifiers } from '@/more_mob_heads_bp/loot_tables/modifiers/heads';

gametest.register('mini_blocks', 'content_registry', (test) => {
  const tables = world.getLootTableManager();

  for (const marker of [
    'bt_dc_mini_blocks/recipes', 'bt_dc_mini_blocks/trades', 'bt_dc_hermit_heads/trades',
  ]) {
    const table = tables.getLootTable(marker);

    test.assert(table !== undefined, 'Missing guide marker ' + marker);
  }

  for (const entry of catalog) {
    const id = identifier(entry);

    test.assert(
      BlockPermutation.resolve(id).type.id === id,
      `Block missing: ${entry.id}`,
    );
    const item = new ItemStack(id);

    test.assert(item.typeId === id, `Item missing: ${entry.id}`);
    test.assert(item.maxAmount === 64, `Unexpected stack size: ${entry.id}`);
  }

  test.succeed();
}).structureName('mini_blocks:base').tag('mini_blocks_base');

gametest.register('mini_blocks', 'wearable_items', (test) => {
  test.setBlockType('minecraft:stone', { x: 1, y: 0, z: 1 });

  const player = test.spawnSimulatedPlayer(
    { x: 1, y: 1, z: 1 },
    'WearableTest',
    GameMode.Creative,
  );
  const equipment = player.getComponent('minecraft:equippable');

  if (!equipment) {
    throw new Error('Simulated player equipment is unavailable');
  }

  for (const kind of ['miniblock', 'mob_head', 'hermit']) {
    const entry = catalog.find(value => value.kind === kind);

    if (!entry) {
      throw new Error(`Catalog entry is unavailable for ${kind}`);
    }

    const id = identifier(entry);

    test.assert(
      equipment.setEquipment(EquipmentSlot.Head, new ItemStack(id)),
      `Head slot rejected ${entry.id}`,
    );
    test.assert(
      equipment.getEquipment(EquipmentSlot.Head)?.typeId === id,
      `Could not equip ${entry.id} in the head slot`,
    );
  }

  player.disconnect();
  test.succeed();
}).structureName('mini_blocks:base').batch('equipment').tag('mini_blocks_base');

gametest.registerAsync('mini_blocks', 'mob_head_drop', async (test) => {
  const dimension = test.getDimension();
  const location = test.worldLocation({ x: 1, y: 1, z: 1 });
  const standing = { ...location, x: location.x + 6 };
  const nearby = { type: 'minecraft:item', location, maxDistance: 4 };
  const head = `${manifest.namespace}:elder_guardian_head`;
  const sponge = 'minecraft:wet_sponge';
  const difficulty = world.getDifficulty();
  const count = (id: string): number => dimension.getEntities(nearby)
    .reduce((total, entity) => {
      const stack = entity.getComponent('minecraft:item')?.itemStack;

      return total + (stack?.typeId === id ? stack.amount : 0);
    }, 0);

  test.setBlockType('minecraft:stone', { x: 1, y: 0, z: 1 });
  dimension.getBlock({ ...standing, y: standing.y - 1 })?.setType('minecraft:stone');
  const player = gametest.spawnSimulatedPlayer(
    { ...standing, dimension }, 'HeadLoot', GameMode.Survival,
  );

  try {
    world.setDifficulty(Difficulty.Normal);
    const guardian = dimension.spawnEntity('minecraft:elder_guardian', location);

    test.assert(guardian.applyDamage(200, {
      cause: EntityDamageCause.entityAttack, damagingEntity: player,
    }), 'Could not kill the guardian as a player');
    await test.idle(25);
    test.assert(count(head) === 1, 'Expected one Core head from the player kill');
    test.assert(count(sponge) === 1, 'Expected the vanilla wet sponge too');

    const second = dimension.spawnEntity('minecraft:elder_guardian', location);

    test.assert(second.kill(), 'Could not kill the second guardian without a player');
    await test.idle(25);
    test.assert(count(head) === 1, 'A non-player kill added a head');
    test.succeed();
  } finally {
    world.setDifficulty(difficulty);
    player.disconnect();
  }
}).structureName('mini_blocks:base').batch('mob_heads').tag('mini_blocks_base');

gametest.registerAsync('mini_blocks', 'creeper_head_looting', async (test) => {
  const loot = getLoot();

  if (!loot) {
    throw new Error('Mini Blocks loot service is unavailable');
  }

  const dimension = test.getDimension();
  const spot = test.worldLocation({ x: 1, y: 1, z: 1 });
  const standing = { ...spot, x: spot.x + 6 };
  const head = `${manifest.namespace}:charged_creeper_head`;
  const markers = ['minecraft:paper', 'minecraft:brick', 'minecraft:stick',
    'minecraft:flint'];
  const tag = 'mini_blocks_looting_test';
  const difficulty = world.getDifficulty();

  test.setBlockType('minecraft:stone', { x: 1, y: 0, z: 1 });
  dimension.getBlock({ ...standing, y: standing.y - 1 })?.setType('minecraft:stone');
  const player = gametest.spawnSimulatedPlayer(
    { ...standing, dimension }, 'CreeperLoot', GameMode.Survival,
  );

  try {
    world.setDifficulty(Difficulty.Normal);
    // Exactly one marker must drop per kill, so every Looting level is testable.
    loot.replace({ modifiers: [{
      id: `${namespace}:gametest_looting`,
      target: { source: 'entity_death', entity: 'minecraft:creeper' },
      conditions: [{ condition: 'core:entity_has_tag', tag }],
      pools: markers.map((name, level) => ({
        conditions: [{
          condition: 'core:table_bonus', enchantment: 'minecraft:looting',
          chances: markers.map((_, index) => Number(index === level)),
        }],
        entries: [{ type: 'item', name }],
      })),
    }] });
    await test.idle(85);

    for (const [level, marker] of markers.entries()) {
      const sword = new ItemStack('minecraft:iron_sword');

      if (level > 0) {
        sword.getComponent('enchantable')?.addEnchantment({
          type: new EnchantmentType('looting'), level,
        });
      }

      player.setItem(sword, 0, true);
      const creeper = dimension.spawnEntity('minecraft:creeper', spot);
      const charged = level % 2 === 1;

      creeper.addTag(tag);

      if (charged) {
        creeper.triggerEvent('minecraft:become_charged');
      }

      await test.idle(2);
      test.assert(creeper.hasComponent('minecraft:is_charged') === charged,
        'Unexpected creeper charge before the kill');
      test.assert(creeper.applyDamage(100, {
        cause: EntityDamageCause.entityAttack, damagingEntity: player,
      }), 'Could not kill the creeper as a player');
      await test.idle(25);
      const items: string[] = [];

      for (const drop of dimension.getEntities({
        type: 'minecraft:item', location: spot, maxDistance: 4,
      })) {
        const stack = drop.getComponent('item')?.itemStack;

        if (stack && (stack.typeId === head || markers.includes(stack.typeId))) {
          items.push(...Array<string>(stack.amount).fill(stack.typeId));
          drop.remove();
        }
      }

      test.assert(items.filter(id => id === head).length === Number(charged),
        `Wrong head drop for charged=${charged} at Looting ${level}: ${items}`);
      test.assert(items.includes(marker) && items.length === 1 + Number(charged),
        `Wrong Looting ${level} marker: ${items}`);
    }

    test.succeed();
  } finally {
    loot.replace({});
    world.setDifficulty(difficulty);
    player.disconnect();
  }
}).structureName('mini_blocks:base').batch('creeper_loot')
  .tag('mini_blocks_base').maxTicks(280);

gametest.registerAsync('mini_blocks', 'placement_states', async (test) => {
  const entry = catalog.find(value => value.id === 'mini_stone');

  if (!entry) {
    throw new Error('Mini Stone is absent from the catalog');
  }

  for (const face of ['up', 'down', 'north', 'south', 'east', 'west']) {
    for (let rotation = 0; rotation < 16; rotation++) {
      const permutation = BlockPermutation.resolve(identifier(entry), {
        'minecraft:block_face': face,
        'minecraft:sixteen_way_rotation': rotation,
      });
      const states = permutation.getAllStates();

      test.assert(
        states['minecraft:block_face'] === face
        && states['minecraft:sixteen_way_rotation'] === rotation,
        'Placement state did not round-trip',
      );
    }
  }

  const position = { x: 1, y: 1, z: 1 };
  const ground = test.worldBlockLocation({ x: 0, y: -1, z: 0 });

  test.getDimension().getBlock(ground)?.setType('minecraft:stone');

  const player = test.spawnSimulatedPlayer(
    { x: 0, y: 0, z: 0 },
    'RotationTest',
    GameMode.Creative,
  );
  const ceiling = { x: 1, y: 2, z: 1 };
  const hit = { x: 0.5, y: 0, z: 0.5 };

  test.setBlockType('minecraft:stone', ceiling);
  player.setItem(new ItemStack(identifier(entry)), 0, true);
  await test.idle(4);
  player.setRotation({ x: -35, y: -90 });
  test.assert(
    player.useItemInSlotOnBlock(0, ceiling, Direction.Down, hit),
    'Could not place a block on the ceiling',
  );
  await test.idle(1);

  const states = test.getBlock(position)?.permutation.getAllStates();
  const rotation = states?.['minecraft:sixteen_way_rotation'];

  test.assert(
    states?.['minecraft:block_face'] === 'down' && rotation === 4,
    `Expected ceiling rotation 4, got ${rotation}`,
  );
  player.disconnect();

  test.setBlockType('minecraft:air', position);
  const floor = { x: 1, y: 0, z: 1 };
  const floorStart = { x: 0, y: 1, z: 1 };

  test.setBlockType('minecraft:stone', floor);
  test.setBlockType('minecraft:stone', { ...floorStart, y: 0 });
  const floorPlayer = test.spawnSimulatedPlayer(
    floorStart,
    'FloorRotationTest',
    GameMode.Creative,
  );

  floorPlayer.setItem(new ItemStack(identifier(entry)), 0, true);
  await test.idle(4);
  floorPlayer.setRotation({ x: 45, y: -90 });
  test.assert(
    floorPlayer.useItemInSlotOnBlock(0, floor, Direction.Up, { ...hit, y: 1 }),
    'Could not place a block on the floor',
  );
  await test.idle(1);
  const floorStates = test.getBlock(position)?.permutation.getAllStates();

  test.assert(
    floorStates?.['minecraft:block_face'] === 'up'
    && floorStates['minecraft:sixteen_way_rotation'] === 4,
    'Expected floor rotation 4',
  );
  floorPlayer.disconnect();
  test.succeed();
}).structureName('mini_blocks:base').tag('mini_blocks_base');

gametest
  .registerAsync('mini_blocks', 'variant_head_drops', async (test) => {
    const loot = getLoot();

    if (!loot) {
      throw new Error('Mini Blocks loot service is unavailable');
    }

    const cases: {
      mob: string;
      head: string;
      events?: string[];
      name?: string;
      property?: [string, string];
      guaranteed?: boolean;
    }[] = [
      {
        mob: 'goat',
        head: 'screaming_goat_head',
        events: ['minecraft:born_screamer'],
        guaranteed: true,
      },
      {
        mob: 'rabbit',
        head: 'toast_rabbit_head',
        name: 'Toast',
        guaranteed: true,
      },
      {
        mob: 'villager',
        head: 'armorer_villager_head',
        events: ['minecraft:become_armorer'],
        guaranteed: true,
      },
      {
        mob: 'panda',
        head: 'brown_panda_head',
        events: ['minecraft:panda_brown'],
      },
      {
        mob: 'panda',
        head: 'weak_panda_head',
        events: ['minecraft:panda_weak'],
      },
      {
        mob: 'zombie_nautilus',
        head: 'coral_zombie_nautilus_shell',
        property: ['minecraft:variant', 'coral'],
      },
      {
        mob: 'chicken',
        head: 'cold_chicken_head',
        property: ['minecraft:climate_variant', 'cold'],
      },
      { mob: 'sheep', head: 'red_sheep_head', events: ['wololo'] },
      {
        mob: 'sheep',
        head: 'jeb_sheep_head',
        events: ['wololo'],
        name: 'jeb_',
      },
      {
        mob: 'bee',
        head: 'angry_pollinated_bee_head',
        events: ['collected_nectar', 'attacked'],
      },
      {
        mob: 'wolf',
        head: 'angry_ashen_wolf_head',
        events: ['minecraft:spawn_wild_ashen', 'minecraft:become_angry'],
      },
      {
        mob: 'wolf',
        head: 'ashen_wolf_head',
        events: [
          'minecraft:spawn_wild_ashen',
          'minecraft:become_angry',
          'minecraft:on_calm',
        ],
      },
    ];
    const rules = headModifiers.filter(rule =>
      cases.some(c => rule.id.endsWith(`:${c.mob}`)),
    );
    const tag = 'bt_dc_mini_blocks:variant_test';
    const mark = 'Variant GameTest';
    const modifiers: LootModifier[] = rules.map(rule => ({
      id: `${namespace}:test_${rule.id.split(':')[1]}`,
      target: { source: 'entity_death', entity: rule.target.entity },
      conditions: [{ condition: 'core:entity_has_tag', tag }],
      // Mark test copies and make every skin chance deterministic.
      pools: JSON.parse(
        JSON.stringify(rule.pools, (_key, node) => {
          if (node?.condition === 'core:table_bonus') {
            return { ...node, chances: [1] };
          }

          if (node?.condition === 'random_chance') {
            return { ...node, chance: 1 };
          }

          if (node?.type === 'item') {
            return {
              ...node,
              functions: [
                ...(node.functions ?? []),
                { function: 'set_name', name: mark },
              ],
            };
          }

          return node;
        }),
      ),
    }));
    const dimension = test.getDimension();
    const spot = test.worldLocation({ x: 1, y: 1, z: 1 });
    const standing = { ...spot, x: spot.x + 6 };

    test.setBlockType('minecraft:stone', { x: 1, y: 0, z: 1 });
    dimension
      .getBlock({ ...standing, y: standing.y - 1 })
      ?.setType('minecraft:stone');
    const player = gametest.spawnSimulatedPlayer(
      { ...standing, dimension },
      'VariantLoot',
      GameMode.Survival,
    );
    const difficulty = world.getDifficulty();

    try {
      world.setDifficulty(Difficulty.Normal);
      loot.replace({ modifiers });
      await test.idle(85);

      for (const sample of cases) {
        const rule = rules.find(rule => rule.id.endsWith(`:${sample.mob}`))!;
        const mob = dimension.spawnEntity(rule.target.entity, spot);

        mob.addTag(tag);

        if (sample.name) {
          mob.nameTag = sample.name;
        }

        if (sample.property) {
          mob.setProperty(...sample.property);
        }

        for (const event of sample.events ?? []) {
          mob.triggerEvent(event);
        }

        await test.idle(3);
        test.assert(
          mob.applyDamage(200, {
            cause: EntityDamageCause.entityAttack,
            damagingEntity: player,
          }),
          `Could not kill ${sample.mob}`,
        );
        await test.idle(20);
        let marked = 0;
        let original = 0;

        for (const drop of dimension.getEntities({
          type: 'minecraft:item',
          location: spot,
          maxDistance: 4,
        })) {
          const stack = drop.getComponent('item')?.itemStack;

          if (
            stack?.nameTag === mark
            || stack?.typeId.startsWith(`${manifest.namespace}:`)
          ) {
            test.assert(
              stack.typeId === `${manifest.namespace}:${sample.head}`,
              `Expected ${sample.head}, got ${stack.typeId}`,
            );

            if (stack.nameTag === mark) {
              marked += stack.amount;
            } else {
              original += stack.amount;
            }
          }

          drop.remove();
        }

        test.assert(
          marked === 1,
          `Expected one marked ${sample.head}, got ${marked}`,
        );

        if (sample.guaranteed) {
          test.assert(
            original === 1,
            `Expected the production ${sample.head}, got ${original}`,
          );
        }
      }

      test.succeed();
    } finally {
      loot.replace({});
      world.setDifficulty(difficulty);
      player.disconnect();
    }
  })
  .structureName('mini_blocks:base')
  .batch('variant_loot')
  .tag('mini_blocks_base')
  .maxTicks(550);

async function mineInSurvival(
  test: gametest.Test,
  type: string,
  start: Vector3,
  target: Vector3,
): Promise<number> {
  test.setBlockType(type, target);
  const name = type.slice(type.indexOf(':') + 1);
  const player = test.spawnSimulatedPlayer(start, name, GameMode.Survival);

  try {
    await test.idle(4);
    player.lookAtBlock(target);
    const begun = system.currentTick;

    test.assert(
      player.breakBlock(target, Direction.West),
      `Could not start mining ${type}`,
    );

    while (test.getBlock(target)?.typeId === type && system.currentTick - begun < 60) {
      await test.idle(1);
    }

    test.assert(test.getBlock(target)?.isAir, `Could not break ${type}`);

    return system.currentTick - begun;
  } finally {
    player.disconnect();
  }
}

gametest.registerAsync('mini_blocks', 'block_drop', async (test) => {
  const id = `${namespace}:mini_stone`;
  const target = { x: 1, y: 1, z: 1 };
  const start = { x: 0, y: 1, z: 1 };

  test.setBlockType('minecraft:stone', { ...start, y: 0 });
  test.setBlockType('minecraft:stone', { ...target, y: 0 });
  const headTicks = await mineInSurvival(test, 'minecraft:player_head', start, target);
  const miniTicks = await mineInSurvival(test, id, start, target);

  test.assert(
    Math.abs(headTicks - miniTicks) <= 1,
    `Expected vanilla head mining time of ${headTicks} ticks, got ${miniTicks}`,
  );
  await test.idle(3);
  const world = test.worldBlockLocation(target);
  const stacks = test.getDimension()
    .getEntities({ type: 'minecraft:item', location: world, maxDistance: 2 })
    .map(entity => entity.getComponent('minecraft:item')?.itemStack)
    .filter(stack => stack?.typeId === id);

  test.assert(
    stacks.length === 1 && stacks[0]?.amount === 1,
    'Breaking a miniblock must return exactly one matching item',
  );
  test.succeed();
}).structureName('mini_blocks:base').tag('mini_blocks_base');
