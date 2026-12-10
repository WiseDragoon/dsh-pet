# Installation (dsh-pet)

[中文](INSTALL.md) | **English**

> Back to [README](README.en.md)

How you install depends on which DSH you use: the **desktop app** uses the in-app "Plugin Manager", **`dsh web`** uses the command line, and installing from source means cloning and building first. Every route ends up putting the plugin into the profile's `node_modules`, so the result is the same; only the entry point differs.

After installing, **restart DSH** (or restart `dsh web` if that's what you use) for the plugin to take effect — the running process keeps the old plugin in memory. The pet appears in the top-right corner of the interface (the default corner from the config; you can change it on the settings page).

## Prerequisites

Installing from the command line requires Node.js and the DSH launcher; the desktop app ships with its own CLI and runtime, so you can skip this section.

```sh
# ① Prerequisite: make sure Node.js is installed
node -v

# ② Install the DSH launcher and pnpm (skip if already installed; reopen your terminal afterwards)
npm install -g @deepseek-ai/dsh pnpm
dsh --version   # check that the dsh command works
```

## Option 1: In-app "Plugin Manager" (desktop app)

Just open the in-app "Plugin Manager" page and enter `dsh-pet` in the install box — no terminal needed. When you need to manage plugins from a terminal, use the CLI that comes with the desktop app.

## Option 2: Command line (`dsh web` and the desktop app)

`--profile <profile>` selects which profile to install into; fill it in according to the interface you use:

| Interface you use | Value of `--profile` |
| --- | --- |
| `dsh web` (browser) | `web` |
| Desktop app (Electron build) | `desktop` |

```sh
# dsh web
dsh plugin --profile web add dsh-pet

# Desktop app (Electron build)
dsh plugin --profile desktop add dsh-pet
```

> **Compatibility**: this plugin is currently developed and tested against dsh **`0.2.2-rc.1`** (run `dsh --version` to check yours). Using the same version is recommended; if you run into problems on other versions, feedback is welcome.

## Option 3: Install from source (after cloning this repo)

The `lib/` build output isn't committed, so after cloning you need to build before installing:

```sh
# ① Clone this repo and enter the plugin directory
git clone https://github.com/PC2005-cloud/dsh-pet.git
cd dsh-pet/dsh-pet

# ② Install dependencies
npm install

# ③ Build (full lib: tsdown → lib + shared desktop core + type declarations)
npm run build       # must be run once by hand (npm install no longer builds automatically after cloning)

# ④ Install into DSH (file: points to the **plugin directory** — the one you cd'd into above — and uses the built lib)
#    For --profile, use the one you actually use: dsh web → web; desktop app → desktop
dsh plugin --profile web add file:D:/path/to/dsh-pet/dsh-pet
```

> Note: only `npm run build` (i.e. `scripts/prepare.js`) produces a **complete, installable** lib — on top of the tsdown build, it also builds the shared desktop core (`shared-core.js`), generates type declarations and narrows down the published `files` list; a bare `tsdown` build lacks the desktop runtime and the types. When publishing or packing (`npm publish` / `npm pack`), `prepack` runs it automatically; after cloning the repo, you need to run it once by hand.

## Option 4: Install from the Git URL (no clone needed)

The plugin package lives in the repo's `dsh-pet/` subfolder and the repo root has no `package.json`, so entering the bare repo URL makes DSH report that it declares no bundle. In DSH's **Plugins → Add plugin**, add `#path:/dsh-pet` to the end of the URL so it points at the subfolder:

```text
https://github.com/PC2005-cloud/dsh-pet#path:/dsh-pet
```

- To install from a fork, use your own repo URL and keep `#path:/dsh-pet`.
- The `lib/` build output isn't committed, so during install pnpm installs the dev dependencies in a temporary folder and runs the package's `prepack` (build + typecheck + lint + all checks). DSH first asks you to approve that build script; after approval it takes about a minute and needs network access.

## Standalone mode (no DSH needed)

You can use the pet without installing DSH at all: the host half runs on a fake ctx, a local server takes over routing (**the route table is still the plugin's own**), and the pet shows up in a separate window. There are two ways to get it — the portable package from Releases, or building it yourself from source.

### Run it directly (portable Release build)

1. Pick a version on the [Releases](https://github.com/PC2005-cloud/dsh-pet/releases) page and download its `dsh-pet-win-x64.zip` (the file name never changes);
2. Unzip it into any folder, e.g. `D:\dsh-pet`;
3. Double-click `dsh-pet.exe` in that folder.

No Node.js and no DSH needed — the Electron runtime is already bundled in the package; closing the window quits it.

> Releases only provide **Windows x64**; on macOS / Linux, use the npm form below.

### Install globally with npm (Node form)

Requires Node.js; works on every platform:

```sh
npm install -g dsh-pet        # must be installed with npm; dsh plugin add installs into a profile, where the bin isn't on PATH
dsh-pet-standalone            # http://127.0.0.1:3080/dsh-pet-7340/ (moves on to the next port if it's taken)
dsh-pet-standalone --check    # health check only, doesn't start
dsh-pet-standalone --port 3100
```

Quit with `Ctrl+C` or `POST /shutdown`.

### Build and run from source

```sh
npm install
npm run build          # full lib: tsdown + shared desktop core + type declarations
npm run standalone     # start in Node form, same as dsh-pet-standalone
```

### Package as an exe

```sh
npm run ensure:electron   # first time: resolve the local unpacked Electron directory (downloads it to ~/.dsh/electron if missing)
npm run dist              # package with electron-builder
```

The output goes to `dist-app/win-unpacked/`; double-click the `dsh-pet.exe` inside to run it. **Only the "unpacked directory" form is produced** (a portable build), no NSIS installer — to distribute it, zip up the whole directory.

- If no unpacked Electron directory can be found on the machine, `dist` fails right away and tells you to run `ensure:electron` first (you can also point `DSH_PET_ELECTRON_DIST` at an existing directory); in CI, set `DSH_PET_ALLOW_ELECTRON_DOWNLOAD=1` to let it download one by itself.
- Releases are triggered by a `v*` tag, which runs `.github/workflows/release-app.yml`: after building, it attaches the fixed-name `dsh-pet-win-x64.zip` to that tag's Release (it doesn't create the Release or touch the changelog).

### What works and what doesn't

- **Works**: the animation chain, click / drag / fling, the right-click menu, multiple pets, custom animations and memes, pet packs.
- **Not available**: balance, whisper, chat, system notifications — without DSH's credentials and model connections, these endpoints return a structured failure with a `reason` (see [API.en.md](API.en.md)).
- **Config**: the same one DSH uses (`$DSH_HOME/dsh-pet/main-config.jsonc` → the bundled defaults).
- **Only shows** instances whose `display` includes `desktop` / `both`; the port defaults to 3080 (moves on to the next one if it's taken).
- **Can run at the same time as the pet inside DSH**, but both share `%APPDATA%\dsh-pet-electron-helper`, so they may step on each other's cache (you only get a warning).

## What you'll see after installing

The default config is `display: "both"` (shown in both the browser and on the desktop), so after you restart DSH the pet shows up in two places, one after the other — nothing to turn on by hand:

1. **The browser one appears first.** The pet lands in the top-right corner of the interface (the default corner, changeable on the settings page); the desktop is still empty at this point.
2. **The host fetches the desktop runtime automatically.** If there's no Electron on your machine, the plugin downloads a copy by itself (into `~/.dsh/electron`, only once per version; through the npmmirror mirror by default). The progress is printed straight to the DSH console, like this:

   ```
   [dsh-pet] Electron not found, downloading to <home>/.dsh/electron/electron.exe ...
   [dsh-pet] Electron not found, downloading v43.3.0 (win32-x64) ...
   [dsh-pet] downloading 42.3MB / 104.1MB
   [dsh-pet] download complete (37.5s), extracting to <home>/.dsh/electron ...
   ```

   This happens in the **background**, and the pet in the browser keeps working as usual; how long it takes depends on your connection (anywhere from tens of seconds to a few minutes) — you can just leave it alone in the meantime.

3. **Then the desktop one appears.** Once extraction finishes, the desktop helper starts automatically and the same pet lands on your desktop as a transparent window — **now there are two on screen**: one in the browser and one on the desktop, sharing the same config and the same animations.
4. **Want to keep just one?** Either way works, and the change applies instantly:
   - **Settings page**: select the pet → the "Display" dropdown → Browser only / Desktop only / Both / Neither;
   - **Right-click the pet**: the "Display" submenu → Browser only / Desktop only / Both / Neither (no need to go back to the settings page).

> If `~/.dsh/electron` already exists on your machine (downloaded earlier, or you've run `npm run ensure:electron`), or `DSH_PET_ELECTRON_PATH` points at an existing executable, step 2 is skipped and the desktop pet appears almost immediately. A failed download **only affects desktop mode**: the console shows a hint, and the pet in the browser is unaffected; on a restricted network you can set `DSH_PET_ELECTRON_MIRROR` to switch mirrors and `DSH_PET_ELECTRON_VERSION` to pin a version, then restart and try again.

## Next steps

- Configuring size, position, multiple pets, physics and more: see [CONFIG.en.md](CONFIG.en.md)
- Want to create a pet of your own? See [MAKE-YOUR-OWN-PET.en.md](MAKE-YOUR-OWN-PET.en.md)
