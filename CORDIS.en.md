# dsh-pet public Cordis services

[中文](CORDIS.md) | **English**

The service `petApi7340` exists in both halves under the same name, but in different containers (the host process / the DeepSeek Harness (DSH) web page), and neither can see the other.

This document is the **full contract** (parameters, return fields, edge cases and examples); for just a one-line preview of each member, see [`CORDIS-API.en.md`](CORDIS-API.en.md).

```js
ctx.get('petApi7340')
```

If the group you expect is missing, you're in the other half, or dsh-pet isn't enabled / is too old.

## Client half (inside the DSH web page; valid only within that page)

The entry point returns `{ getState, menuEvents, pose, progress }`.

### pose

**Parameters**

| Name | Type | Description |
| --- | --- | --- |
| `petId` | string | Pet id |

**Returns**: `{ x, y, facing } \| null`

| Field | Type | Description |
| --- | --- | --- |
| `x` | number | Horizontal coordinate of the center point, viewport-normalized 0–1 |
| `y` | number | Vertical coordinate of the center point, viewport-normalized 0–1 |
| `facing` | `left` \| `right` | Facing direction |

`null`: this pet isn't on this page.

```js
ctx.get('petApi7340').pose('main');
// { x: 0.8467, y: 0.2438, facing: 'left' }
```

### progress

**Parameters**

| Name | Type | Description |
| --- | --- | --- |
| `petId` | string | Pet id |

**Returns**: `{ playbackId, anim, currentTime, duration, paused, buffering } \| null`

| Field | Type | Description |
| --- | --- | --- |
| `playbackId` | `string \| null` | Id of this playback; `null` for animations the pet plays on its own (random walks / clicks / whispers…) |
| `anim` | string | Current animation: the name for an action from the pool (`walk`), or the address for an on-demand `url` playback |
| `currentTime` | number | Current playback position, in seconds |
| `duration` | number | Total video length, in seconds; `0` while the metadata isn't ready yet |
| `paused` | boolean | Whether playback is paused; also `true` once it has finished |
| `buffering` | boolean | Whether it is buffering (`readyState < 3` or a seek in progress) |

`null`: this pet isn't on this page.

```js
ctx.get('petApi7340').progress('main');
// { playbackId: 'pb_1755...', anim: 'walk', currentTime: 3.42, duration: 10.09, paused: false, buffering: false }
```

### getState

**Parameters**: none.

**Returns**: `PollState | null` — this page's most recent polled state, same shape as the `GET /state` response body; `null` until the first `/state` poll has come back.

| Field | Type | Description |
| --- | --- | --- |
| `counter` | number | Version of the whole state; increments whenever any leaf is written |
| `sections` | `Record<SectionName, StateLeaf>` | Global sections: `balance` / `workStatus` / `notify` / `config` / `menu` |
| `pets` | `Record<petId, Record<PetLeafName, StateLeaf>>` | Each pet's leaves: `say` / `anim` / `position` / `throw` / `lock` |

Every leaf is `{ counter, data }`: a changed `counter` means that entry has changed, and `data` is its current value (`null` = never written yet).

Usage notes:

- What you get is a **reference to the snapshot** and it is read-only; mutating it affects the pet page's own rendering.
- The whole snapshot is replaced on every poll, so an old object you're holding on to is never changed by later writes.
- It is `null` before the first poll; the data is per page, so other tabs can't read it.
- Zero requests: it reads from memory, so you can read it whenever you need to while rendering or in `requestAnimationFrame`.

```js
const s = ctx.get('petApi7340').getState();
if (s) {
  console.log('version', s.counter, 'this pet last said:', s.pets.main?.say?.data);
}
```

### menuEvents

**Parameters**

| Name | Type | Description |
| --- | --- | --- |
| `owner` | string | The owner used when registering the menu items |

**Returns**: same shape as the `GET /menu/events` response body.

| Case | Content |
| --- | --- |
| Success | `{ ok: true, events: Record<label, petId \| null> }` |
| Unknown owner | `{ ok: false, reason: 'unknown-owner' }` |

`events` covers every menu item visible on this page: a `petId` value means the item was clicked (on that pet), `null` means it wasn't clicked.

**Reading consumes them**: after a read, every flag resets to `null` and the next read only sees clicks made since then; repeated clicks on the same item keep only the last one. If this owner has no visible items on this page (never registered, already removed, or registered for `desktop` only), you get `unknown-owner`.

