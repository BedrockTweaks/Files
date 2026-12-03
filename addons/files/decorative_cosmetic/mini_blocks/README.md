# Mini Blocks

One Bedrock Core workspace builds the Mini Blocks, More Mob Heads, Wandering Trades, and Hermit Trades packs.

| Pack | Content |
| --- | --- |
| `mini_blocks_bp` + `mini_blocks_rp` | Miniblock definitions, placement, models, and textures |
| `mini_blocks_recipes` | Miniblock stonecutter recipes |
| `mob_heads_bp` + `mob_heads_rp` | Mob-head definitions, resources, and drops |
| `hermit_heads_bp` + `hermit_heads_rp` | Hermit-head definitions and resources |
| `wandering_trades` | Miniblock trader offers |
| `hermit_trades` | Hermit-head trader offers |
| `combined_trades` | Both offer pools in one trader table |

Generators live beside their outputs inside `packs/`. Shared generation functions are imported from the pack that owns that responsibility. Generators import document types from `@bedrock-core/bedrock-types`. Batch exports use `ManyTemplate` from the Builder generator.

`data/` holds the normalized catalog, recipes, trade pools, texture checksums, pinned vanilla snapshots, and source metadata. Textures are stored only in their owning resource packs. Head item IDs have separate namespaces from miniblocks.

Project imports use `@/data/*` and one `@/<pack_directory>/*` alias per pack, defined in `tsconfig.json`.

## Build and check

Run from the repository root:

```powershell
yarn workspace @bedrock-tweaks/mini_blocks build
yarn workspace @bedrock-tweaks/mini_blocks package
yarn workspace @bedrock-tweaks/mini_blocks typecheck
yarn workspace @bedrock-tweaks/mini_blocks lint
yarn workspace @bedrock-tweaks/mini_blocks test
yarn workspace @bedrock-tweaks/mini_blocks test:mc
```

The build writes individual packs to `build/library/`. The package command runs the BDS Runner optimizer and writes one directory per pack to `dist/` with its manifest at the root.

Each pack declares its dependencies in `manifest.json`. Mini Blocks starts at the recipes pack, More Mob Heads starts at its behavior pack, and each trader pack depends on the content it offers. The add-on catalog declares `combined_trades_bp` as the combination for Wandering Trades and Hermit Trades.

GameTest builds write to `build/test/` and use a separate manifest and entry point.

## Source data

Run these commands from this workspace to import a Vanilla Tweaks bundle containing the four features:

```powershell
yarn import:vt "C:/path/to/VanillaTweaks_UNZIP_ME.zip"
yarn assets:fetch
yarn loot:prepare
```

The importer reads the archives as data. It does not execute their functions. `data/upstream/vanilla-tweaks.json` records archive checksums and versions. Bedrock item aliases live in `data/bedrock-items.json`. `loot:prepare` uses the exact Mojang sample commit in `data/upstream/sources.json`.

## Current coverage

The catalog contains 209 miniblocks, 209 mob heads, and 29 Hermit heads. It supplies 209 stonecutter recipes and 190 miniblock plus 29 Hermit trades.

More Mob Heads adds drops alongside vanilla loot for 82 mob tables. Core evaluates ordered variants, conditional skins, and the original chances for an unenchanted weapon and Looting I through III. Exact names select the Toast rabbit and jeb_ sheep pools. Sheep color tables retain their individual chances. Villager professions use the current Bedrock villager and zombie villager entities. The Killer Bunny variant remains exclusive to Java.

Bee and wolf anger follows vanilla component-group transitions with a persistent entity tag. A mob already angry when the pack is first enabled can use its calm head until its next anger transition. `data/drop-coverage.json` lists supported mobs. The Java root tables and their referenced subtables are in `data/upstream/`. Run `yarn assets:fetch mob_head` to verify or fetch just the mob-head textures.

Mini Blocks, Mob Heads, and Hermit Heads can be placed as blocks or equipped in the head slot. Texture filenames use their catalog IDs.

The native trader presets select 15 miniblock offers and 2 Hermit offers. Variable offer counts, additional placement backends, and complete variant-drop parity are not implemented. Client rendering and interaction require in-game checks.

## Attribution

See [credits.txt](licenses/credits.txt) for attribution and upstream notices.
