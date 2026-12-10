# Configuration (size / position / multiple pets)

[中文](CONFIG.md) | **English**

> Back to [README](README.en.md)

The pet's size, position and multiple pets are all configurable, in two ways:

> 💡 **The two ways only differ in where you edit — both end up in the same user config.** And there's far more you can configure than the handful of options on the settings page: the settings page covers size / position / margins / Display / the balance switch / multiple pets, but **hand-writing the config file lets you configure anything you like** (animation pools, playback weights, event animations, refresh intervals…), as long as it **uses the same format as the bundled default config `config.jsonc`**; every field you set in the user config **replaces the default value of that field as a whole**.

## Option 1: Settings page (recommended)

DSH Settings → "Pet Config":

- **Size**: width in px (height is automatic = width × 9/16); there's also a **max screen width** (%, default 100, i.e. no cap): it limits how much of the screen width the character itself takes, with px as the upper bound of the frame — 100 ≈ unlimited (looks the same on the desktop as plain px), 30–50 makes the pet noticeably smaller on a phone in portrait mode, and with 150 the character gets wider than the screen (the frame is still clamped by px). It's only computed once when the page loads, so after resizing the window you need to refresh for it to take effect
- **Position**: one of the four corners (corner) + horizontal/vertical margins (marginX / marginY)
- **Display** (display): web = browser only / desktop = desktop only / both = both / none = neither
- **Balance**: only when it's checked does this pet trigger balance animations and show the balance bubble (if the provider has no registered balance API, a bubble with a text note pops up instead)
- **Multiple pets**: add/remove pets; each pet has its own id, size and position
- **Kinds (pet pack)**: character packs in the `pet/` directory are listed in the pet list as well (grouped by kind), and you can change their name / size / position / display mode / the four switches / instance persona just the same; each group's "+" creates a new instance of that kind. On save, main is written to `main-config.jsonc` and file pets are written back to their own pack configs (the top-level animation pools and personas are kept as they are); each kind must keep at least one pet, so deleting the last one is refused
- **Physics**: the drag-and-throw feel (gravity / bounciness / contact friction / throw power / ceiling bounce / pet collisions / collision haptics / tilt gravity / shake to throw) can also be adjusted graphically on the settings page, without hand-editing the config file. Collision haptics (`physics.hapticEnabled`, on by default) buzzes once whenever the pet hits a wall, lands on the floor, hits the ceiling or bumps into another pet: it works in browsers such as Chrome / Edge, not on iOS or in WebView-shell browsers like Via, and the system's Do Not Disturb mode blocks the vibration. Pet collisions (`physics.petCollision`, on by default) bounce pets apart with conservation of momentum (mass ∝ size²). Impact animation (`physics.impactAnimEnabled`, on by default) plays a random clip from `animations.impacts` when the pet hits the edge of the screen or window, or bumps into another pet; the impact speed has to reach a built-in threshold (light bumps don't count), an impact animation that's already playing isn't interrupted by a new hit, and once it finishes it can trigger again; it doesn't play while the pet is asleep (so the sleeping pose isn't replaced). Without `impacts` there's no such effect. Motion control is split into two switches: tilt gravity (`physics.tiltGravity`, off by default) replaces the fixed downward gravity with the direction the phone is tilted (with `gravity` at 0 there's nothing to take the strength from, so it's effectively off); shake to throw (`physics.shakeThrow`, off by default) flings the pet along the direction of the shake (power = base × `throwPower`), independent of how strong gravity is, so you can still fling it around for fun with `gravity` set to 0. Both only work over HTTPS or on localhost
- **AI models**: whisper and chat can **each use their own model** — the "Chat & models" card on the settings page has one dropdown for each (the same kind as the model picker at the bottom right of the DSH chat box: a search box + a list grouped by provider, with options from the same source); choosing "Follow current conversation" = use the current conversation's model, and if a chosen model fails, it automatically falls back to the current conversation's model and retries once
- Clicking "Save" **applies instantly** (no refresh needed); "Sync" writes the **verbatim text** of the bundled default config for the current language (`config.jsonc` in Chinese, `config.en.jsonc` in English — comments and every advanced field included) into the user config — both resetting to the defaults and leaving you a complete config that you can edit directly
- **Voice**: text-to-speech and voice input each pick their own implementation. Voices and recognition implementations are both provided by the host (two catalogs, `/voice/voices` and `/voice/hear-providers`); the config stores a qualified id such as `provider/voice`, or a provider id, and the page hard-codes no voices at all; if the selected implementation gets uninstalled, requests fail with an explicit error instead of silently switching to another one
- **Language**: the "Language" card picks the pet's language — menus, bubbles, notifications, the todo panel, desktop windows, her lines and the prompts sent to the model all follow it. "Follow DSH" (the default) matches DSH's language setting, and anything other than Chinese uses English; picking 中文 or English stops following DSH, and this settings section and the pet chat panel switch to the chosen language too. Written with "Save"