```js
const res = ctx.get('petApi7340').menuEvents('my-plugin');
if (res.ok) {
  for (const [label, petId] of Object.entries(res.events)) {
    if (petId !== null) console.log(label, 'was clicked on', petId);
  }
}
```

## Host half (inside the host plugin process)

The entry point returns `{ balance, voice }`.

### balance.register

Lets a third-party plugin register its own balance lookup, so the host no longer needs code changes for each provider.

**Parameters**

| Name | Type | Description |
| --- | --- | --- |
| `id` | string | Provider id; must match the provider reported by DSH |
| `fetch` | function | Fetches the data; its only argument is `{ provider }` (no key, no resolveAccount) |

**Returns**: `() => void`, an unregister function. Use it with `ctx.effect` so that it unregisters automatically when the plugin is unloaded.

**Throws** when: `id` is empty, `fetch` isn't a function, the id collides with a built-in id, or another third party has already registered it.

**What `fetch` returns**: `ok` is always `true`; every failure must `throw` (the host turns them all into `fetch-error`).

| shape | data |
| --- | --- |
| `windows` | `{ monthly, rolling?, weekly?, *CapUsd?, *ResetsAt?, rollingLabel? }` |
| `money` | `{ wallets: [{ currency, total, granted, toppedUp, fullBalance? }], tier? }` |
| `points` | `{ unit, total, full? }` |
| `custom` | Node tree: `{ views: CustomNode[], percent? }` or `{ rows: CustomNode, detailRows?: CustomNode, percent? }`; see below |

```js
export const inject = ['petApi7340'];

export function apply(ctx) {
  ctx.effect(() =>
    ctx.get('petApi7340').balance.register({
      id: 'my-gateway',
      async fetch({ provider }) {
        const res = await fetch('http://127.0.0.1:8080/v1/credits', { signal: AbortSignal.timeout(20_000) });
        if (!res.ok) throw new Error('HTTP ' + res.status);
        const j = await res.json();
        return { ok: true, provider, shape: 'points', data: { unit: 'credits', total: String(j.remaining), full: String(j.limit) } };
      },
    }),
  );
}
```

The host adds no timeout or retries around `fetch`.

#### The `custom` shape: draw your own bubble

`data` is a node tree, and the host and both front ends share the same renderer — what the bubble looks like is entirely up to you, with no plugin code changes needed for each provider.

Two forms (`views` takes precedence; if both are given, `rows` is ignored):

| Form | Shape | Pages |
| --- | --- | --- |
| Multi-page | `{ views: CustomNode[], percent? }` | Up to 4 pages; clicking cycles through them, wrapping from the last page back to the first |
| Legacy two-page | `{ rows: CustomNode, detailRows?: CustomNode, percent? }` | Combined into 1–2 pages; with only one page, the bubble isn't clickable |

`percent` is the percentage used and drives the balance tier animation: out-of-range values are clamped to 0–100; if it's missing or not a finite number, no animation plays.

Node fields:

| Field | Type | Description |
| --- | --- | --- |
| `tag` | `div` \| `span` \| `i` \| `b` \| `strong` \| `em` \| `img` | A tag outside this whitelist invalidates the whole page |
| `text` | string | A text fragment, rendered before the child nodes |
| `src` | string | Only valid for `img`; only `http` / `https` are accepted |
| `style` | `Record<string, string>` | Inline styles with camelCase keys, filtered against a whitelist by the parser |
| `children` | `CustomNode[]` | Child nodes |

Limits (exceeding any of them invalidates the whole page): depth 6, 200 nodes per tree, 24 children per node, 4 pages. A single text fragment longer than 120 characters is **truncated**; a single style value longer than 64 characters drops only that property; a `src` longer than 512 characters is invalid.

Failure handling: `fetch` throws → the bubble shows `fetch-error`; `shape: 'custom'` with any invalid page → the whole result is skipped for that tick, so you never get a half-broken state where the first pages work and a later page breaks when you flip to it.

```js
ctx.effect(() =>
  ctx.get('petApi7340').balance.register({
    id: 'my-gateway',
    async fetch({ provider }) {
      return {
        ok: true,
        provider,
        shape: 'custom',
        data: {
          percent: 42,
          views: [
            {
              tag: 'div',
              style: { display: 'flex', gap: '6px' },
              children: [
                { tag: 'span', text: 'Credits' },
                { tag: 'b', text: '420 / 1000' },
              ],
            },
            { tag: 'div', children: [{ tag: 'span', text: 'Next refresh in 5 min' }] },
          ],
        },
      };
    },
  }),
);
```

