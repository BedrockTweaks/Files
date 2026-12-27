import { registerConfig } from '@bedrock-core/config';
import { render } from '@bedrock-core/ui';
import { core } from '@bedrock-core/server';
import { registerGuides } from '@bedrock-core/guides';
import { ButtonPushAfterEvent, Entity, Player, world } from '@minecraft/server';
import { MinecraftEntityTypes } from '@minecraft/vanilla-data';
import manifest from '../manifest.json';
import { configDef } from './settings';
import { i18n } from '../../RP/texts';
import homeScreen from '../../RP/ui/home.screen';

const isPlayer = (entity: Entity): entity is Player => entity.typeId === MinecraftEntityTypes.Player;

const { config } = core.register({
  manifest,
  config: registerConfig(configDef),
  guides: registerGuides(),
});

// Server-resolved text: t() returns the filled string in this player's
// language (locale chain: per-player override → client locale → default).
world.afterEvents.playerSpawn.subscribe(({ player, initialSpawn }) => {
  if (!initialSpawn || !config.world.general.greetingEnabled.get()) {
    return;
  }

  const { t } = i18n.forPlayer(player);

  player.sendMessage(t($ => $.example.greeting, { name: player.name }));
});

world.afterEvents.buttonPush.subscribe(({ source }: ButtonPushAfterEvent): void => {
  if (!isPlayer(source)) {
    return;
  }

  // Present the home screen for this player
  render(homeScreen, source);
});
