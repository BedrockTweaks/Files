# Mini Blocks

One Bedrock Core workspace builds the Mini Blocks, More Mob Heads, Wandering Trades, and Hermit Trades packs.

| Pack | Content |
| --- | --- |
| `mini_blocks_bp` + `mini_blocks_rp` | Miniblock definitions, placement, models, and textures |
| `mini_blocks_recipes` | Miniblock stonecutter recipes |
| `more_mob_heads_bp` + `more_mob_heads_rp` | Mob-head definitions, resources, and drops |
| `hermit_heads_bp` + `hermit_heads_rp` | Hermit-head definitions and resources |
| `wandering_trades` | Miniblock trader offers |
| `hermit_trades` | Hermit-head trader offers |
| `combined_trades` | Both offer pools in one trader table |

Generators live beside their outputs inside `packs/`. Shared generation functions are imported from the pack that owns that responsibility. Generators import document types from `@bedrock-core/bedrock-types`. Batch exports use `ManyTemplate` from the Builder generator.

`data/catalog.json` is a flat array of miniblocks, mob heads, and Hermit heads. Each entry supplies its ID, kind, name, and any recipe, trader offer, or nonstandard texture dimensions the pack templates need. A mob's shared loot modifier is stored once on the first head it can drop.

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

Each pack declares its dependencies in `manifest.json`. Mini Blocks starts at the recipes pack, and each trader pack depends on the content it offers. The add-on catalog declares `combined_trades_bp` as the combination for Wandering Trades and Hermit Trades.

Test builds write to `build/test/`. Their manifests extend the production manifests and select the test entry points.

## Vanilla mob heads

Use `more_mob_heads_bp` with one resource pack. `more_mob_heads_rp` gives
each head the classic cube with its own skin. `mmh_v2` uses head shapes and
textures based on the vanilla mobs. Both resource packs provide the same
geometry IDs and texture keys, so switching visuals preserves items and blocks.

Edit v2 models in `packs/mmh_v2/models/blocks/`. The
`data/mob-head-models.json` map assigns heads to source models. Builder
generates an entry under each head ID, so heads can share a source model.
The models preserve the samples' cube sizes, inflation, relative part positions,
and local rotations. A shared translation places each head's base on the block
floor; `head_root` controls whole-model rotation. Vanilla UVs are retained, with
atlas coordinates for layered meshes. Texture overrides live in `textures/terrain_texture.json`;
composed layers and dyed sheep textures live in `textures/mob_head/` inside the variant.

Illusioner uses the evoker head as its Bedrock base. The Killer Bunny uses the
white rabbit base, and the jeb_ sheep has a static white fleece.

## Mob head gallery

Run `yarn build:test` to enable the gallery commands in
`build/test/more_mob_heads_bp`. Use that behavior pack and one More Mob Heads
resource pack in a test world with cheats and Normal difficulty.

Fly above an empty area and run `/mobheads:gallery` as an operator. The command
spawns vanilla comparison mobs and armor stands wearing and holding the catalog
heads. Each display has a stone button that equips the head in all three slots.

Use `/mobheads:gallery wolf` to build only matching heads,
`/mobheads:gallerygoto blue_axolotl` to visit a display, and
`/mobheads:galleryclear` to remove the gallery, its entities, and ticking areas.
Clear the current gallery before building another. The full gallery occupies
140 by 135 blocks. Cleanup clears the generated volume, including blocks added
inside it after creation.

Illusioner and Killer Bunny displays label their evoker and white rabbit
references. Wither projectile heads use a labeled wither reference because
Bedrock does not support summoning those projectiles as stationary specimens.
The gallery labels a reference when its spawn events produce a different variant.

Refresh the vanilla spawn data with `yarn gallery:prepare "C:/path/to/bedrock-samples"`.

## Source data

Run `yarn data:prepare` in this workspace to regenerate `data/catalog.json` and `data/drop-coverage.json` from the saved Vanilla Tweaks data and texture registry in `data/upstream/`.

```powershell
yarn data:prepare "C:/path/to/VanillaTweaks_UNZIP_ME.zip"
```

Pass a Vanilla Tweaks archive to update the saved source and regenerate the catalog. Preparation fetches textures whose dimensions are missing from the registry. Run `yarn assets:fetch` to verify or fetch the pack PNGs.

The trader templates import the pinned Bedrock table from `data/upstream/wandering-trader.json`. Update its source tag and commit, then run `yarn data:prepare --refresh-trader` to refresh the table.

## Current coverage

The catalog contains 209 miniblocks, 209 mob heads, and 29 Hermit heads. It supplies 209 stonecutter recipes and 190 miniblock plus 29 Hermit trades.

More Mob Heads adds drops alongside vanilla loot for 82 mob tables. Core evaluates ordered variants, conditional skins, and the original chances for an unenchanted weapon and Looting I through III. Exact names select the Toast rabbit and jeb_ sheep pools. Sheep color tables retain their individual chances. Villager professions use the current Bedrock villager and zombie villager entities. The Killer Bunny variant remains exclusive to Java.

Bee and wolf anger follows vanilla component-group transitions with a persistent entity tag. A mob already angry when the pack is first enabled can use its calm head until its next anger transition. Run `yarn assets:fetch mob_head` to verify or fetch the mob-head textures.

Mini Blocks, Mob Heads, and Hermit Heads can be placed as blocks or equipped in the head slot. Texture filenames use their catalog IDs.

The native trader presets select 15 miniblock offers and 2 Hermit offers. Variable offer counts, additional placement backends, and complete variant-drop parity are not implemented. Client rendering and interaction require in-game checks.

## Attribution

See [credits.txt](licenses/credits.txt) for attribution and upstream notices.
