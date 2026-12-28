# RollLab · Roblox Economy & RNG Simulator

Design a weighted drop table, roll it up to a million times, and check whether players can afford your next upgrade or rebirth. RollLab runs entirely in the browser. You can open it offline, edit the rules and share the same experiment with another developer.

![RollLab showing the Starter Egg table, a 10,000-roll run with seed 42, and a donut chart of simulated results](docs/rng.png)

## Start in under a minute

1. Extract the entire project folder. Keep `index.html`, `src/` and `assets/` together.
2. Open [index.html](index.html) in a modern desktop browser with JavaScript enabled. No server, build, API key, Roblox account or package installation is needed.
3. Start with **Starter Egg** or use the configuration menu to choose another example. Each configuration opens with a completed simulation.
4. Change a weight, adjust luck and select **Run simulation**. Use **Ctrl + Enter** or **⌘ + Enter** on the simulator tab to run from the keyboard.
5. Open **Economy** to set upgrade prices and earnings. **Rebirths** controls the income multiplier used by Economy.
6. Use **Export** to save a JSON configuration. **Export CSV** on a table saves its results for analysis.

RollLab is an independent planning tool for Roblox developers. It has no connection to a live game, a private project or a Roblox account. All example rules, names, icons and numbers are original or generic. Adjust the assumptions to match the system you want to design.

### One-file option

If you have the portable `RollLab.html`, open that file directly. To recreate it from source with Node.js, run `node scripts/portable.cjs`. The resulting `dist/RollLab.html` includes the scripts, styles, images, font and both licenses. It can travel by itself. Browser storage can differ between file locations, so transfer an experiment with JSON.

## Try an example

| Configuration | What to try |
| --- | --- |
| [Starter Egg](examples/starter-egg.json) | Six animals with weights totaling 1,000. At 1× luck, Void Cat has a 1% chance per roll. |
| [Treasure Chest](examples/treasure-chest.json) | An item table with a very rare shard, 2× luck, 50,000 rolls, a fixed seed and compound rebirths. |
| [Enchanted Grove](examples/enchanted-grove.json) | Animals and items together. Fractional weights, 1.5× luck and a shorter upgrade path. |

### Reproduce the screenshot

Load Starter Egg. Select **Auto seed**, clear **Pick a new seed on every run**, enter `42` and apply. Run 10,000 rolls at 1× luck with the original table. In table order, the counts should be **4,507, 2,733, 1,521, 771, 382 and 86**. The expected count for Void Cat is 100. The simulated count of 86 reflects normal variation.

For a more useful comparison, select Void Cat in **Luck explorer** and choose **Compare rolls**. Try `0.5, 1, 2, 5, 10` with the same seed. The simulator gives each multiplier its own full batch. Change the drop, seed, roll count or list and choose **Run comparison** again. The main settings and results stay intact.

## RNG Simulator

- **Edit the table.** Select a drop name to change its name, rarity, icon or weight. Use the row menu to duplicate or remove it. A zero weight keeps a drop in the table while excluding it from rolls.
- **Tune the odds.** Enter raw weights or use percentages as weights. They can sum to any positive total. A slider provides presets and the numeric field accepts custom luck from 0.1× to 10×.
- **Check the distribution.** Select a ring segment or a legend row to inspect its count. Select it again or press Escape to clear the selection. In the bar view, pale bars represent expected shares and solid bars show simulated shares. Chart colors identify drops. The table badges indicate rarity.
- **Read the breakdown.** The odds column expresses the average number of rolls per hit. Expected count is the batch size times the per-roll probability. Difference is simulated count minus expected count. The last column estimates the probability of seeing the drop at least once.
- **Inspect luck.** Hover, tap or focus the curve and use the arrow keys, Home or End. The summary shows the base chance, current chance and rolls needed for a 95% chance of at least one hit. Compare two to eight distinct multipliers in a single experiment.

Changing probability inputs immediately updates expected values. Simulated figures disappear until the settings match the last completed run or a new batch finishes. The ring uses expected odds during this interval. A fixed seed repeats a result when the drop order, weights, rarities, luck and roll count are the same.

### How luck works

Each roll selects **exactly one** drop with replacement. The model is independent across rolls. To represent a chance of getting nothing, add a weighted entry named “No drop” and choose a rarity appropriate for its luck behavior.

| Rarity | Common | Uncommon | Rare | Epic | Legendary | Mythic |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| Rank | 0 | 1 | 2 | 3 | 4 | 5 |
| Luck exponent | 0 | 0.2 | 0.4 | 0.6 | 0.8 | 1 |

For a weight `w`, rank `r` and luck factor `L`, RollLab computes the following.

