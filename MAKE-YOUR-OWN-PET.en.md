# Make your own pet from scratch (full workflow)

[中文](MAKE-YOUR-OWN-PET.md) | **English**

> Back to [README](README.en.md) | The whole flow: AI prompts → green-screen video → transparent animations → plugin → publishing. Swap the character, the actions, the style — all of it is reproducible.

## ① Prompts → source video

Using an AI video generator (e.g. Kling, Runway, Doubao — this project's assets were made with Doubao), follow the recipe in [`prompts/桌面宠物 10 秒动作提示词.en.md`](prompts/桌面宠物%2010%20秒动作提示词.en.md) to generate one 10-second green-screen video per action:

- 16:9 aspect ratio, pure green-screen background (#00FF00)
- Fixed character position/size (top of the head at ~20% of the height, feet at ~85%)
- The whole action stays inside the frame, and the first and last frames show a standard front-facing standing pose
- Each clip is broken down second by second (what happens in each phase from 0–10s)

Save the results as one mp4 per action and put them in `video/`.

> **Getting the source videos**: to keep the repo small, the `video/` source videos aren't in git. Releases provide a **zipped bundle** that you can download straight from your browser:
>
> - `assets-videos.zip` — all the source videos in one archive (mp4 files with Chinese names; unzip them into `video/`)
>
> To unzip: `Expand-Archive assets-videos.zip` (Windows) or `unzip assets-videos.zip`, then put the mp4 files back into `video/` and you're ready to run the asset pipeline.

## ①.5 🌙 Multi-segment relay actions (sleep)

Sleep isn't a single action but a **three-segment relay**: falling asleep → loop (endless) → waking up, driven by right-click "Sleep" and click-to-wake. Its prompts live separately in [`prompts/睡觉动作提示词.en.md`](prompts/睡觉动作提示词.en.md), and the ways they differ from the 10-second action prompts must be followed exactly:

- The falling-asleep and loop segments **must not end back in the standing pose** — only the waking-up segment returns to standing; the first and last frames of the loop segment must be identical, or it will jump where it loops.
- All three segments share the same ground line and the same character size; after generating them, first check that "last frame of falling asleep = first frame of the loop = first frame of waking up" and "last frame of waking up = first frame of falling asleep" before feeding them into the asset pipeline.
- The rest of the asset pipeline stays the same (the output also lands in `dsh-pet/assets/webm/`); finally, write the three names into `animations.sleep` in the config: one set = a candidate array each for `start` / `loop` / `end`, and you can configure several sets (squatting, lying on its tummy…); for the structure, see the `sleep` comment in `dsh-pet/assets/config.jsonc`.

## ② Source video → transparent animation (asset pipeline)

step02 (transparent video) has **two routes — pick whichever you need** (automatic by default, reproducible by anyone; if the result isn't good enough, override it with manual keying in Premiere Pro, "PR" for short):

```sh
cd scripts
# Route A (default): automatic green-screen keying (HSV hue, no manual work)
python watermark_step01.py   # mask and fill the watermark → step01/
python chroma_step02.py      # key out the green screen into transparency → step02/

# Route B (optional): manual keying in PR overrides the automatic result (for actions with third-party props / where automatic keying falls short)
#   1. Key it by hand in PR and export a transparent .mov with alpha (e.g. ProRes 4444 with Alpha)
#   2. Put it in pr/, with a file name matching the action name (e.g. free-rice.mov)
python pr_import_step02.py   # pr/*.mov → step02/ (transparent webm, overrides the automatic keying result for that action)

# The remaining steps are shared by both routes:
python normalize_step03.py   # normalize to 2160×1215, standing pose centered → step03/
python encode_thumbs.py      # transcode the 640×360 playback variants → step04/
```

**Dependencies**: Python 3 + ffmpeg + numpy + scipy (the pipeline scripts automatically use the ffmpeg under `.tools/` in the workspace).

> **This project uses route B for everything** (every action was keyed by hand in PR): for actions "with third-party props / complex transparent edges", automatic HSV keying easily leaves fringes or cuts out the wrong parts, while manual masking in PR is more precise. Both routes produce the same `step02/` stage, and the following steps are exactly the same; `chroma_step02.py` is kept as an automated fallback, so any action can still be generated automatically in one go.

## ②.5 🍎 Safari/HEVC-compatible assets (macOS-only mov)

By default the plugin only ships `.webm` (VP9-alpha), and Safari/WKWebView doesn't support webm alpha (you get a black background), so on macOS you need to download the officially transcoded **HEVC-with-Alpha `.mov`** assets from GitHub Releases. Two steps:

1. **Download**: <https://github.com/PC2005-cloud/dsh-pet/releases/tag/assets-mov> (a fixed tag that's kept up to date; after unzipping, the file names match the webm files one to one)
2. **Drop them in**: put the `.mov` files into `$DSH_HOME/dsh-pet/main-animation/mov/` (for pet pack pets, `pet/<kind>-animation/mov/`)

## ③ Animations → plugin

```sh
# Sync the step04 playback variants into the plugin package (plain cp for webm)
cp step04/*.webm dsh-pet/assets/webm/   # playback format (VP9-alpha)

# Install the plugin locally (for --profile, use the one you actually use: dsh web → web, desktop app → desktop;
# see "Install from source" in INSTALL.en.md;
# file: points to the plugin directory dsh-pet/dsh-pet)
dsh plugin --profile web add file:D:/path/to/dsh-pet/dsh-pet
```

> The intermediate outputs (step01–04) are generated by the scripts and aren't committed; the `video/` source videos and the scripts are the actual deliverables and are maintained in the repo.

## 🎯 Publishing (webm only)

The plugin publishes a single npm package with a single asset format (webm); `files` is narrowed down to a fixed list (lib / src / assets/webm / runtime/electron-helper / assets/fonts / assets/pic / assets/config.jsonc / scripts/ensure-electron.mjs / cordis.patch.yml — see `prepare.js`; shared by browser and desktop mode, keeping the package as small as possible):

```sh
cd dsh-pet
npm publish --tag latest   # prepack runs the build automatically (full output + narrowed files), no manual build needed
```

- The client picks the playback extension at runtime: macOS WebKit (Safari/WKWebView) automatically uses `.mov`, everything else uses `.webm`
- Need the Safari/HEVC version (macOS)? The official mov assets are published in the GitHub Release `assets-mov`; just download them and unzip them into `main-animation/mov/`
