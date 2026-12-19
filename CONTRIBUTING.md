# Contributing Guidelines

**Please note: These guidelines may change at any time. When updates are made, will be notified
through [Discord](https://bedrocktweaks.net/discord). Please ensure you review them before making a contribution.**

Thank you for considering contributing to Bedrock Tweaks! We appreciate your time and effort. Please take a moment to review the following
guidelines before making any contributions.

## Getting Started

To get started with contributing, follow these steps:

1. Fork the repository.
2. Clone the forked repository to your local machine.
3. Install Git LFS if you haven't already (visit <https://git-lfs.com> for installation instructions).
4. Run `yarn install` on the root to install all dependencies.
5. Run `git config core.hooksPath .githooks` to enable Git pre-commit linting hooks.
6. Run `git lfs install` to set up Git LFS for your repository.
7. Create a new branch for your changes.
8. Make your desired changes.

Before making a pack make sure:

- There is not an existing [Pull Request](https://github.com/BedrockTweaks/Files/pulls) for the same pack.
- The pack is a confirmed [Issue](https://github.com/BedrockTweaks/Files/issues) or [Discussion](https://github.com/BedrockTweaks/Files/discussions)

9. Test your changes thoroughly.

Pack testing requirements:

- Pack compiles without errors (run `yarn build` from addon directory if applicable).
- The pack works correctly in-game.
- For consoles, you can test by joining a world with the pack applied hosted in another device (phone/computer) in the same network.
- At least one device must be tested.

11. Commit your changes with the following format.
12. Push your changes to your forked repository.
13. Submit a pull request with the following format to the main repository.

## Project structure

The root `package.json` configures the Yarn 4 workspaces and shared commands. Each addon category registers its child workspaces in its own `package.json`.

| Path | Contents |
| --- | --- |
| `addons/files/<category>/<addon>/` | Addon workspaces |
| `addons/dependencies/` | Ready-to-use shared Minecraft packs, one `.mcpack` file per dependency |
| `resource_packs/files/` and `crafting_tweaks/files/` | Static pack files |
| `packs.json` inside each section | The catalog for that section |
| `tools/` and `out/` | Repository scripts and generated reports |

## Style Guide

As a base we use the [Bedrock Wiki Style Guide](https://wiki.bedrock.dev/meta/style-guide.html#top) with some extras and modifications.

We discourage the use of deprecated code and carefully review the use of experimental code.

### Files, Folders and Namespaces

| Concept              | Example Identifier            |
|----------------------|-------------------------------|
| Bedrock Tweaks       | BT                            |
| Vanilla Tweaks       | VT                            |
| Behavior Pack        | BP                            |
| Resource Pack        | RP                            |
| Crafting Tweak       | CT                            |
| Geometry             | dragon.geo.json               |
| Geometry ID          | geometry.bt_dragon            |
| Animation            | dragon.animation.json         |
| Animation RP ID      | animation.rp.bt.dragon_fly    |
| Animation BP ID      | animation.bp.bt.dragon_fly    |
| Animation Controller | dragon.ac.json                |
| AC RP ID             | animation.rp.bt.dragon_flight |
| AC BP ID             | animation.bp.bt.dragon_flight |
| RP Entity            | dragon.entity.json            |
| BP Entity            | dragon.json                   |
| ID                   | bt:md.dragon *                |
| Item                 | dragon_tooth.item.json        |
| Attachable           | dragon_tooth.attachable.json  |
| Client Biome         | dragon.client_biome.json      |  
| Render Controller    | dragon.rc.json                |
| Loot Table           | dragon.loot.json              |
| Recipe               | dragon_saddle.recipe.json     |
| Spawn Rules          | dragon.spawn.json             |
| Trade Table          | dragon.trade.json             |
| Particles            | dragon_magic.particle.json    |
| Texture              | dragon.png                    |

\* md refers to the pack name initials, in this example "**M**agical **D**ragons", another example would be `bt:mb.ancient_debris` Bedrock
Tweaks Mini Blocks Ancient Debris.

Crafting Tweaks should be in a directory with the packs name inside the recipes directory to avoid conflicts. You can look at existing packs
for reference.

Vanilla files should not be renamed.

### JSON UI

JSON UI must follow [Bedrock Wiki JSON UI Best Practices](https://wiki.bedrock.dev/json-ui/best-practices.html).

### Pack Priority

Packs in the packs.json are ordered by priority, the higher in the json object the pack is, the higher the priority it has.

`alternate_block_destruction >>> black_nether_bricks >>> lush_grass_all_round`

We can override this priority by adding a priority key in the pack.
Ex: colorful_slimes packs should have more priority than sticky_piston_sides so the sticky piston side texture from the colored slimes
packs is used instead of texture from the sticky piston sides pack.

The pack generator will add the packs to the generated file by priority order. If a file already exists, the generator will skip it to not
add the same file again.

Default priority is 0

### pack_icon.png

You can find in /templates a template with just the border to override on top of the vanilla tweaks icon, and a full template for new packs
or other cases.

If there is need to scale the template use closest neighbor instead of other sampling methods to avoid blurring.

### Formatting

JSON, JS and TS files should be formatted using 1 tab with size 4 for indentation.

Repository tools use two spaces in JS and TS files to match their ESLint config. Addons can define their own JS and TS formatting rules.

### Addons (Yarn Monorepo Packages)

Use Node.js 26.15.1 or later and Yarn 4.14.1. From the repository root, run `git lfs pull` for textures and icons and `yarn install --immutable` for workspace dependencies, including `@bedrock-core`.

**Creating a new addon:**

Addons are built on the [bedrock-core](https://bedrock-core.drav.dev/) stack. Scaffold them with the repo wrapper around its CLI:

1. Run `yarn run create` from the repo root for interactive category, name, author, description, preset and installation prompts. For command-line use, run `yarn run create <category> <addon_name> [--author <name>] [description...] --yes` (example: `yarn run create gameplay_changes my_addon When you die, a grave saves all your drops. --yes`)
2. It scaffolds `addons/files/<category>/<addon_name>/` with creator `bt` and namespace `bt_<category_initials>_<addon_name>` (example: `bt_gc_graves`), credits you as the author (your git user.name, or `--author`) in `config.json`, the manifests and the bedrock-core addon list (`Bedrock Tweaks, <author>`), adapts the package to the monorepo (`@bedrock-tweaks/<addon_name>`, private, no addon-local yarn files) and registers it in the category workspaces
3. Run `yarn install` at the root, then build the addon from its directory
4. Add `{ "path": "<addon_name>/<built_pack>" }` to the category in `addons/packs.json`. Choose a built folder under `build/` for each selectable option. Keep dependencies in the pack manifests.
5. Use the latest stable Minecraft module versions and `min_engine_version`; experimental/beta APIs are not accepted

**Development workflow:**

Run these commands from the addon directory.

- **Watch mode** (live recompilation): `yarn run watch`
- **Build once**: `yarn run build`
- **Lint addon**: `yarn run lint` (runs `eslint .`)

From the root directory, use these commands to manage the entire monorepo:

- **Build all addons**: `yarn build`
- **Prepare the local API catalog**: `yarn package:addons`
- **Check an existing build**: `yarn verify:addons`
- **Lint all addons**: `yarn lint`
- **Typecheck all addons**: `yarn typecheck`
- **Test all packages**: `yarn test`

**Before submitting PR:**

- Lint the addon from its directory: `yarn run lint`
- Bump the addon version in its `package.json` and BP/RP `manifest.json` (addons do not set versions in `addons/packs.json` — the version is inferred from the pack itself)
- Test the addon in-game on at least 1 device

#### Addon packaging

`yarn package:addons` runs each addon's `package` script and verifies the results. Builder writes loose production files into `build/<pack>/` and BDS Runner writes `dist/<pack>/<pack>.brpak`. Keep test outputs under `.cache/`.

Place shared packs directly in `addons/dependencies/` as finished `.mcpack` files. Each archive needs a root `manifest.json`. For example, `bedrock_core_ui_rp.mcpack` supplies the shared UI textures. The API matches the UUID and version in that manifest against the dependencies declared by other packs. Use the archive filename without the extension as a unique folder name. The API includes the contents once under that folder when a selection requires the pack. Shared packs have no entry in `addons/packs.json`.

The root command shares the BDS cache in `.bds/` unless `BC_BDS_HOME` selects another location. The BRPAK optimizer uses stable Bedrock Dedicated Server 1.26.70.3. Use a client that supports BRPAK for import tests.

Run `yarn package:addons --stage <new-directory>` to prepare a deployment. The parent directory must exist. The verifier checks the catalog, BRPAK manifests and UUID/version dependencies before copying only the catalog, loose manifests, icons and archives.

The deploy workflow builds and syncs addons when `FILES_BUILD_ADDONS` is `true`. Resource packs and crafting tweaks sync independently.

#### GameTests

The nearest `bds-runner.json` pins the Bedrock Dedicated Server build. The server cache, worlds, and logs live under `.bds/`.

Run these commands from the repository root to inspect or cache the server and run an addon's GameTests.

```bash
yarn bc-bds where
yarn bc-bds fetch
yarn workspace @bedrock-tweaks/graves test
```

Each addon defines its GameTest command in its own `package.json`. In the Graves workspace, run `yarn build:test` followed by `yarn gametest --tag <tag>` to run a single group.

#### Technical Details

- Custom builder plugins must run on Node.js.
- Addons should not have functions, prefer custom commands
- All settings and interactions should be in-game or in server forms
- Addon could have extra commands for quick access if necessary for commodity (for example tpa) but prefer ui, easier for normal users

If you notice any files not following the Style Guide feel free to open a PR.

## Repository tools

Run these commands from the repository root after `yarn install`.

| Command | Purpose |
| --- | --- |
| `yarn run create` | Scaffold an addon and register its workspaces. See [addon setup](#addons-yarn-monorepo-packages). |
| `yarn coverage` | Read built addon names, refresh the README badges and write `out/coverage.json` with Vanilla Tweaks matches, missing packs, and Bedrock-only packs. Run `yarn package:addons` first. |
| `yarn incompatibilities` | Report overlapping resource pack PNGs and write `out/incompatibilities.json`. |
| `yarn lint:tools`, `yarn typecheck:tools`, `yarn test:tools` | Lint, typecheck, and test the tools. |

### Resource pack incompatibility checker

The default scan excludes pack icons and treats identical PNGs and PNGs supplied by two-pack combinations as compatible. The report counts overlaps within mutually exclusive categories separately and lists known compatible overlaps and missing directories. See [pack compatibility](#pack-compatibility) for declaring conflicts and resolutions.

- `yarn incompatibilities --write` adds detected conflicts and removes direct declarations covered by combinations, intentional overlaps, or mutually exclusive categories.
- `yarn incompatibilities --write --prune` also removes direct declarations without a detected PNG conflict. Review the diff for conflicts that involve other asset types.

Both write modes preserve category references and explicit combination resolutions. They skip affected pairs when pack or combination directories are missing. If the report lists a pair under `conditionalResolutions`, record the pair in the larger combination's `resolvesIncompatibilities` before running `--write`.

The checker exits with `0` after a complete scan with no undeclared conflicts, `1` when undeclared conflicts remain, or `2` when the scan is incomplete or fails.

## Git Formats

### Branch Name

```md
<type>/<title>
```

### Commit

```md
<type>(<scope>): <title>
// blank line
<description_commit>
// blank line
```

### Pull Request

#### PR Title

```md
<type>(<scope>): <title>
```

#### Description

```md
<description_pr>

By checking the following boxes with an X, you ensure that:

[ ] The pack was tested ingame in at least one device.
[ ] The pack is an existing BT pack, is a missing pack from VT or is an accepted pack/change in a discussion.
[ ] The pack code follows the style guide.
[ ] The commits follow the contribution guidelines.
[ ] The PR follows the contribution guidelines.

[ ] (Optional) Tested in Windows
[ ] (Optional) Tested in Android
[ ] (Optional) Tested in iOS
[ ] (Optional) Tested in any console
[ ] (Optional) Tested in BDS
```

##### Type tag

Must be one of the following:

- feat: A new feature
  - Only new/missing vanilla tweaks packs or packs accepted in [discussions](https://github.com/BedrockTweaks/Files/discussions) PR's will
    be accepted.
- update: An update to an existing feature
- fix: A bug fix
  - Only PR's from a confirmed [issue](https://github.com/BedrockTweaks/Files/issues) will be accepted.
- chore: Changes to the build process, tools, documentation...

##### Scope tag

Prefer the scope that matches the affected section.

- `rp` for resource packs
- `addons` for addons
- `ct` for crafting tweaks
- `files` for shared tooling, repository-wide changes or changes across sections

##### Title tag

A brief description of the changes. Usually the pack or category name.
Branch Name title and PR title should be the same.

##### Description Commit tag

A detailed description of the changes. Usually the pack description.
Prefer to use bullet points for each change

##### Description PR tag

Contains all the commits descriptions of the PR, the issue or discussion link (if exists), and the checklist.

### Examples

```md
feat/bedrock_edition_title
```

```md
feat(rp): Bedrock Edition Title

Add a Bedrock Edition Logo to the Minecraft Title.
```

```md
update/alternate_bedrock
```

```md
update(rp): Alternate Bedrock

Updated pack to 1.21.0
```

```md
update/terrain
```

```md
update(rp): Terrain

Updated all terrain packs to 1.21.0
```

```md
fix/clearer_water
```

```md
fix(rp): Clearer water

Fixed pack making end sky bright
```

```md
update/mini_blocks
```

```md
update(addons): Mini Blocks

Refresh the Mini Blocks catalog and stonecutter recipes.
```

```md
feat/unpackable_magma
```

```md
feat(ct): Unpackable Magma

Allow magma blocks to be crafted back into magma creams.
```

```md
chore/documentation_update
```

```md
chore(files): documentation update

added README.md
added CONTRIBUTING.md
updated pull_request_template.md
```

## packs.json

Resource packs and crafting tweaks use the [pack schema](schemas/packs.schema.json). Addons use the [addon schema](schemas/addons.schema.json).

An addon entry under `decorative_cosmetic` with `"path": "mini_blocks/mini_blocks_recipes_bp"` points to `addons/files/decorative_cosmetic/mini_blocks/build/mini_blocks_recipes_bp/manifest.json`. Its header supplies the default name, description, version and minimum engine version. Use literal text for selectable packs. The API follows UUID/version dependencies and ignores script module dependencies.

Set an optional `name` to change the catalog title. For example, `{ "path": "mini_blocks/mini_blocks_recipes_bp", "name": "Mini Blocks" }` lists Mini Blocks and includes the stonecutter recipes in the download.

Use the full `category/project/pack` path in incompatibilities and combinations. When the player selects both trader packs, the download replaces them with `decorative_cosmetic/mini_blocks/combined_trades_bp` and follows that pack's dependencies.

```ts
export interface PacksJSON {
  section: Section;
  // Catalog minimum engine version, such as [1, 26, 50]
  version: number[];
  categories: Category[];
  combinations?: Combination[];
  deepMergeFiles?: string[]; // Paths inside the pack, such as /textures/terrain_texture.json
}

export type Section = 'resource_packs' | 'crafting_tweaks';

export interface AddonsJSON {
  section: 'addons';
  categories: (Omit<Category, 'packs'> & { packs: AddonEntry[] })[];
  combinations?: Combination[];
}

export type AddonEntry = Pick<Pack, 'message' | 'priority' | 'disabled' | 'incompatibilities'> & {
  path: string;
};

export interface Category {
  id: string;
  name?: string;
  mutuallyExclusive?: boolean;
  packs: Pack[];
  message?: Message;
}

export interface Message {
  text: string;
  severity: Severity;
}

export type Severity = 'success' | 'info' | 'warn' | 'error' | 'secondary';

export interface Pack {
  id: string;
  name?: string;
  description?: string;
  message?: Message;
  version?: string; // Version of a crafting tweak
  priority?: number; // Higher number, higher priority
  disabled?: boolean;
  incompatibilities?: string[];
}

/**
 * Pack Version is a string as follows: "<pack_version>" for crafting tweaks
 * pack_version is the version of the pack for that minecraft update, each mc update it resets
 * example:
 * (version update)     "1.0.0"
 * (bug fix)            "1.0.1"
 * (pack major revamp)  "2.0.0"
 * (pack improvements)  "2.1.0"
 *
 * An addon's own version and minimum engine version are maintained in its manifests.
 */

export interface Combination {
  // Path to the combination pack
  id: string;
  // Contains an array of <pack_category>/<pack_id> of the packs which make the combination
  combines: string[];
  resolvesIncompatibilities?: [string, string][];
}

```

### Pack Compatibility

- Set `mutuallyExclusive: true` on the category that should allow one pick. The limit is shared by the category's own packs and all descendants. Category IDs with `/` define this hierarchy. For example, `gui/hearts` and `gui/hearts/lgbtq+_pride` share one pick when `gui/hearts` is marked. The highest marked ancestor sets the limit.
- Use `Pack.incompatibilities` to list full `categoryId/packId` paths, such as `utility/mine_progress_bar`. A literal category path ending in `/`, such as `world_of_color/elytra/`, covers every pack in that category and its descendants. All path characters are literal. One declaration covers both directions. The picker shows the conflicting packs and blocks downloading while both are selected.
- Use `Combination.resolvesIncompatibilities` when a combination makes a declared pair compatible. Both paths in each pair must also appear in `combines`. The pair is allowed once every pack in `combines` is selected. Category exclusivity still applies.
- Record intentional PNG overlaps that work without a combination in [`tools/incompatibilities/compatible-overlaps.mts`](tools/incompatibilities/compatible-overlaps.mts). List the two pack or category paths, the exact PNG paths relative to the resource pack root, and why they work together. These entries apply only to the checker's listed files. The picker reads the catalog declarations.

For example, the bamboo plank combination resolves the conflict between Consistent Bamboo Planks and Variated Planks when Old Planks is selected too.

```json
{
  "id": "extras/hierarchy/consistent_oarless_old_variated_bamboo/consistent_old_variated_bamboo",
  "combines": [
    "aesthetic/consistent_bamboo_planks",
    "retro/old_planks",
    "variation/variated_planks"
  ],
  "resolvesIncompatibilities": [
    ["aesthetic/consistent_bamboo_planks", "variation/variated_planks"]
  ]
}
```

After changing resource packs or their compatibility metadata, run the [resource pack incompatibility checker](#resource-pack-incompatibility-checker).

## Development Environment

There is a development environment pointing to the devel branch in <https://dev.bedrocktweaks.net/api/docs>
You can test there the packs, combinations and backend changes before they are published to the main site

## Reporting Issues

Before opening a new issue, please check if there is already an existing issue that addresses your problem in
our [Issues](https://github.com/Bedrock-Tweaks/Bedrock-Tweaks-Files/issues) page. If there isn't, feel free to open a new one on our GitHub
repository. Provide as much detail as possible, including steps to reproduce the issue and any relevant error messages.

## Suggestions

Before suggesting a new feature or improvement, please check if there is already an existing discussion that matches your idea in
our [Discussions](https://github.com/Bedrock-Tweaks/Bedrock-Tweaks-Files/issues/discussions) page. If there isn't, feel free to open a new
discussion on our GitHub repository. Describe your suggestion in as much detail as possible to help us understand your idea.

## License

By contributing to Bedrock Tweaks, you agree that your contributions will be licensed under the [License](LICENSE).

## Discord Role

As a token of our appreciation for your contribution, significant contributors will have a @Contributor role in
the [Discord](https://bedrocktweaks.net/discord). This role comes with some additional perks and recognition within the community.

We appreciate your contributions and look forward to your involvement in Bedrock Tweaks!
