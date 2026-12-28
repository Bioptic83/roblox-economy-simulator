# RollLab 1.0.0 verification

Local release checks ran on Windows on December 28, 2026. The test environment used Node.js 24.24.0, Playwright 1.62.1 and axe-core 4.14.1. Both application formats were opened from disk.

## Results

All **23** tests in `node --test` passed. This includes model and numerical behavior, seeded sampling, import validation, example parity, number and CSV formatting, schema consistency, documentation links, the worked example, and deterministic one-file assembly.

| Desktop browser or engine | Version | Extracted source | Portable HTML |
| --- | --- | ---: | ---: |
| Chrome | 159.0.8154.113 | 19/19 | 19/19 |
| Playwright Chromium | 151.0.7922.34 | 19/19 | 19/19 |
| Microsoft Edge | 159.0.4402.78 | 19/19 | 19/19 |
| Playwright Firefox | 153.0 | 18/18 | 18/18 |
| Playwright WebKit | 26.5 | 18/18 | 18/18 |

Each browser runs the same functional suite. Chromium-based browsers add one automated accessibility test that scans the three views, dialogs and a narrow layout. Test counts include the final check for browser errors and network attempts.

## Coverage

- **Simulation** — Fixed seed zero and the maximum seed, single and disabled outcomes, changing luck, table edits, stale results, cancellation during a run, and a one-million-roll batch. A seeded statistical check compares each count with its binomial expectation.
- **Comparison** — Standalone seeded runs match the corresponding comparison rows. An eight-value experiment processes eight million rolls. The main simulation state remains unchanged.
- **Progression** — The suite checks flat and geometric growth, both bonus types, zero rebirths, reset timing, maximum supported inputs and the worked two-rebirth example. It verifies downloaded CSV values for both planners.
- **Files** — Tests read bytes from actual JSON and CSV downloads, re-import pinned settings, paste JSON and reject malformed, oversized and unsupported data. Markup-like names display as text. Spreadsheet formula indicators are escaped.
- **Interface** — The suite exercises editing, menus, dialogs, keyboard chart navigation, touch input and viewport widths from 320 to 1,440 pixels. Additional visual review covered the main screens, long names, large values and narrow layouts.
- **Offline use** — The tests fail on HTTP or HTTPS requests. Chromium and Firefox also use the browser's simulated offline mode. On the tested WebKit build that flag prevents all local-file navigation, so WebKit blocks web requests directly. Tests cover absent and corrupt browser storage.

For the release, the archive was extracted to a clean directory. The extracted files were checked against the project copy. The locked development dependencies were installed from the local package cache. The one-file app was generated with `node scripts/portable.cjs`. The workflow was parsed locally and the JSON Schema was compiled in strict mode with a draft 2020-12 validator. All three examples and the documented sample passed. Twelve deliberately invalid configurations failed validation as expected.

## Reproduce

See [Developer setup](../README.md#developer-setup) for installation commands. Run `node --test`, then `npm run test:browser` or append `-- firefox`, `-- webkit`, `-- chrome` or `-- msedge`. To check the single-file version, run `npm run portable` and point `ROLLLAB_HTML` at `dist/RollLab.html` before running the browser tests again.

These results describe local headless browser sessions. The touch checks use browser emulation. Physical mobile devices, native Safari, assistive technology sessions and GitHub-hosted CI were outside this verification run. Automated accessibility scans cannot establish full accessibility conformance.
