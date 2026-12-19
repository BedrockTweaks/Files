import { readFile } from 'node:fs/promises';
import type { GeometryDocument } from '@bedrock-core/bedrock-types';
import type { ManyTemplate } from '@bedrock-core/builder-generator/templates';
import models from '@/data/mob-head-models.json';
import { mobHeadGeometry } from '@/mini_blocks_bp/lib/identifiers';

const directory = 'packs/more_mob_heads_rp/subpacks/vanilla/models/blocks';

export default [
  ([shape]) => `${shape}.geo`,
  async ([shape, ids]) => {
    const source = `${directory}/${shape}.geo.json`;
    const document: GeometryDocument = JSON.parse(await readFile(source, 'utf8'));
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
