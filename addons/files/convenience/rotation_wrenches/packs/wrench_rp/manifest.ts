import type { ManifestSource } from '@bedrock-core/builder/manifest';

export default {
  format_version: 3,
  namespace: 'bt_c_wrench',
  header: {
    name: 'Wrench',
    description: 'Adds a custom wrench shared for multiple uses.',
    uuid: '7cd08fa5-60bf-41c2-b3fc-75ea6de7620b',
    version: '1.0.0',
    pack_scope: 'world',
    min_engine_version: '1.26.70',
  },
  modules: [
    {
      type: 'resources',
      uuid: 'e898639f-ffad-4af0-988a-b36ea4bb2886',
      version: '1.0.0',
    },
  ],
  metadata: {
    authors: [
      'Bedrock Tweaks',
      'Vanilla Tweaks',
      'Goopy25', // https://www.planetminecraft.com/texture-pack/rotation-wrench-use-with-vanilla-tweaks/
      'DrAv0011',
    ],
    product_type: 'addon',
  },
} satisfies ManifestSource;
