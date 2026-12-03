import type { GeometryDocument, ModelCube } from '@bedrock-core/bedrock-types';
import textures from '@/data/textures.json';
import { catalog, type Decoration } from '@/mini_blocks_bp/lib/catalog';
import { namespaceFor } from '@/mini_blocks_bp/lib/identifiers';

const dimensions: Record<string, { width: number; height: number }> = textures;

function textureSize(entry: Decoration): string {
  const texture = dimensions[entry.texture];

  if (!texture) {
    throw new Error(`Missing texture dimensions: ${entry.id}`);
  }

  return `${texture.width}_${texture.height}`;
}

export const modelKey = (entry: Decoration): string =>
  `geometry.${namespaceFor(entry.kind)}.head_${textureSize(entry)}`;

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
      .map(textureSize),
  )].sort();

  return {
    'format_version': '1.26.40',
    'minecraft:geometry': sizes.map((size) => {
      const [width, height] = size.split('_');

      return {
        description: {
          identifier: `geometry.${namespace}.head_${size}`,
          texture_width: Number(width),
          texture_height: Number(height),
        },
        item_display_transforms: {
          thirdperson_righthand: {
            rotation: [45, 45, 0],
            translation: [0, 3, 0],
            scale: [0.5, 0.5, 0.5],
            rotation_pivot: [0, 0, 0],
            scale_pivot: [0, 0, 0],
          },
          firstperson_righthand: {
            rotation: [0, -45, 0],
            translation: [5.25, 4.5, 0],
            scale: [0.5, 0.5, 0.5],
            rotation_pivot: [0, 0, 0],
            scale_pivot: [0, 0, 0],
          },
          firstperson_lefthand: {
            rotation: [0, -45, 0],
            translation: [5.25, 4.5, 0],
            scale: [0.5, 0.5, 0.5],
            rotation_pivot: [0, 0, 0],
            scale_pivot: [0, 0, 0],
          },
          ground: {
            rotation: [0, 0, 0],
            translation: [0, 3, 0],
            scale: [0.5, 0.5, 0.5],
            rotation_pivot: [0, 0, 0],
            scale_pivot: [0, 0, 0],
          },
          gui: {
            rotation: [30, 45, 0],
            translation: [0, 3, 0],
            scale: [1, 1, 1],
            rotation_pivot: [0, 0, 0],
            scale_pivot: [0, 0, 0],
            fit_to_frame: false,
          },
          head: {
            rotation: [0, 180, 0],
            translation: [0, 8, 0],
            scale: [1.9, 1.9, 1.9],
            rotation_pivot: [0, 0, 0],
            scale_pivot: [0, 0, 0],
          },
          fixed: {
            rotation: [0, 180, 0],
            translation: [0, 4, 0],
            scale: [1, 1, 1],
            rotation_pivot: [0, 0, 0],
            scale_pivot: [0, 0, 0],
          },
        },
        bones: [{
          name: 'head',
          pivot: [0, 0, 0],
          cubes: [headCube(0), { ...headCube(32), inflate: 0.5 }],
        }],
      };
    }),
  };
}
