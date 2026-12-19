import {
  BlockPermutation, CommandPermissionLevel, CustomCommandStatus, ItemStack,
  Player, system,
} from '@minecraft/server';
import catalog from '@/data/catalog.json' with { type: 'json' };
import manifest from '../manifest.json';
import { registerMobHeads } from './register.ts';

const guides = registerMobHeads(false);
const testCommandNamespace = 'mobheads';
const headIds = catalog.filter(entry => entry.kind === 'mob_head')
  .map(entry => `${manifest.namespace}:${entry.id}`);
const chestSlots = 27;
const chestsPerRow = 4;

function placeHeadChests(player: Player): void {
  const { dimension, location } = player;
  const yaw = player.getRotation().y * Math.PI / 180;
  const viewX = -Math.sin(yaw);
  const viewZ = Math.cos(yaw);
  const forward = Math.abs(viewX) > Math.abs(viewZ)
    ? { x: Math.sign(viewX), z: 0 }
    : { x: 0, z: Math.sign(viewZ) };
  const facing = forward.x
    ? (forward.x > 0 ? 'west' : 'east')
    : (forward.z > 0 ? 'north' : 'south');
  const chest = BlockPermutation.resolve('minecraft:chest', {
    'minecraft:cardinal_direction': facing,
  });
  const chestCount = Math.ceil(headIds.length / chestSlots);
  const blocks = Array.from({ length: chestCount }, (_, index) => {
    const row = Math.floor(index / chestsPerRow);
    const column = index % chestsPerRow;
    const distance = 2 + 2 * row;
    const columns = Math.min(chestsPerRow, chestCount - row * chestsPerRow);
    const offset = 2 * column - (columns - 1);
    const block = dimension.getBlock({
      x: Math.floor(location.x) + forward.x * distance - forward.z * offset,
      y: Math.floor(location.y),
      z: Math.floor(location.z) + forward.z * distance + forward.x * offset,
    });

    if (!block?.isAir || !block.above()?.isAir
      || [block.north(), block.south(), block.east(), block.west()]
        .some(neighbor => neighbor?.typeId === 'minecraft:chest')) {
      throw new Error(`Face an open area with room for ${chestCount} chests.`);
    }

    return block;
  });
  const items = headIds.map(id => new ItemStack(id));
  const placed: typeof blocks = [];

  try {
    for (const [index, block] of blocks.entries()) {
      block.setPermutation(chest);
      placed.push(block);
      const inventory = block.getComponent('minecraft:inventory')?.container;

      if (inventory?.size !== chestSlots) {
        throw new Error('Could not access a single chest inventory.');
      }

      const start = index * chestSlots;

      items.slice(start, start + chestSlots).forEach((item, slot) => {
        inventory.setItem(slot, item);
      });
    }
  } catch (error) {
    for (const block of placed) {
      block.setType('minecraft:air');
    }

    throw error;
  }

  player.sendMessage(`Placed ${chestCount} chests with ${items.length} mob heads.`);
}

system.beforeEvents.startup.subscribe(({ customCommandRegistry }) => {
  customCommandRegistry.registerCommand({
    name: `${testCommandNamespace}:guide`,
    description: 'Open the More Mob Heads guide.',
    permissionLevel: CommandPermissionLevel.Any,
    cheatsRequired: false,
  }, ({ sourceEntity }) => {
    if (!(sourceEntity instanceof Player)) {
      return {
        status: CustomCommandStatus.Failure,
        message: 'Run this command as a player.',
      };
    }

    system.run(() => {
      void guides.open(sourceEntity);
    });

    return { status: CustomCommandStatus.Success };
  });

  customCommandRegistry.registerCommand({
    name: `${testCommandNamespace}:chests`,
    description: 'Place chests containing every More Mob Heads item.',
    permissionLevel: CommandPermissionLevel.GameDirectors,
  }, ({ sourceEntity }) => {
    if (!(sourceEntity instanceof Player)) {
      return {
        status: CustomCommandStatus.Failure,
        message: 'Run this command as a player.',
      };
    }

    system.run(() => {
      if (!sourceEntity.isValid) {
        return;
      }

      try {
        placeHeadChests(sourceEntity);
      } catch (error) {
        sourceEntity.sendMessage(String(error));
      }
    });

    return { status: CustomCommandStatus.Success };
  });
});
