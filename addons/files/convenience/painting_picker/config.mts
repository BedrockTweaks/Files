import { join } from 'node:path';
import { defineConfig } from '@bedrock-core/builder';
import { generator } from '@bedrock-core/builder-generator';
import { guides } from '@bedrock-core/guides/builder';
import { i18n } from '@bedrock-core/i18n/builder';
import { server } from '@bedrock-core/server/plugin';
import { ui } from '@bedrock-core/ui-compiler';

const plugins = [generator({ tsconfig: 'tsconfig.json' }), server(), i18n(), guides(), ui()];
const development = process.env.APPDATA
  && join(process.env.APPDATA, 'Minecraft Bedrock/Users/Shared/games/com.mojang');

defineConfig({
  profiles: {
    default: {
      plugins,
      pretty: { indent: 'tab' },
      packs: {
        behaviorPack: {
          input: 'packs/BP',
          output: development ? join(development, 'development_behavior_packs', 'convenience_painting_picker') : 'build/convenience_painting_picker_bp',
          scripts: { sourcemap: true },
        },
        resourcePack: {
          input: 'packs/RP',
          output: development ? join(development, 'development_resource_packs', 'convenience_painting_picker') : 'build/convenience_painting_picker_rp',
        },
      },
    },
    probe: {
      plugins,
      pretty: { indent: 'tab' },
      packs: {
        behaviorPack: {
          input: 'packs/BP', manifest: 'manifest.probe.json',
          output: development ? join(development, 'development_behavior_packs', 'convenience_painting_picker') : '.cache/probe/BP',
          scripts: { sourcemap: true },
        },
        resourcePack: {
          input: 'packs/RP',
          output: development ? join(development, 'development_resource_packs', 'convenience_painting_picker') : '.cache/probe/RP',
        },
      },
    },
    'probe-test': {
      plugins,
      packs: {
        behaviorPack: {
          input: 'packs/BP', output: '.cache/probe-test/BP', manifest: 'manifest.probe-test.json',
          scripts: { tsconfig: 'tsconfig.test.json' },
        },
        resourcePack: { input: 'packs/RP', output: '.cache/probe-test/RP' },
      },
    },
    build: {
      plugins,
      packs: {
        behaviorPack: { input: 'packs/BP', output: 'build/convenience_painting_picker_bp' },
        resourcePack: { input: 'packs/RP', output: 'build/convenience_painting_picker_rp' },
      },
    },
    'build-test': {
      plugins,
      packs: {
        behaviorPack: {
          input: 'packs/BP', output: '.cache/test/BP', manifest: 'manifest.test.json',
          scripts: { tsconfig: 'tsconfig.test.json' },
        },
        resourcePack: { input: 'packs/RP', output: '.cache/test/RP' },
      },
    },
    test: {
      plugins,
      pretty: { indent: 'tab' },
      packs: {
        behaviorPack: {
          input: 'packs/BP',
          output: development ? join(development, 'development_behavior_packs', 'convenience_painting_picker') : '.cache/test/BP',
          manifest: 'manifest.test.json',
          scripts: { tsconfig: 'tsconfig.test.json', sourcemap: true },
        },
        resourcePack: {
          input: 'packs/RP',
          output: development ? join(development, 'development_resource_packs', 'convenience_painting_picker') : '.cache/test/RP',
        },
      },
    },
  },
});
