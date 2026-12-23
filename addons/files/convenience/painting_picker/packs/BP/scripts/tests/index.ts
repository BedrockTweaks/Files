import { BlockPermutation, Direction, EntityDamageCause, EquipmentSlot, GameMode, ItemStack, world } from '@minecraft/server';
import { registerAsync, spawnSimulatedPlayer } from '@minecraft/server-gametest';

registerAsync('painting_picker', 'place_and_remove', async (test) => {
  const dimension = test.getDimension();
  const wall = test.worldLocation({ x: 1, y: 2, z: 1 });

  dimension.getBlock(wall)?.setPermutation(BlockPermutation.resolve('minecraft:stone'));
  const player = spawnSimulatedPlayer({ ...wall, x: wall.x + 2, dimension }, 'Painter', GameMode.Survival);

  try {
    player.setItem(new ItemStack('bt_painting:alban', 2), 0, true);
    player.useItemInSlotOnBlock(0, wall, Direction.South);
    await test.idle(5);
    const paintings = dimension.getEntities({ type: 'bt_painting:alban', location: wall, maxDistance: 3 });

    test.assert(paintings.length === 1, 'A selected painting is placed on a wall');
    test.assert(player.getComponent('minecraft:equippable')?.getEquipment(EquipmentSlot.Mainhand)?.amount === 1, 'Placement consumes one item');
    player.teleport({ ...wall, x: wall.x + 8 });
    dimension.getBlock(wall)?.setPermutation(BlockPermutation.resolve('minecraft:air'));
    await test.idle(25);
    const remaining = dimension.getEntities({ type: 'bt_painting:alban', location: wall, maxDistance: 3 });

    test.assert(remaining.length === 0, 'A painting breaks when its support is removed');
    const drops = dimension.getEntities({ type: 'minecraft:item', location: wall, maxDistance: 8 });

    test.assert(drops.some(item => item.getComponent('minecraft:item')?.itemStack.typeId === 'bt_painting:alban'), 'The selected painting is dropped');
  } finally {
    player.disconnect();
  }

  test.succeed();
}).structureName('painting_picker:base').maxTicks(200).tag('painting_picker');

registerAsync('painting_picker', 'large_painting_support', async (test) => {
  const dimension = test.getDimension();
  const wall = test.worldLocation({ x: 1, y: 2, z: 1 });

  for (const x of [0, 1]) {
    for (const y of [0, 1]) {
      dimension.getBlock({ ...wall, x: wall.x + x, y: wall.y + y })?.setPermutation(BlockPermutation.resolve('minecraft:stone'));
    }
  }

  const missing = { ...wall, x: wall.x + 1, y: wall.y + 1 };

  dimension.getBlock(missing)?.setPermutation(BlockPermutation.resolve('minecraft:air'));

  for (const supported of [false, true]) {
    if (supported) {
      dimension.getBlock(missing)?.setPermutation(BlockPermutation.resolve('minecraft:stone'));
    }

    const player = spawnSimulatedPlayer({ ...wall, x: wall.x + 3, dimension }, `Large${supported}`, GameMode.Creative);

    try {
      player.setItem(new ItemStack('bt_painting:baroque'), 0, true);
      player.useItemInSlotOnBlock(0, wall, Direction.South);
      await test.idle(4);
      const placed = dimension.getEntities({ type: 'bt_painting:baroque', location: wall, maxDistance: 4 });

      test.assert(placed.length === (supported ? 1 : 0), `2x2 painting requires all four support blocks: ${supported}`);

      if (supported) {
        const second = spawnSimulatedPlayer({ ...wall, x: wall.x + 3, dimension }, 'Overlap', GameMode.Creative);

        try {
          second.setItem(new ItemStack('bt_painting:kebab'), 0, true);
          second.useItemInSlotOnBlock(0, wall, Direction.South);
          await test.idle(4);
          test.assert(dimension.getEntities({ type: 'bt_painting:kebab', location: wall, maxDistance: 4 }).length === 0, 'Paintings cannot overlap on the same wall');
        } finally { second.disconnect(); }

        const attacker = spawnSimulatedPlayer({
          x: wall.x + 1.75, y: wall.y, z: wall.z + 3, dimension,
        }, 'EdgeAttack', GameMode.Creative);

        try {
          attacker.lookAtLocation({ x: wall.x + 1.75, y: wall.y + 1.5, z: wall.z + 1 });
          await test.idle(2);
          attacker.attack();
          await test.idle(4);
          test.assert(!placed[0].isValid, 'A player can break the painting near its edge');
        } finally { attacker.disconnect(); }
      }

      for (const entity of placed) {
        if (entity.isValid) {
          entity.remove();
        }
      }
    } finally { player.disconnect(); }
  }

  test.succeed();
}).structureName('painting_picker:base').maxTicks(200).tag('painting_picker');

