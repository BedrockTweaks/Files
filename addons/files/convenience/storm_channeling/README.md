# Storm Channeling

Start a thunderstorm with a Channeling trident. Throw it in the overworld so
that it climbs above the height limit (y 320). The storm begins as it crosses the
limit, and takes 150 durability from it when it returns to an inventory.

The trident needs Channeling and at least 152 durability, and it has no effect
during a thunderstorm.

Lightning cannot strike above the height limit, so the storm opens with thunder
sounds.

## Credits

Ported from the Vanilla Tweaks Storm Channeling data pack.

## Development

```bash
yarn run build    # pack in build/
yarn run test:mc  # GameTests on a dedicated server
yarn run lint
yarn run typecheck
```
