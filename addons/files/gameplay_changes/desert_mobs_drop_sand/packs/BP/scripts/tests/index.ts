/**
 * GameTests for this addon.
 *
 * Build and deploy them with the build:test script, then run them in a world with Beta APIs enabled:
 *
 * To test functionality of the addon, run the standard set of tests
 *   /gametest runset desert_mobs_drop_sand
 * To look at drop distribution, run the drop_totals test
 *   /gametest run desert_mobs_drop_sand:drop_totals
 *
 * @minecraft/server-gametest is a beta module, so only this build declares it. The release build
 * and watch scripts produce a pack with no beta modules at all.
 */
import { world, GameMode, Entity, EntityDamageCause, ItemStack, ItemComponentTypes, Difficulty, EntityComponentTypes, EquipmentSlot, Vector3, EnchantmentTypes } from '@minecraft/server';
import { Test, register, registerAsync, SimulatedPlayer } from '@minecraft/server-gametest';
import { MinecraftEntityTypes, MinecraftEnchantmentTypes, MinecraftItemTypes } from '@minecraft/vanilla-data';

const SUITE = 'desert_mobs_drop_sand';

const SAND_DROPPING_MOBS: MinecraftEntityTypes[] = [
  MinecraftEntityTypes.Husk,
  MinecraftEntityTypes.Parched,
];

interface TrialOptions {
  entityType: MinecraftEntityTypes;
  maxTrials: number;
  stopOnFirstDrop?: boolean;
}

interface TrialResult {
  totalSand: number;
  trialsRan: number;
  distribution: Record<number, number>;
}

/**
 * Tests if the addon loads correctly.
 * by the time this code runs, main.js has already executed, so if it fails to load, this test will fail.
 */
register(SUITE, 'the_addon_loads', (test) => {
  test.succeed();
}).structureName(`${SUITE}:blank`).maxTicks(20).tag(SUITE);

/**
 * Tests killing a husk and parched.
 * Creates a simulated player,
 * Spawns a husk,
 * Kills it using the simulated player as a reference, without enchants to check it drops at all.
 * Repeats for the parched.
 */
registerAsync(SUITE, 'functional', async (test) => {
  const fPlayer = test.spawnSimulatedPlayer({ x: 2, y: 2, z: 1 }, 'AB_Tester', GameMode.Survival);

  for (const entityType of SAND_DROPPING_MOBS) {
    console.info(entityType);
    const { totalSand, trialsRan } = await runTrial(test, fPlayer, {
      entityType,
      maxTrials: 25,
      stopOnFirstDrop: true,
    });

    test.assert(
      totalSand > 0,
      `[${entityType}] No sand dropped after ${trialsRan} kills (Expected at least 1)`,
    );
  }

  await test.idle(10);

  fPlayer.disconnect();
  test.killAllEntities();
  test.succeed();
}).structureName(`${SUITE}:chamber`).tag(SUITE).padding(7).maxTicks(400);

/**
 * Tests killing a husk many times.
 * Record how many of each drop total drop and the total amount of sand dropped
 * Outputs into console.log and chat for clarity
 */
registerAsync(SUITE, 'drop_totals', async (test) => {
  const fPlayer = test.spawnSimulatedPlayer({ x: 2, y: 2, z: 1 }, 'Loot Goblin', GameMode.Survival);

  const { distribution, trialsRan, totalSand } = await runTrial(test, fPlayer, {
    entityType: MinecraftEntityTypes.Husk,
    maxTrials: 50,
  });

  await test.idle(10);

  const summary
    = `-=[ Desert Mobs Drop Sand | Trials Ran = ${trialsRan} | Total Sand = ${totalSand} ]=-\n0: ${distribution[0]}\n1: ${distribution[1]}\n2: ${distribution[2]}\n3: ${distribution[3]}\n4: ${distribution[4]}`;

  console.info(summary);
  test.getDimension().runCommand(`say ${summary}`);

  fPlayer.disconnect();
  test.killAllEntities();
  test.succeed();
}).structureName(`${SUITE}:chamber`).padding(7).maxTicks(1000);

