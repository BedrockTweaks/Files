import type { GeometryDocument, ModelCube } from '@bedrock-core/bedrock-types';
import textures from '@data/textures.json';
import { catalog, type Decoration } from '@mini_blocks_bp/lib/catalog';
import { namespaceFor } from '@mini_blocks_bp/lib/identifiers';

const dimensions: Record<string, { width: number; height: number }> = textures;
const miniBlocksWithOverlay = new Set([
  'mini_chest',
  'mini_enchanting_table',
  'mini_ender_chest',
  'mini_honey_block',
  'mini_slime_block',
]);

function modelVariant(entry: Decoration): string {
  const texture = dimensions[entry.texture];

  if (!texture) {
    throw new Error(`Missing texture dimensions: ${entry.id}`);
  }

  let layers = '';

  // The opaque white overlay is unused padding on TinfoilChef's legacy skin.
  if (entry.id === 'hermit_tinfoilchef') {
    layers = '_base';
  } else if (miniBlocksWithOverlay.has(entry.id)) {
    layers = '_overlay';
  }

  return `${texture.width}_${texture.height}${layers}`;
}

export const modelKey = (entry: Decoration): string =>
  `geometry.${namespaceFor(entry.kind)}.head_${modelVariant(entry)}`;

// Skin head layers share a layout, with the overlay 32 pixels to the right.
function headCube(offset: number): ModelCube {
  return {
    origin: [-4, 0, -4],
    size: [8, 8, 8],
    uv: {
      north: { uv: [offset + 8, 8], uv_size: [8, 8] },
      east: { uv: [offset, 8], uv_size: [8, 8] },
      south: { uv: [offset + 24, 8], uv_size: [8, 8] },
      west: { uv: [offset + 16, 8], uv_size: [8, 8] },
      up: { uv: [offset + 8, 0], uv_size: [8, 8] },
      down: { uv: [offset + 16, 8], uv_size: [8, -8] },
    },
  };
}

export function geometry(kind: string): GeometryDocument {
  const namespace = namespaceFor(kind);
  const sizes = [...new Set(
    catalog
      .filter(entry => entry.kind === kind)
      .map(modelVariant),
  )].sort();

  return {
    'format_version': '1.26.40',
    'minecraft:geometry': sizes.map((size) => {
      const [width, height, layers] = size.split('_');
      const cubes = [headCube(0)];

      if (layers === 'overlay' || (kind !== 'miniblock' && layers !== 'base')) {
        cubes.push({ ...headCube(32), inflate: 0.5 });
      }

      return {
        description: {
          identifier: `geometry.${namespace}.head_${size}`,
          texture_width: Number(width),
          texture_height: Number(height),
        },
        item_display_transforms: {
          gui: {
            fit_to_frame: false,
            rotation: [30, 45, 0],
            scale: [0.85, 0.85, 0.85],
            translation: [0, 3, 0],
          },
          fixed: { translation: [0, 4, 0] },
          ground: { scale: [0.5, 0.5, 0.5], translation: [0, 3, 0] },
          firstperson_righthand: { rotation: [0, 180, 0] },
          thirdperson_righthand: {
            rotation: [45, 225, 0],
            scale: [0.5, 0.5, 0.5],
            translation: [0, 3, 0],
          },
          head: { scale: [1.9, 1.9, 1.9], translation: [0, 8, 0] },
        },
        bones: [{
          name: 'head',
          pivot: [0, 0, 0],
          cubes,
        }],
      };
    }),
  };
}