registerAsync('painting_picker', 'wall_faces', async (test) => {
  const dimension = test.getDimension();
  const wall = test.worldLocation({ x: 1, y: 2, z: 1 });

  dimension.getBlock(wall)?.setPermutation(BlockPermutation.resolve('minecraft:stone'));

  for (const face of [Direction.North, Direction.South, Direction.East, Direction.West, Direction.Up]) {
    const player = spawnSimulatedPlayer({ ...wall, x: wall.x + 2, dimension }, `Painter${face}`, GameMode.Creative);

    try {
      player.setItem(new ItemStack('bt_painting:kebab'), 0, true);
      player.useItemInSlotOnBlock(0, wall, face);
      await test.idle(1);

      const immediatelyPlaced = dimension.getEntities({ type: 'bt_painting:kebab', location: wall, maxDistance: 3 });
      const rotations: Partial<Record<Direction, number>> = {
        [Direction.North]: 180, [Direction.South]: 0, [Direction.East]: 270, [Direction.West]: 90,
      };

      if (face !== Direction.Up) {
        test.assert(immediatelyPlaced.length === 1 && (immediatelyPlaced[0].getRotation().y + 360) % 360 === rotations[face],
          `Painting spawns facing ${face}`);
      }

      await test.idle(4);
      const placed = dimension.getEntities({ type: 'bt_painting:kebab', location: wall, maxDistance: 3 });

      test.assert(placed.length === (face === Direction.Up ? 0 : 1), `Painting placement on ${face} face`);

      if (face !== Direction.Up) {
        const normals: Partial<Record<Direction, { x: number; z: number }>> = {
          [Direction.North]: { x: 0, z: -1 }, [Direction.South]: { x: 0, z: 1 },
          [Direction.East]: { x: 1, z: 0 }, [Direction.West]: { x: -1, z: 0 },
        };
        const normal = normals[face]!;
        const location = placed[0].location;

        for (let index = 1; index < 16; index++) {
          for (const height of [0.01, 0.5, 0.99]) {
            const across = index / 16 - 0.5;
            const hits = dimension.getEntitiesFromRay({
              x: location.x + normal.z * across + normal.x * 2,
              y: location.y + height,
              z: location.z + normal.x * across + normal.z * 2,
            }, { x: -normal.x, y: 0, z: -normal.z }, { maxDistance: 4, families: ['painting_picker'] });

            test.assert(hits.some(hit => hit.entity.id === placed[0].id), `No hitbox gap at ${face} seam ${index}, height ${height}`);
          }
        }

        const target = { x: location.x + normal.z * 0.45, y: location.y + 0.9, z: location.z + normal.x * 0.45 };
        const attacker = spawnSimulatedPlayer({
          x: target.x + normal.x * 2, y: target.y - 1.6, z: target.z + normal.z * 2, dimension,
        }, `Edge${face}`, GameMode.Creative);

        try {
          player.teleport({ ...wall, x: wall.x + 8 });
          attacker.lookAtLocation(target);
          await test.idle(2);
          attacker.attack();
          await test.idle(4);
          test.assert(!placed[0].isValid, `Painting can be hit near an edge on ${face}`);
        } finally { attacker.disconnect(); }
      }

      for (const entity of placed) {
        if (entity.isValid) {
          entity.remove();
        }
      }

      if (face !== Direction.Up) {
        const normals: Partial<Record<Direction, { x: number; z: number }>> = {
          [Direction.North]: { x: 0, z: -1 }, [Direction.South]: { x: 0, z: 1 },
          [Direction.East]: { x: 1, z: 0 }, [Direction.West]: { x: -1, z: 0 },
        };
        const normal = normals[face]!;
        const behind = { x: wall.x - normal.x, y: wall.y, z: wall.z - normal.z };

        dimension.getBlock(wall)?.setPermutation(BlockPermutation.resolve('minecraft:cherry_fence'));
        dimension.getBlock(behind)?.setPermutation(BlockPermutation.resolve('minecraft:stone'));
        player.teleport({ ...wall, x: wall.x + 2 });
        player.setItem(new ItemStack('bt_painting:kebab'), 0, true);
        player.useItemInSlotOnBlock(0, wall, face);
        await test.idle(4);
        const onFence = dimension.getEntities({ type: 'bt_painting:kebab', location: wall, maxDistance: 3 });

        test.assert(onFence.length === 1, `Painting placed on fence facing ${face}`);
        const center = onFence[0].location;
        const missed: string[] = [];

        for (const across of [-0.49, -0.45, 0, 0.45, 0.49]) {
          for (const height of [0.2, 0.5, 0.8]) {
            for (const angle of [-1, -0.312, 0, 0.312, 1]) {
              for (const rise of [-0.088, 0, 0.088]) {
                const target = { x: center.x + normal.z * across, y: center.y + height, z: center.z + normal.x * across };
                const origin = { x: target.x + normal.x * 2 + normal.z * angle, y: target.y + rise, z: target.z + normal.z * 2 + normal.x * angle };
                const direction = { x: target.x - origin.x, y: target.y - origin.y, z: target.z - origin.z };
                const hits = dimension.getEntitiesFromRay(origin, direction, { maxDistance: 4, families: ['painting_picker'] });

                if (!hits.some(hit => hit.entity.id === onFence[0].id)) {
                  missed.push(`${across}/${height}/${angle}/${rise}`);
                }
              }
            }
          }
        }

        test.assert(missed.length === 0, `Fence painting missed on ${face}: ${missed.join(', ')}`);
        const other = { x: behind.x + normal.z, y: behind.y, z: behind.z + normal.x };

        dimension.getBlock(other)?.setPermutation(BlockPermutation.resolve('minecraft:stone'));
        const breaker = spawnSimulatedPlayer({
          x: other.x + 0.5 + normal.x * 2, y: other.y - 1, z: other.z + 0.5 + normal.z * 2, dimension,
        }, `FenceBreaker${face}`, GameMode.Creative);

        try {
          breaker.lookAtLocation({ x: other.x + 0.5, y: other.y + 0.5, z: other.z + 0.5 });
          await test.idle(2);
          breaker.breakBlock(other);
          await test.idle(3);
          test.assert(dimension.getBlock(other)?.isAir === true && onFence[0].isValid, `Blocks outside the painting remain breakable on ${face}`);

          const target = { x: center.x + normal.z * 0.4, y: center.y + 0.5, z: center.z + normal.x * 0.4 };

          breaker.teleport({ x: target.x + normal.x * 2, y: target.y - 1.6, z: target.z + normal.z * 2 });
          breaker.lookAtLocation(target);
          await test.idle(2);
          dimension.getBlock(other)?.setPermutation(BlockPermutation.resolve('minecraft:stone'));
          breaker.breakBlock(other);
          await test.idle(2);
          breaker.stopBreakingBlock();
          await test.idle(4);
          test.assert(dimension.getBlock(other)?.isAir === true && onFence[0].isValid,
            `Mismatched blocks outside the painting remain breakable on ${face}`);

          breaker.teleport({ x: target.x + normal.x * 2, y: target.y - 1.6, z: target.z + normal.z * 2 });
          breaker.lookAtLocation(target);
          await test.idle(2);
          const visible = breaker.getBlockFromViewDirection({ maxDistance: 8, includePassableBlocks: true });
          const visibleType = visible?.block.typeId;
          const broke = breaker.breakBlock(behind);

          await test.idle(45);
          breaker.stopBreakingBlock();
          await test.idle(4);
          test.assert(!dimension.getBlock(behind)?.isAir && !onFence[0].isValid,
            `Painting protects the block during continued mining on ${face}: block=${dimension.getBlock(behind)?.typeId}, painting=${onFence[0].isValid}, ray=${visibleType}, started=${broke}`);

          await test.idle(40);
          breaker.breakBlock(behind);
          await test.idle(2);
          breaker.stopBreakingBlock();
          await test.idle(3);
          test.assert(dimension.getBlock(behind)?.isAir === true, `The block can be broken after mining stops on ${face}`);
          dimension.getBlock(behind)?.setPermutation(BlockPermutation.resolve('minecraft:stone'));
          player.setItem(new ItemStack('bt_painting:kebab'), 0, true);
          player.useItemInSlotOnBlock(0, wall, face);
          await test.idle(4);
          const secondPainting = dimension.getEntities({ type: 'bt_painting:kebab', location: wall, maxDistance: 3 });

          breaker.teleport({ x: target.x + normal.x * 2, y: target.y - 1.6, z: target.z + normal.z * 2 });
          breaker.lookAtLocation(target);
          await test.idle(2);
          const mismatch = breaker.getBlockFromViewDirection({ maxDistance: 8, includePassableBlocks: true });

          test.assert(secondPainting.length === 1 && mismatch?.block.typeId === 'minecraft:stone',
            `Fence target differs from the current raycast on ${face}: paintings=${secondPainting.length}, ray=${mismatch?.block.typeId}`);
          breaker.breakBlock(wall);
          await test.idle(2);
          breaker.stopBreakingBlock();
          await test.idle(4);
          test.assert(dimension.getBlock(wall)?.typeId === 'minecraft:cherry_fence' && !secondPainting[0].isValid,
            `Painting protects a mismatched reported block on ${face}`);
        } finally { breaker.disconnect(); }

        dimension.getBlock(behind)?.setPermutation(BlockPermutation.resolve('minecraft:air'));
        dimension.getBlock(wall)?.setPermutation(BlockPermutation.resolve('minecraft:stone'));
      }
    } finally {
      player.disconnect();
    }
  }

  test.succeed();
}).structureName('painting_picker:base').maxTicks(800).tag('painting_picker');

