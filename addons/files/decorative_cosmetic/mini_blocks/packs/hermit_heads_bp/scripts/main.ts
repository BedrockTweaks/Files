import { registerGuides } from '@bedrock-core/guides/server';
import { core } from '@bedrock-core/server';
import { world } from '@minecraft/server';
import manifest from '@/hermit_heads_bp/manifest.json';

function edition(): string | undefined {
  const tables = world.getLootTableManager();

  return tables.getLootTable('bt_dc_hermit_heads/trades') ? 'trades' : undefined;
}

core.register({ manifest, guides: registerGuides({ edition }) });
