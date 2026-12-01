# dsh-pet public Cordis API overview

[中文](CORDIS-API.md) | **English**

dsh-pet provides two Cordis services: `petApi7340` inside the DeepSeek Harness (DSH) web page (the browser half) and a service of the same name inside the host process (the host half).
They share a name but live in different containers and can't see each other — in the page, `ctx.get()` only gives you the client-side set; in a host plugin, only the host-side set.
This document is only a **feature preview** (member + one line each); for the full contract — parameters, return fields, edge cases and examples — see [`CORDIS.en.md`](CORDIS.en.md).

- **How to get it**: `ctx.get('petApi7340')`; if the group you expect is missing, you're in the other half, or dsh-pet isn't enabled / is too old
- **Read-only**: neither service offers a control channel; making the pet talk, act or change its config still goes through HTTP (see [`API.en.md`](API.en.md))
- **Zero network**: a service call is an in-process function call — no connection is used and no port is involved

---

## 1. Client half (inside the DSH web page; valid only within that page instance)

| Member | Purpose |
| --- | --- |
| `pose(petId)` | Reads a pet's current position and facing (viewport-normalized, 0–1); returns `null` if the pet isn't on this page |
| `progress(petId)` | Reads a pet's current playback progress: animation name, current time, total duration, whether paused / buffering |
| `getState()` | Reads this page's latest full `/state` snapshot (same shape as `GET /state`); returns `null` before the first poll |
| `menuEvents(owner)` | Gets the click results of third-party menu items on this page (same shape as `GET /menu/events`; **reading consumes them**) |

## 2. Host half (inside the host plugin process)

| Member | Purpose |
| --- | --- |
| `balance.register(def)` | Registers a custom balance provider (`{ id, fetch }`): `shape` can be `windows` / `money` / `points` / `custom`, the last of which means drawing your own node tree; the host handles the scheduling and renders the bubble for everyone |
| `balance.list()` | Lists the built-in and registered balance provider ids, to confirm that a registration took effect |
| `voice.register(def)` | Registers a speech-synthesis implementation (`{ id, name, voices, format?, timeoutMs?, synthesize }`): once registered it appears in `GET /voice/voices`; multiple implementations coexist, `id` must be unique, and a duplicate registration throws instead of overwriting; `synthesize` receives `{ text, voice, rate, signal }` and returns audio bytes |
| `voice.list()` | Lists every implementation with its voices (`{ providers: [{ id, name, voices }] }`); same source as `GET /voice/voices` |
| `speech.register(def)` | Registers a speech-recognition implementation (`{ id, name, timeoutMs?, transcribe }`): once registered it appears in `GET /voice/hear-providers`; multiple implementations coexist, `id` must be unique, and a duplicate registration throws instead of overwriting; `transcribe` receives `{ audio, signal }` and returns text |
| `speech.list()` | Lists every recognition implementation (`{ providers: [{ id, name }] }`); same source as `GET /voice/hear-providers` |
| `memory.register(def)` | Registers a third-party chat implementation (`{ id, name, timeoutMs?, recall?, capture?, generate? }`): `recall` returns the whole request body before generation (`undefined` = stay out of this round), `generate` takes over reply generation (no fallback to the built-in one on failure), and `capture` receives the round after it has been persisted; multiple implementations coexist, and whichever `id` the config names is the one used |
| `memory.list()` | Lists every implementation (`{ providers: [{ id, name }] }`); the built-in `native` always comes first |
| `memory.resolve(id)` | Gets a registered implementation instance by id (unregistered ids fall back to `native`, so compare `provider.id` to confirm), for reusing another implementation's capabilities inside your own — e.g. letting the built-in powercontext run a recall before the chat |

---

## Related

- [`CORDIS.en.md`](CORDIS.en.md) — the full contract: parameters, return fields, edge cases and examples
- [`API.en.md`](API.en.md) / [`openapi.en.yaml`](openapi.en.yaml) — the HTTP side of the same plugin
- [`tools/cordis-probe`](tools/cordis-probe/README.en.md) — an example of a third-party plugin on the same page: it automatically lists dsh-pet's services and members and lets you call them directly
