import type { Player } from '@minecraft/server';
import { back } from '@bedrock-core/ui/navigation';
import { openScreen } from '../../../shared/navigation';
import homesScreen from './homes.screen';
import renameScreen from './home_rename.screen';
import nameScreen from './home_name.screen';
import confirmScreen from './home_confirm.screen';

export function openHomes(player: Player, page = 0, replace = false, resetHistory = false): boolean {
  return openScreen(homesScreen, player, { params: { playerId: player.id, page }, replace, resetHistory });
}

export function openHomeName(player: Player, value = '', replace = false, resetHistory = false): boolean {
  return openScreen(nameScreen, player, { params: { value }, replace, resetHistory });
}

export function openRename(player: Player, homeName: string, value = homeName, replace = false): boolean {
  return openScreen(renameScreen, player, { params: { homeName, value }, replace });
}

export function openConfirm(player: Player, params: { homeName: string } & (
  { action: 'delete' } | { action: 'move'; newName: string }
), resetHistory = false): boolean {
  return openScreen(confirmScreen, player, { params, resetHistory });
}

export function backToHomes(player: Player): void {
  if (!back(player)) {
    openHomes(player, 0, true);
  }
}
