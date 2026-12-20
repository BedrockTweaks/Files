import { join } from 'node:path';
import { defineConfig, type PackConfig } from '@bedrock-core/builder';
import { generator } from '@bedrock-core/builder-generator';
import { guides } from '@bedrock-core/guides/builder';
import { i18n } from '@bedrock-core/i18n/builder';
import { server } from '@bedrock-core/server/plugin';
import { ui } from '@bedrock-core/ui-compiler';

const plugins = [
  generator({ tsconfig: 'tsconfig.json' }), server(), i18n(), guides(), ui(),
];
const development = process.env.APPDATA
  && join(process.env.APPDATA, 'Minecraft Bedrock/Users/Shared/games/com.mojang');

function packs(profile: 'default' | 'build' | 'build-test'): Record<string, PackConfig> {
  const test = profile === 'build-test';
  const scripts = { tsconfig: test ? 'tsconfig.test.json' : 'tsconfig.json' };
  const result: Record<string, PackConfig> = {};

  function pack(
    id: string, kind: 'behavior' | 'resource',
    { variant = false, testManifest = false } = {},
  ): void {
    const folder = test ? join('.cache', variant ? 'test-variants' : 'test') : 'build';
    const devName = id === 'mini_blocks_bp' ? 'dc_mini_blocks' : id;
    const output = development && profile === 'default'
      ? join(development, `development_${kind}_packs`, devName)
      : join(folder, id);

    result[id] = {
      input: `packs/${id}`, output, scripts,
      manifest: test && testManifest ? 'manifest.test.json' : undefined,
    };
  }

  pack('mini_blocks_bp', 'behavior', { testManifest: true });
  pack('mini_blocks_rp', 'resource');
  pack('hermit_heads_bp', 'behavior');
  pack('hermit_heads_rp', 'resource');
  pack('more_mob_heads_bp', 'behavior', { testManifest: true });
  pack('more_mob_heads_rp', 'resource');

  pack('mini_blocks_recipes_bp', 'behavior');
  pack('wandering_trades_bp', 'behavior', { variant: true });
  pack('hermit_trades_bp', 'behavior', { variant: true });
  pack('combined_trades_bp', 'behavior');

  return result;
}

defineConfig({
  profiles: {
    default: { plugins, packs: packs('default'), pretty: { indent: 'tab' } },
    build: { plugins, packs: packs('build') },
    'build-test': { plugins, packs: packs('build-test'), pretty: { indent: 'tab' } },
  },
});
