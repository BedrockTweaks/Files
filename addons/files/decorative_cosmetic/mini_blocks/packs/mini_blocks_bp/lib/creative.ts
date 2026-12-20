import type { CraftingItemCatalogDocument } from '@bedrock-core/bedrock-types';
import { catalog, identifier, namespace } from '@/mini_blocks_bp/lib/catalog';
import { namespaceFor } from '@/mini_blocks_bp/lib/identifiers';

const hermitNamespace = namespaceFor('hermit');

export const creativeGroups = {
  miniblock: {
    name: `${namespace}:itemGroup.name.mini_blocks`,
    icon: `${namespace}:mini_grass_block`,
  },
  hermit: {
    name: `${hermitNamespace}:itemGroup.name.hermit_heads`,
    icon: `${hermitNamespace}:hermit_grian`,
  },
};

export function craftingItemCatalog(
  kind: keyof typeof creativeGroups,
): CraftingItemCatalogDocument {
  return {
    'format_version': '1.26.50',
    'minecraft:crafting_items_catalog': {
      categories: [{
        category_name: 'items',
        groups: [{
          group_identifier: creativeGroups[kind],
          items: catalog.filter(entry => entry.kind === kind).map(identifier),
        }],
      }],
    },
  };
}
