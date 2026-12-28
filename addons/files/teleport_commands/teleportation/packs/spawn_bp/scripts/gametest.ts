import './main';
import { world } from '@minecraft/server';
import { registerAsync } from '@minecraft/server-gametest';
import { playerAt, point, near } from '../../../shared/test-player';

registerAsync('teleportation', 'spawn_command', async (test) => {
  const player = playerAt(test, 'SpawnCommand', 2);
  const location = world.getDefaultSpawnLocation();

  try {
    player.runCommand('bt_tc_spawn:spawn');
    await test.idle(10);
    test.assert(Math.abs(player.location.x - location.x) < 1 && Math.abs(player.location.z - location.z) < 1, 'Spawn command teleports to the world spawn');
    player.runCommand('bt_tc_back:back');
    await test.idle(10);
    test.assert(near(player.location, point(test, 2)), 'Back records the Spawn departure across packs');
  } finally {
    player.disconnect();
  }

  test.succeed();
}).structureName('teleportation:base').maxTicks(200).tag('teleportation');

registerAsync('teleportation', 'spawn_standalone', async (test) => {
  const player = playerAt(test, 'SpawnStandalone', 2);
  const location = world.getDefaultSpawnLocation();

  try {
    player.runCommand('bt_tc_spawn:spawn');
    await test.idle(10);
    test.assert(Math.abs(player.location.x - location.x) < 1 && Math.abs(player.location.z - location.z) < 1, 'Spawn can teleport independently');
  } finally {
    player.disconnect();
  }

  test.succeed();
}).structureName('teleportation:base').maxTicks(200).tag('teleportation');
