# dsh-pet for Claude Code

[中文](README.md) | **English**

A Claude Code plugin that makes the [dsh-pet](../README.en.md) desktop pet react to what Claude Code is doing: thinking, working (with a one-line label above its head), waiting for your approval, done, failed. It works in the terminal CLI and in the desktop app's Code tab, and needs no DSH.

It is a thin adapter: ten hooks feed one small Node script, which writes the pet's existing external work-status slot (`POST /dsh-pet-7340/work-status`) of a **standalone-mode** pet running on the same machine. The pet itself is not modified.

| Claude Code event                                                               | Pet state                                       | Label above its head                                            |
| ------------------------------------------------------------------------------- | ----------------------------------------------- | --------------------------------------------------------------- |
| `SessionStart`                                                                  | starts the pet if it is not running (see below) | none                                                            |
| `UserPromptSubmit`                                                              | thinking                                        | cleared                                                         |
| `PreToolUse`                                                                    | working                                         | `Bash: npm test`, `Edit: pet-hook.mjs`, `WebFetch: example.com` |
| `PostToolUse`, `PostToolUseFailure`                                             | result                                          | unchanged                                                       |
| `PreToolUse` for `AskUserQuestion` / `ExitPlanMode`                             | waiting                                         | `Question for you` / `Plan needs approval`                      |
| `PermissionRequest`, `Notification` (`permission_prompt`, `elicitation_dialog`) | waiting                                         | `Approve Bash: npm test`                                        |
| `Stop`                                                                          | success, cleared after 5 s                      | cleared                                                         |
| `StopFailure`                                                                   | error, cleared after 5 s                        | cleared                                                         |
| `SessionEnd`, `Notification` (`idle_prompt`), interrupted tool call             | back to idle                                    | cleared                                                         |

## Requirements

