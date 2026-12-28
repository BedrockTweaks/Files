import type { Player } from '@minecraft/server';
import { snapshot, type Destination } from '../../../shared/location';

import { config, homeDocuments, teleporter } from './registration';
import { amount, homeName } from '../../../shared/text';

export interface Home {
  name: string;
  destination: Destination;
}

function cleanName(value: string): string | undefined {
  const name = value.trim();

  const invalid = [...name].some((character) => {
    const code = character.charCodeAt(0);

    return code < 32 || code === 127 || code === 167;
  });

  return name.length > 0 && name.length <= 32 && !invalid ? name : undefined;
}

export function homes(player: Player): Home[] {
  return homeDocuments.for(player).get()?.homes ?? [];
}

function save(player: Player, values: Home[]): void {
  homeDocuments.for(player).set({ homes: values });
}

function sameName(a: string, b: string): boolean {
  return a.toLowerCase() === b.toLowerCase();
}

export function findHome(player: Player, name: string): Home | undefined {
  return homes(player).find(home => sameName(home.name, name.trim()));
}

export function setHome(player: Player, value: string, limit: number): boolean {
  const name = cleanName(value);

  if (!name) {
    player.sendMessage(`Enter a home name between ${amount(1)} and ${amount(32)} characters.`);

    return false;
  }

  const values = homes(player);

  if (values.some(home => sameName(home.name, name))) {
    player.sendMessage('A home with this name already exists.');

    return false;
  }

  if (values.length >= limit) {
    player.sendMessage(`You have reached the home limit (${amount(limit)}).`);

    return false;
  }

  save(player, [...values, { name, destination: snapshot(player) }]);
  player.sendMessage(`Home "${homeName(name)}" saved.`);

  return true;
}

export function renameHome(player: Player, oldName: string, value: string, move = false): boolean {
  const name = cleanName(value);
  const values = homes(player);
  const home = values.find(item => sameName(item.name, oldName));

  if (!name || !home || values.some(item => item !== home && sameName(item.name, name))) {
    player.sendMessage('Choose a valid, unused home name.');

    return false;
  }

  const destination = move ? snapshot(player) : home.destination;

  save(player, values.map(item => item === home ? { name, destination } : item));
  player.sendMessage(move ? `Home "${homeName(name)}" moved here.` : `Home renamed to "${homeName(name)}".`);

  return true;
}

export function deleteHome(player: Player, name: string): boolean {
  const values = homes(player);
  const remaining = values.filter(item => !sameName(item.name, name));

  if (remaining.length === values.length) {
    player.sendMessage('Home not found.');

    return false;
  }

  save(player, remaining);
  player.sendMessage(`Home "${homeName(name)}" deleted.`);

  return true;
}

export function createHome(player: Player, name: string): boolean {
  return setHome(player, name, config.world.limit.get());
}

export async function goHome(player: Player, name: string): Promise<boolean> {
  const home = findHome(player, name);

  if (!home) {
    player.sendMessage('Home not found.');

    return false;
  }

  return teleporter.go(player, home.destination, {
    delay: config.world.delay.get(),
    cooldown: config.world.cooldown.get(),
    cancelOnMove: config.world.cancelOnMove.get(),
    crossDimension: config.world.crossDimension.get(),
  });
}
