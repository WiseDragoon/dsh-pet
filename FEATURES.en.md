# Features in depth (balance / whisper and chat / voice / work status / todos / sleep)

[中文](FEATURES.md) | **English**

> Back to [README](README.en.md)

The "Features" section of the README only lists what the plugin can do; this page goes into detail on these six.

## ⚙️ Balance display

1. **Built-in providers**: OpenCode Zen Go and Command Code are built in, plus DeepSeek with both of its sign-in methods (official API key, DSH account); they work as soon as the matching credentials are set up. For a provider without a balance API, the pet pops up a short text note instead of showing 0.
2. **Tiered animations**: six tiers based on "how much has been used" — the less balance is left, the more panicked the performance: 钱袋满溢 (overflowing money bag) → 金袋叮当 (jingling gold pouch) → 钱袋如常 (money bag as usual) → 数金皱眉 (frowning over coins) → 袋空如洗 (bag picked clean) → 分文不剩 (not a penny left). Each tier covers 20%, and only a fully used-up balance hits the last tier.
3. **Custom providers and bubbles**: you can plug in your own provider too — how the data is fetched and what the bubble looks like are entirely up to you, with no changes to the plugin.
4. **Three triggers**: an automatic check at the configured interval; and manual checks anytime, via right-click "Check balance" or by typing `/balance`.
5. **Per-pet setting**: the balance feature can be switched on or off for each pet; once it's off, there are no more automatic checks and no balance animations, but a manual check still gets a response.

## ⚙️ Whisper and chat

1. **Models**: whisper and chat can each have their own model; if none is set, they follow whichever model the current conversation uses, and if a configured model can't be reached, the pet automatically falls back to the current conversation's model and tries once more.
2. **Persona**: each pet can have its own persona that decides who it is and how it talks, and both whispers and chat follow it; leave it empty to use the one that comes with its entry.
3. **Triggers**: right-click "Whisper" or "Chat" to get a line anytime; hover over the pet and press `T` to start chatting right away; use the `/chat` command to chat and `/pet` to switch who you're talking to; whispers can also be left on to pipe up periodically by themselves.
4. **Images**: pick a file, capture the current screen, drag an image onto the pet, or simply paste with `Ctrl+V` — all four work; images go into DSH's attachment store, and each image is only stored once.
5. **Memes in replies**: the pet can attach an image to its replies: the switch is in the settings, and the images come from the meme folder — drop images into it to add your own; you can also set how many it may bring along at most each time.
6. **Memory**: you can configure "how many rounds of history to send the model" (0 sends none), while the chat log itself is kept in full; the chat window draws a line to mark which rounds will be included.
7. **Voice**: chat replies and manually triggered whispers are read aloud, while automatic periodic whispers stay silent by default — for voices, volume, speech recognition and plugging in your own services, see the "Voice" section below.
8. **Chat window**: a full chat window in the DSH sidebar: the whole history is there, you can tick rounds to delete them or clear everything at once (including old records left behind by deleted pets), and you can click any image — the ones you sent and the ones the pet attached — to view it full size.
9. **Environment context**: the system prompt for chat and whispers includes a "right now" line — the city roughly located from your public IP, plus the current weather looked up for it (temperature, feels-like temperature, humidity, wind speed). Since the city is only a rough guess, the prompt says it "may not be accurate"; if the weather can't be fetched, it says "couldn't get it this time", so the pet honestly says it doesn't know instead of making something up. That's why it can give a real answer to "do I need an umbrella today?". For the latest data right away, right-click "Check weather" to force a refresh and pop up the environment bubble.

## 🔊 Voice

1. **Both directions**: the pet can read text aloud (synthesis) and listen to you (recognition). Both go through the host, and the browser and the desktop share the same setup.
2. **What gets read aloud**: chat replies and manually triggered whispers; automatic periodic whispers are silent by default and can be turned on separately in the settings; todo reminders have their own switch too. The speaker icon next to each reply in the chat window plays that one line again.
3. **Voice, volume and master switch**: online Edge voices are used by default, and you pick a voice from the presets; volume is a 0–1 factor, with 1 being the loudest; with the master switch off, all automatic speech is muted, but clicking the speaker icon still plays.
4. **Bubbles wait for the voice**: when synthesis is slow, the bubble stays up and waits, and only closes once the audio has played to the end — no more "the text is gone before the sound starts"; if synthesis fails or times out, the bubble is left with a muted speaker icon, without interrupting the conversation.
5. **Which side speaks**: sound only plays on one side at a time — worked out from this pet's Display setting, with the desktop taking priority when both are on; nothing plays while the web page is in the background.
6. **Listening to you**: hold the mic button in the chat window and say something, or press the recording shortcut to start and stop recording; when you're done, the recording is transcribed and goes straight into the input box. Recordings that are too short are discarded as accidental taps, and if no sound was picked up you're told right there. The microphone only works over HTTPS / on localhost.
7. **Bring your own service**: synthesis and recognition each have a slot of their own; once you register your own implementation, the built-in one is no longer used (see the Cordis API docs for details).