registerAsync('painting_picker', 'survival_mining_hit', async (test) => {
  const dimension = test.getDimension();
  const wall = test.worldLocation({ x: 1, y: 2, z: 1 });
  const block = dimension.getBlock(wall);

  block?.setPermutation(BlockPermutation.resolve('minecraft:obsidian'));
  const player = spawnSimulatedPlayer({ x: wall.x + 0.5, y: wall.y - 1, z: wall.z + 3.5, dimension }, 'SurvivalHit', GameMode.Survival);

  try {
    player.setItem(new ItemStack('bt_painting:kebab'), 0, true);
    player.useItemInSlotOnBlock(0, wall, Direction.South);
    await test.idle(5);
    const placed = dimension.getEntities({ type: 'bt_painting:kebab', location: wall, maxDistance: 3 });

    test.assert(placed.length === 1, 'Painting placed on obsidian');

    player.lookAtLocation({ x: wall.x + 0.5, y: wall.y + 0.5, z: wall.z + 1.0625 });
    await test.idle(2);
    test.assert(player.breakBlock(wall, Direction.South), 'Mining starts on the support block');
    await test.idle(3);
    player.stopBreakingBlock();
    await test.idle(2);

    test.assert(!placed[0].isValid, 'A short mining hit breaks the painting before the wall can break');
    test.assert(block?.typeId === 'minecraft:obsidian', 'Obsidian support remains intact');
  } finally {
    player.disconnect();
  }

  test.succeed();
}).structureName('painting_picker:base').maxTicks(200).tag('painting_picker');

