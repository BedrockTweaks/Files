import { registerGuides } from '@bedrock-core/guides/server';
import { core } from '@bedrock-core/server';
import { world } from '@minecraft/server';
import manifest from '@/mini_blocks_bp/manifest.json';

function edition(): string | undefined {
  const tables = world.getLootTableManager();
  const recipes = tables.getLootTable('bt_dc_mini_blocks/recipes');
  const trades = tables.getLootTable('bt_dc_mini_blocks/trades');

  if (recipes && trades) {
    return 'both';
  }

  return recipes ? 'recipes' : trades ? 'trades' : undefined;
}

core.register({ manifest, guides: registerGuides({ edition }) });
