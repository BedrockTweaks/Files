import type { GeometryDocument } from '@bedrock-core/bedrock-types';
import type { ManyTemplate } from '@bedrock-core/builder-generator/templates';
import models from '@/data/mob-head-models.json';
import { mobHeadGeometry } from '@/mini_blocks_bp/lib/identifiers';

export default [
  ([shape]) => `${shape}.geo`,
  async ([shape, ids]) => {
    const { default: document }: { default: GeometryDocument }
      = await import(`./${shape}.geo.json`, { with: { type: 'json' } });
    const [model] = document['minecraft:geometry'] ?? [];

    if (!model) {
      throw new Error(`Missing model for ${shape}`);
    }

    return {
      ...document,
      'minecraft:geometry': ids.map(id => ({
        ...model,
        description: { ...model.description, identifier: mobHeadGeometry(id) },
      })),
    };
  },
  Object.entries(models),
] satisfies ManyTemplate<[string, string[]], GeometryDocument>;
