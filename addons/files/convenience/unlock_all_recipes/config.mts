import { join } from 'node:path';
import { defineConfig } from '@bedrock-core/builder';

const development = process.env.APPDATA
  && join(process.env.APPDATA, 'Minecraft Bedrock/Users/Shared/games/com.mojang');

defineConfig({
  profiles: {
    default: {
      packs: {
        unlock_all_recipes_bp: {
          input: 'packs/unlock_all_recipes_bp',
          output: development
            ? join(development, 'development_behavior_packs/unlock_all_recipes_bp')
            : 'build/unlock_all_recipes_bp',
          scripts: { tsconfig: 'tsconfig.json' },
        },
      },
      pretty: { indent: 'tab' },
    },
    build: {
      packs: {
        unlock_all_recipes_bp: {
          input: 'packs/unlock_all_recipes_bp',
          output: 'build/unlock_all_recipes_bp',
          scripts: { tsconfig: 'tsconfig.json' },
        },
      },
    },
  },
});