- The pet in standalone mode, running: `dsh-pet-standalone` (after `npm install -g dsh-pet`), or `npm run standalone` / `node lib/standalone.js` inside `dsh-pet/` of a checkout. See [INSTALL.en.md](../INSTALL.en.md#standalone-mode-no-dsh-needed). The status hooks do nothing, silently, while the pet is not running. The plugin can also start it for you when a session opens; see [Starting the pet with Claude Code](#starting-the-pet-with-claude-code).
- `node` (22 or newer) on the `PATH` of the environment Claude Code runs hooks in. If the desktop app does not see your Node (common with `nvm`), the hooks never run; see Troubleshooting.

## Install

Try it for one session:

```sh
claude --plugin-dir /path/to/dsh-pet/claude-code
```

Keep it installed:

```sh
claude plugin marketplace add /path/to/dsh-pet     # or the GitHub repo, e.g. WiseDragoon/dsh-pet
claude plugin install dsh-pet-claude-code@dsh-pet
```

## Starting the pet with Claude Code

On `SessionStart` the plugin starts the pet if it is not already running, so opening Claude Code brings it up. It looks for the pet in this order:

1. the checkout named by the `DSH_PET_DIR` environment variable: the folder that holds the built `lib/standalone.js`, i.e. `dsh-pet/` of a clone;
2. `dsh-pet-standalone` on `PATH` (`npm install -g dsh-pet`, or `npm link` inside a clone);
3. a clone next to the plugin (`../dsh-pet`), which is what `--plugin-dir` of a clone gives you.

An installed plugin is a copy in Claude Code's cache, so with a clone use 1 or 2. In the desktop app, set `DSH_PET_DIR` in the `env` block of `~/.claude/settings.json`:

```json
{ "env": { "DSH_PET_DIR": "/path/to/dsh-pet/dsh-pet" } }
```

- It only ever starts the pet. Close her whenever you like (close her window, or Quit from her tray menu): the whole pet exits and stays closed until the next session starts. A pet that is already running is left alone.
- The pet is started detached, so it keeps running after the session ends.
- The pet has no single-instance guard of its own, so the hook keeps a 30 second lock (`~/.dsh/dsh-pet/autostart.lock`): sessions opening together start one pet, not several.
- If no pet is found by any of the three, nothing happens and nothing is printed.

## In-app band (Claude Code desktop app)

`display: web` and `both` of the pet mean DSH's in-browser overlay, which cannot run inside Claude Code. The nearest equivalent is a second plugin, `dsh-pet-band` (in [`band/`](band)): the pet in a band above the prompt, with a line of text beside it. It is fed by Claude Code's own events, so unlike the hooks above it does not need the standalone pet to be running, and the two can run side by side (the floating desktop pet plus the band).

```sh
claude plugin install dsh-pet-band@dsh-pet     # same marketplace as above
```

It plays the same clips as the pet: thinking, working (the second line shows the tool call), checking the results, waiting (a permission prompt or a question; amber border), success with its summary (`12s · 3 tools`) and error (red border), idle otherwise. Success, error and the click reactions play their clip through once; the other looks loop. A tool that fails or is refused flashes the error.

**Click the pet** and it plays one of its five click reactions, picked at random as in DSH.

| Command                  | What it does                                       |
| ------------------------ | -------------------------------------------------- |
| `/pet`                   | Hide or show the pet (remembered between sessions) |
| `/pet show`, `/pet hide` | Show or hide it explicitly                         |
| `/pet demo`              | Play every look through once                       |

How it is drawn follows two other Claude Code pet mods, [clawd-pet](https://github.com/Revono/clawd-pet) and [gmorubio's pet](https://github.com/gmorubio/claude-mods/tree/main/pet): the desktop draws an `Svg` at a fixed size in CSS pixels, and the band swaps it by redrawing, 8 frames a second. Their pets are pixel art; this pet is an illustration, so each frame is a small WebP cut from the pet's own clips and embedded in the SVG. The 12 clips come to about 920 frames and 6 MiB in `band/frames/`; regenerate them with `python3 claude-code/band/tools/extract-frames.py` (needs `ffmpeg` with libvpx and Pillow). No code was copied from either mod.

**Checked in the desktop app on Linux:** the band draws the pet from the embedded WebP, with the state line. **Not yet checked:** whole-clip playback, clicking the pet, and flicker at 8 frames a second.

**The frame stays.** The gray card behind the band is the app's own, drawn with fixed styles around whatever a plugin puts in the band; no property of a plugin's tree removes it. The other places a mod can draw were tried or ruled out: a widget pane docks as a tab in the side panel and is hidden when another tab is opened (it was in an earlier version and was dropped), and the only slot that floats over the chat, `BesidePrompt`, draws characters only, which turns the illustration into a blur. Only the floating pet window is frameless, and it lives outside Claude's window.

What it cannot do: it is not a floating always-on-top overlay, and has no dragging, roaming, right-click menu or chat. It draws only in the desktop app; in the terminal and VS Code the band is left alone. Test it with `claude plugin test claude-code/band`.

## Chat and whispers: which AI answers

The pet's chat and its timed whispers need a model. In standalone mode that is chosen on the AI settings page (right-click the pet → "Open AI settings"), in the **Provider** dropdown. Two choices need no API key:

- **Ollama (local)**: your own Ollama, through its OpenAI-compatible API (`http://127.0.0.1:11434/v1`). Pick a model with the arrow on the model field. Free and private, but as slow as your hardware.
- **Claude (via Claude Code)**: runs the `claude` command you are already signed in to, once per reply, with no tools, no hooks and none of your Claude Code settings loaded, so it cannot trigger this plugin's own hooks. Replies count against your Claude plan, and whispers fire on a timer (every 5 minutes by default), so it defaults to `haiku`; `sonnet` and `opus` are in the list. If the desktop app does not see `claude` on its `PATH`, set `DSH_PET_CLAUDE_BIN` to its full path. It uses your signed-in Claude Code account; an `ANTHROPIC_API_KEY` in the environment is deliberately not passed on, so use the Anthropic protocol of the Custom provider if you want to pay through the API instead.

Voice lines (Microsoft Edge's online read-aloud voices, no key) are spoken together with whispers, so they come back as soon as one of these works.

**Tested:** the Claude path against a fake `claude` in the unit tests, and live on Linux (connection test and a whisper through `claude -p` with `haiku`); the Ollama path live with `gemma4`. A chat reply through the Claude path was also checked live. **Not tested:** `claude` on Windows or macOS.

## Remembering what you worked on

If the pet's long-term memory is PowerContext, it can know what you did in the last day. Set **Recent-work scope** on the memory card (settings page, or `memory.powercontext.recentScope` in `main-config.jsonc`) to the title of the PowerContext scope that holds your Claude Code prompt memories, normally `personal`. Whispers and chat then carry up to 12 one-line memories created in the last 24 hours, newest first, and she mentions one only now and then. Empty means off, which is the default.

- Nothing is saved for this: she reads what PowerContext already extracted from your Claude Code prompts, so the digest is only as good as that extraction. The listing is not time-filtered by the server, so the whole scope is read at most once every 5 minutes.
- **Privacy:** those memories contain project names and paths. They go into the prompt sent to whichever model answers (Claude, or your Ollama), and a whisper is shown on screen and read aloud by Microsoft Edge's online voice. Leave the field empty if you do not want that.
- Her own chat turns are still written to a `dsh-pet:<pet>` scope, but this server version does not turn those raw turns into memories by itself, so they are not recalled. Recall now falls back from `hybrid` to `text` search when the server's embedding backend errors.

## Limits of the hooks plugin

- **One slot, last writer wins.** The pet's external work-status slot is single by design. With several Claude Code sessions open at once they overwrite each other: an approval prompt in one session can be replaced by another session's next tool call.
- **Interrupts** (from the hooks documentation, not tested by hand). Esc during a tool call reaches the plugin as `PostToolUseFailure` with `is_interrupt`, and clears the pet at once. Esc while the model is writing is not reported by any hook, so the pet stays on its last state until the `idle_prompt` notification (about a minute later) or your next prompt.
- **Tested:** the hook script against a fake pet and against a real standalone pet, one headless `claude -p` run with the plugin loaded through `--plugin-dir`, and a live session in the desktop app's Code tab on Linux (the pet followed that session's own tool calls). **Not yet tested:** the marketplace install above. Also not mapped: the task-list tools (`TaskCreate` / `TaskUpdate`, and the desktop app's own plan tool), because they carry no stateless "current step" to show.
- **Labels are English** and show file names and commands on screen; mind this when sharing your screen.
- **Not ported:** balance (DeepSeek-specific), DSH system notifications, jump-to-session. The desktop app already notifies you itself.

## Troubleshooting

- The pet does not start with the session: check that one of the three places above resolves (for the desktop app, that `DSH_PET_DIR` reached its environment), then start Claude Code with `--debug` and look for `dsh-pet hook: cannot start the pet`. The pet's own log is `~/.dsh/dsh-pet/logs.txt`.
- The pet does not react: check that `~/.dsh/dsh-pet/standalone-runtime.json` exists (it is written while the pet runs and removed when it quits; `DSH_HOME` moves the `.dsh` directory), then start Claude Code with `--debug` and look for `dsh-pet hook:` lines. A wrong token or rejected payload is reported there as `HTTP 403` / `HTTP 400`.
- No hook runs at all: Claude Code could not start `node`. Make sure the desktop app is launched from an environment where `node` resolves (for `nvm`, a Node on the system `PATH`, e.g. via a symlink in `/usr/local/bin`).
- Tests: `node --test "claude-code/test/*.test.mjs"` from the repository root.
