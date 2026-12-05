export const namespace = 'bt_dc_mini_blocks';
export type ContentKind = 'miniblock' | 'mob_head' | 'hermit';

export function namespaceFor(kind: string): string {
  switch (kind) {
    case 'miniblock': return namespace;
    case 'mob_head': return 'bt_dc_mob_heads';
    case 'hermit': return 'bt_dc_hermit_heads';
    default: throw new Error('Unknown content kind: ' + kind);
  }
}

export function identifier(entry: { id: string; kind: string }): string {
  return `${namespaceFor(entry.kind)}:${entry.id}`;
}
