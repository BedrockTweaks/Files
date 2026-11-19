import { catalog, type Decoration } from '@content/lib/catalog';
import { namespaceFor } from '@content/lib/identifiers';
export const textureKey = (entry: Decoration): string => namespaceFor(entry.kind) + '.' + entry.id;

export function terrainTextures(kind: string): TerrainTexture {
  const namespace = namespaceFor(kind);

  return { resource_pack_name: namespace, texture_name: 'atlas.terrain', padding: 8, num_mip_levels: 4,
    texture_data: Object.fromEntries(catalog.filter(entry => entry.kind === kind).map(entry => [textureKey(entry), { textures: ['textures/' + kind + '/' + entry.texture] }])) };
}
