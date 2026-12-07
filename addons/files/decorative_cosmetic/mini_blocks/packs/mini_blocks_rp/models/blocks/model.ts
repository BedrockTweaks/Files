import type { GeometryDocument, ModelCube } from '@bedrock-core/bedrock-types';
import mobHeadModels from '@/data/mob-head-models.json';
import { catalog, type Decoration } from '@/mini_blocks_bp/lib/catalog';
import { namespaceFor } from '@/mini_blocks_bp/lib/identifiers';

const textureSize = (entry: Decoration): { width: number; height: number } =>
  entry.textureSize ?? { width: 64, height: 64 };

const mobHeadModelKeys = new Map(Object.entries(mobHeadModels).flatMap(
  ([model, entries]) => entries.map(id => [id, model] as const),
));

export function modelKey(entry: Decoration): string {
  const namespace = namespaceFor(entry.kind);

  if (entry.kind === 'mob_head') {
    const model = mobHeadModelKeys.get(entry.id);

    if (!model) {
      throw new Error(`Missing mob head model for ${entry.id}`);
    }

    return `geometry.${namespace}.${model}`;
  }

  const { width, height } = textureSize(entry);

  return `geometry.${namespace}.head_${width}_${height}`;
}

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
  const models = new Map(catalog.filter(entry => entry.kind === kind).map(
    entry => [modelKey(entry), textureSize(entry)],
  ));

  return {
    'format_version': '1.26.40',
    'minecraft:geometry': [...models].sort(([a], [b]) => a.localeCompare(b))
      .map(([identifier, { width, height }]) => ({
        description: {
          identifier,
          texture_width: width,
          texture_height: height,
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
      })),
  };
}
