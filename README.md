<p align="center">
    <img src="logo.svg"
        height="130">
</p>

[![Better Stack Badge](https://incidents.betterstack.com/status-badges/v1/monitor/25yg7.svg)](https://incidents.betterstack.com/?utm_source=status_badge)
<!-- catalog-badges:start -->
![Resource Packs 506/674 VT · 75.1% · +29 Bedrock](https://img.shields.io/badge/Resource%20Packs-506%2F674%20VT%20%C2%B7%2075.1%25%20%C2%B7%20%2B29%20Bedrock-blue?style=flat-square)
![Addons 0/57 VT · 0.0% · +0 Bedrock](https://img.shields.io/badge/Addons-0%2F57%20VT%20%C2%B7%200.0%25%20%C2%B7%20%2B0%20Bedrock-blue?style=flat-square)
![Crafting Tweaks 25/27 VT · 92.6% · +1 Bedrock](https://img.shields.io/badge/Crafting%20Tweaks-25%2F27%20VT%20%C2%B7%2092.6%25%20%C2%B7%20%2B1%20Bedrock-blue?style=flat-square)
<!-- catalog-badges:end -->

# Files

The packs source code and directory from <https://bedrocktweaks.net>

## Contact

For any issues, suggestions, or general discussions, feel free to open an issue or start a discussion on our GitHub repository. You can also
reach us through our [Discord](https://bedrocktweaks.net/discord) server.

## Code of Conduct

We are committed to fostering an open and welcoming environment. Please read our [Code of Conduct](CODE_OF_CONDUCT.md) before participating
in or contributing to the project.

## Contributing

Find setup instructions, the project layout, and GameTest commands in the [contributing guide](CONTRIBUTING.md).

### Tools

- `yarn run create` scaffolds a new addon.
- `yarn coverage` refreshes the catalog coverage badges.
- `yarn incompatibilities` reports overlapping resource pack textures.

See [repository tool usage](CONTRIBUTING.md#repository-tools) for reports, flags, and validation commands.

### GameTests

Addons run their GameTests on one Bedrock Dedicated Server shared by the whole repository: the build
is pinned in `bds-runner.json` and the server tree lives in `.bds/`, both at the repository root.

```bash
yarn bc-bds where             # which build is selected and where it lives
yarn bc-bds fetch             # download and cache it
yarn workspace @bedrock-tweaks/graves test
```

Each addon can also be tested from its own directory — `yarn test`, or `yarn gametest --tag <tag>`
for a single group — and still uses the shared server.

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