```text
adjusted weight = w × L^(r / 5)
p               = adjusted weight / sum of all adjusted weights
expected hits   = n × p
chance of ≥1    = 1 − (1 − p)^n
rolls for 95%   = ceil(log(0.05) / log(1 − p))   when 0 < p < 1
```

At 1× luck the base weights determine the probabilities. At 2× luck, equal-weight Common and Mythic drops have adjusted weights in a 1 to 2 ratio, so their chances are 33.33% and 66.67%. Multiplying every weight by the same constant leaves every chance unchanged. A table with only one rarity therefore stays the same as luck changes.

The 95% estimate is one roll for a certain drop and unreachable for a disabled drop. For a 1% drop, 100 rolls give about a **63.40%** chance of at least one hit. You need **299** rolls to reach 95%. The expected interval between hits cannot predict the next hit.

### Interpreting a simulation

Each drop's count follows a binomial distribution marginally, with standard deviation `sqrt(n × p × (1 − p))`. At `p = 0.01` and `n = 10000`, that is about 9.95 hits. A result a few hits above or below 100 is ordinary. Very rare drops can easily record zero hits in a large batch. Use the calculated probability for the underlying odds and CSV for more precision.

RollLab uses a seeded Mulberry32 stream and cumulative weighted sampling. It sorts active weights from smallest to largest and uses binary search for each draw. It processes large batches in chunks and retains only counters. This is an analysis model. It does not reproduce a particular Roblox game's random sequence or implement server-side rewards, pity counters, duplicate protection or independent multi-item drops.

## Economy and rebirths

| [Economy Planner](docs/economy.png) | [Rebirth Planner](docs/rebirths.png) |
| --- | --- |
| ![Costs, income and upgrade curve](docs/economy.png) | ![Multiplier, next price and reset progression](docs/rebirths.png) |

### Upgrade progression

Economy projects a single run starting at level 0 with zero coins. It applies the multiplier for the **target rebirth count** from the Rebirths tab. Set that count to zero for the first run. Choose **Income**, **Cost** or **Time** to plot per-second income, the price paid to reach each level, or cumulative elapsed time.

For a purchase that takes the player to level `k`, where `k ≥ 1`, the rules are

```text
price(k)      = first upgrade cost × cost growth^(k − 1)
income(k)     = starting income × income growth^k × rebirth multiplier
time to buy   = price(k) / income(k − 1)
total spent   = sum of prices paid through level k
elapsed time  = sum of purchase times through level k
```

The model buys immediately when the wallet reaches the price. Earnings are continuous, fractional coins are allowed, and each purchase empties the wallet. A growth value of `1.2` means a 20% increase per level. A value of `1` keeps that quantity flat.

### Rebirth progression

Rebirths projects the whole sequence from zero rebirths to the target. Each run upgrades to the target level first, then saves the rebirth cost at that level's income rate. Paying it resets the wallet and upgrades. The new bonus takes effect on the following run.

For `r` completed rebirths and a bonus `b` expressed as a fraction, use

```text
additive multiplier  = 1 + r × b
compound multiplier  = (1 + b)^r
next rebirth cost    = first rebirth cost × rebirth cost growth^r
time for next run    = time to target level + next rebirth cost / final income
```

For a 50% bonus and three resets, additive income is 2.5× and compound income is 3.375×. **Next rebirth cost** is the price after reaching the target count. The last row lists the price just paid. **Total time to target** ends at that payment and excludes rebuilding afterward.

### A short hand check

Set the first upgrade cost to 10, starting income to 2 coins/s, both growth factors to 2, and the target level to 2. With no bonuses, the two upgrades take five seconds each and cost 30 coins in total. Income at level 2 is 8 coins/s.

Set two target rebirths, a 100% additive bonus, a first rebirth cost of 80, and a 2× cost growth factor. Run one spends 10 seconds upgrading and 10 saving. Run two spends 5 seconds upgrading and 10 saving. After **35 seconds**, the player has two rebirths and a 3× income multiplier. Economy now shows a new run at that 3× rate.

## Save and share

- RollLab tries to keep the current configuration and its reset point in this browser's local storage. **Reset** restores the last loaded configuration across all three tabs. Opening multiple copies in the same browser can overwrite local saves.
- **Export** downloads a versioned JSON file. When using automatic seeds, select **Pin the last seed** to make the latest run reproducible. The exported name and pinned seed affect the copy only.
- **Import** accepts a local JSON file, drag-and-drop or pasted JSON, up to 128 KiB. Review the preview and confirm replacement. Invalid data leaves the active configuration intact.
- **Export CSV** saves the active results table. Probabilities in CSV are fractions from 0 to 1. Durations are in seconds. A disabled or unrun simulation leaves unavailable simulated cells blank. Labels that could trigger spreadsheet formulas are prefixed with an apostrophe.
- The [configuration reference](docs/CONFIGURATION.md) covers all fields, limits and columns. The [JSON Schema](docs/config.schema.json) can help with editor validation.

