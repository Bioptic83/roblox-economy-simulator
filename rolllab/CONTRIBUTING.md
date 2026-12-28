# Contributing to RollLab

RollLab is a static, offline simulator. Small, focused contributions are welcome, from a better explanation of a probability to a tested alternative economy model.

## Set up a working copy

1. Create a branch for your change. Open `index.html` in a browser to try it. Preserve the ability to run from a local file.
2. Use Node.js 20 or newer. Run `node --test` for a quick baseline. These tests use the built-in Node test runner.
3. For browser work, install the developer dependencies with `npm ci --ignore-scripts`. Install a headless browser with `npx playwright install chromium --only-shell`. Run `npm run test:browser`.
4. Make one coherent change. Include a regression test or a small reproducible case.

## Keep the project independent

- Use synthetic drop tables, generic item names, fictional currencies and original or appropriately licensed art.
- Exclude proprietary game code, screenshots from private projects, copied assets, user data, game identifiers, account information, access tokens and credentials.
- Keep the running app free of network calls, telemetry and backend dependencies. A browser test checks for HTTP traffic.
- Avoid committing personal exports. Check the files in your diff, including screenshots and test fixtures.

## Code and data conventions

Use two spaces, LF endings, single quotes for JavaScript and semicolons. Keep model calculations free of DOM access in `src/model.js`. Use deferred classic scripts to preserve local-file compatibility. Expose shared browser helpers through the existing small namespaces.

Keep input at the boundary. Validate numeric ranges and the complete imported object before replacing state. Use text nodes or `RollFormat.escape` for user-controlled labels. Use the shared CSV writer for spreadsheet exports. Keep raw calculations unrounded until presentation.

For a change to the configuration contract, update the validator, [schema](docs/config.schema.json), [field reference](docs/CONFIGURATION.md), fixtures and tests together. A breaking change needs a new version and a documented migration path. Preserve seeded replay for compatible releases. Flag any intentional change to RNG order, numeric semantics or progression rules in the pull request.

Edit presets in `src/presets.js`. Regenerate [examples](examples/) with `npm run examples` and check the diff. With Playwright installed, `npm run screenshots` regenerates the README images. Use `npm run screenshots -- chrome` to use an installed Chrome browser.

## Test a change

- Run `node --test` before sending a patch. Add analytic checks for boundary cases and seeded comparisons for simulation changes. Avoid assertions that depend on fresh random rolls falling inside a narrow interval.
- Run `npm run test:browser` for interface and integration changes. Try `npm run test:browser -- firefox` and `npm run test:browser -- webkit` after installing those engines with Playwright.
- Check the three views on a narrow phone and a desktop. Verify keyboard navigation, focus outlines, chart labels, import errors, and export/re-import of a fixed seed. Automated accessibility checks complement manual use.
- For a bug report, include the browser, operating system, exact actions, expected result and actual result. Share a minimal fictional configuration and the seed when relevant. Remove anything sensitive before attaching files.

## Pull requests

Describe the user problem, the change and the tests you ran. Explain any formula or format change with a worked example. Include before-and-after screenshots for visible changes when useful. Keep unrelated formatting and generated files out of the patch.

By contributing, you agree to license your original contribution under the project's [MIT License](LICENSE). Document any permitted third-party material and include its required notices.
