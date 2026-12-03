import { block } from '@/mini_blocks_bp/blocks/definition';
import { catalog, type Decoration } from '@/mini_blocks_bp/lib/catalog';
import type { BlockDocument } from '@bedrock-core/bedrock-types';
import type { ManyTemplate } from '@bedrock-core/builder-generator/templates';

export default [
  entry => entry.id,
  block,
  catalog.filter(entry => entry.kind === 'mob_head'),
] satisfies ManyTemplate<Decoration, BlockDocument>;
