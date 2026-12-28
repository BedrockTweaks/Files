import {
  CommandPermissionLevel, CustomCommandStatus, system,
  type CustomCommandParameter, type Player,
} from '@minecraft/server';
import { isPlayer } from './location';

export function playerCommand(
  namespace: string,
  name: string,
  description: string,
  parameters: CustomCommandParameter[],
  handle: (player: Player, ...args: unknown[]) => void | Promise<void>,
): void {
  system.beforeEvents.startup.subscribe(({ customCommandRegistry: registry }) => {
    registry.registerCommand({
      name: `${namespace}:${name}`,
      description,
      permissionLevel: CommandPermissionLevel.Any,
      cheatsRequired: false,
      optionalParameters: parameters,
    }, (origin, ...args: unknown[]) => {
      const entity = origin.sourceEntity;

      if (!isPlayer(entity)) {
        return { status: CustomCommandStatus.Failure, message: 'This command requires a player.' };
      }

      const player = entity;

      system.run(async () => {
        if (!player.isValid) {
          return;
        }

        try {
          await handle(player, ...args);
        } catch (error) {
          console.warn(`[${namespace}:${name}] ${String(error)}`);

          if (player.isValid) {
            player.sendMessage('The command could not be completed.');
          }
        }
      });

      return { status: CustomCommandStatus.Success };
    });
  });
}