const runTrial = async (test: Test, fPlayer: SimulatedPlayer, { entityType, maxTrials, stopOnFirstDrop = false }: TrialOptions): Promise<TrialResult> => {
  const { spawnAndKill, giveSword, countSand } = helperWrapper(test, fPlayer);
  // ensure world is setup in a way that lets the tests pass
  const prevDifficulty: Difficulty = world.getDifficulty();

  if (world.getDifficulty() === Difficulty.Peaceful) {
    console.info(`World is on Peaceful, changing to Hard for test`);
    world.setDifficulty(Difficulty.Hard);
  }

  const prevDoMobLoot: boolean = world.gameRules.doMobLoot;

  if (world.gameRules.doMobLoot === false) {
    console.info(`World has doMobLoot disabled, enabling for test`);
    world.gameRules.doMobLoot = true;
  }

  // give fPlayer a sword and fill inventory to ensure accuracy
  void giveSword();

  let trialsRan = 0;
  let totalSand = 0;
  const distribution: Record<number, number> = { 0: 0, 1: 0, 2: 0, 3: 0, 4: 0 };

  do {
    await test.idle(10);
    void await spawnAndKill(entityType);
    await test.idle(2);
    const dropped = countSand();

    totalSand += dropped;
    distribution[dropped] = (distribution[dropped] ?? 0) + 1;
    trialsRan++;

    if (totalSand > 0 && stopOnFirstDrop) { // exit for our "functional" test
      break;
    }
  } while (trialsRan < maxTrials);

  // reset world to pre test conditions
  console.info(`Resetting world difficulty to ${prevDifficulty} and doMobLoot to ${prevDoMobLoot}`);
  void world.setDifficulty(prevDifficulty);
  world.gameRules.doMobLoot = prevDoMobLoot;

  return { totalSand, trialsRan, distribution };
};

/**
 * A wrapper so we dont have to pass test and fPlayer around, initially a more confusing approach but simpler and reusable
 * @param {Test} test - the test var passed from the register/registerAsync functions to give correct context to helpers
 * @param {SimulatedPlayer} fPlayer - the SimulatedPlayer created as step one of the tests, done this way so they can have different names in case both tests exist in the same world and run at the same time
 * @note all helpers have proper assertions so they will throw if something is amiss
 */
const helperWrapper = (test: Test, fPlayer: SimulatedPlayer): { spawnAndKill: (entityType: MinecraftEntityTypes) => Promise<void>; giveSword: () => void; countSand: () => number } => ({
  /**
  * Spawns a husk and kills it using the simulated player as a reference
  */
  async spawnAndKill(entityType: MinecraftEntityTypes): Promise<void> {
    const mob = test.spawn(entityType, { x: 2, y: 2, z: 3 });

    await test.idle(1);

    test.assert(
      mob.applyDamage(100, { cause: EntityDamageCause.entityAttack, damagingEntity: fPlayer }),
      `Could not damage ${entityType}, is the game on peaceful?`,
    );
  },

  /**
  * Gives an Enchanted Diamond Sword to our Fake Player
  * Asserts that both the sword is enchanted and that the player has it equipped in their main hand
  */
  giveSword(): void {
    const excalibur = new ItemStack(MinecraftItemTypes.DiamondSword, 1);
    const enchantments = excalibur.getComponent(ItemComponentTypes.Enchantable);
    const lootingEnchant = EnchantmentTypes.get(MinecraftEnchantmentTypes.Looting);

    const inventory = fPlayer.getComponent(EntityComponentTypes.Inventory)?.container;

    if (inventory) {
      for (let slot = 0; slot < inventory.size; slot++) {
        inventory.setItem(slot, new ItemStack(MinecraftItemTypes.Barrier, 1));
      }

      test.assert(
        inventory.emptySlotsCount === 0,
        'Player inventory has free space, how?',
      );
    } else {
      test.fail('Player has no inventory, how?');
    }

    if (enchantments) {
      enchantments.addEnchantment({ type: lootingEnchant!, level: 3 });
      test.assert(
        enchantments.hasEnchantment(lootingEnchant!),
        'Could not add Looting Enchantment to Sword',
      );
    } else {
      test.fail('Sword could not be Enchanted, how?');
    }

    const equipment = fPlayer.getComponent(EntityComponentTypes.Equippable);

    if (equipment) {
      equipment.setEquipment(EquipmentSlot.Mainhand, excalibur);
      test.assert(
        equipment.getEquipment(EquipmentSlot.Mainhand)?.typeId === MinecraftItemTypes.DiamondSword,
        `Could not equip the Sword to the Simulated Player`,
      );
    } else {
      test.fail('Player has no equipment, how?');
    }
  },

  /**
         * Counts the total amount of sand within the chamber at a given moment
         * Removes all items as it processes
         */
  countSand(): number {
    const center: Vector3 = test.worldLocation({ x: 2, y: 2, z: 2 });
    const items: Entity[] = test.getDimension().getEntities({
      type: 'minecraft:item',
      location: center,
      maxDistance: 4,
    });

    let total = 0;

    for (const item of items) {
      const itemStack = item.getComponent(EntityComponentTypes.Item)?.itemStack;

      if (itemStack?.typeId === MinecraftItemTypes.Sand) {
        total += itemStack.amount;
      }

      void item.remove(); // always clean up the trash, doing this now saves a costly call later
    }

    return total;
  },
});
