import type { BlockTexturesDocument } from '@bedrock-core/bedrock-types';
import { catalog, identifier } from '@/mini_blocks_bp/lib/catalog';

export function resourceBlocks(kind: string): BlockTexturesDocument {
  return {
    format_version: '1.1.0',
    ...Object.fromEntries(
      catalog
        .filter(entry => entry.kind === kind)
        .map(entry => [identifier(entry), { sound: 'stone' }]),
    ),
  };
}

export default resourceBlocks('miniblock');
