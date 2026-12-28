import './main';
import { world } from '@minecraft/server';
import { registerAsync } from '@minecraft/server-gametest';
import { playerAt, point, near } from '../../../shared/test-player';
import { recordDeparture, previousLocation, config, storage } from './main';
import { Teleporter } from '../../../shared/teleport';
import { snapshot } from '../../../shared/location';

registerAsync('teleportation', 'back_swaps_locations', async (test) => {
  const player = playerAt(test, 'BackCommand', 2);
  const first = point(test, 2);
  const second = point(test, 6);

  try {
    test.assert(previousLocation(player) === undefined, 'Initially no Back destination exists');
    recordDeparture(player, snapshot(player));
    player.teleport(second);
    player.runCommand('bt_tc_back:back');
    await test.idle(10);
    test.assert(near(player.location, first), 'Back returns to recorded location');
    player.runCommand('bt_tc_back:back');
    await test.idle(10);
    test.assert(near(player.location, second), 'Back records the departure and swaps locations');
  } finally {
    player.disconnect();
  }

  test.succeed();
}).structureName('teleportation:base').maxTicks(200).tag('teleportation');

registerAsync('teleportation', 'delay_cooldown_and_obstruction', async (test) => {
  const player = playerAt(test, 'TeleportTiming', 2);
  const teleporter = new Teleporter(storage.cooldowns);
  const first = snapshot(player);
  const target = { ...first, location: point(test, 6) };
  const alternate = point(test, 4);

  try {
    const pending = teleporter.go(player, target, { delay: 10, cooldown: 30 });

    await test.idle(2);
    player.teleport(alternate);
    test.assert(!await pending && near(player.location, alternate), 'Movement cancels a delayed teleport');
    test.assert(teleporter.remaining(player) === 0, 'Cancellation does not start the cooldown');

    const moving = teleporter.go(player, first, { delay: 5, cooldown: 0, cancelOnMove: false });

    player.teleport(target.location);
    test.assert(await moving && near(player.location, first.location), 'Movement can be allowed during warmup');
    const dimension = test.getDimension();

    dimension.getBlock(target.location)?.setType('minecraft:stone');
    dimension.getBlock({ ...target.location, y: target.location.y + 1 })?.setType('minecraft:stone');
    const blocked = await teleporter.go(player, target, { delay: 0, cooldown: 30 });

    test.assert(!blocked, 'Obstruction prevents teleportation: ' + JSON.stringify({ target: target.location, actual: player.location, feet: dimension.getBlock(target.location)?.typeId, head: dimension.getBlock({ ...target.location, y: target.location.y + 1 })?.typeId }));
    test.assert(teleporter.remaining(player) === 0, 'Failed teleport does not start the cooldown');
    point(test, 6);
    const floor = dimension.getBlock({ ...target.location, y: target.location.y - 1 });

    floor?.setType('minecraft:magma');
    test.assert(!await teleporter.go(player, target, { delay: 0, cooldown: 30 }), 'Hazardous footing is rejected');
    floor?.setType('minecraft:air');
    dimension.getBlock({ ...target.location, y: target.location.y - 2 })?.setType('minecraft:air');
    test.assert(!await teleporter.go(player, target, { delay: 0, cooldown: 30 }), 'Unsupported destination is rejected');
    point(test, 6);
    test.assert(await teleporter.go(player, target, { delay: 0, cooldown: 30 }), 'Clear destination allows teleportation');
    test.assert(teleporter.remaining(player) > 0, 'Successful teleport starts cooldown');
    test.assert(!await teleporter.go(player, first, { delay: 0, cooldown: 30 }), 'Cooldown prevents immediate repeat');
  } finally {
    player.disconnect();
  }

  test.succeed();
}).structureName('teleportation:base').maxTicks(200).tag('teleportation');

registerAsync('teleportation', 'unloaded_cross_dimension', async (test) => {
  const player = playerAt(test, 'TeleportDistant', 2);
  const dimension = world.getDimension('nether');
  const target = { dimension: dimension.id, location: { x: 32000.5, y: 100, z: 32000.5 }, rotation: { x: 0, y: 0 } };
  const teleporter = new Teleporter(storage.cooldowns);
  const initialAreas = world.tickingAreaManager.getAllTickingAreas().length;

  try {
    test.assert(!dimension.isChunkLoaded(target.location), 'Destination starts unloaded');
    test.assert(!await teleporter.go(player, target, { delay: 0, cooldown: 0, crossDimension: false }), 'Cross-dimensional travel can be disabled');
    const moved = await teleporter.go(player, target, { delay: 0, cooldown: 0 }, {
      resolve: (loaded, destination) => {
        test.assert(loaded.isChunkLoaded(destination.location), 'Temporary ticking area loaded the destination');
        loaded.getBlock({ ...destination.location, y: destination.location.y - 1 })?.setType('minecraft:stone');
        loaded.getBlock(destination.location)?.setType('minecraft:air');
        loaded.getBlock({ ...destination.location, y: destination.location.y + 1 })?.setType('minecraft:air');

        return destination;
      },
    });

    test.assert(moved && player.dimension.id === target.dimension && near(player.location, target.location), 'Unloaded cross-dimensional teleport succeeds');
    test.assert(world.tickingAreaManager.getAllTickingAreas().length === initialAreas, 'Temporary ticking area is released');
  } finally {
    player.disconnect();
  }

  test.succeed();
}).structureName('teleportation:base').maxTicks(600).tag('teleportation');

registerAsync('teleportation', 'death_location', async (test) => {
  const player = playerAt(test, 'BackDeath', 2);
  const location = snapshot(player);
  const original = config.world.death.get();

  try {
    config.world.death.set(true);
    player.kill();
    await test.idle(3);
    player.respawn();
    await test.idle(5);
    const previous = previousLocation(player);

    test.assert(previous !== undefined && near(previous.location, location.location), 'Death location is recorded when enabled');
  } finally {
    config.world.death.set(original);
    player.disconnect();
  }

  test.succeed();
}).structureName('teleportation:base').maxTicks(200).tag('teleportation');
