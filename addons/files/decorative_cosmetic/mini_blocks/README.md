# Mini Blocks

One Bedrock Core workspace generates miniblock, mob-head, and Hermit-head packs. The website catalog is independent of this project.

| Pack | Content |
| --- | --- |
| `content` + `resources` | Miniblock definitions, placement, models, and textures |
| `mini_blocks` | Miniblock stonecutter recipes |
| `mob_heads` + `mob_heads_resources` | Mob-head definitions, resources, and native loot overrides |
| `hermit_heads` + `hermit_heads_resources` | Hermit-head definitions and resources |
| `wandering_trades` | Miniblock trader offers |
| `hermit_trades` | Miniblock and Hermit-head trader offers |

Generators live beside their outputs inside `packs/`. Shared generation functions are imported from the pack that owns that responsibility. Batch templates use `Many` and Minecraft document types. The schema package is pinned to `1.26.50`; shapeless recipes use its specific recipe type, and the model type corrects its numeric-vector declarations.

`data/` holds the normalized catalog, recipes, trade pools, texture checksums, pinned vanilla snapshots, and source metadata. Textures are stored only in their owning resource packs. Head item IDs have separate namespaces from miniblocks.

Project imports use `@data/*` and one `@<pack_directory>/*` alias per pack, defined in `tsconfig.json`.

## Build and check

Run from the repository root:

```powershell
yarn workspace @bedrock-tweaks/mini_blocks build
yarn workspace @bedrock-tweaks/mini_blocks typecheck
yarn workspace @bedrock-tweaks/mini_blocks lint
yarn workspace @bedrock-tweaks/mini_blocks test
yarn workspace @bedrock-tweaks/mini_blocks test:mc
```

The build writes individual packs to `build/library/`, dependency-complete presets to `build/bundles/`, and `.mcaddon` archives to `dist/`. The presets are `mini_blocks`, `more_mob_heads`, `wandering_trades`, `wandering_trades_hermit`, and `all`. Hermit trades supersede ordinary wandering trades when both are requested. More Mob Heads does not install the miniblock base.

`yarn assemble --preset=miniBlocks,mobHeads` assembles a custom combination from the built library. `yarn watch` refreshes the library; run `yarn assemble` to update archives. GameTest builds use a separate manifest and entry point in an isolated `mini-blocks-base` server instance.

## Source data

Run these commands from this workspace to import a Vanilla Tweaks bundle containing the four features:

```powershell
yarn import:vt "C:/path/to/VanillaTweaks_UNZIP_ME.zip"
yarn assets:fetch
yarn loot:prepare
```

The importer reads the archives as data. It does not execute their functions. `data/upstream/vanilla-tweaks.json` records archive checksums and versions. Bedrock item aliases live in `data/bedrock-items.json`. `loot:prepare` uses the exact Mojang sample commit in `data/upstream/sources.json`.

## Current coverage

The catalog contains 209 miniblocks, 192 mob heads, and 29 Hermit heads. It supplies 209 stonecutter recipes and 190 miniblock plus 29 Hermit trades.

37 mob loot definitions have native conversions. Each uses an entity override pointing to a separate loot table containing the original vanilla pools and the added head pool. This avoids collisions where multiple mobs share a vanilla table. `data/drop-coverage.json` lists the 46 remaining conversions, including variant-dependent heads and missing native mappings. Java predicates are retained in `data/upstream/mob-loot.java.json`.

The native trader presets select 15 miniblock offers and 2 Hermit offers. Variable offer counts, wearable head items, additional placement backends, and complete variant-drop parity are not implemented. Client rendering and interaction require in-game checks.

## Attribution

Vanilla Tweaks supplies the catalogs and texture references. The shared head geometry is adapted from [gyver5681/MiniBlocks](https://github.com/gyver5681/MiniBlocks); [gyver5681/MoreMobHeads](https://github.com/gyver5681/MoreMobHeads) is also a source reference. Vanilla entity and loot snapshots come from [Mojang/bedrock-samples](https://github.com/Mojang/bedrock-samples). Notices are in `licenses/`.
