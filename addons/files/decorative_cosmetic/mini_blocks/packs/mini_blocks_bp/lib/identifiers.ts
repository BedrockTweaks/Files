import miniBlocks from '../manifest.json' with { type: 'json' };
import moreMobHeads from '../../more_mob_heads_bp/manifest.json' with { type: 'json' };
import hermitHeads from '../../hermit_heads_bp/manifest.json' with { type: 'json' };

export const namespace = miniBlocks.namespace;
export type ContentKind = 'miniblock' | 'mob_head' | 'hermit';

export function namespaceFor(kind: string): string {
  switch (kind) {
    case 'miniblock': return namespace;
    case 'mob_head': return moreMobHeads.namespace;
    case 'hermit': return hermitHeads.namespace;
    default: throw new Error('Unknown content kind: ' + kind);
  }
}

export function identifier(entry: { id: string; kind: string }): string {
  return `${namespaceFor(entry.kind)}:${entry.id}`;
}

export function mobHeadGeometry(id: string): string {
  return `geometry.${moreMobHeads.namespace}.${id}`;
}
