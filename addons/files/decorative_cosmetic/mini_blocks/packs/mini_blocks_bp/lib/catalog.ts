import entries from '@/data/catalog.json';

import { namespaceFor } from '@/mini_blocks_bp/lib/identifiers';
export { namespace } from '@/mini_blocks_bp/lib/identifiers';

export const catalog: Decoration[] = entries;

export interface Decoration {
  id: string;
  kind: string;
  name: string;
  texture: string;
  source: string;
}

export function identifier(entry: Decoration): string {
  return `${namespaceFor(entry.kind)}:${entry.id}`;
}
