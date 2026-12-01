# Script tests

[中文](README.md) | **English**

`scripts/tests/` holds two kinds of tests, which are run differently:

| Kind                          | Files                                                                                               | How to run             |
| ----------------------------- | --------------------------------------------------------------------------------------------------- | ---------------------- |
| Plain Node, no browser needed | `flight-broadcast`, `packaged-dpi-probe-entry`, `range`, `user-data`, `x11-pointer`                 | `npm run test:scripts` |
| Needs Playwright              | `settings` (real React + Chromium), `desktop-macos` (Playwright Electron, only meaningful on macOS) | `npm run test:ui`      |

`test:ui` runs the whole directory and **fails** instead of skipping when no browser is installed, so for everyday code changes prefer `test:scripts`. When you add a new plain-Node test, also add it to the `test:scripts` file list in `package.json`.

## Settings page browser regression tests

Run in the `dsh-pet/` package directory:

```sh
pnpm install --frozen-lockfile
pnpm exec playwright install chromium
npm run test:ui
```

On Linux CI, if system libraries are missing, use `pnpm exec playwright install --with-deps chromium`.

The tests render the settings page with real React and Chromium, intercept the config and model endpoints, and verify loading, retry after failure, restoring defaults and saving, as well as the Chinese and English narrow-window layouts. They only talk to a temporary local server and never read or modify the user's DeepSeek Harness (DSH) configuration. They run separately from the Node unit tests of `npm test`, and a regular plugin install doesn't download a browser.

Optionally, set `DSH_PET_UI_ARTIFACTS` to an output directory to save layout screenshots. The desktop Electron windows, OS-level click-through and display scaling still need separate runtime testing.
