import {
  BlockPermutation,
  Direction,
  EquipmentSlot,
  GameMode,
  ItemStack,
  system,
  type Vector3,
} from '@minecraft/server';
import * as gametest from '@minecraft/server-gametest';
import { catalog, identifier, namespace } from '@mini_blocks_bp/lib/catalog';

gametest.register('mini_blocks', 'content_registry', (test) => {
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
