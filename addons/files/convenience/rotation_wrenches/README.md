# Rotation Wrenches

Craft a wrench and use it on a block to turn it.

| Add-on | Rotates |
| --- | --- |
| Redstone Rotation Wrench | repeaters, comparators, observers, pistons, dispensers, droppers, hoppers, crafters |
| Terracotta Rotation Wrench | the 16 glazed terracotta blocks |

Both add-ons use the same wrench, provided by the Rotation Wrench packs they
depend on. Sneak to turn it the opposite way. Extended pistons do not rotate.

Pistons, observers, dispensers and droppers turn a quarter around the axis of the
clicked face, clockwise as seen looking at that face. The face they point to and
the one opposite it leave them as they are.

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
