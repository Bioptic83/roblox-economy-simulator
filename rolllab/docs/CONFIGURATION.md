# Configuration and export reference

A configuration is a UTF-8 JSON object. Use [Starter Egg](../examples/starter-egg.json) as a template or import [Treasure Chest](../examples/treasure-chest.json) for a fixed-seed item simulation. The file limit is 128 KiB. Every field below is required. The importer rejects unknown fields, quoted numbers, invalid enum values and non-finite numbers.

The [JSON Schema](config.schema.json) describes version 1 for editors that support JSON Schema 2020-12. Associate it externally with a configuration file. The application enforces its own validation in [model.js](../src/model.js), including normalized name uniqueness.

## A small, complete configuration

```json
{
  "version": 1,
  "name": "Two outcomes",
  "icon": "box",
  "drops": [
    { "name": "Coin", "icon": "coin", "rarity": "Common", "weight": 3 },
    { "name": "Crown", "icon": "crown", "rarity": "Mythic", "weight": 1 }
  ],
  "simulation": { "rolls": 10000, "luck": 1, "seed": 42 },
  "economy": {
    "baseCost": 10,
    "costGrowth": 2,
    "baseIncome": 2,
    "incomeGrowth": 2,
    "levels": 2
  },
  "rebirth": {
    "count": 2,
    "bonusPercent": 100,
    "mode": "additive",
    "firstCost": 80,
    "costGrowth": 2
  }
}
```

Coin starts at 75% and Crown at 25%. At 3× luck the adjusted weights are 3 and 3, giving each entry a 50% probability. The upgrade and reset fields reproduce the worked example in the [README](../README.md).

## Configuration fields

All ranges are inclusive. The active table has 1–32 entries. A name is trimmed, must be on one line and cannot be empty. The runtime counts JavaScript string length in UTF-16 code units. A drop name must be unique after trimming, Unicode NFC normalization and lowercasing.

| Key | Meaning and accepted values |
| --- | --- |
| `version` | Number `1` |
| `name` | Configuration name, up to 48 units |
| `icon` | One bundled icon identifier |
| `drops[].name` | Unique display name, up to 32 units |
| `drops[].icon` | One bundled icon identifier, independent of the display name |
| `drops[].rarity` | `Common`, `Uncommon`, `Rare`, `Epic`, `Legendary` or `Mythic` |
| `drops[].weight` | Zero to disable or 0.001–1,000,000,000. At least one positive weight is required. |
| `simulation.rolls` | Whole number from 1 to 1,000,000 |
| `simulation.luck` | Number from 0.1 to 10 |
| `simulation.seed` | `null` for a fresh seed or a whole number from 0 to 4,294,967,295 |
| `economy.baseCost` | First upgrade in coins, 0.01–1,000,000,000 |
| `economy.costGrowth` | Upgrade price factor, 1–10 |
| `economy.baseIncome` | Unboosted level-zero coins per second, 0.01–1,000,000,000 |
| `economy.incomeGrowth` | Per-level income factor, 1–10 |
| `economy.levels` | Target level, whole number from 1 to 100 |
| `rebirth.count` | Target completed rebirths, whole number from 0 to 50 |
| `rebirth.bonusPercent` | 0–500. Use `50` for a 50% bonus. |
| `rebirth.mode` | `additive` or `compound` |
| `rebirth.firstCost` | First rebirth price in coins, 0.01–1,000,000,000,000 |
| `rebirth.costGrowth` | Price factor per rebirth, 1–10 |

The available icon identifiers are `dog`, `bunny`, `fox`, `wolf`, `dragon`, `cat`, `frog`, `bee`, `egg`, `coin`, `gem`, `potion`, `sword`, `chest`, `star`, `crown`, `crystal` and `box`. Use any icon for an animal, an item or a custom outcome. Raw SVG, external images and game asset IDs are unsupported.

## Export behavior

JSON saves input settings. It excludes temporary comparison controls, chart selections and result arrays. Pin a seed if the next person needs the same counts. To replay an experiment, keep the entire table, its order and simulation settings together.

CSV uses UTF-8, commas, quoted text and plain numeric values. Rates are fractions, money is in coins, and times are in seconds. Spreadsheet applications can format probability columns as percentages. An apostrophe neutralizes text that would otherwise start with a formula indicator.

| Table | How to read the columns |
| --- | --- |
| Roll breakdown | `drop`, `rarity` and `weight` describe the entry. `luck`, `rolls` and `seed` identify the experiment. `expectedProbability`, `simulatedProbability`, `expectedCount` and `simulatedCount` compare rates and hits. `countDifference` is observed minus expected. `probabilityAtLeastOne` is calculated for the full batch. |
| Compare rolls | One row per luck value with `drop`, `luck`, `seed`, `rolls`, both probabilities and both counts. Every row starts from the same seed. |
| Upgrade breakdown | `level`, `cost`, `spent`, `income`, `seconds` and `elapsedSeconds`. Income is coins per second after reaching the level. Cost is the price paid to reach it. |
| Rebirth breakdown | `count`, `cost`, `factor`, `upgradeSeconds`, `savingSeconds`, `seconds` and `elapsedSeconds`. Factor is the new total income multiplier. Seconds is the sum of upgrading and saving for that row. |

In both progression tables, row zero represents the start. Prices paid and elapsed time are zero. After changing a simulation input, you can export expected values alone. Simulated fields are empty until the next matching run.
