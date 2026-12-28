import { ItemDocument } from '@bedrock-core/bedrock-types';

export default {
  'format_version': '1.21.0',
  'minecraft:item': {
    description: {
      identifier: 'bt:wrench',
      menu_category: {
        category: 'equipment',
      },
    },
    components: {
      'minecraft:icon': 'bt.wrench',
      'minecraft:max_stack_size': 1,
      'minecraft:hand_equipped': true,
      // The client swings the arm when it throws an item. The script cancels the
      // use, so the projectile is never launched and the wrench is never consumed.
      'minecraft:throwable': {
        do_swing_animation: true,
      },
      'minecraft:projectile': {
        projectile_entity: 'minecraft:snowball',
      },
      'minecraft:display_name': {
        value: 'item.bt:wrench',
      },
      'minecraft:tags': {
        tags: ['c.wrench'],
      },
    },
  },
} satisfies ItemDocument;