## Option 2: config.jsonc (single source of truth)

The `pets` array in the plugin package's `dsh-pet/assets/config.jsonc` defines the **default pets**:

```jsonc
"pets": [
  { "id": "main", "size": 462, "balanceEnabled": true, "display": "both", "position": { "corner": "top-right", "marginX": 24, "marginY": 100 } }
]
```

- Each pet: `id` (identifier) / `size` (width in px) / `sizePercent` (optional, percentage of the screen width, 1–100; when set, the pet is capped by the window width, with `size` as the upper bound) / `balanceEnabled` (whether the balance feature is on; required boolean) / `display` (web/desktop/both/none; required, see above) / `position` (corner: one of the four corners + marginX/marginY margins)
- Balance refresh interval: `eventsRefreshSec.balance` (seconds) — how often the balance data is refreshed and the balance animation is triggered; it fires once right at startup and then repeats on this interval (default 1800)
- Changes made on the settings page are saved to the user-level `$DSH_HOME/dsh-pet/main-config.jsonc` (the **full pet list**, overriding the bundled defaults); "Sync" writes the verbatim text of the bundled `config.jsonc` into that file (equivalent to falling back to the defaults, except the file stays around and can be edited directly)
- **Chinese and English defaults side by side**: next to `config.jsonc` (Chinese) sits its English twin `config.en.jsonc`, with exactly the same structure and values — only the text fields (`whisperPrompt`, the three sleep line lists, `workStatusTexts`, the `memes` descriptions), the default voice `voiceName` and the default pet name differ by language; the English one is used when the pet language is English. If one of these fields in the user layer is identical to the bundled default of **either** language, it counts as unchanged and follows the current language — so after a "Sync", switching languages still switches what the pet says; values you edited stay as they are

## Option 3: Edit the config file by hand (advanced, configure anything)

The user-level config file lives at `$DSH_HOME/dsh-pet/main-config.jsonc`. **It uses exactly the same format as the bundled default config** — to change something, just follow the structure of `assets/config.jsonc`; invalid or missing fields fall back to the defaults, so there's no need (and no way) to write out the whole thing. "Sync" on the settings page generates this complete file for you (a verbatim copy of the bundled `config.jsonc`, with all its comments):

| Field | Purpose | Same format as the default |
| --- | --- | --- |
| `pets` | Pet list (size / position / multiple pets / balance switch) | Array; each item has the `pets[]` structure |
| `animations` | **Animation pools**: idle / turn / drag / clicks / moves / categories / events (event animations such as balance) / sleep (sleep sets, optional) / impacts (impact animations, optional) | Same as the `animations` structure |
| `animationWeights` | Playback weights of the animation chain (idle / turn / move) | Same as the `animationWeights` structure |
| `eventsRefreshSec` | Event refresh intervals (seconds): `whisper` for whispers, `sleepTalk` for sleep talk, `balance` for the balance | Same as the `eventsRefreshSec` structure |
| `sleepStartTexts` | **Falling-asleep lines** (entry level, one is picked at random; shown in a bubble when the "start" segment plays) | Non-empty array of strings |
| `sleepEndTexts` | **Waking-up lines** (entry level, one is picked at random; shown in a bubble when the "wake up" segment plays) | Non-empty array of strings |
| `sleepRefuseTexts` | **Refusal lines when disturbed while asleep** (entry level, one is picked at random) | Non-empty array of strings |
| `notificationsEnabled` | Master switch for system notifications (boolean) | Same as `notificationsEnabled` |
| `notifyWhenFocused` | **Notify while focused**: true = still show notifications and speak work-status lines while the page is visible and focused (boolean, default false) | Boolean; the default is fine |
| `automationSilent` | **Silence scheduled runs**: true = rounds started by scheduled tasks show no work status, speak nothing and pop up no notifications; messages you send yourself are unaffected (boolean, default false) | Boolean; the default is fine |
| `chatAnimationEnabled` | **Chat actions**: when on, chat hands the list of actions under `animations.categories` to the model, which picks one to act out on the spot based on the context (boolean, default true) | Boolean; the default is fine |
| `environmentCity` | **Weather city override**: empty = locate automatically from your public IP; enter a city name (e.g. "Yangzhou") to look up the weather for it instead of using IP location. Only read from the main entry; enter a city, not a province | String, default `""` |
| `language` | **Pet language**: `auto` (default) follows DSH's language setting — when DSH picks its language automatically, the page language and then the OS language decide, and anything other than Chinese uses English; `zh` / `en` force a language, and this settings section and the pet chat panel follow it too. Only read from the main entry | `auto` / `zh` / `en`, default `"auto"` |

