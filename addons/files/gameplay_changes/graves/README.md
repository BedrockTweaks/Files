# Graves

Work in progress. Graves is not available for download yet.

When you die, a grave keeps everything — inventory, armor, offhand and XP. It
never burns, never explodes, floats on lava, and gets rescued from the void.

- **Interact** — opens the grave like a chest; it disappears once emptied.
- **Top inventory button** — moves everything that fits into your inventory; overflow stays in the grave.
- **Sneak + interact** — everything straight back into its original slots.
- **Hit it twice** — scatters the contents on the ground.

The XP bottle shows the complete levels represented by the stored experience.

Only the owner can open a grave, unless grave robbing is enabled or the opener
holds a grave key (consumed on use).

Your own graves show as waypoints on the locator bar (owner only, both a
server-wide and a per-player toggle).

## Commands

| Command | Who | What |
| --- | --- | --- |
| `/bt_gc_graves:graves` | anyone | your grave list |
| `/bt_gc_graves:config` | anyone | settings |
| `/bt_gc_graves:guide` | anyone | in-game guide |
| `/bt_gc_graves:gravekey [player] [amount]` | operator | hand out grave keys |
| `/bt_gc_graves:gravesadmin <action>` | operator | panel, purge, enable/disable |

## Development

```bash
yarn run watch  # live recompilation
yarn run build
yarn run package # build BRPAK archives in dist/
yarn run lint
yarn run typecheck
yarn run test   # the GameTest suite, headless on a dedicated server
```

- Run a build once after cloning so the generated i18n/guides modules exist.
- `yarn test` boots the dedicated server shared by the repository, pinned in
  `bds-runner.json` at the repository root, so the first run is slow and needs
  network. `yarn gametest --tag graves_placement` runs one group; add
  `--keep-alive` to join the server and inspect the plots. See
  `packs/BP/scripts/tests/index.ts` for the tags.
- Install the shared [Core UI resource pack](../../../dependencies/bedrock_core_ui_rp.mcpack) (1.17.0) in your test world.
- `config.mts` defines Builder profiles. Production packs go to `build/gc_graves_bp`
  and `build/gc_graves_rp`. The test build writes to `.cache/test/`.
  Development profiles export to Minecraft development pack directories.
  The generated cross-addon API package is written to `.cache/api/`.
- Screen sources live in `packs/RP/ui/`, translations in `packs/RP/texts/`, and guides in `packs/RP/guides/`.
  Builder generates editor declarations and caches under `.bedrock-core/`.
- The grave entity is unkillable by design; the only removal path is
  `entity.remove()` — never `/kill`, never `runCommand('kill ...')`.
- `scripts/storage/documents.ts` declares the entity documents, world grave
  directory and world state. The directory keeps graves discoverable while
  their entities are unloaded; entity documents allow recovery on chunk load.
- `scripts/main.ts` initializes registration, documents and gameplay listeners.
  `ui/navigation.tsx` opens the list, detail and administration screens.
- `grave_container.screen.tsx` owns the 41 inventory cells. Container callbacks
  update item totals and award XP when emptied; framework protocol slots are
  excluded from inventory operations.

## Placement extensions

Operators can edit **Extra Impenetrable Blocks** and **Extra Repelling Entities**
in settings. IDs without a namespace use `minecraft:`.

Other add-ons can import `API` from `@bedrock-tweaks/graves` and call
`API.registerImpenetrable({ ids })` and `API.registerRepelling({ ids })`.
Declare `{ "module_name": "@bedrock-tweaks/graves" }` in the consumer's manifest
dependencies so Builder generates the client bindings.
Registration deduplicates IDs and returns the runtime set size. Register on each
world session; operator lists are persisted by the config app.

The block tag `bt:gc_graves.impenetrable` prevents placement in that block.
The entity tag `bt:gc_graves.repelling` prevents sharing that entity's block cell.
