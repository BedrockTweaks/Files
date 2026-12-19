# Mini Blocks

One @bedrock-core workspace builds the Mini Blocks, More Mob Heads, Wandering Trades, and Hermit Trades packs.

| Pack | Content |
| --- | --- |
| `mini_blocks_bp` + `mini_blocks_rp` | Mini Blocks, placement, models, textures and guide |
| `mini_blocks_recipes_bp` | Stonecutter recipes |
| `more_mob_heads_bp` + `more_mob_heads_rp` | Mob heads, drops, guide and two visual styles |
| `hermit_heads_bp` + `hermit_heads_rp` | Hermit Heads, models, textures and guide |
| `wandering_trades_bp` | Mini Block trader offers |
| `hermit_trades_bp` | Hermit Head trader offers |
| `combined_trades_bp` | Both offer pools in one trader table |

Generators live beside their outputs inside `packs/`. Shared generation functions are imported from the pack that owns that responsibility. Generators import document types from `@bedrock-core/bedrock-types`. Batch exports use `ManyTemplate` from the Builder generator.

`data/catalog.json` is a flat array of miniblocks, mob heads, and Hermit heads. Each entry supplies its ID, kind, name, and any recipe, trader offer, or nonstandard texture dimensions the pack templates need. A mob's shared loot modifier is stored once on the first head it can drop.

Project imports use `@/data/*` and one `@/<pack_directory>/*` alias per pack, defined in `tsconfig.json`.

## Build and check

Follow the [addon setup](../../../../CONTRIBUTING.md#addons-yarn-monorepo-packages), then run these commands from the Files repository root.

```powershell
yarn workspace @bedrock-tweaks/mini_blocks build
yarn workspace @bedrock-tweaks/mini_blocks package
yarn workspace @bedrock-tweaks/mini_blocks typecheck
yarn workspace @bedrock-tweaks/mini_blocks lint
yarn workspace @bedrock-tweaks/mini_blocks test
yarn workspace @bedrock-tweaks/mini_blocks test:mc
```

The build writes each pack to `build/<pack>/`. The package command uses BDS Runner to write `dist/<pack>/<pack>.brpak` for every pack. The shared UI resource pack is stored in `addons/dependencies/bedrock_core_ui_rp.mcpack`. Run `yarn package:addons` from the Files root to build the addons and verify their dependencies.

Each pack declares its dependencies in `manifest.json`. Mini Blocks starts at the recipes pack, and each trader pack depends on the content it offers. The add-on catalog declares `combined_trades_bp` as the combination for Wandering Trades and Hermit Trades.

Test builds write to `.cache/test/` with the combined trader table. The individual trader packs go to `.cache/test-variants/`. Test manifests extend the production manifests and select the test entry points.

## Guides

Each guide lives in its content resource pack under `guides/en_US/`. The owning behavior pack links to that pack and to the shared @bedrock-core UI resource pack 1.17.0.

| Content | Command |
| --- | --- |
| Mini Blocks | `/bt_dc_mini_blocks:guide` |
| Hermit Heads | `/bt_dc_hermit_heads:guide` |
| More Mob Heads | `/bt_dc_mmh:guide` in production and `/mobheads:guide` in test builds |

Recipe and trade packs contain only data. An empty loot table under `loot_tables/<content namespace>/` identifies each acquisition method to its guide. The combined trader pack supplies both trade markers. When the guide opens, the behavior pack selects the compiled edition whose pages match those markers. Pages without `editions` in their front matter appear in every edition.

## More Mob Heads visuals

Select More Mob Heads once in the catalog. In the world's resource pack settings, choose **Classic** for cubes with individual skins or **Vanilla** for shapes and textures based on the mobs. Both visual subpacks share the same block IDs, geometry IDs, texture keys and behavior pack.

Models and textures live under `packs/more_mob_heads_rp/subpacks/classic/` and `packs/more_mob_heads_rp/subpacks/vanilla/`. The vanilla `models/blocks/` directory holds the source models. The `data/mob-head-models.json` map assigns heads to source models. Builder generates an entry under each head ID, so heads can share a source model.
The models preserve the samples' cube sizes, inflation, relative part positions,
and local rotations. A shared translation places each head's base on the block
floor. `head_root` controls whole-model rotation. Vanilla UVs are retained, with
atlas coordinates for layered meshes. Texture overrides live in `textures/terrain_texture.json`.
Composed layers and dyed sheep textures live in `textures/mob_head/` inside the variant.

Illusioner uses the evoker head as its Bedrock base. The Killer Bunny uses the
white rabbit base, and the jeb_ sheep has a static white fleece.

## Mob head test chests

Run `yarn build:test` and use the behavior pack in
`.cache/test/more_mob_heads_bp` with the matching More Mob Heads and shared UI resource packs.
Face an open area and run `/mobheads:chests` as an operator to place
one of each More Mob Heads item in chests in front of you.

## Source data

Run `yarn data:prepare` in this workspace to regenerate `data/catalog.json` and `data/drop-coverage.json` from the saved Vanilla Tweaks data and texture registry in `data/upstream/`.

```powershell
yarn data:prepare "C:/path/to/VanillaTweaks_UNZIP_ME.zip"
```

Pass a Vanilla Tweaks archive to update the saved source and regenerate the catalog. Preparation fetches textures whose dimensions are missing from the registry. Run `yarn assets:fetch` to verify or fetch the pack PNGs. The source and local checksums for customized textures are pinned in `data/upstream/texture-overrides.json`.

The trader templates import the pinned Bedrock table from `data/upstream/wandering-trader.json`. Update its source tag and commit, then run `yarn data:prepare --refresh-trader` to refresh the table.

## Current coverage

The catalog contains 305 miniblocks, 209 mob heads, and 29 Hermit heads. It supplies 301 stonecutter recipes and 190 miniblock plus 29 Hermit trades.

More Mob Heads adds drops alongside vanilla loot for 82 mob tables. Core evaluates ordered variants, conditional skins, and the original chances for an unenchanted weapon and Looting I through III. Exact names select the Toast rabbit and jeb_ sheep pools. Sheep color tables retain their individual chances. Villager professions use the current Bedrock villager and zombie villager entities. The Killer Bunny variant remains exclusive to Java.

Bee and wolf anger follows vanilla component-group transitions with a persistent entity tag. A mob already angry when the pack is first enabled can use its calm head until its next anger transition. Run `yarn assets:fetch mob_head` to verify or fetch the mob-head textures.

Mini Blocks, Mob Heads, and Hermit Heads can be placed as blocks or equipped in the head slot. Texture filenames use their catalog IDs.

The native trader presets select 15 miniblock offers and 2 Hermit offers. Variable offer counts, additional placement backends, and complete variant-drop parity are not implemented. Client rendering and interaction require in-game checks.

## Attribution

See [credits.txt](licenses/credits.txt) for attribution and upstream notices.
