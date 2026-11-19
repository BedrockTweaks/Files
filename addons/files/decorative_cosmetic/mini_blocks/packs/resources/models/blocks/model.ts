import headModel from '@data/upstream/gyver5681/head.geo.json';
import textures from '@data/textures.json';
import { catalog, type Decoration } from '@content/lib/catalog';
import { namespaceFor } from '@content/lib/identifiers';
/** Mojang's schema permits numeric vectors; its generated declaration spells these as string arrays. */
type VectorField = 'visible_bounds_offset' | 'pivot' | 'rotation' | 'origin' | 'size' | 'uv' | 'translation' | 'scale';
type NativeVectors<T> = T extends readonly unknown[] ? { [K in keyof T]: NativeVectors<T[K]> }
  : T extends object ? { [K in keyof T]: K extends VectorField ? NativeVectors<T[K]> | number[] : NativeVectors<T[K]> }
    : T;
export type HeadModel = NativeVectors<Model>;

const dimensions: Record<string, { width: number; height: number }> = textures;

export const modelKey = (entry: Decoration): string => {
  const texture = dimensions[entry.texture];

  if (!texture) {
    throw new Error(`Missing texture dimensions: ${entry.id}`);
  }

  return `geometry.${namespaceFor(entry.kind)}.head_${texture.width}_${texture.height}`;
};

export function geometry(kind: string): HeadModel {
  const namespace = namespaceFor(kind);
  const sizes = [...new Set(catalog.filter(entry => entry.kind === kind).map(entry => dimensions[entry.texture]).map(value => `${value.width}_${value.height}`))].sort();

  return { 'format_version': '1.21.40', 'minecraft:geometry': sizes.map((size) => {
    const [width, height] = size.split('_').map(Number);
    const model = structuredClone(headModel['minecraft:geometry'][0]);

    model.description.identifier = `geometry.${namespace}.head_${size}`;
    model.description.texture_width = width;
    model.description.texture_height = height;

    return model;
  }) };
}
