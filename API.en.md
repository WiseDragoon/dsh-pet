# dsh-pet public HTTP API overview

[中文](API.md) | **English**

The host half of dsh-pet registers **a single prefix route**, `/dsh-pet-7340`, with the web server that DeepSeek
Harness (DSH) itself runs; the in-browser pet, the desktop pet, the settings page and third-party plugins all call the
same implementation. This document is only a **feature preview** (endpoint name + one line each); for the full
contract — parameters, response bodies, field semantics, error codes and examples — see
[`openapi.en.yaml`](openapi.en.yaml) in the repository root.

- **Base URL**: `http://127.0.0.1:<port>/dsh-pet-7340`, where `<port>` is the port the DSH web server actually listens on
- **Listens on 127.0.0.1 only, with no authentication**: any process that can reach that port on this machine can call
  it — never forward it to the public internet

---

## 1. Reading state

| Endpoint | Purpose |
| --- | --- |
| `GET /dsh-pet-7340/state` | **The single data source for polling**: every state flag lives here; add `?since=&timeout=` for long polling |
| `GET /dsh-pet-7340/config` | Reads the merged, final config (built-in defaults + user layer, with every field filled in) |
| `GET /dsh-pet-7340/config/meta` | Config file path, log file path, where each kind of data is stored on disk, and which profile to use when uninstalling |
| `GET /dsh-pet-7340/models` | Available providers and models (same source as DSH's own model picker) |
| `GET /dsh-pet-7340/chat?pet=` | Reads a pet's recent chat memory window; add `?rounds=` to choose how many rounds to read this time (0–200; defaults to the configured `chatMemoryRounds`) |
| `GET /dsh-pet-7340/pose?pet=` | Reads the live pose (position + facing) of a **desktop** pet; for in-browser pets, use the client-side service `petApi7340` instead of this route |

## 2. Occupancy lock

| Endpoint | Purpose |
| --- | --- |
| `POST /dsh-pet-7340/lock?pet=` | **Occupancy lock**: takes exclusive control of this pet during a coordinated performance (everything except the lock holder is muted); acquiring the lock wakes the pet up first, and it can't fall asleep while the lock is held; pass `lockId` to renew, omit it to create a new lock; returns `lockId` + `expiresAt` |
| `POST /dsh-pet-7340/lock/release?pet=` | **Release the lock**: `lockId` = the holder is done / `force` = the user takes over (reported by the renderer; third parties don't need to call it) |

**While the lock is held, the pet stays completely still**: it doesn't move on its own or pop up bubbles — balance,
whispers, work status and the like all step aside.

Endpoints marked "(lock required)" **must be called with `?lock=<lockId>`** by third parties. The lock exists for third
parties: holding it is what guarantees the pet is under your control for that period, without interruptions from other
plugins or from the pet's own events. Called without it → `lock-required`; with the wrong id → `lock-lost` (with a
`cause`: expired / released / taken over by the user).

Two edge cases:

- **When there is no lock**: without `?lock=`, everything works as usual; passing `?lock=` means you think you still
  hold the lock → you get `lock-lost`, and `cause` tells you how the lock was lost (expired / released / taken over by
  the user);
- **The user comes first**: if the user drags the pet, or hides / closes it, the lock is revoked immediately. `/whisper`,
  `/balance` and `/chat` are entry points the user triggers personally (context menu / slash commands), so they keep
  working while the pet is locked.

## 3. Making it talk (bubbles)

| Endpoint | Purpose |
| --- | --- |
| `POST /dsh-pet-7340/whisper?pet=` | Makes the pet **generate** a whisper (with the current model); the response carries `text` (plus `image` when a meme is attached), and the line still goes into the bubble as usual |
| `POST /dsh-pet-7340/broadcast?pet=` | **Third-party feed** (lock required): writes externally supplied text into the bubble (nothing is generated, it's only relayed); optional: a meme (`image` = a name from the pool / `url` = your own address), duration, a linked animation, and whether to read it aloud (`speak`, off by default) |
| `POST /dsh-pet-7340/bubble/clear?pet=` | **Clear the bubble** (lock required): dismisses the speech bubble early (only the bubble is touched, not the animation) |
| `POST /dsh-pet-7340/chat?pet=` | Says something to the pet and generates a reply, which is also written to chat memory; the response carries `text` (plus `image` when a meme is attached), and the reply still goes into the bubble as usual. An optional `attachment` (`mediaType` + base64) sends an image along with this round: the image is **recorded in memory** (as an attachment reference, not the image data itself) but only affects this round and never appears in the bubble; without it, the behavior is exactly the same as before. When `chatAnimationEnabled` is on, the reply may carry a `[动作:<name>]` tag; once accepted, the animation is played through the same pipeline as `/anim` |
| `DELETE /dsh-pet-7340/chat?pet=` | **Delete chat memory**: with `?ts=` (repeatable; values come from `messages[].ts` in `GET /chat`) only those rounds are deleted — the two messages of a round share one `ts` and are deleted as a pair; without `ts`, the pet's entire memory is cleared. Responds with `{ ok: true, removed }`; once everything is deleted, no empty object is left behind |
| `GET /dsh-pet-7340/chat/memory` | Lists chat history left behind by **deleted pets** (the pet is gone but its history remains, and `GET /chat` can't read it); only message counts and the last timestamp are returned |
| `DELETE /dsh-pet-7340/chat/memory` | Clears all of that leftover history in one go |
| `GET /dsh-pet-7340/memory/providers` | Catalog of memory implementations: `{ providers: [{ id, name }] }`, i.e. where the values of the config option `main.memoryProvider` come from; the built-in `native` always comes first, the rest follow in registration order |
| `POST /dsh-pet-7340/balance` | Refreshes the balance right away (the visible effect is likewise a bubble + tier animation); with `?pet=` (requires `surface=`) only that pet shows it, otherwise every pet with balance enabled does |
| `POST /dsh-pet-7340/environment` | **Check the environment**: city + weather; with `?pet=` (requires `surface=`) the result is written to `sections.env`; `?fresh=1` bypasses the cache |

## 4. Making it perform actions

| Endpoint | Purpose |
| --- | --- |
| `POST /dsh-pet-7340/anim?pet=` | **Play an animation on demand** (lock required): plays a name from the pool (same as the 动作 (Actions) entry of the context menu) or a third party's own `url`; optional `facing` sets the direction (`left`/`right`; omit it to leave the facing unchanged); returns `playbackId` |
| `GET /dsh-pet-7340/playback/{id}` | **Playback receipt**: queries the real status of that on-demand playback; add `?wait=&timeout=` to hold the request and wait |
| `POST /dsh-pet-7340/playback/{id}/report` | The renderer reports playback status (**internal channel**; third parties don't need to call it) |
| `POST /dsh-pet-7340/pose/report?pet=` | The desktop renderer reports its live pose (**internal channel**; third parties don't need to call it) |
| `POST /dsh-pet-7340/position?pet=` | **Position control** (lock required): moves the pet to normalized coordinates, `mode` = instant / spring / straight line; doesn't touch the animation. Also returns the **clamped** `x`/`y` |
| `POST /dsh-pet-7340/throw?pet=` | **Native throw** (lock required): gives the pet an initial velocity and sends it flying (`angle` in degrees, `power` as a multiplier) |
| `POST /dsh-pet-7340/sleep?pet=` | **Put it to sleep**: picks a complete set (start / loop / wake-up) from `animations.sleep` and writes it to `pets.<id>.sleep`; while it's asleep, automatic sources and manual triggers are all rejected (it gives way while a lock is held); with no sleep animations configured, returns `no-sleep-animations` |
| `POST /dsh-pet-7340/wake?pet=` | **Wake it up**: plays the wake-up animation, then returns to the random chain; returns ok even if it wasn't asleep (idempotent) |
| `POST /dsh-pet-7340/focus-session` | **Jump to a session**: switches the page to the given session; clicking a session bubble on the desktop pet goes through this route |
| `POST /dsh-pet-7340/reveal` | **Bring the DSH window back to the foreground** (**internal channel**; third parties don't need to call it): called by the browser half when a system notification is clicked; on Windows it forwards `dsh://open` via `explorer`; returns `revealed` — a non-desktop host and a failed spawn are both reported as outcomes, not errors |

## 5. Changing config and reloading

| Endpoint | Purpose |
| --- | --- |
| `PUT /dsh-pet-7340/config` | Saves the user-layer config (rebuilt from a whitelist; fine-tuning fields the user wrote by hand are kept) |
| `POST /dsh-pet-7340/config` | Overwrites the user config wholesale with the built-in defaults, i.e. "restore defaults" |
| `POST /dsh-pet-7340/pet-display` | **Change a single pet's display** (`web` / `desktop` / `both` / `none`); send only `{ id, display }` |
| `POST /dsh-pet-7340/pet-config` | **Write back every instance of a kind** (`{ entry, pets }`, where `entry` = the prefix of `pet/<name>-config.json`); rebuilt from a whitelist, keeping the top-level animation pools and the persona |
| `POST /dsh-pet-7340/reload` | Reloads the desktop side (restarts the desktop pet process and rebuilds the windows from the latest config) |
| `POST /dsh-pet-7340/locale` | Reports the DSH page's active language: `{ locale }` (e.g. `zh-CN`); the host re-resolves the pet language and replies `{ lang, source }` (**internal channel**, reported automatically by the browser half; third parties don't need it) |

## 6. Third-party menu items

| Endpoint | Purpose |
| --- | --- |
| `POST /dsh-pet-7340/menu/item` | **Register menu items** (replaces all of this `owner`'s items at once): `{ owner, labels: ["Slingshot","Fishing"], target?: "web"\|"desktop"\|"both" }`; omit `target` to show them on both sides |
| `DELETE /dsh-pet-7340/menu/item?owner=` | **Remove menu items** (all of this `owner`'s items; idempotent): returns `{ ok: true, removed: 2 }` |
| `GET /dsh-pet-7340/menu/events?owner=&wait=` | **Query clicks** (reading clears them; `wait` = long-polling time in milliseconds): returns `{ Slingshot: "main", Fishing: null }` |
| `POST /dsh-pet-7340/menu/click` | The renderer reports a click (**internal channel**; third parties don't need to call it) |

Third-party menu items are all gathered under **More** (更多) in the context menu. When a `label` is unique across all
third-party items, it is listed directly (`More / Slingshot`); when labels collide, each `owner` gets its own submenu
under More (`More / owner / label`), which is how same-named items are told apart. The host's own menu items are fixed
and don't take part in the collision check.

## 7. Assets

| Endpoint | Purpose |
| --- | --- |
| `GET /dsh-pet-7340/thumb/{petId}/{file}` | Animation assets (`.webm` / `.mov`, resolved by the owning pet) |
| `GET /dsh-pet-7340/font/{file}` | Font files |
| `GET /dsh-pet-7340/pic/{file}` | Notification icons (`pic/`) and memes (`pic/memes/{assetRoot}/`, resolved by the owning pet) |
| `GET /dsh-pet-7340/attachment?id=` | **Fetch an image**: turns an `image.attachmentId` (`sha256:…`) from chat memory back into the image |
| `GET /dsh-pet-7340/logo?root=` | Pet avatar: returns the plugin logo (`assets/logo.png`) by default; with `root=<assetRoot>` it returns the avatar uploaded for that pet pack, or the default if there is none |
| `GET /dsh-pet-7340/character?root=` | **Character reference image**: returns an official character sheet for the asset root (png / jpg / webp / gif), so third parties can keep the character consistent when generating their own images; it **does not call an image model on your behalf** — generation and billing stay with the caller |
| `POST /dsh-pet-7340/pet-avatar?root=` | **Upload an avatar**: `{ base64 }`, overwrites `pet/<assetRoot>-avatar.<ext>`; `root=main` (built-in) is rejected |

## 8. Work status (external writes)

| Endpoint | Purpose |
| --- | --- |
| `POST /dsh-pet-7340/work-status` | **Write work status from outside**: `{ state, task? }`, a single fixed external slot, last writer wins |
| `DELETE /dsh-pet-7340/work-status` | **Clear the external slot** back to idle (idempotent, 204) |

## 9. Voice

| Endpoint | Purpose |
| --- | --- |
| `POST /dsh-pet-7340/voice/speak` | Synthesizes and returns audio: `{ text, voice?, rate? }`; `voice` is a qualified `provider/voice` id and defaults to the config; a cache hit skips synthesis, and at most 3 requests can wait in the queue |
| `POST /dsh-pet-7340/voice/hear` | Transcribes audio into text: `{ audio, provider? }`, the base64 of a 16 kHz / mono / PCM16 WAV, capped at 7 MiB after decoding; `provider` defaults to the configured `speechProvider` |
| `GET /dsh-pet-7340/voice/voices` | Voice catalog: grouped by provider, with each voice `id` in qualified `provider/voice` form; front ends should render their picker from it instead of hard-coding ids |
| `GET /dsh-pet-7340/voice/hear-providers` | Catalog of speech-recognition implementations: `{ providers: [{ id, name }] }`, i.e. where the values of `provider` in `/voice/hear` come from |

## 10. Todos

| Endpoint | Purpose |
| --- | --- |
| `GET /dsh-pet-7340/todos` | Reads the todo list (open items first, the sooner the due date the higher, items with no due date last) |
| `POST /dsh-pet-7340/todos` | Creates one: `{ text, dueAt? }`, where `dueAt` is epoch milliseconds or `null` |
| `PATCH /dsh-pet-7340/todos/{id}` | Updates one: `{ text?, dueAt?, done? }`, with at least one field given |
| `DELETE /dsh-pet-7340/todos/{id}` | Deletes one (idempotent; returns the `removed` count) |

---

## state in detail

`GET /state` is the single outlet for every state flag, and its structure is fixed:

```jsonc
{
  "counter": 1755000000007,   // version of the whole S = sequence number of the latest write (top level, not a leaf)
  "sections": {               // global sections: a single copy shared by all clients
    "balance": {…}, "workStatus": {…}, "notify": {…}, "config": {…}, "menu": {…}, "focusSession": {…}, "env": {…},
    "locale": {…}
  },
  "pets": {                   // one copy per pet; keys are pet ids (may contain dots — don't split on them)
    "main": { "say": {…}, "anim": {…}, "position": {…}, "throw": {…}, "lock": {…}, "sleep": {…} }
  }
}
```

Each `{…}` is a leaf `{ counter, data }`: **a changed `counter` means the leaf was updated** (the only criterion).

`sections.locale` is the pet language: `data` is `{ lang, source }`, where `lang` is `zh` or `en` and `source` says where it
came from — `config` (forced by the `language` config field), `dsh` (DSH's language setting), `page` (reported by the page),
`system` (the OS language) or `default` (the English fallback when nothing else is known). It is state, not an event: the
host writes it at startup, so the first poll can use it right away.

**Long polling**: `?since=<previous top-level counter>&timeout=<ms>` (both required together, capped at 10 s). The
request **returns immediately** once any field changes, otherwise it is held until `timeout` expires; the response body
is the same as without the parameters.

**Front ends keep their own copy of `counter` wherever they need one**: the first fetch only records the baseline
without rendering; after that, an unchanged counter means no rendering, a changed one means render and update — that is
how you tell whether something changed and whether to act on it.

## Standalone mode (without DSH running)

When DSH isn't running, the same `/dsh-pet-7340` contract is served by a local service, plus three extra endpoints
**mounted at the service root** (**not under the `/dsh-pet-7340` prefix**):

| Endpoint | Purpose |
| --- | --- |
| `GET /`, `GET /health` | Service and plugin info: name, plugin root and version, listening port, uptime in seconds |
| `POST /shutdown` | Graceful shutdown: disposes the effects registered by the plugin (stops the desktop helper, clears the periodic timers), then closes the service; the process exits with code 0 |

Endpoints under `/dsh-pet-7340` keep their shape, but the three that depend on DSH are **explicitly degraded** (they fail
in a structured way instead of pretending to succeed): `POST /whisper` and `POST /chat` return
`reason: 'provider-missing'`, and `POST /balance` returns `reason: 'unsupported'`.

## Related

- [`CORDIS.en.md`](CORDIS.en.md) — the public Cordis services (client half, in-page `ctx.get()`, no network involved)
- [`openapi.en.yaml`](openapi.en.yaml) — the full contract (OpenAPI 3.1; can be imported directly into Swagger UI /
  Postman)
- [`tools/api-tester.html`](tools/api-tester.html) — the pet console: a sample page that plays a third-party consumer
  and lets you try the endpoints above interactively (start it with `node tools/api-tester.cjs`, which adds a local
  proxy to get around CORS)
