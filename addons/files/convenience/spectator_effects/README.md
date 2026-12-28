# Spectator Effects

Toggle an effect while in spectator mode. Each add-on installs on its own.

| Add-on | Command |
| --- | --- |
| Spectator Night Vision | `/bt_c_snv:night_vision` |
| Spectator Conduit Power | `/bt_c_scp:conduit_power` |

No operator rights or cheats are needed. The effect has no particles, and
leaving spectator mode turns it off.

## Credits

Ported from the Vanilla Tweaks Spectator Night Vision and Spectator Conduit Power
data packs.

## Development

```bash
yarn run build    # packs in build/
yarn run test:mc  # GameTests on a dedicated server
yarn run lint
yarn run typecheck
```
