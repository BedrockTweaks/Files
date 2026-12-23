# Rotation Wrenches

Craft a wrench and use it on a block to turn it.

| Add-on | Rotates |
| --- | --- |
| Redstone Rotation Wrench | repeaters, comparators, observers, pistons, dispensers, droppers, hoppers, crafters |
| Terracotta Rotation Wrench | the 16 glazed terracotta blocks |

Both add-ons use the same wrench, provided by the Rotation Wrench packs they
depend on. Sneak to leave the block as it is. Extended pistons do not rotate.

## Recipe

`G` gold ingot, `I` iron ingot.

```
. G .
. G G
I . .
```

## Credits

Ported from the Vanilla Tweaks rotation wrench data packs. Redstone and
Terracotta Rotation Wrench textures by Goopy25.

## Development

```bash
yarn run build    # packs in build/
yarn run test     # rotation tables
yarn run test:mc  # GameTests on a dedicated server
yarn run lint
yarn run typecheck
```
