import data from '../../../data/catalog.json' with { type: 'json' };
export { identifier, namespace } from './identifiers.ts';

export const catalog: Decoration[] = data;

export interface Recipe {
  ingredient: string;
  count?: number;
}

export interface Offer {
  order: number;
  wants: { item: string; quantity: number }[];
  count: number;
  maxUses: number;
}

export interface Decoration {
  id: string;
  kind: string;
  name: string;
  textureSize?: { width: number; height: number };
  recipes?: Recipe[];
  offers?: Offer[];
}
