import { system, world, type Player } from '@minecraft/server';
import { core } from '@bedrock-core/server';
import { command, playerName, time } from '../../../shared/text';

const SEND_INTERVAL = 5 * 20;

export interface Request {
  id: number;
  invite: boolean;
  sender: string;
  target: string;
  expires: number;
}

export class Requests {
  private readonly pending = new Map<string, Request>();
  private readonly nextSend = new Map<string, number>();
  private _sequence = 0;

  outgoing(sender: Player): Request | undefined {
    const request = this.pending.get(sender.id);

    return request && request.expires > system.currentTick ? request : undefined;
  }

  send(sender: Player, target: Player, invite: boolean, timeout: number): boolean {
    if (sender.id === target.id || !target.isValid) {
      sender.sendMessage('Choose another online player.');

      return false;
    }

    const now = system.currentTick;
    const wait = (this.nextSend.get(sender.id) ?? 0) - now;

    if (wait > 0) {
      sender.onScreenDisplay.setActionBar(`Wait ${time(`${Math.ceil(wait / 20)}s`)} before sending another request.`);

      return false;
    }

    this.cancel(sender, false);
    this.nextSend.set(sender.id, now + SEND_INTERVAL);
    this.pending.set(sender.id, { id: ++this._sequence, invite, sender: sender.id, target: target.id, expires: now + timeout * 20 });
    sender.sendMessage(invite ? `Invited ${playerName(target.name)} to visit you.` : `Asked to visit ${playerName(target.name)}.`);
    const message = invite ? `${playerName(sender.name)} invited you to visit them.` : `${playerName(sender.name)} wants to visit you.`;

    target.sendMessage(`${message} ${command(`${core.id}:tpaccept`)} or ${command(`${core.id}:tpdeny`)} (${time(`${timeout}s`)})`);

    return true;
  }

  incoming(target: Player): Request[] {
    return [...this.pending.values()].filter(request => request.target === target.id && request.expires > system.currentTick);
  }

  take(target: Player, senderId?: string, requestId?: number): Request | undefined {
    const incoming = this.incoming(target);

    if (!senderId && incoming.length > 1) {
      target.sendMessage(`Choose a request with ${command(`${core.id}:tpa`)}.`);

      return;
    }

    const request = senderId ? incoming.find(item => item.sender === senderId) : incoming[0];

    if (!request || (requestId !== undefined && request.id !== requestId)) {
      target.sendMessage('No active teleport request found.');

      return;
    }

    this.pending.delete(request.sender);

    return request;
  }

  cancel(sender: Player, notify = true): boolean {
    const request = this.outgoing(sender);

    if (!request) {
      if (notify) {
        sender.sendMessage('You have no outgoing teleport request.');
      }

      return false;
    }

    this.pending.delete(sender.id);
    playerById(request.target)?.sendMessage(`${playerName(sender.name)} cancelled their teleport request.`);

    if (notify) {
      sender.sendMessage('Teleport request cancelled.');
    }

    return true;
  }

  expire(): void {
    for (const request of this.pending.values()) {
      if (request.expires <= system.currentTick) {
        this.pending.delete(request.sender);
        playerById(request.sender)?.sendMessage('Your teleport request expired.');
      }
    }
  }

  removePlayer(id: string): void {
    this.nextSend.delete(id);

    for (const request of this.pending.values()) {
      if (request.sender === id || request.target === id) {
        this.pending.delete(request.sender);

        if (request.sender !== id) {
          playerById(request.sender)?.sendMessage('The requested player left the world.');
        }
      }
    }
  }
}

export function playerById(id: string): Player | undefined {
  return world.getAllPlayers().find(player => player.id === id);
}
