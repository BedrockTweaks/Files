import { system, world, type Player } from '@minecraft/server';
import { snapshot } from '../../../shared/location';
import { config, teleporter } from './registration';
import { playerById, Requests } from './requests';
import { playerName, time } from '../../../shared/text';

export const requests = new Requests();

export function initRequests(): void {
  system.runInterval(() => requests.expire(), 20);
  world.afterEvents.playerLeave.subscribe(({ playerId }) => requests.removePlayer(playerId));
}

export function sendRequest(sender: Player, target: Player, invite = false): boolean {
  if (!target.isValid || !config.player.for(target).allowRequests.get()) {
    sender.sendMessage('That player is unavailable for teleport requests.');

    return false;
  }

  if (!config.world.crossDimension.get() && sender.dimension.id !== target.dimension.id) {
    sender.sendMessage('Travel between dimensions is disabled.');

    return false;
  }

  const remaining = teleporter.remaining(invite ? target : sender);

  if (remaining > 0) {
    sender.onScreenDisplay.setActionBar(`Teleport cooldown: ${time(`${remaining}s`)} remaining.`);

    return false;
  }

  return requests.send(sender, target, invite, config.world.timeout.get());
}

export async function acceptRequest(target: Player, senderId?: string, requestId?: number): Promise<boolean> {
  const request = requests.take(target, senderId, requestId);

  if (!request) {
    return false;
  }

  const sender = playerById(request.sender);

  if (!sender || !target.isValid) {
    target.sendMessage('The requesting player is unavailable.');

    return false;
  }

  const traveler = request.invite ? target : sender;
  const host = request.invite ? sender : target;
  const name = traveler.name;
  const success = await teleporter.go(traveler, snapshot(host), {
    delay: config.world.delay.get(),
    cooldown: config.world.cooldown.get(),
    cancelOnMove: config.world.cancelOnMove.get(),
    crossDimension: config.world.crossDimension.get(),
  });

  if (host.isValid) {
    host.sendMessage(success ? `${playerName(name)} teleported to you.` : 'The requested teleport failed.');
  }

  return success;
}

export function denyRequest(target: Player, senderId?: string, requestId?: number): void {
  const request = requests.take(target, senderId, requestId);

  if (!request) {
    return;
  }

  const sender = playerById(request.sender);

  sender?.sendMessage(`${playerName(target.name)} denied your teleport request.`);
  target.sendMessage('Teleport request denied.');
}