Exports are ordinary local files. Keep a separate JSON backup before clearing browser data, switching devices or moving the app. Browsers may restrict storage for local files. If saving is unavailable a warning appears and calculations still work.

## Scope and privacy

The application uses local JavaScript, CSS, original inline SVGs and one bundled font. There are no analytics, third-party requests, accounts, API calls or server components. The browser loads project files from the folder containing the app. Only explicitly selected or pasted configurations are imported. The working copy is stored under `rolllab.workspace.v1` when supported.

All projections use JavaScript floating-point arithmetic. The interface rounds for readability and may use scientific notation. Wide inputs show compact previews such as **1B** or **≈1.23M**. Focus a field to see its full value. Displayed percentages may not add up to exactly 100%. Display times are approximate, with up to two units. The models assume constant passive earnings between purchases. Server ticks, other spending, AFK caps, offline gains, premium currencies and game-specific rounding would change the result.

## Developer setup

The app has **zero runtime packages**. Node.js 20 or later is only needed for tests and maintenance. Run commands from the project root.

```sh
# Pure model, validation, example, and formatting tests. No install required.
node --test

# Install the pinned development tools, then a test browser.
npm ci --ignore-scripts
npx playwright install chromium --only-shell
npm run test:browser
```

To test the other engines or an installed desktop browser, use the commands below.

```sh
npx playwright install firefox webkit
npm run test:browser -- firefox
npm run test:browser -- webkit
npm run test:browser -- chrome
npm run test:browser -- msedge
```

The last two commands use a locally installed Chrome or Edge. On Linux, Playwright may also require system browser libraries. The test workflow uses `playwright install --with-deps`. Downloading test dependencies requires network access once. Running the simulator never requires it. Set the `ROLLLAB_HTML` environment variable to a local HTML file path to run the same integration suite against the portable build.

[Browser tests](tests/browser.cjs) open the actual `file:` page, exercise downloads and imports, verify seeded results, check responsive layouts and fail on HTTP requests or uncaught errors. Chromium also runs axe checks. The [GitHub Actions workflow](.github/workflows/test.yml) tests pull requests and pushes. It has read-only repository permissions and no release or deployment jobs.

| Path | Purpose |
| --- | --- |
| [index.html](index.html) | Application shell and local resource policy |
| [src/model.js](src/model.js) | Configuration validator, probability model, sampling and progression math |
| [src/app.js](src/app.js), [src/ui.js](src/ui.js) | Navigation, drop editing, simulation controls, dialogs and downloads |
| [src/compare.js](src/compare.js), [src/planner.js](src/planner.js) | Multi-luck experiments and the linked progression planners |
| [src/charts.js](src/charts.js), [src/format.js](src/format.js) | SVG plots, accessible controls, display formatting and CSV generation |
| [src/config.js](src/config.js), [src/presets.js](src/presets.js) | Local workspace, imports, exports and built-in examples |
| [src/art.js](src/art.js), [src/icons.js](src/icons.js), [assets/](assets/) | Local artwork, user interface icons, wordmark symbol and font |
| [src/](src/) | Styling split across base, chart, dialog and responsive CSS |
| [examples/](examples/), [tests/](tests/), [scripts/](scripts/) | Portable configurations, automated checks and maintenance scripts |

See the [release verification report](docs/TESTING.md) for browser versions, test coverage and remaining limits.

## Troubleshooting

**Blank or unstyled page** — Extract the entire ZIP first. Check that `src/` and `assets/` are beside `index.html` and JavaScript is enabled. Some archive viewers and mobile document previews show only the HTML.

**No simulated percentages** — Values change immediately when probability settings change. Fix any highlighted fields and run a new batch. A zero count in a completed batch means the drop did not appear in that sample.

**Different results after reloading** — Auto seed generates a new batch. Pin or enter a seed to repeat the same experiment.

**No effect from luck** — Check the rarities. If all active entries have the same rank, they scale together. A single active drop always wins.

## Contributing and licensing

See [CONTRIBUTING.md](CONTRIBUTING.md) for development guidelines, test expectations and the project boundary. Keep every example fictional and independent of proprietary games.

The source, original illustrations, examples and documentation are licensed under the [MIT License](LICENSE), copyright 2026 RollLab contributors. The unmodified DM Sans Latin variable font is distributed separately under the [SIL Open Font License 1.1](assets/OFL.txt), sourced from [Fontsource DM Sans 5.2.8](https://www.npmjs.com/package/@fontsource-variable/dm-sans/v/5.2.8). Roblox is a trademark of Roblox Corporation. This project is independent and unaffiliated.
