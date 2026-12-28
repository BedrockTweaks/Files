import { join } from 'node:path';
import { defineConfig, type PackConfig } from '@bedrock-core/builder';

const development = process.env.APPDATA
  && join(process.env.APPDATA, 'Minecraft Bedrock/Users/Shared/games/com.mojang');

function packs(profile: 'default' | 'build' | 'build-test'): Record<string, PackConfig> {
  const test = profile === 'build-test';

  return Object.fromEntries(['spectator_night_vision_bp', 'spectator_conduit_power_bp'].map((id) => {
    const output = development && profile === 'default'
      ? join(development, 'development_behavior_packs', id)
      : join(test ? '.cache/test' : 'build', id);

    return [id, {
      input: `packs/${id}`,
      output,
      manifest: test ? 'manifest.test.json' : undefined,
      scripts: { tsconfig: 'tsconfig.json' },
    }];
  }));
}

defineConfig({
  profiles: {
    default: { packs: packs('default'), pretty: { indent: 'tab' } },
    build: { packs: packs('build') },
    'build-test': { packs: packs('build-test'), pretty: { indent: 'tab' } },
  },
});
