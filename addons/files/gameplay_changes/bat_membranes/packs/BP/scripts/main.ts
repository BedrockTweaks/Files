import { core } from '@bedrock-core/server-runtime';
import { registerLoot } from '@bedrock-core/server-runtime/loot';
import { CommandPermissionLevel, CustomCommandStatus, system, world } from '@minecraft/server';
import manifest from '../manifest.json';

declare module '@bedrock-core/server-runtime/loot' {
  interface LootFunctionRegistry {
    'bt_gc_bat_membranes:phantom_count': Record<never, never>;
  }
}

const phantomCount = 'bt_gc_bat_membranes:phantom_count';

core.register({
  manifest,
  loot: registerLoot({
    functions: {
      [phantomCount]: (_, item, { tool }) => {
        const looting = tool?.getComponent('minecraft:enchantable')?.getEnchantment('minecraft:looting')?.level ?? 0;
        const count = Math.floor(Math.random() * 2) + Math.round(Math.random() * looting);

        if (count === 0) {
          return undefined;
        }

        item.amount = count;

        return item;
      },
    },
  }),
});

world.afterEvents.worldLoad.subscribe(() => {
  world.gameRules.doInsomnia = false;
});

system.beforeEvents.startup.subscribe(({ customCommandRegistry }) => {
  customCommandRegistry.registerCommand({
    name: `${manifest.namespace}:uninstall`,
    description: 'Restore natural phantom spawning before removing Bat Membranes.',
    permissionLevel: CommandPermissionLevel.GameDirectors,
    cheatsRequired: false,
  }, () => {
    system.run(() => {
      world.gameRules.doInsomnia = true;
    });

    return { status: CustomCommandStatus.Success, message: 'Natural phantom spawning restored. You can now remove Bat Membranes.' };
  });
});
