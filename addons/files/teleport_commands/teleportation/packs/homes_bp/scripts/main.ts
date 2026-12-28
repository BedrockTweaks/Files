import { core } from '@bedrock-core/server';
import { CustomCommandParamType } from '@minecraft/server';
import { createHome, findHome, goHome, homes } from './homes';
import { config, start } from './registration';
import { openConfirm, openHomeName, openHomes } from '../../homes_rp/ui/navigation';
import { playerCommand } from '../../../shared/commands';
import { command } from '../../../shared/text';

start();

const nameParameter = [{ name: 'name', type: CustomCommandParamType.String }];

playerCommand(core.id, 'homes', 'View and manage your homes', [], (player) => {
  openHomes(player, 0, false, true);
});

playerCommand(core.id, 'home', 'Teleport to a saved home', nameParameter, async (player, name) => {
  const values = homes(player);
  const destination = typeof name === 'string' ? name : values.length === 1 ? values[0].name : undefined;

  if (destination) {
    await goHome(player, destination);
  } else {
    openHomes(player, 0, false, true);
  }
});

playerCommand(core.id, 'sethome', 'Save your current location', nameParameter, (player, name) => {
  const count = homes(player).length;

  if (count >= config.world.limit.get()) {
    player.sendMessage(`Home limit reached. Use ${command(`${core.id}:homes`)} to move or delete a home.`);
  } else if (typeof name === 'string' || count === 0) {
    createHome(player, typeof name === 'string' ? name : 'Home');
  } else {
    openHomeName(player, '', false, true);
  }
});

playerCommand(core.id, 'delhome', 'Choose a home to delete', nameParameter, (player, name) => {
  const values = homes(player);
  const home = typeof name === 'string' ? findHome(player, name) : values.length === 1 ? values[0] : undefined;

  if (home) {
    openConfirm(player, { action: 'delete', homeName: home.name }, true);
  } else if (typeof name === 'string') {
    player.sendMessage('Home not found.');
  } else {
    openHomes(player, 0, false, true);
  }
});
