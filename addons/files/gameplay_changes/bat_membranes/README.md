# Bat Membranes

Disables natural phantom spawning and makes bats drop phantom membranes instead.

Bats killed by a player drop 0 to 1 phantom membranes, with up to one additional membrane per Looting level. The pack respects `doMobLoot` and uses a global loot modifier alongside More Mob Heads.

Natural phantom spawning is disabled through `doInsomnia` when a world loads. To restore it, run `/bt_gc_bat_membranes:uninstall` before removing the pack.

Run `yarn test` for the GameTest suite or `yarn package` to build and optimize the release pack.
