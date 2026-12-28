import {
  CommandPermissionLevel,
  CustomCommandStatus,
  GameMode,
  Player,
  system,
  TicksPerSecond,
  world,
} from '@minecraft/server';

export interface SpectatorEffect {
  /** The pack's namespace, as in its manifest. */
  namespace: string;
  effect: string;
  title: string;
}

/** The longest duration the game accepts. */
const DURATION = 1_000_000 * TicksPerSecond;

function toggle(player: Player, effect: string, title: string, toggled: string): void {
  if (player.getGameMode() !== GameMode.Spectator) {
    player.sendMessage('§cYou may only use that in spectator mode!');

    return;
  }

  const enable = player.getDynamicProperty(toggled) !== true;

  player.setDynamicProperty(toggled, enable);

  if (enable) {
    player.addEffect(effect, DURATION, { showParticles: false });
  } else {
    player.removeEffect(effect);
  }

  player.sendMessage(`§e${title} toggled ${enable ? 'on' : 'off'}.`);
}

/**
 * Adds `/<namespace>:<effect>`, which toggles the effect for a spectator. Leaving
 * spectator mode removes an effect toggled on this way.
 */
export function registerSpectatorEffect({ namespace, effect, title }: SpectatorEffect): void {
  /** Set while the player has the effect toggled on. */
  const toggled = `${namespace}:toggled`;

  system.beforeEvents.startup.subscribe(({ customCommandRegistry }) => {
    customCommandRegistry.registerCommand({
      name: `${namespace}:${effect}`,
      description: `Toggle ${title} for spectators.`,
      permissionLevel: CommandPermissionLevel.Any,
      cheatsRequired: false,
    }, ({ sourceEntity }) => {
      if (!(sourceEntity instanceof Player)) {
        return { status: CustomCommandStatus.Failure, message: 'Only a player can use this command.' };
      }

      // Command callbacks may not change the world.
      system.run(() => toggle(sourceEntity, effect, title, toggled));

      return { status: CustomCommandStatus.Success };
    });
  });

  world.afterEvents.playerGameModeChange.subscribe(({ player, toGameMode }) => {
    if (toGameMode === GameMode.Spectator || player.getDynamicProperty(toggled) !== true) {
      return;
    }

    player.setDynamicProperty(toggled, false);
    player.removeEffect(effect);
    player.sendMessage(`§c${title} toggled off due to gamemode change.`);
  });
}