registerAsync('painting_picker', 'damage_drop', async (test) => {
  const dimension = test.getDimension();
  const location = test.worldLocation({ x: 1, y: 2, z: 1 });
  const player = spawnSimulatedPlayer({ ...location, x: location.x + 3, dimension }, 'Breaker', GameMode.Survival);
  const mobLoot = world.gameRules.doMobLoot;

  try {
    world.gameRules.doMobLoot = false;
    const painting = dimension.spawnEntity('bt_painting:aztec', location);

    painting.applyDamage(2, { cause: EntityDamageCause.entityAttack, damagingEntity: player });
    player.teleport({ ...location, x: location.x + 8 });
    await test.idle(5);
    const drops = dimension.getEntities({ type: 'minecraft:item', location, maxDistance: 3 });

    test.assert(drops.some(item => item.getComponent('minecraft:item')?.itemStack.typeId === 'bt_painting:aztec'), 'Breaking a painting drops its item');
  } finally {
    world.gameRules.doMobLoot = mobLoot;
    player.disconnect();
  }

  test.succeed();
}).structureName('painting_picker:base').maxTicks(200).tag('painting_picker');

registerAsync('painting_picker', 'existing_painting', async (test) => {
  const dimension = test.getDimension();
  const wall = test.worldLocation({ x: 1, y: 2, z: 1 });

  for (const x of [0, -1]) {
    for (const y of [0, 1]) {
      dimension.getBlock({ ...wall, x: wall.x + x, y: wall.y + y })?.setPermutation(BlockPermutation.resolve('minecraft:stone'));
    }
  }

  const painting = dimension.spawnEntity('bt_painting:baroque', {
    x: wall.x, y: wall.y, z: wall.z + 1.01,
  });

  painting.setDynamicProperty('wall', JSON.stringify({ ...wall, face: Direction.South }));
  await test.idle(25);
  test.assert(painting.isValid, 'An existing painting keeps its original support footprint');
  test.assert(painting.getDynamicProperty('hitbox_version') === 4, 'Existing painting gets an updated hitbox');
  painting.remove();
  test.succeed();
}).structureName('painting_picker:base').maxTicks(200).tag('painting_picker');

