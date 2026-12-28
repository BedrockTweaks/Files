import { compiledKeyOf } from '@bedrock-core/ui';
import { navigate } from '@bedrock-core/ui/navigation';
import type { Player } from '@minecraft/server';

export function openScreen(screen: unknown, player: Player, options: Parameters<typeof navigate>[2] = {}): boolean {
  const key = compiledKeyOf(screen);

  if (key === undefined) {
    throw new Error('The teleportation screen is not compiled.');
  }

  return navigate(key, player, options);
}
