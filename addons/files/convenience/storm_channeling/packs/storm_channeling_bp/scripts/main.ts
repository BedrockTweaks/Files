import {
  type Entity,
  EntityComponentTypes,
  type ItemStack,
  ItemComponentTypes,
  Player,
  system,
  WeatherType,
  world,
} from '@minecraft/server';

const TRIDENT = 'minecraft:trident';
/** Durability a storm takes from the trident. */
const COST = 150;
/** Identifies a trident across a throw. */
const ID = 'bt_c_sc:id';
/** World property holding the durability a thrown trident owes, followed by its ID. */
const DEBT = 'bt_c_sc:debt:';

/** World property tracking thunder, which the API does not expose for reading. */
export const THUNDERING = 'bt_c_sc:thundering';

/** The trident each player last released, as it was before the throw. */
const released = new Map<string, ItemStack>();

function hasChanneling(item: ItemStack): boolean {
  return item.getComponent(ItemComponentTypes.Enchantable)?.getEnchantment('channeling') !== undefined;
}

/** A storm needs the durability left after the throw to cover its cost and one more use. */
function canPay(item: ItemStack): boolean {
  const durability = item.getComponent(ItemComponentTypes.Durability);

  return durability !== undefined && durability.maxDurability - durability.damage - 1 > COST;
}

/** Charges any trident in the inventory that owes durability. */
function collect(player: Player): void {
  const container = player.getComponent(EntityComponentTypes.Inventory)?.container;

  if (!container) {
    return;
  }

  for (let slot = 0; slot < container.size; slot++) {
    const item = container.getItem(slot);

    if (item?.typeId !== TRIDENT) {
      continue;
    }

    const key = DEBT + String(item.getDynamicProperty(ID));
    const debt = world.getDynamicProperty(key);
    const durability = item.getComponent(ItemComponentTypes.Durability);

    if (typeof debt !== 'number' || !durability) {
      continue;
    }

    world.setDynamicProperty(key, undefined);
    durability.damage = Math.min(durability.damage + debt, durability.maxDurability);
    container.setItem(slot, item);
  }
}

function strike(trident: Entity, owner: Player, item: ItemStack): void {
  world.setDynamicProperty(THUNDERING, true);
  trident.dimension.setWeather(WeatherType.Thunder);

  // Lightning cannot exist above the height limit, and a bolt below it could hit the thrower.
  for (const player of trident.dimension.getPlayers()) {
    player.playSound('ambient.weather.thunder');
    player.playSound('ambient.weather.lightning.impact');
  }

  if (item.getComponent(ItemComponentTypes.Durability)?.unbreakable) {
    return;
  }

  world.setDynamicProperty(DEBT + String(item.getDynamicProperty(ID)), COST);

  // A creative player keeps the trident while the thrown one flies.
  if (owner.isValid) {
    collect(owner);
  }
}

/** Starts a storm once a thrown trident climbs above the height limit. */
function track(trident: Entity): void {
  if (!trident.isValid) {
    return;
  }

  const owner = trident.getComponent(EntityComponentTypes.Projectile)?.owner;

  if (!(owner instanceof Player)) {
    return;
  }

  const item = released.get(owner.id);

  released.delete(owner.id);

  if (
    !item
    || !hasChanneling(item)
    || !canPay(item)
    || trident.dimension.id !== 'minecraft:overworld'
  ) {
    return;
  }

  const id = system.runInterval(() => {
    const flying = trident.isValid && world.getDynamicProperty(THUNDERING) !== true;
    const above = flying && trident.location.y > trident.dimension.heightRange.max;

    if (flying && !above && trident.getVelocity().y > 0) {
      return;
    }

    system.clearRun(id);

    if (above) {
      strike(trident, owner, item);
    }
  });
}

// Marked while charging, so the thrown trident and the one that comes back share the ID.
world.afterEvents.itemStartUse.subscribe(({ source, itemStack }) => {
  if (itemStack.typeId !== TRIDENT || !hasChanneling(itemStack) || itemStack.getDynamicProperty(ID) !== undefined) {
    return;
  }

  const container = source.getComponent(EntityComponentTypes.Inventory)?.container;
  const item = container?.getItem(source.selectedSlotIndex);

  if (item?.typeId !== TRIDENT) {
    return;
  }

  item.setDynamicProperty(ID, `${Date.now().toString(36)}-${Math.random().toString(36).slice(2)}`);
  container?.setItem(source.selectedSlotIndex, item);
});

world.afterEvents.itemReleaseUse.subscribe(({ source, itemStack }) => {
  if (itemStack?.typeId === TRIDENT) {
    released.set(source.id, itemStack);
  }
});

// The thrown trident spawns before the release event, and has left the thrower a tick later.
world.afterEvents.entitySpawn.subscribe(({ entity }) => {
  if (entity.typeId === 'minecraft:thrown_trident') {
    system.run(() => track(entity));
  }
});

world.afterEvents.playerInventoryItemChange.subscribe(({ player, itemStack }) => {
  if (itemStack?.typeId === TRIDENT) {
    collect(player);
  }
});

world.afterEvents.weatherChange.subscribe(({ dimension, newWeather }) => {
  if (dimension === 'minecraft:overworld' || dimension === 'overworld') {
    world.setDynamicProperty(THUNDERING, newWeather === WeatherType.Thunder);
  }
});
