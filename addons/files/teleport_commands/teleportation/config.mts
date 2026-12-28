import { join } from 'node:path';
import { defineConfig, type PackConfig } from '@bedrock-core/builder';
import { config } from '@bedrock-core/config/builder';
import { guides } from '@bedrock-core/guides/builder';
import { i18n } from '@bedrock-core/i18n/builder';
import { server } from '@bedrock-core/server/plugin';
import { ui } from '@bedrock-core/ui-compiler';

const plugins = [server(), i18n(), config(), guides(), ui()];
const development = process.env.APPDATA
  && join(process.env.APPDATA, 'Minecraft Bedrock/Users/Shared/games/com.mojang');

function packs(profile: 'default' | 'build' | 'build-test'): Record<string, PackConfig> {
  const test = profile === 'build-test';
  const result: Record<string, PackConfig> = {};

  for (const addon of ['tpa', 'spawn', 'homes', 'back']) {
    for (const kind of ['behavior', 'resource'] as const) {
      const id = addon + (kind === 'behavior' ? '_bp' : '_rp');
      const output = development && profile === 'default'
        ? join(development, `development_${kind}_packs`, `teleport_commands_${id}`)
        : test ? join('.cache/test', kind, id) : join('build', id);
      result[id] = {
        input: `packs/${id}`,
        output,
        manifest: test && kind === 'behavior' ? 'manifest.test.json' : undefined,
        scripts: { tsconfig: 'tsconfig.json', sourcemap: test },
      };
    }
  }

  return result;
}

defineConfig({
  profiles: {
    default: { plugins, packs: packs('default'), pretty: { indent: 'tab' } },
    build: { plugins, packs: packs('build') },
    'build-test': { plugins, packs: packs('build-test'), pretty: { indent: 'tab' } },
  },
});
