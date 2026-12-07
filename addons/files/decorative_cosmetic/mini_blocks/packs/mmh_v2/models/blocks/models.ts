import type { GeometryDocument } from '@bedrock-core/bedrock-types';
import type { ManyTemplate } from '@bedrock-core/builder-generator/templates';
import models from '@/data/mob-head-models.json';
import manifest from '@/more_mob_heads_bp/manifest.json';

export default [
  id => `${id}.geo`,
  async (id) => {
    const { default: document }: { default: GeometryDocument }
      = await import(`./${id}.geo.json`, { with: { type: 'json' } });

    return {
      ...document,
      'minecraft:geometry': document['minecraft:geometry']?.map(model => ({
        ...model,
        description: {
          ...model.description,
          identifier: `geometry.${manifest.namespace}.${id}`,
        },
      })),
    };
  },
  Object.keys(models),
] satisfies ManyTemplate<string, GeometryDocument>;
