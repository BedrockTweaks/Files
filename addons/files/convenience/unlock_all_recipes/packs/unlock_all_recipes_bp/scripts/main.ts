import { type Player, system, world } from '@minecraft/server';

/** The Script API has no recipe book method, so this runs the command. */
function unlockRecipes(player: Player): void {
  player.runCommand('recipe give @s *');
}

world.afterEvents.playerSpawn.subscribe(({ player, initialSpawn }) => {
  if (initialSpawn) {
    unlockRecipes(player);
  }
});

// A script reload raises no spawn event for the players already in the world.
system.run(() => world.getAllPlayers().forEach(unlockRecipes));
