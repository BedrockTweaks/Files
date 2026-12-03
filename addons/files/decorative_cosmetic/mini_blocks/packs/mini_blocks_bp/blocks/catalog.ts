import type { BlockDocument } from '@bedrock-core/bedrock-types';
import type { ManyTemplate } from '@bedrock-core/builder-generator/templates';
import { catalog, type Decoration } from '@/mini_blocks_bp/lib/catalog';
import { block } from '@/mini_blocks_bp/blocks/definition';

export default [
  entry => entry.id,
  block,
  catalog.filter(entry => entry.kind === 'miniblock'),
] satisfies ManyTemplate<Decoration, BlockDocument>;
