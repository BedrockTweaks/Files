import { BlockPermutation, ItemStack } from '@minecraft/server';
import * as gametest from '@minecraft/server-gametest';
import { catalog, identifier, namespace } from '@content/lib/catalog';

gametest.register('mini_blocks', 'content_registry', (test) => {
  for (const entry of catalog) {
    test.assert(BlockPermutation.resolve(identifier(entry)).type.id === identifier(entry), `Block missing: ${entry.id}`);
    test.assert(new ItemStack(identifier(entry)).typeId === identifier(entry), `Item missing: ${entry.id}`);
  }

  test.succeed();
}).structureName('mini_blocks:base').tag('mini_blocks_base');

gametest.register('mini_blocks', 'placement_states', (test) => {
  const entry = catalog.find(value => value.id === 'mini_stone');

  if (!entry) {
    throw new Error('Mini Stone is absent from the catalog');
  }

  for (const face of ['up', 'down', 'north', 'south', 'east', 'west']) {
    for (let rotation = 0; rotation < 16; rotation++) {
      const permutation = BlockPermutation.resolve(identifier(entry), { 'minecraft:block_face': face, [`${namespace}:rotation`]: rotation });
      const states = permutation.getAllStates();

      test.assert(states['minecraft:block_face'] === face && states[`${namespace}:rotation`] === rotation, 'Placement state did not round-trip');
    }
  }

  test.succeed();
}).structureName('mini_blocks:base').tag('mini_blocks_base');

gametest.register('mini_blocks', 'block_drop', (test) => {
  const position = { x: 1, y: 2, z: 1 };
  const id = `${namespace}:mini_stone`;
  const block = test.getBlock(position);

  if (!block) {
    throw new Error('Test block is unavailable');
  }

  block.setPermutation(BlockPermutation.resolve(id));
  const world = test.worldBlockLocation(position);

  test.getDimension().runCommand(`setblock ${world.x} ${world.y} ${world.z} air destroy`);
  test.runAfterDelay(3, () => {
    const stacks = test.getDimension().getEntities({ type: 'minecraft:item', location: world, maxDistance: 2 })
      .map(entity => entity.getComponent('minecraft:item')?.itemStack).filter(stack => stack?.typeId === id);

    test.assert(stacks.length === 1 && stacks[0]?.amount === 1, 'Breaking a miniblock must return exactly one matching item');
    test.succeed();
  });
}).structureName('mini_blocks:base').tag('mini_blocks_base');