> Override semantics: any field given in the user layer **replaces that field as a whole** (e.g. if you write `animations`, your entire animation pool is used instead of the default one), and the fields you leave out fall back to the bundled defaults. Validation runs when the plugin loads — format errors are reported explicitly in the DSH console, instead of silently running with a broken config.

## Option 4: Extra pets (pet pack) — adding a new "kind"

Options 1–3 only adjust **instances of the default pet** (count / size / position), and there's always just one global animation pool. To add a **whole new kind of pet** (its own animation pool + its own assets), create a `pet/` directory under the user data root:

```
$DSH_HOME/dsh-pet/
├─ main-config.jsonc           ← main pet config (already there, leave it as is)
├─ main-animation/webm/*.webm  ← main pet assets (already there, belong to main only)
└── pet/
   ├── pig-config.json          ← config of the extra pet "pig" (file-name stem = kind name; instance ids can be anything)
   └── pig-animation/*.webm     ← pig's own animation assets (laid out flat, like main-animation)
```

Each extra pet = one `-config.json` + one `-animation/` directory, paired by the same prefix; they're discovered automatically by scanning `pet/` and take effect in the browser and on the desktop at the same time. One `-config.json` defines **one "kind"** (animation pool + asset directory), and its `pets` array can hold **any number of instances** of that kind (sharing the animation pool and the assets):

```jsonc
// pet/pig-config.json — a complete config with the same structure as main-config.jsonc
{
  "notificationsEnabled": true,
  "notifyWhenFocused": false,
  "pets": [
    {
      "id": "pig1", // instance id (there can be several; it doesn't have to match the file-name prefix)
      "size": 420,
      "balanceEnabled": true,
      "display": "both", // web / desktop / both / none
      "position": { "corner": "top-right", "marginX": 24, "marginY": 100 },
    },
    {
      "id": "pig2",
      "size": 360,
      "balanceEnabled": false,
      "display": "web",
      "position": { "corner": "top-left", "marginX": 24, "marginY": 100 },
    },
  ],
  "animations": {
    "idle": ["待机"], // animation names = file names in pig-animation/ (待机 = idle)
    "turn": [],
    "drag": [],
    "clicks": ["打滚"], // 打滚 = rolling around
    "moves": {
      "default": {
        "minDist": 80,
        "maxDist": 360,
        "margin": 20,
        "leadSec": 2,
        "tailSec": 2,
      },
      "actions": [],
    },
    "categories": [],
    "events": {
      "balance": [
        "balance-overflowing-purse",
        "balance-jingling-purse",
        "balance-purse-as-usual",
        "balance-frowning-at-coins",
        "balance-empty-purse",
        "balance-not-a-penny-left",
      ],
    },
  },
  "animationWeights": { "idle": 80, "turn": 0, "move": 0 },
  "eventsRefreshSec": { "balance": 1800 },
}
```

Rules (**strictly isolated** from the main pet — never mixed):

- **Assets are only looked up in its own folder**: asset directory name = file-name prefix (`pet/pig-config.json` → `pet/pig-animation/`), shared by every instance of that kind; animation URLs are `/thumb/<prefix>/<name>.webm`, and anything not found is a 404 — it never falls back to `main-animation` or the bundled assets
- **Animation pools don't fall back to the global one**: `animations` / `animationWeights` must be written out in full (missing = config error)
- **`animations.sleep` is an optional section** (sleep actions): leaving it out = this kind can't sleep, "Sleep" doesn't appear in the right-click menu, and the other animations are unaffected. If present, it's an array of "sets", and each set `{ start, loop, end }` has three segments, each an array of candidates; when falling asleep, one whole set is picked at random and all three segments are taken from it, and on entering each segment one candidate within it is picked at random (avoiding the one that just played). For the structure, see the `sleep` comment in the bundled `assets/config.jsonc`
- **Sleep lines are written per kind**: `sleepStartTexts` / `sleepEndTexts` / `sleepRefuseTexts`; if you leave them out, the built-in ones are used; `eventsRefreshSec.sleepTalk` is the sleep-talk interval (seconds, default 60)
- The same constraints as the main config: every pet in `pets` has complete, valid fields, ids are unique within the array, and `animations` / `animationWeights` are validated by the same set of rules; `notificationsEnabled` / `eventsRefreshSec` are global properties that pet files don't govern (ignored if present, no error if absent)
- Invalid config / missing `-animation/` directory / instance id clashing with a main pet → an explicit error at load time, and that pet is skipped (other pets are unaffected)
- The settings page **does list** file pets (grouped by kind): change the name / size / position / display mode / the four switches / instance persona and save, and it's written back to that kind's own config file — never mixed into `main-config.jsonc`, with the file's top-level animation pool and persona kept as they are; "+" creates a new instance of that kind, and each kind must keep at least one
- Balance tier animations follow each pet's own `events.balance`
