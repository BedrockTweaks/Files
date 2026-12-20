import { EntityDamageCause, EnchantmentType, GameMode, ItemStack, world, type Entity } from '@minecraft/server';
import { registerAsync, spawnSimulatedPlayer } from '@minecraft/server-gametest';

const suite = 'bat_membranes';

registerAsync(suite, 'phantom_rule_and_bat_drops', async (test) => {
  test.assert(!world.gameRules.doInsomnia, 'Natural phantom spawning is disabled');

  const dimension = test.getDimension();
  const location = test.worldLocation({ x: 1, y: 2, z: 1 });
  const player = spawnSimulatedPlayer({ ...location, dimension, x: location.x + 8 }, 'BatHunter', GameMode.Survival);
  const originalRule = world.gameRules.doMobLoot;
  const sword = new ItemStack('minecraft:diamond_sword');
  const existing = new Set(dimension.getEntities({ type: 'minecraft:item', location, maxDistance: 6 }).map(item => item.id));

  const drops = (): Entity[] => dimension.getEntities({ type: 'minecraft:item', location, maxDistance: 6 }).filter(item => !existing.has(item.id));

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

      entity.remove();
    }

    return count;
  };

  try {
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
    test.assert(await killBat(false) === 0, 'Non-player kills drop no membranes');

    world.gameRules.doMobLoot = false;
    test.assert(await killBat(true) === 0, 'Disabled mob loot suppresses membranes');

    dimension.runCommand('bt_gc_bat_membranes:uninstall');
    await test.idle(2);
    test.assert(world.gameRules.doInsomnia, 'Uninstall command restores natural phantom spawning');
  } finally {
    world.gameRules.doMobLoot = originalRule;
    world.gameRules.doInsomnia = false;
    player.disconnect();

    for (const entity of drops()) {
      entity.remove();
    }
  }

  test.succeed();
}).structureName(`${suite}:base`).maxTicks(600).tag(suite);
