import { join } from 'node:path';
import { defineConfig, type PackConfig } from '@bedrock-core/builder';
import { generator } from '@bedrock-core/builder-generator';
import { guides } from '@bedrock-core/guides/builder';
import { i18n } from '@bedrock-core/i18n/builder';
import { server } from '@bedrock-core/server/plugin';
import { ui } from '@bedrock-core/ui-compiler';

const plugins = [
  generator({ tsconfig: 'tsconfig.build.json' }), server(), i18n(), guides(), ui(),
];
const development = process.env.APPDATA
  && join(process.env.APPDATA, 'Minecraft Bedrock/Users/Shared/games/com.mojang');

function packs(profile: 'default' | 'build' | 'build-test'): Record<string, PackConfig> {
  const test = profile === 'build-test';
  const result: Record<string, PackConfig> = {};

  function pack(id: string, kind: 'behavior' | 'resource', scripted = false, testManifest = false): void {
    const output = development && profile === 'default'
      ? join(development, `development_${kind}_packs`, id)
      : join(test ? '.cache/test' : 'build', id);

    result[id] = {
      input: `packs/${id}`,
      output,
      manifest: test && testManifest ? 'manifest.test.json' : undefined,
      scripts: scripted ? { tsconfig: 'tsconfig.json' } : undefined,
    };
  }

  pack('wrench_bp', 'behavior', true);
  pack('wrench_rp', 'resource');
  pack('redstone_wrench_bp', 'behavior', true, true);
  pack('terracotta_wrench_bp', 'behavior', true, true);

  return result;
}

defineConfig({
  profiles: {
    default: { plugins, packs: packs('default'), pretty: { indent: 'tab' } },
    build: { plugins, packs: packs('build') },
    'build-test': { plugins, packs: packs('build-test'), pretty: { indent: 'tab' } },
  },
});