For complete 4-page and 3-page samples, see `lib/mock-balance.js` in [`tools/cordis-probe`](tools/cordis-probe/README.en.md) (`mock-custom-kinds` / `mock-custom-fancy`).

### balance.list

**Parameters**: none.

**Returns**: `{ builtin, external }`

| Field | Type | Description |
| --- | --- | --- |
| `builtin` | string[] | Built-in provider ids |
| `external` | string[] | Ids registered by third parties |

```js
ctx.get('petApi7340').balance.list();
// { builtin: ['opencode-go', 'commandcode', 'deepseek-official', 'deepseek-account'], external: ['my-gateway'] }
```

### voice.register

Lets a third-party plugin register its own speech-synthesis implementation. Several can be registered, each appearing in the `GET /voice/voices` catalog; the voice the user selects decides which one is used.

**Parameters**

| Name | Type | Description |
| --- | --- | --- |
| `id` | string | Unique identifier, kebab-case; part of the cache key; a duplicate registration throws rather than overwriting |
| `name` | string | Display name, used as the group heading on the settings page |
| `voices` | array | The voices this implementation supports, at least one: `{ id, name, tag? }`; `id` only needs to be unique within the implementation |
| `format` | string? | Output format `mp3` / `wav`, default `mp3`; determines the cache file extension and the response `Content-Type` |
| `timeoutMs` | number? | Timeout per synthesis (ms), default 15000 |
| `synthesize` | function | Takes `{ text, voice, rate, signal }` and returns the audio bytes (`Uint8Array`) |

The `voice` passed to `synthesize` is the voice id **without the provider prefix**, and it is guaranteed to be in this implementation's `voices`; `rate` is a numeric percentage (`0` = normal speed, `-10` = 10% slower; range -50..100).

**Returns**: `() => void`, an unregister function. Use it with `ctx.effect` so that it unregisters automatically when the plugin is unloaded.

**Throws** when: the definition isn't an object, `id` isn't kebab-case, `name` is empty, `voices` is empty or contains duplicate ids, `format` isn't mp3/wav, `timeoutMs` isn't a positive number, `synthesize` isn't a function, or the `id` is already registered.

**Behavior**

- **Multiple implementations coexist**: one per `id`, never overwriting each other; unregistering only removes the entry if it is still your own, so a late unregister can't evict a newer registration.
- The config stores the qualified `providerId/voice` id; if it can't be resolved, the request is rejected with `bad-request` — no other voice is substituted.
- The cache key is "qualified voice + rate + text", so switching implementation or voice never hits old audio.
- Failures must `throw`: the host normalizes them to `generate-error` and logs them; returning empty bytes also counts as a failure.
- Exceeding `timeoutMs` counts as a failure, and `signal` is aborted at the same time.

```js
export const inject = ['petApi7340'];

export function apply(ctx) {
  ctx.effect(() =>
    ctx.get('petApi7340').voice.register({
      id: 'my-tts',
      name: 'My Voice',
      voices: [
        { id: 'female', name: 'Female', tag: 'Soft' },
        { id: 'male', name: 'Male' },
      ],
      timeoutMs: 20_000,
      async synthesize({ text, voice, rate, signal }) {
        const res = await fetch('http://127.0.0.1:9000/speak', {
          method: 'POST',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify({ text, voice, rate }),
          signal,
        });
        if (!res.ok) throw new Error('HTTP ' + res.status);
        return new Uint8Array(await res.arrayBuffer());
      },
    }),
  );
}
```

### voice.list

**Parameters**: none.

**Returns**: `{ providers: [{ id, name, voices }] }`, the same data as `GET /voice/voices`; `voices[].id` is in qualified form (`providerId/voice`).

```js
ctx.get('petApi7340').voice.list();
// { providers: [{ id: 'edge', name: 'Edge', voices: [{ id: 'edge/zh-CN-XiaoyiNeural', name: '晓伊', tag: '女 · 活泼' }] }] }
// (the built-in Edge voices have Chinese display names: 晓伊 = Xiaoyi, 女 · 活泼 = "female · lively")
```

### speech.register

Lets a third-party plugin register its own speech-recognition implementation. Several can be registered, each appearing in `GET /voice/hear-providers`; whichever one the user selects is used. The built-in `dsh` is just an ordinary implementation with no special privileges.

