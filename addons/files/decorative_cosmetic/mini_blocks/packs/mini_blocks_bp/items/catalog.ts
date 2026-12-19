import type { ItemDocument } from '@bedrock-core/bedrock-types';
import type { ManyTemplate } from '@bedrock-core/builder-generator/templates';
import { catalog, type Decoration } from '@/mini_blocks_bp/lib/catalog';
import { wearableBlock } from '@/mini_blocks_bp/items/definition';

export default [
  entry => entry.id,
  wearableBlock,
  catalog.filter(entry => entry.kind === 'miniblock'),
] satisfies ManyTemplate<Decoration, ItemDocument>;
