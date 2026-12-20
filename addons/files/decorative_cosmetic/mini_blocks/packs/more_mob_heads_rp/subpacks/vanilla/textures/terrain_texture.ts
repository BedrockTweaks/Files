import type { TerrainTexturesDocument } from '@bedrock-core/bedrock-types';
import behaviorPack from '@/more_mob_heads_bp/manifest.json';
import resourcePack from '@/more_mob_heads_rp/manifest.json';
import atlas from './terrain_texture.json';

export default {
  ...atlas,
  resource_pack_name: resourcePack.namespace,
  texture_data: Object.fromEntries(Object.entries(atlas.texture_data).map(
    ([id, entry]) => [`${behaviorPack.namespace}.${id}`, entry],
  )),
} satisfies TerrainTexturesDocument;
