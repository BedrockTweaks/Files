const itemAliases: Record<string, string> = {
  'minecraft:bricks': 'minecraft:brick_block',
  'minecraft:end_stone_bricks': 'minecraft:end_bricks',
  'minecraft:flowering_azalea_leaves': 'minecraft:flowering_azalea',
  'minecraft:jack_o_lantern': 'minecraft:lit_pumpkin',
  'minecraft:magma_block': 'minecraft:magma',
  'minecraft:melon': 'minecraft:melon_block',
  'minecraft:nether_bricks': 'minecraft:nether_brick',
  'minecraft:nether_quartz_ore': 'minecraft:quartz_ore',
  'minecraft:red_nether_bricks': 'minecraft:red_nether_brick',
  'minecraft:shulker_box': 'minecraft:undyed_shulker_box',
  'minecraft:slime_block': 'minecraft:slime',
  'minecraft:snow_block': 'minecraft:snow',
  'minecraft:terracotta': 'minecraft:hardened_clay',
};

export function bedrockItem(id: string): string {
  return itemAliases[id] ?? id;
}
