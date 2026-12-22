import { join } from 'node:path';
import { defineConfig, type PackConfig } from '@bedrock-core/builder';

const development = process.env.APPDATA
  && join(process.env.APPDATA, 'Minecraft Bedrock/Users/Shared/games/com.mojang');

function packs(profile: 'default' | 'build' | 'build-test'): Record<string, PackConfig> {
  const test = profile === 'build-test';
  const result: Record<string, PackConfig> = {};

  function pack(id: string, kind: 'behavior' | 'resource', scripted = false): void {
    const output = development && profile === 'default'
      ? join(development, `development_${kind}_packs`, id)
      : join(test ? '.cache/test' : 'build', id);

    result[id] = {
      input: `packs/${id}`,
      output,
      manifest: test && scripted ? 'manifest.test.json' : undefined,
      scripts: scripted ? { tsconfig: 'tsconfig.json' } : undefined,
    };
  }

  pack('rotation_wrench_bp', 'behavior');
  pack('rotation_wrench_rp', 'resource');
  pack('redstone_wrench_bp', 'behavior', true);
  pack('terracotta_wrench_bp', 'behavior', true);

  return result;
}

defineConfig({
  profiles: {
    default: { packs: packs('default'), pretty: { indent: 'tab' } },
    build: { packs: packs('build') },
    'build-test': { packs: packs('build-test'), pretty: { indent: 'tab' } },
  },
});
