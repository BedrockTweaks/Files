/// <reference types="node" />

import { join } from 'node:path';
import { defineConfig } from '@bedrock-core/builder';
import { server } from '@bedrock-core/server-plugin';

const development = process.env.APPDATA && join(process.env.APPDATA, 'Minecraft Bedrock/Users/Shared/games/com.mojang');

defineConfig({
  profiles: {
    default: {
      plugins: [server()],
      pretty: { indent: 'tab' },
      packs: {
        behaviorPack: {
          input: 'packs/BP',
          output: development
            ? join(development, 'development_behavior_packs', 'gc_bat_membranes')
            : 'build/gc_bat_membranes_bp',
          scripts: { sourcemap: true },
        },
      },
    },
    build: {
      plugins: [server()],
      packs: {
        behaviorPack: {
          input: 'packs/BP',
          output: 'build/gc_bat_membranes_bp',
        },
      },
    },
    test: {
      plugins: [server()],
      pretty: { indent: 'tab' },
      packs: {
        behaviorPack: {
          input: 'packs/BP',
          output: development
            ? join(development, 'development_behavior_packs', 'gc_bat_membranes')
            : '.cache/test/BP',
          manifest: 'manifest.test.json',
          scripts: { tsconfig: 'tsconfig.test.json', sourcemap: true },
        },
      },
    },
    'build-test': {
      plugins: [server()],
      packs: {
        behaviorPack: {
          input: 'packs/BP',
          output: '.cache/test/BP',
          manifest: 'manifest.test.json',
          scripts: { tsconfig: 'tsconfig.test.json' },
        },
      },
    },
  },
});
