import type { ItemDocument } from '@bedrock-core/bedrock-types';
import { identifier, type Decoration } from '@/mini_blocks_bp/lib/catalog';
import { creativeGroups } from '@/mini_blocks_bp/lib/creative';

export function wearableBlock(entry: Decoration): ItemDocument {
  const id = identifier(entry);
  const group = entry.kind === 'miniblock' || entry.kind === 'hermit'
    ? creativeGroups[entry.kind].name
    : 'minecraft:itemGroup.name.skull';

  return {
    'format_version': '1.26.50',
    'minecraft:item': {
      description: {
        identifier: id,
        menu_category: { category: 'items', group },
      },
      components: {
        // The shared identifier keeps the block's placement and 3D item appearance.
        'minecraft:block_placer': {
          block: id,
          replace_block_item: true,
        },
        'minecraft:display_name': { value: entry.name },
        // The cosmetic head slot allows Curse of Binding and Curse of Vanishing.
        'minecraft:enchantable': { slot: 'cosmetic_head', value: 0 },
        'minecraft:max_stack_size': 64,
        ...(entry.kind === 'mob_head' && { 'minecraft:allow_off_hand': true }),
        'minecraft:wearable': { hides_player_location: true, slot: 'slot.armor.head' },
      },
    },
  };
}
