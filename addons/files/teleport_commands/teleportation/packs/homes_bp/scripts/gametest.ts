import { registerAsync } from '@minecraft/server-gametest';
import { near, playerAt, point } from '../../../shared/test-player';
import { deleteHome, findHome, homes, renameHome, setHome } from './homes';
import './main';
import { homeDocuments } from './registration';

registerAsync('teleportation', 'homes_storage', async (test) => {
  const player = playerAt(test, 'HomesStorage', 2);

  try {
    test.assert(setHome(player, 'First', 1), 'First home saves');
    test.assert(!setHome(player, 'Second', 1), 'Limit is enforced');
    test.assert(!setHome(player, 'first', 2), 'Duplicate name is rejected');
    test.assert(renameHome(player, 'First', 'Cabin'), 'Home can be renamed');
    player.teleport(point(test, 6));
    test.assert(!renameHome(player, 'Cabin', '', true), 'Invalid edits cannot move the home');
    test.assert(near(findHome(player, 'Cabin')!.destination.location, point(test, 2)), 'Invalid edit keeps the destination');
    test.assert(renameHome(player, 'Cabin', 'Cottage', true), 'Move and rename at the limit');
    homeDocuments.forget(player);
    test.assert(near(findHome(player, 'Cottage')!.destination.location, point(test, 6)), 'Moved home persists');
    test.assert(findHome(player, 'cottage')?.name === 'Cottage', 'Renamed home persists');
    test.assert(deleteHome(player, 'Cottage') && homes(player).length === 0, 'Home is deleted');
  } finally {
    player.disconnect();
  }

  test.succeed();
}).structureName('teleportation:base').maxTicks(100).tag('teleportation');

registerAsync('teleportation', 'home_command_and_back_integration', async (test) => {
  const player = playerAt(test, 'HomeCommands', 2);
  const start = point(test, 2);
  const second = point(test, 6);

  try {
    player.runCommand('bt_tc_homes:sethome Cabin');
    await test.idle(3);
    test.assert(findHome(player, 'Cabin') !== undefined, 'Command saves a home');
    player.teleport(second);
    player.runCommand('bt_tc_homes:home Cabin');
    await test.idle(10);
    test.assert(near(player.location, start), 'Home command teleports to saved position');
    player.runCommand('bt_tc_back:back');
    await test.idle(10);
    test.assert(near(player.location, second), 'Back records the departure from Homes across packs');
  } finally {
    player.disconnect();
  }

  test.succeed();
}).structureName('teleportation:base').maxTicks(200).tag('teleportation');

registerAsync('teleportation', 'homes_standalone', async (test) => {
  const player = playerAt(test, 'HomesStandalone', 2);
  const start = point(test, 2);

  try {
    player.runCommand('sethome');
    await test.idle(3);
    test.assert(findHome(player, 'Home') !== undefined, 'Home command stores destination');
    player.teleport(point(test, 6));
    player.runCommand('home');
    await test.idle(10);
    test.assert(near(player.location, start), 'Homes can teleport independently');
  } finally {
    player.disconnect();
  }

  test.succeed();
}).structureName('teleportation:base').maxTicks(200).tag('teleportation');
