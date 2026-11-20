<p align="center">
    <img src="logo.svg"
        height="130">
</p>

[![Better Stack Badge](https://uptime.betterstack.com/status-badges/v3/monitor/25yg7.svg)](https://uptime.betterstack.com/?utm_source=status_badge)

# Files

The packs source code and directory from <https://bedrocktweaks.net>

## Contact

For any issues, suggestions, or general discussions, feel free to open an issue or start a discussion on our GitHub repository. You can also
reach us through our [Discord](https://bedrocktweaks.net/discord) server.

## Code of Conduct

We are committed to fostering an open and welcoming environment. Please read our [Code of Conduct](CODE_OF_CONDUCT.md) before participating
in or contributing to the project.

## Contributing

For more detailed instructions, please refer to our [Contributing Guidelines](CONTRIBUTING.md).

### Project Structure

This is a **Yarn 4 monorepo** where addons are managed as workspace packages and rest are static files:

```md
├── addons/                      # Yarn workspaces
│   ├── package.json             # Root workspace
│   ├── gameplay_changes/        # Category workspace
│   │   ├── package.json         # Category-level workspace
│   │   └── graves/              # Addon package
│   │       └── package.json
│   └── packs.json               # Addon catalog
├── resource_packs/              # Resource packs
├── crafting_tweaks/             # Crafting tweaks
├── bds-runner.json              # Dedicated server build shared by every addon
├── .bds/                        # Server cache, world and logs (generated)
```

### GameTests

Addons run their GameTests on one Bedrock Dedicated Server shared by the whole repository: the build
is pinned in `bds-runner.json` and the server tree lives in `.bds/`, both at the repository root.

```bash
yarn bds where                # which build is selected and where it lives
yarn bds fetch                # download and cache it
yarn workspace @bedrock-tweaks/graves test
```

Each addon can also be tested from its own directory — `yarn test`, or `yarn gametest --tag <tag>`
for a single group — and still uses the shared server.

### Resource pack incompatibilities

Run `yarn check:incompatibilities` to find packs that contain the same PNG asset path.
A category with `mutuallyExclusive: true` in `resource_packs/packs.json` allows
one pick across its own packs and all subcategories. The checker counts overlaps within
that subtree separately. Pack icons are excluded.
Identical files and files supplied by a two-pack combination are ignored.
Declare remaining conflicts using full `category/pack` IDs or literal category paths
ending in `/` in a pack's `incompatibilities` list. One declaration covers both directions. An existing combination
can list the pairs it resolves in `resolvesIncompatibilities`.
The JSON report includes all overlapping files and known compatible overlaps.
Add `--write` to apply detected conflicts and remove redundant direct
declarations covered by a combination, compatible overlap, or exclusive category.
Add `--write --prune` to also remove direct declarations without a detected PNG
conflict. Review that diff for conflicts declared for other kinds of assets.
Both write modes preserve category references and explicit combination resolutions
and skip pairs affected by missing directories. If a larger combination covers
an undeclared pair, add its `resolvesIncompatibilities` entry before writing that
pair so the combination stays selectable.

The checker exits with 1 for remaining undeclared conflicts or 2 for an incomplete
or failed scan. Missing pack and combination directories are reported.
Run `yarn typecheck:tools` to check the Node scripts with the tools TypeScript configuration.

## License

By contributing to Bedrock Tweaks, you agree that your contributions will be licensed under the [License](LICENSE).

### Thanks to all the Contributors

You can find the pack creators of the original [Vanilla Tweaks](https://vanillatweaks.net) packs at the bottom of each respective section of their site.

abc55, WavePlayz, r4isen1920, randomityguy, LukasPlaysGames, TheBlueShadow and axialeaa for their contributions and ideas on some packs prior to the GitHub repository.
<!-- readme: collaborators,contributors -start -->
<table>
	<tbody>
		<tr>
            <td align="center">
                <a href="https://github.com/drav0011">
                    <img src="https://avatars.githubusercontent.com/u/43525295?v=4" width="100;" alt="drav0011"/>
                    <br />
                    <sub><b>drav0011</b></sub>
                </a>
            </td>
            <td align="center">
                <a href="https://github.com/PAPISOP">
                    <img src="https://avatars.githubusercontent.com/u/85175982?v=4" width="100;" alt="PAPISOP"/>
                    <br />
                    <sub><b>PAPISOP</b></sub>
                </a>
            </td>
            <td align="center">
                <a href="https://github.com/SquatchHunter">
                    <img src="https://avatars.githubusercontent.com/u/33571936?v=4" width="100;" alt="SquatchHunter"/>
                    <br />
                    <sub><b>SquatchHunter</b></sub>
                </a>
            </td>
            <td align="center">
                <a href="https://github.com/yzabeast1">
                    <img src="https://avatars.githubusercontent.com/u/78424865?v=4" width="100;" alt="yzabeast1"/>
                    <br />
                    <sub><b>yzabeast1</b></sub>
                </a>
            </td>
            <td align="center">
                <a href="https://github.com/NSPC911">
                    <img src="https://avatars.githubusercontent.com/u/87571998?v=4" width="100;" alt="NSPC911"/>
                    <br />
                    <sub><b>NSPC911</b></sub>
                </a>
            </td>
            <td align="center">
                <a href="https://github.com/Chi-a11y">
                    <img src="https://avatars.githubusercontent.com/u/172836508?v=4" width="100;" alt="Chi-a11y"/>
                    <br />
                    <sub><b>Chi-a11y</b></sub>
                </a>
            </td>
		</tr>
		<tr>
            <td align="center">
                <a href="https://github.com/ZecaApelao">
                    <img src="https://avatars.githubusercontent.com/u/206439936?v=4" width="100;" alt="ZecaApelao"/>
                    <br />
                    <sub><b>ZecaApelao</b></sub>
                </a>
            </td>
            <td align="center">
                <a href="https://github.com/daniswastaken">
                    <img src="https://avatars.githubusercontent.com/u/143309460?v=4" width="100;" alt="daniswastaken"/>
                    <br />
                    <sub><b>daniswastaken</b></sub>
                </a>
            </td>
            <td align="center">
                <a href="https://github.com/MPAD2277">
                    <img src="https://avatars.githubusercontent.com/u/77268603?v=4" width="100;" alt="MPAD2277"/>
                    <br />
                    <sub><b>MPAD2277</b></sub>
                </a>
            </td>
            <td align="center">
                <a href="https://github.com/bedrocktweaksadmin">
                    <img src="https://avatars.githubusercontent.com/u/172558280?v=4" width="100;" alt="bedrocktweaksadmin"/>
                    <br />
                    <sub><b>bedrocktweaksadmin</b></sub>
                </a>
            </td>
		</tr>
	<tbody>
</table>
<!-- readme: collaborators,contributors -end -->
