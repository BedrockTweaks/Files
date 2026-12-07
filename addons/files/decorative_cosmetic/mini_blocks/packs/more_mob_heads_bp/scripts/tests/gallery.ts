import * as gametest from '@minecraft/server-gametest';
import {
  Difficulty, Direction, EquipmentSlot, GameMode, world,
} from '@minecraft/server';
import manifest from '../../manifest.json';
import {
  clearGallery, createGallery, galleryEntries, galleryIndexKey, galleryTag,
} from '../gallery.ts';
import { galleryCell } from '../gallery-layout.ts';

gametest.registerAsync('mob_heads_gallery', 'all_specimens', async (test) => {
  const dimension = test.getDimension();
  const difficulty = world.getDifficulty();
  const origin = test.worldLocation({ x: 16, y: 16, z: 16 });
  let player: gametest.SimulatedPlayer | undefined;
  const failures: string[] = [];

  const verify = (condition: boolean, message: string): void => {
    if (!condition) {
      failures.push(message);
    }
  };

  try {
    world.setDifficulty(Difficulty.Normal);
    await clearGallery();
    const state = await createGallery(dimension, origin, galleryEntries, console.info);

    verify(state.built === galleryEntries.length, 'Gallery is incomplete');
    await test.idle(400);
    const actors = dimension.getEntities({ tags: [galleryTag] });
    const stands = actors.filter(entity => entity.typeId === 'minecraft:armor_stand');
    const mobs = actors.filter(entity => entity.typeId !== 'minecraft:armor_stand');

    verify(stands.length === galleryEntries.length, 'Missing armor stands');
    verify(mobs.length === galleryEntries.length, 'Missing vanilla comparison mobs');

    for (const [index, entry] of galleryEntries.entries()) {
      const mob = mobs.find(entity =>
        entity.getDynamicProperty(galleryIndexKey) === index);
      const stand = stands.find(entity =>
        entity.getDynamicProperty(galleryIndexKey) === index);

      verify(!!mob && !!stand, `${entry.id}: display is missing`);

      if (!mob || !stand) {
        continue;
      }

      verify(mob.typeId === entry.entity, `${entry.id}: wrong vanilla entity`);
      verify(entry.entity === 'minecraft:tadpole'
        || !mob.hasComponent('minecraft:is_baby'), `${entry.id}: baby specimen`);
      const { variant, markVariant, skinId, color } = entry.expected;

      if (variant !== undefined) {
        verify(
          (mob.getComponent('minecraft:variant')?.value ?? 0) === variant,
          `${entry.id}: wrong native variant`,
        );
      }

      if (markVariant !== undefined) {
        verify(
          (mob.getComponent('minecraft:mark_variant')?.value ?? 0) === markVariant,
          `${entry.id}: wrong native mark variant`,
        );
      }

      if (skinId !== undefined) {
        verify(
          (mob.getComponent('minecraft:skin_id')?.value ?? 0) === skinId,
          `${entry.id}: wrong native skin`,
        );
      }

      if (color !== undefined) {
        verify(
          mob.getComponent('minecraft:color')?.value === color,
          `${entry.id}: wrong native color`,
        );
      }

      for (const [key, value] of Object.entries(entry.properties)) {
        verify(mob.getProperty(key) === value, `${entry.id}: wrong ${key}`);
      }

      const item = `${manifest.namespace}:${entry.id}`;

      const equipped = `@s[hasitem=[{item=${item},location=slot.armor.head},`
        + `{item=${item},location=slot.weapon.mainhand}]]`;

      verify(stand.runCommand(`testfor ${equipped}`).successCount === 1,
        `${entry.id}: armor stand is not wearing and holding the head`);
    }

    player = test.spawnSimulatedPlayer(
      { x: 1, y: 1, z: 1 }, 'HeadGallery', GameMode.Creative,
    );
    const buttons = [0, Math.floor(galleryEntries.length / 2), galleryEntries.length - 1];

    for (const index of buttons) {
      const cell = galleryCell(origin, index);
      const button = { x: cell.x + 11, y: cell.y + 1, z: cell.z + 1 };

      player.teleport({ x: button.x + 0.5, y: button.y, z: button.z - 1 });
      verify(player.interactWithBlock(test.relativeBlockLocation(button), Direction.Up),
        'Could not press gallery button');
      await test.idle(5);
      const equipment = player.getComponent('minecraft:equippable');

      const slots = [EquipmentSlot.Head, EquipmentSlot.Mainhand, EquipmentSlot.Offhand];

      for (const slot of slots) {
        verify(equipment?.getEquipment(slot)?.typeId
          === `${manifest.namespace}:${galleryEntries[index].id}`,
        `Button did not replace ${slot} for ${galleryEntries[index].id}`);
      }
    }

    await clearGallery();
    verify(!dimension.getEntities({ tags: [galleryTag] }).length,
      'Gallery cleanup left entities behind');
    verify(dimension.getBlock(origin)?.isAir === true,
      'Gallery cleanup left its platform behind');
    test.assert(!failures.length, failures.join('; '));
    console.info(`Gallery verified: ${mobs.length} vanilla mobs, `
      + `${stands.length} equipped stands, three native buttons and player slots.`);
  } finally {
    if (player?.isValid) {
      player.disconnect();
    }

    await clearGallery();
    world.setDifficulty(difficulty);
  }

  test.succeed();
}).structureName('mob_heads_gallery:base').tag('mob_heads_gallery').maxTicks(2400);