**Parameters**

| Name | Type | Description |
| --- | --- | --- |
| `id` | string | Unique identifier, kebab-case; a duplicate registration throws rather than overwriting |
| `name` | string | Display name, the text shown in the settings page dropdown |
| `timeoutMs` | number? | Timeout per transcription (ms), default 30000 |
| `transcribe` | function | Takes `{ audio, signal }` and returns the recognized text |

**Returns**: `() => void`, an unregister function. Use it with `ctx.effect` so that it unregisters automatically when the plugin is unloaded.

**Throws** when: the definition isn't an object, `id` isn't kebab-case, `name` is empty, `transcribe` isn't a function, `timeoutMs` isn't a positive number, or the `id` is already registered.

**Behavior**

- **Multiple implementations coexist**: one per `id`, never overwriting each other; unregistering only removes the entry if it is still your own, so a late unregister can't evict a newer registration.
- The config stores the provider id (e.g. `dsh`); if it can't be resolved, the request is rejected with `bad-request` — there is no fallback to another implementation.
- `audio` is the **raw WAV bytes** (16 kHz / mono / PCM16); the host only blocks obviously invalid input and enforces the 7 MiB cap, and validating the format is up to the implementation.
- Returning an **empty string means nobody spoke in this clip** — that's a success, not a failure (the opposite of synthesis, where empty bytes mean failure).
- Failures must `throw`: the host normalizes them to `generate-error` and passes the original message back to the caller. `unsupported` is only produced when the host itself lacks a capability (e.g. the built-in `dsh` with no recognition plugin installed); a third-party implementation can't return it.
- Exceeding `timeoutMs` counts as a failure, and `signal` is aborted at the same time.
- Language detection is up to the implementation; requests carry no language parameter.
- **The host neither queues nor caches**: concurrency is up to the implementation, and the same audio goes through the implementation again every time.

```js
export const inject = ['petApi7340'];

export function apply(ctx) {
  ctx.effect(() =>
    ctx.get('petApi7340').speech.register({
      id: 'my-asr',
      name: 'My ASR',
      async transcribe({ audio, signal }) {
        const res = await fetch('http://127.0.0.1:9001/asr', {
          method: 'POST',
          headers: { 'content-type': 'application/octet-stream' },
          body: audio,
          signal,
        });
        if (!res.ok) throw new Error('HTTP ' + res.status);
        return (await res.json()).text;
      },
    }),
  );
}
```

### speech.list

**Parameters**: none.

**Returns**: `{ providers: [{ id, name }] }`, the same data as `GET /voice/hear-providers`.

```js
ctx.get('petApi7340').speech.list();
// { providers: [{ id: 'dsh', name: 'DSH 语音插件' }] }
// ('DSH 语音插件' is the built-in provider's display name: "DSH voice plugin")
```

### memory.register

Lets a third-party plugin register its own chat implementation, in which each of the three stages — recall, generate and capture — is optional. Several can be registered; whichever `id` the config names is the one used. The built-in `native` is just an ordinary implementation with no special privileges.

**Parameters**

| Name | Type | Description |
| --- | --- | --- |
| `id` | string | Unique identifier, kebab-case; a duplicate registration throws rather than overwriting; `native` can't be taken |
| `name` | string | Display name, the text shown in the settings page dropdown |
| `timeoutMs` | number? | Timeout per recall (ms), default 15000 |
| `recall` | function? | Takes `{ petId, userText, prepared, raw }` plus `signal`; returns the whole request body, or `undefined` to stay out |
| `capture` | function? | Takes `{ petId, userText, replyText, action?, image?, ts }`; the return value is ignored |
| `generate` | function? | Takes `{ ctx, system, history, userText, pool, actions, preferred, image }` plus `signal`; returns `{ ok: true, text, image?, action? }` or `{ ok: false, reason, message? }` |

At least one of `recall` / `capture` / `generate` is required.

**Returns**: `() => void`, an unregister function. Use it with `ctx.effect` so that it unregisters automatically when the plugin is unloaded.

**Throws** when: the definition isn't an object, `id` isn't kebab-case, `id` is `native`, `name` is empty, all three methods are missing, `timeoutMs` isn't a positive number, or the `id` is already registered.

**Behavior**

