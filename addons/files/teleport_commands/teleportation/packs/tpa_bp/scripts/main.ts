import { core } from '@bedrock-core/server';
import { CustomCommandParamType } from '@minecraft/server';
import { playerCommand } from '../../../shared/commands';
import { isPlayer } from '../../../shared/location';
import { start } from './registration';
import { acceptRequest, denyRequest, initRequests, requests, sendRequest } from './service';
import { openTpa } from '../../tpa_rp/ui/navigation';

start();
initRequests();

const descriptions = {
  tpa: 'Ask to visit another player',
  tpahere: 'Invite a player to your location',
  tpaccept: 'Accept a teleport request',
  tpdeny: 'Decline a teleport request',
};

for (const [command, description] of Object.entries(descriptions)) {
  playerCommand(core.id, command, description, [
    { name: 'player', type: CustomCommandParamType.PlayerSelector },
  ], async (player, selection) => {
    const targets: unknown[] = Array.isArray(selection) ? selection : [];
    const selected = targets.length === 1 && isPlayer(targets[0]) ? targets[0] : undefined;

    if (selection !== undefined && !selected) {
      player.sendMessage('Select exactly one player.');

      return;
    }

    if (command === 'tpa' || command === 'tpahere') {
      if (selected) {
        sendRequest(player, selected, command === 'tpahere');
      } else {
        openTpa(player);
      }
    } else if (!selected && requests.incoming(player).length > 1) {
      openTpa(player);
    } else if (command === 'tpaccept') {
      await acceptRequest(player, selected?.id);
    } else {
      denyRequest(player, selected?.id);
    }
  });
}

playerCommand(core.id, 'tpcancel', 'Cancel your outgoing request', [], (player) => {
  requests.cancel(player);
});
