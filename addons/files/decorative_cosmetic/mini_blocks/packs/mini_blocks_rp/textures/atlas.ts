import type { TerrainTexturesDocument } from '@bedrock-core/bedrock-types';
import { catalog, type Decoration } from '@/mini_blocks_bp/lib/catalog';
import { namespaceFor } from '@/mini_blocks_bp/lib/identifiers';

export const textureKey = (entry: Decoration): string =>
  namespaceFor(entry.kind) + '.' + entry.id;

export function terrainTextures(kind: string): TerrainTexturesDocument {
  const namespace = namespaceFor(kind);

  return {
    resource_pack_name: namespace,
    texture_name: 'atlas.terrain',
    padding: 8,
    num_mip_levels: 4,
    texture_data: Object.fromEntries(
      catalog.filter(entry => entry.kind === kind).map(entry => [
        textureKey(entry),
        { textures: ['textures/' + kind + '/' + entry.id] },
      ]),
    ),
  };
}
