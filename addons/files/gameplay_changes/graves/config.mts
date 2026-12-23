/// <reference types="node" />

import { join } from 'node:path';
import { defineConfig, type PackConfig } from '@bedrock-core/builder';
import { generator } from '@bedrock-core/builder-generator';
import { config } from '@bedrock-core/config/builder';
import { guides } from '@bedrock-core/guides/builder';
import { i18n } from '@bedrock-core/i18n/builder';
import { server } from '@bedrock-core/server/plugin';
import { ui } from '@bedrock-core/ui-compiler';

const plugins = (apiOutDir: string) => [
  generator({ tsconfig: 'tsconfig.json' }), server({ apiOutDir }), i18n(), config(), guides(), ui(),
];
const development = process.env.APPDATA
  && join(process.env.APPDATA, 'Minecraft Bedrock/Users/Shared/games/com.mojang');

function packs(profile: 'default' | 'build' | 'test' | 'build-test'): Record<string, PackConfig> {
  const test = profile === 'test' || profile === 'build-test';
  const dev = profile === 'default' || profile === 'test';
  const directory = test ? '.cache/test' : 'build';
  const behavior = dev && development
    ? join(development, 'development_behavior_packs', 'gc_graves_bp')
    : join(directory, 'gc_graves_bp');
  const resource = dev && development
    ? join(development, 'development_resource_packs', 'gc_graves_rp')
    : join(directory, 'gc_graves_rp');

  return {
    behaviorPack: {
      input: 'packs/BP',
      output: behavior,
      manifest: test ? 'manifest.test.json' : undefined,
      scripts: {
        tsconfig: test ? 'tsconfig.test.json' : 'tsconfig.json',
        sourcemap: dev || test,
      },
    },
    resourcePack: {
      input: 'packs/RP',
      output: resource,
    },
  };
}

defineConfig({
  profiles: {
    default: {
      plugins: plugins('.cache/api'), packs: packs('default'), pretty: { indent: 'tab' },
    },
    build: { plugins: plugins('.cache/api'), packs: packs('build') },
    test: {
      plugins: plugins('.cache/test-api'), packs: packs('test'), pretty: { indent: 'tab' },
    },
    'build-test': {
      plugins: plugins('.cache/test-api'), packs: packs('build-test'), pretty: { indent: 'tab' },
    },
  },
});
