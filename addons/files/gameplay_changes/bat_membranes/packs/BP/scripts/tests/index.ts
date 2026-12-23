import { Difficulty, EntityDamageCause, EnchantmentType, GameMode, ItemStack, ItemTypes, world, type Entity } from '@minecraft/server';
import { registerAsync, spawnSimulatedPlayer } from '@minecraft/server-gametest';

const suite = 'bat_membranes';

registerAsync(suite, 'phantom_spawn_and_bat_drops', async (test) => {
  const dimension = test.getDimension();
  const location = test.worldLocation({ x: 1, y: 2, z: 1 });
  const player = spawnSimulatedPlayer({ ...location, dimension, x: location.x + 8 }, 'BatHunter', GameMode.Survival);

  const originalRule = world.gameRules.doMobLoot;
  const originalInsomnia = world.gameRules.doInsomnia;
  const originalDifficulty = world.getDifficulty();
  const sword = new ItemStack('minecraft:diamond_sword');
  const existing = new Set(dimension.getEntities({ type: 'minecraft:item', location, maxDistance: 6 }).map(item => item.id));

  const drops = (): Entity[] => dimension.getEntities({ type: 'minecraft:item', location, maxDistance: 6 }).filter(item => !existing.has(item.id));
  let headDrops = 0;

  const killBat = async (playerKill: boolean): Promise<number> => {
    const bat = dimension.spawnEntity('minecraft:bat', location);

    if (playerKill) {
      test.assert(bat.applyDamage(20, { cause: EntityDamageCause.entityAttack, damagingEntity: player }), 'Player killed bat');
    } else {
      bat.kill();
    }

    await test.idle(8);

    let count = 0;

    for (const entity of drops()) {
      const item = entity.getComponent('minecraft:item')?.itemStack;

      if (item?.typeId === 'minecraft:phantom_membrane') {
        count += item.amount;
      }

      if (item?.typeId === 'bt_dc_mmh:bat_head') {
        headDrops += item.amount;
      }

      entity.remove();
    }

    return count;
  };

  try {
    world.setDifficulty(Difficulty.Normal);

    for (const doInsomnia of [true, false]) {
      world.gameRules.doInsomnia = doInsomnia;
      const phantom = dimension.spawnEntity('minecraft:phantom', location);

      await test.idle(4);
      test.assert(phantom.isValid, 'Manually spawned phantoms remain in the world');
      test.assert(world.gameRules.doInsomnia === doInsomnia, 'The doInsomnia gamerule remains unchanged');
      phantom.remove();
    }

    world.gameRules.doMobLoot = true;
    await test.idle(80);
    player.setItem(sword, 0, true);

    let ordinaryDrops = 0;

    for (let i = 0; i < 24; i++) {
      const count = await killBat(true);

      test.assert(count <= 1, 'Unenchanted kills drop at most one membrane');
      ordinaryDrops += count;
    }

    test.assert(ordinaryDrops > 0 && ordinaryDrops < 24, 'Unenchanted kills can drop zero or one membrane');

    sword.getComponent('minecraft:enchantable')?.addEnchantment({ type: new EnchantmentType('looting'), level: 3 });
    player.setItem(sword, 0, true);

    let bonusObserved = false;

    for (let i = 0; i < 16; i++) {
      const count = await killBat(true);

      test.assert(count <= 4, 'Looting III drops at most four membranes');
      bonusObserved ||= count > 1;
    }

    test.assert(bonusObserved, 'Looting increases membrane drops');

    if (ItemTypes.get('bt_dc_mmh:bat_head')) {
      for (let i = 0; i < 24 && headDrops === 0; i++) {
        await killBat(true);
      }

      test.assert(headDrops > 0, 'More Mob Heads also awarded bat heads');
    }

    test.assert(await killBat(false) === 0, 'Non-player kills drop no membranes');

    world.gameRules.doMobLoot = false;
    test.assert(await killBat(true) === 0, 'Disabled mob loot suppresses membranes');
  } finally {
    world.gameRules.doMobLoot = originalRule;
    world.gameRules.doInsomnia = originalInsomnia;
    world.setDifficulty(originalDifficulty);
    player.disconnect();

    for (const entity of drops()) {
      entity.remove();
    }
  }

  test.succeed();
}).structureName(`${suite}:base`).maxTicks(800).tag(suite);