- **Multiple implementations coexist**: one per `id`, never overwriting each other; unregistering only removes the entry if it is still your own, so a late unregister can't evict a newer registration.
- The config option is `memoryProvider`, which stores a provider id; if it can't be resolved, it falls back to `native` and logs a line — a typo in the config never breaks chat (generation falls back to the built-in one as well).
- `recall` returns the **whole request body** `{ system, history, userText }`, which the core uses directly for generation without assembling anything further; returning `undefined` means staying out of this round, and the body the core assembled is used.
- The return value is shape-checked: if any of the three fields is missing, the whole body is discarded and logged, and it is treated as staying out.
- `prepared` is what the core assembled (persona + time and environment + the last N rounds); `raw` holds the raw facts (persona text, current time, city and weather, holidays, meme pool, action names, pet identity) — use the latter if you want to assemble the body yourself.
- Exceeding `timeoutMs` is treated as staying out, and `signal` is aborted; an implementation that ignores `signal` still can't hold up the reply.
- `capture` is called after local memory has been written to disk; the core doesn't wait for it, and anything it throws is only logged.
- If `generate` is provided it generates the reply, otherwise the built-in generation is used; `pool` / `actions` / `image` are passed through as-is, and the returned `image` / `action` are persisted and played as-is.
- If `generate` throws, times out or returns an invalid shape, it counts as a generation failure with **no fallback to the built-in one** — whichever implementation is selected is the only one used.
- **Writes are always done by the core**: whichever implementation is selected, reading and writing `memory.json` is unaffected, so switching to a third party never loses chat history.

```js
export const inject = ['petApi7340'];

export function apply(ctx) {
  ctx.effect(() =>
    ctx.get('petApi7340').memory.register({
      id: 'my-memory',
      name: 'My Memory',
      timeoutMs: 8000,
      async recall({ userText, prepared }, signal) {
        const res = await fetch('http://127.0.0.1:9002/search?q=' + encodeURIComponent(userText), { signal });
        if (!res.ok) throw new Error('HTTP ' + res.status);
        const hits = await res.json();
        if (hits.length === 0) return undefined;
        return { ...prepared, userText: '[Memory] ' + hits.join('; ') + '\n\n' + prepared.userText };
      },
      async capture({ userText, replyText }) {
        await fetch('http://127.0.0.1:9002/remember', {
          method: 'POST',
          body: JSON.stringify({ userText, replyText }),
        });
      },
    }),
  );
}
```

### memory.list

**Parameters**: none.

**Returns**: `{ providers: [{ id, name }] }`; the built-in `native` always comes first, and third parties are appended in registration order.

```js
ctx.get('petApi7340').memory.list();
// { providers: [{ id: 'native', name: '内置记忆' }, { id: 'my-memory', name: 'My Memory' }] }
// ('内置记忆' is the built-in provider's display name: "built-in memory")
```

### memory.resolve

Gets a **registered implementation instance** by id, for reusing another implementation's capabilities inside your own — the typical case is letting the built-in `powercontext` run a recall before the chat, then layering your own content on top.

**Parameters**

| Name | Type | Description |
| --- | --- | --- |
| `id` | string | Id of the implementation to get; an empty string is equivalent to `native` |

**Returns**: `ChatMemoryProvider` — the **very instance** that was passed in at registration (not a copy). You can call its `recall` / `generate` / `capture` directly; all three methods are optional.

**Behavior**

- An unregistered id falls back to `native` and **never returns `undefined`** — you must compare `provider.id` to confirm you got what you asked for; otherwise you'll mistake `native` handing the body back unchanged for your enhancement taking effect.
- What you get is a live instance: calling it is the same as running that implementation yourself, with timeouts, HTTP and errors all handled by the implementation itself.
- The two timeouts are nested: the `signal` you receive is bound to your `timeoutMs` (default 15000), while powercontext's own recall timeout is 6000, so the default configuration leaves enough room; set yours below 6000 and you'll cut it off first.

```js
export const inject = ['petApi7340'];

export function apply(ctx) {
  const api = ctx.get('petApi7340');
  ctx.effect(() =>
    api.memory.register({
      id: 'my-chat',
      name: 'My Chat',
      async recall(req, signal) {
        const builtin = api.memory.resolve('powercontext');
        // When it isn't registered you get native: without checking the id you'd think the enhancement worked
        if (builtin.id !== 'powercontext') return undefined;
        const base = await builtin.recall?.(req, signal);
        const body = base ?? req.prepared;
        return { ...body, userText: '[My notes]\n' + body.userText };
      },
    }),
  );
}
```
