import type { CraftingItemCatalogDocument } from '@bedrock-core/bedrock-types';
import catalog from '../../../data/paintings.json';

export default {
  'format_version': '1.26.70',
  'minecraft:crafting_items_catalog': {
    categories: [{
      category_name: 'items',
      groups: [{
        group_identifier: { name: 'bt_painting:itemGroup.name.paintings', icon: 'bt_painting:group_icon' },
        items: catalog.map(({ id }) => `bt_painting:${id}`),
      }],
    }],
  },
} satisfies CraftingItemCatalogDocument;
