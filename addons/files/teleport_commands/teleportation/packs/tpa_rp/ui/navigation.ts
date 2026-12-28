import type { Player } from '@minecraft/server';
import { openScreen } from '../../../shared/navigation';
import menuScreen from './tpa_menu.screen';

export function openTpa(player: Player, page = 0): boolean {
  return openScreen(menuScreen, player, { params: { playerId: player.id, page }, resetHistory: true });
}
