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
/** Distance from the thrower before lightning strikes, so a throw from the top block stays clear of them. */
const CLEARANCE = 8;
/** Blocks a tick a struck trident flies back at. */
const SPEED = 3;
/** Ticks a struck trident is steered for at most. */
const FLIGHT = 200;
/** Blocks to the side of the thrower a struck trident first flies to. */
const BESIDE = 1.5;
/** Identifies a trident across a throw. */
const ID = 'bt_c_sc:id';
/** World property holding the durability a thrown trident owes, followed by its ID. */
const DEBT = 'bt_c_sc:debt:';

/** World property tracking thunder, which the API does not expose for reading. */
export const THUNDERING = 'bt_c_sc:thundering';

/** The trident each player last released, as it was before the throw. */
const released = new Map<string, ItemStack>();

/** Struck tridents being steered back, by entity ID. */
const returning = new Map<string, { trident: Entity; owner: Player }>();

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

/** A visual bolt on the trident. It can only spawn inside the world, then move above it. */
function bolt(trident: Entity): void {
  const { dimension, location } = trident;

  dimension
    .spawnEntity('minecraft:lightning_bolt', { x: location.x, y: dimension.heightRange.max - 1, z: location.z })
    .teleport(location);
}

/** Stops steering and drops the trident, leaving it to vanilla. */
function release(key: string): void {
  const flight = returning.get(key);

  returning.delete(key);

  if (flight?.trident.isValid) {
    flight.trident.clearVelocity();
  }
}

/**
 * Loyalty only returns a trident that has hit a block, so this steers it into the
 * ground beside the thrower, then at the block under their feet, and lets Loyalty
 * take it from the hit.
 */
function bringBack(trident: Entity, owner: Player): void {
  const key = trident.id;
  let ticks = 0;
  let under = false;

  returning.set(key, { trident, owner });

  const id = system.runInterval(() => {
    if (
      !returning.has(key)
      || ++ticks >= FLIGHT
      || !trident.isValid
      || !owner.isValid
      || owner.dimension.id !== trident.dimension.id
    ) {
      system.clearRun(id);
      release(key);

      return;
    }

    const from = trident.location;
    const to = owner.location;
    // Beside the thrower, on the trident's side, so it does not fly through them.
    const side = under ? 0 : Math.hypot(from.x - to.x, from.z - to.z) || 1;
    const x = to.x + (side ? ((from.x - to.x) / side) * BESIDE : 0) - from.x;
    const y = to.y - 0.5 - from.y;
    const z = to.z + (side ? ((from.z - to.z) / side) * BESIDE : 0) - from.z;
    const distance = Math.hypot(x, y, z);

    if (distance <= 0.5) {
      if (under) {
        system.clearRun(id);
        release(key);
      }

      under = true;

      return;
    }

    const scale = Math.min(SPEED, distance) / distance;

    trident.clearVelocity();
    trident.applyImpulse({ x: x * scale, y: y * scale, z: z * scale });
  });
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
    const rising = flying && trident.getVelocity().y > 0;
    const near = above && owner.isValid && Math.hypot(
      trident.location.x - owner.location.x,
      trident.location.y - owner.location.y,
      trident.location.z - owner.location.z,
    ) < CLEARANCE;

    if (rising && (!above || near)) {
      return;
    }

    system.clearRun(id);

    if (above) {
      strike(trident, owner, item);
      bolt(trident);

      if (item.getComponent(ItemComponentTypes.Enchantable)?.getEnchantment('loyalty') && owner.isValid) {
        bringBack(trident, owner);
      }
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

// Loyalty takes over once a steered trident hits anything.
world.afterEvents.projectileHitBlock.subscribe(({ projectile }) => {
  if (projectile.isValid) {
    returning.delete(projectile.id);
  }
});

world.afterEvents.projectileHitEntity.subscribe(({ projectile }) => {
  if (projectile.isValid) {
    returning.delete(projectile.id);
  }
});

// A thrower who respawns must not have the trident follow them there.
world.afterEvents.entityDie.subscribe(({ deadEntity }) => {
  for (const [key, { owner }] of returning) {
    if (owner.id === deadEntity.id) {
      release(key);
    }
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
