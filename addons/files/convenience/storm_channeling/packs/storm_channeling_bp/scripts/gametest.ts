import { EnchantmentType, EntityComponentTypes, GameMode, ItemComponentTypes, ItemStack, WeatherType, world } from '@minecraft/server';
import { register } from '@minecraft/server-gametest';
import { THUNDERING } from './main.ts';

/**
 * A simulated player throws a Channeling trident up from the ground, from a
 * pillar at the height limit, then at an angle from below it. Only a trident that
 * climbs above the limit starts a storm and costs durability, and with Loyalty it
 * is back right after the strike.
 */
register('storm', 'channeling', (test) => {
  const player = test.spawnSimulatedPlayer({ x: 1, y: 2, z: 1 }, 'thrower', GameMode.Survival);
  const start = player.location;
  const top = { x: start.x, y: player.dimension.heightRange.max, z: start.z };
  const trident = new ItemStack('minecraft:trident');

  trident.getComponent(ItemComponentTypes.Enchantable)?.addEnchantments([
    { type: new EnchantmentType('channeling'), level: 1 },
    { type: new EnchantmentType('loyalty'), level: 3 },
  ]);

  const held = (): number | undefined => {
    const item = player.getComponent(EntityComponentTypes.Inventory)?.container.getItem(0);

    // The component is only readable while its item stack is referenced.
    return item?.typeId ? item.getComponent(ItemComponentTypes.Durability)?.damage : undefined;
  };

  const aim = (at: typeof start, pitch = -90): void => void player.teleport(at, { rotation: { x: pitch, y: 0 } });
  const below = { ...top, y: top.y - 20 };

  const charge = (at: typeof start, pitch?: number): void => {
    aim(at, pitch);
    player.useItemInSlot(0);
  };

  const release = (at: typeof start, pitch?: number): void => {
    aim(at, pitch);
    player.stopUsingItem();
  };

  test.startSequence()
    .thenExecute(() => {
      player.dimension.setWeather(WeatherType.Clear);
      world.setDynamicProperty(THUNDERING, false);
      player.dimension.getBlock({ ...top, y: top.y - 1 })?.setType('minecraft:stone');
      player.setItem(trident, 0, true);
    })
    .thenIdle(5)
    .thenExecute(() => charge(start))
    .thenIdle(20)
    .thenExecute(() => release(start))
    .thenIdle(100)
    .thenExecute(() => {
      test.assert(world.getDynamicProperty(THUNDERING) !== true, 'storm after a throw from the ground');
      test.assert(held() === 1, `damage ${held()} after a throw from the ground`);
      charge(top);
    })
    .thenIdle(20)
    .thenExecute(() => release(top))
    .thenIdle(40)
    .thenExecute(() => {
      test.assert(world.getDynamicProperty(THUNDERING) === true, 'no storm after a throw from the height limit');
      test.assert(held() === 152, `damage ${held()} 40 ticks after the storm throw`);
      player.teleport(start);
    })
    .thenExecute(() => {
      player.dimension.setWeather(WeatherType.Clear);
      world.setDynamicProperty(THUNDERING, false);
      player.setItem(trident, 0, true);
    })
    .thenIdle(5)
    .thenExecute(() => charge(below, -60))
    .thenIdle(20)
    .thenExecute(() => release(below, -60))
    .thenIdle(40)
    .thenExecute(() => test.assert(world.getDynamicProperty(THUNDERING) === true, 'no storm after an angled throw from below the limit'))
    .thenExecute(() => player.dimension.getBlock({ ...top, y: top.y - 1 })?.setType('minecraft:air'))
    .thenSucceed();
}).structureName('storm_channeling:base').maxTicks(700).tag('storm');