## ⚙️ Work status sync

1. **Follows the session**: when enabled, the pet switches animations to follow the DSH session through six states — "thinking / working / sorting / waiting / success / error" — with a status bubble above its head at the same time.
2. **Rhythm**: in-progress states loop and their bubble stays up; success and error play only once, and their bubble closes by itself after 10 seconds.
3. **Bubble text**: it talks about the specific thing being done, based on the tool and command currently in use — reading a file is "Let me take a little peek at index.ts~", editing a file is "index.ts needs some fixing!", searching is "Now where's that TODO hiding?"; when running a command, it goes by the command name (`git push` → "Time to push it up — leave it to me!", `npm test` → "Running npm test real quick~"). Paths that are too long are cut down to the file name, and command names that are too long fall back to a generic line; when there's a task list, the item currently in progress is shown first. When no specific tool matches, it picks a random line from that state's own fallback lines.

## ⚙️ Todos

1. **Opening and closing**: right-click "Todo list", or hover over the pet and press `D`; to close it, click the ✕ in the top-right corner, click any empty space outside the panel, or press `D` again. Clicking the pet itself or dragging it away won't close it — moving the pet around while you look at the list is perfectly normal.
2. **Panel**: just like the balance, it sits in a bubble above the pet's head and moves along with it; its width, font size and padding all scale with the pet's size and the font-size setting, so switching pets or changing the font size needs no separate adjustment.
3. **Adding**: one line of text + an optional due time. The due time uses a custom-drawn calendar: click a date, then pick the hour and minute (the "h" / "min" columns; minutes in 5-minute steps), and click "Done" to close it; "Clear" goes back to no deadline. Picking a moment that has already passed is blocked.
4. **List**: unfinished items first, the closer the deadline the higher up, items with no deadline at the bottom; at most two rows are visible, and anything beyond that scrolls. Finished items are struck through and turn green; deleting takes two clicks to confirm, so a slip of the finger won't cost you anything.
5. **Reminders**: driven by a timer on the host, so the page doesn't need to stay open. Reminders start within 7 days of the deadline and get more frequent as it approaches (24h → 12h → 4h → 1h → 20m → 5m); once overdue, they come every 30 minutes for the first day and every 6 hours for the first week, and after that it stops bothering you. Only one visible pet speaks each reminder, and the bubble stays up for 15 seconds; if no browser or desktop pet is online at the moment, the reminder waits and is delivered once one connects.
6. **Where the data lives**: a single user-level list (not per pet), stored as `todos.json` in the plugin data directory; you can see the path under "Advanced (files)" on the settings page, and deleting that file is the same as clearing all todos.

## 😴 Sleep

1. **How to use it**: right-click "Sleep" to put it to bed; once it's asleep, click it once or right-click "Wake up" and it wakes up. You can also hover over the pet and press `S` to toggle (the same key for sleeping and waking); whichever of the three you use, it all goes through the same path.
2. **While asleep**: completely quiet — no moving on its own, no turning around, no random actions; whispers, balance, todo reminders and work status all leave it alone, and picking an animation, chatting or checking the balance from the right-click menu is blocked too, with nothing but an "I'm sleeping" in reply (the line is configurable).
3. **Sleep talk**: while asleep, it periodically mumbles a line of sleep talk, its tone decided by the persona + the sleep-scene prompt; it only shows a bubble — no animation change, and it isn't read aloud.
4. **Poses and lines**: you can configure several sleeping poses in `animations.sleep` (squatting, lying on its tummy…); each of a set's three segments can hold several candidates, picked at random. The three kinds of lines — falling asleep, waking up and being disturbed — are all written per kind in the config.

## Next steps

- Changing the config (size / position / multiple pets / physics / models / persona / pet kinds): see [CONFIG.en.md](CONFIG.en.md)
- Letting other plugins drive the pet: see [API.en.md](API.en.md) and [CORDIS.en.md](CORDIS.en.md)