registerAsync('painting_picker', 'guide_command', async (test) => {
  const dimension = test.getDimension();
  let recognized: boolean;

  try {
    recognized = dimension.runCommand('bt_convenience_painting_picker:guide').successCount === 0;
  } catch (error: unknown) {
    recognized = String(error).includes('Must be run by a player');
  }

  test.assert(recognized, 'The guide command is registered');
  test.succeed();
}).structureName('painting_picker:base').maxTicks(200).tag('painting_picker');

registerAsync('painting_picker', 'native_alignment', async (test) => {
  const dimension = test.getDimension();
  const wall = test.worldLocation({ x: 1, y: 2, z: 1 });

  dimension.getBlock(wall)?.setPermutation(BlockPermutation.resolve('minecraft:stone'));

  for (const face of [Direction.North, Direction.South, Direction.East, Direction.West]) {
    const player = spawnSimulatedPlayer({ ...wall, x: wall.x + 2, dimension }, `Native${face}`, GameMode.Creative);

    try {
      player.setItem(new ItemStack('minecraft:painting'), 0, true);
      player.useItemInSlotOnBlock(0, wall, face);
      await test.idle(5);
      const native = dimension.getEntities({ type: 'minecraft:painting', location: wall, maxDistance: 4 });

      test.assert(native.length === 1, 'Native painting placed');
      const location = native[0].location;
      const rotation = native[0].getRotation().y;

      native[0].remove();
      const customPlayer = spawnSimulatedPlayer({ ...wall, x: wall.x + 2, dimension }, `Custom${face}`, GameMode.Creative);

      try {
        customPlayer.setItem(new ItemStack('bt_painting:kebab'), 0, true);
        customPlayer.useItemInSlotOnBlock(0, wall, face);
        await test.idle(5);
        const custom = dimension.getEntities({ type: 'bt_painting:kebab', location: wall, maxDistance: 4 });

        test.assert(custom.length === 1, `Custom painting placed on ${face}`);
        const point = custom[0].location;
        const yaw = (custom[0].getRotation().y + 360) % 360;

        test.assert(Math.abs(point.x - location.x) < 0.001
          && Math.abs(point.y + 0.5 - location.y) < 0.001
          && Math.abs(point.z - location.z) < 0.001
          && yaw === (rotation + (face === Direction.North || face === Direction.South ? 180 : 0)) % 360,
        `Painting matches native position and orientation on ${face}`);
        custom[0].remove();
      } finally { customPlayer.disconnect(); }
    } finally {
      player.disconnect();
    }
  }

  for (const face of [Direction.North, Direction.South, Direction.East, Direction.West]) {
    for (const delta of [-1, 0, 1]) {
      for (const y of [0, 1]) {
        for (const axis of ['x', 'z'] as const) {
          const point = { ...wall, y: wall.y + y, [axis]: wall[axis] + delta };

          dimension.getBlock(point)?.setPermutation(BlockPermutation.resolve('minecraft:air'));
        }
      }
    }

    const axis = face === Direction.North || face === Direction.South ? 'x' : 'z';

    for (const delta of [-1, 0, 1]) {
      for (const y of [0, 1]) {
        const point = { ...wall, y: wall.y + y, [axis]: wall[axis] + delta };

        dimension.getBlock(point)?.setPermutation(BlockPermutation.resolve('minecraft:stone'));
      }
    }

    const widePlayer = spawnSimulatedPlayer({ ...wall, x: wall.x + 3, dimension }, `Wide${face}`, GameMode.Creative);

    try {
      widePlayer.setItem(new ItemStack('minecraft:painting'), 0, true);
      widePlayer.useItemInSlotOnBlock(0, wall, face);
      await test.idle(5);
      const native = dimension.getEntities({ type: 'minecraft:painting', location: wall, maxDistance: 4 });

      test.assert(native.length === 1, 'Native wide painting placed');
      const location = native[0].location;
      const bounds = native[0].getAABB();

      test.assert(Math.max(bounds.extent.x, bounds.extent.z) > 0.9 && bounds.extent.y > 0.9, 'Native painting is 2x2');
      native[0].remove();
      const customPlayer = spawnSimulatedPlayer({ ...wall, x: wall.x + 3, dimension }, `CustomWide${face}`, GameMode.Creative);

      try {
        customPlayer.setItem(new ItemStack('bt_painting:baroque'), 0, true);
        customPlayer.useItemInSlotOnBlock(0, wall, face);
        await test.idle(5);
        const custom = dimension.getEntities({ type: 'bt_painting:baroque', location: wall, maxDistance: 4 });

        test.assert(custom.length === 1, 'Custom 2x2 painting placed');
        const point = custom[0].location;

        test.assert(Math.abs(point.x - location.x) < 0.001
          && Math.abs(point.y + 1 - location.y) < 0.001
          && Math.abs(point.z - location.z) < 0.001, `2x2 painting matches native center on ${face}`);
        custom[0].remove();
      } finally { customPlayer.disconnect(); }
    } finally { widePlayer.disconnect(); }
  }

  for (const z of [-1, 1]) {
    for (const y of [0, 1]) {
      dimension.getBlock({ ...wall, z: wall.z + z, y: wall.y + y })?.setPermutation(BlockPermutation.resolve('minecraft:air'));
    }
  }

  for (const x of [-2, -1, 0, 1, 2]) {
    for (const y of [-2, -1, 0, 1, 2, 3, 4]) {
      dimension.getBlock({ ...wall, x: wall.x + x, y: wall.y + y })?.setPermutation(BlockPermutation.resolve('minecraft:stone'));
    }
  }

  const hugePlayer = spawnSimulatedPlayer({ ...wall, x: wall.x + 3, dimension }, 'NativeHuge', GameMode.Creative);

  try {
    hugePlayer.setItem(new ItemStack('minecraft:painting'), 0, true);
    hugePlayer.useItemInSlotOnBlock(0, wall, Direction.South);
    await test.idle(5);
    const native = dimension.getEntities({ type: 'minecraft:painting', location: wall, maxDistance: 6 });

    test.assert(native.length === 1, 'Native large painting placed');
    const location = native[0].location;
    const bounds = native[0].getAABB();

    test.assert(bounds.extent.x > 1.9 && bounds.extent.y > 1.9, 'Native painting is 4x4');
    native[0].remove();
    const customPlayer = spawnSimulatedPlayer({ ...wall, x: wall.x + 3, dimension }, 'CustomHuge', GameMode.Creative);

    try {
      customPlayer.setItem(new ItemStack('bt_painting:pointer'), 0, true);
      customPlayer.useItemInSlotOnBlock(0, wall, Direction.South);
      await test.idle(5);
      const custom = dimension.getEntities({ type: 'bt_painting:pointer', location: wall, maxDistance: 6 });

      test.assert(custom.length === 1, 'Custom 4x4 painting placed');
      const point = custom[0].location;

      test.assert(Math.abs(point.x - location.x) < 0.001
        && Math.abs(point.y + 2 - location.y) < 0.001
        && Math.abs(point.z - location.z) < 0.001, '4x4 painting matches native center');
      const missed: string[] = [];

      for (let index = 0; index <= 64; index++) {
        for (const delta of [-0.00001, 0, 0.00001]) {
          const x = point.x - 2 + index / 16 + delta;

          if (x <= point.x - 2 || x >= point.x + 2) {
            continue;
          }

          const hits = dimension.getEntitiesFromRay({ x, y: point.y + 2, z: point.z + 2 }, { x: 0, y: 0, z: -1 }, { maxDistance: 4, families: ['painting_picker'] });

          if (!hits.some(hit => hit.entity.id === custom[0].id)) {
            missed.push(`${index}:${delta}`);
          }
        }
      }

      test.assert(missed.length === 0, `4x4 raycast gaps: ${missed.length} (${missed.slice(0, 15).join(', ')})`);

      const cornerAttacker = spawnSimulatedPlayer({
        x: point.x + 1.9, y: point.y + 2.2, z: point.z + 2, dimension,
      }, 'CornerAttack', GameMode.Creative);

      try {
        cornerAttacker.lookAtLocation({ x: point.x + 1.9, y: point.y + 3.9, z: point.z });
        await test.idle(2);
        cornerAttacker.attack();
        await test.idle(4);
        test.assert(!custom[0].isValid, 'A 4x4 painting can be hit near its upper corner');
      } finally { cornerAttacker.disconnect(); }
    } finally { customPlayer.disconnect(); }
  } finally { hugePlayer.disconnect(); }

  test.succeed();
}).structureName('painting_picker:base').maxTicks(200).tag('painting_picker');
