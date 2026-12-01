# dsh-pet 🐾

[中文](README.md) | **English**

<p align="center">
  <a href="https://www.npmjs.com/package/dsh-pet"><img alt="npm version" src="https://img.shields.io/npm/v/dsh-pet?label=npm&color=blue"></a>
  <a href="https://www.npmjs.com/package/dsh-pet"><img alt="npm monthly downloads" src="https://img.shields.io/npm/dm/dsh-pet?label=monthly%20downloads&color=brightgreen"></a>
  <a href="https://www.npmjs.com/package/dsh-pet"><img alt="total downloads" src="https://img.shields.io/npm/dt/dsh-pet?label=total%20downloads&color=success"></a>
  <a href="https://github.com/PC2005-cloud/dsh-pet/releases"><img alt="release downloads" src="https://img.shields.io/github/downloads/PC2005-cloud/dsh-pet/total?label=Release%20downloads&color=5C6BC0"></a>
  <a href="https://github.com/PC2005-cloud/dsh-pet"><img alt="stars" src="https://img.shields.io/github/stars/PC2005-cloud/dsh-pet?style=social"></a>
  <a href="https://github.com/PC2005-cloud/dsh-pet/blob/main/LICENSE"><img alt="license" src="https://img.shields.io/github/license/PC2005-cloud/dsh-pet?color=orange"></a>
  <a href="https://awesome-dsh-plugin.com"><img alt="awesome dsh plugin" src="https://awesome-dsh-plugin.com/badge.svg"></a>
  <a href="https://github.com/PC2005-cloud/dsh-pet"><img alt="repo size" src="https://img.shields.io/github/repo-size/PC2005-cloud/dsh-pet"></a>
  <a href="https://github.com/PC2005-cloud/dsh-pet/issues"><img alt="issues" src="https://img.shields.io/github/issues/PC2005-cloud/dsh-pet"></a>
  <img alt="platform" src="https://img.shields.io/badge/platform-DeepSeek%20Harness%20Web-8A2BE2">
  <img alt="assets" src="https://img.shields.io/badge/assets-dynamic%20animations-ff69b4">
  <a href="https://atomgit.com/PC2005-cloud/dsh-pet"><img alt="AtomGit" src="https://img.shields.io/badge/AtomGit-mirror-4B8BBE"></a>
  <a href="https://pet.lxpavilion.top/en/"><img alt="dashboard" src="https://img.shields.io/badge/dashboard-pet.lxpavilion.top-4C8DF6"></a>
</p>

A desktop pet that lives inside [DeepSeek Harness](https://github.com/deepseek-ai/deepseek-harness) (DSH): idle breathing, random actions (dozing off, playing with a Rubik's cube, having hot pot…), turning left and right, roaming the screen, a squishy bounce when clicked, drag-and-fling with rebounds, and on-demand picks from the right-click menu — over a hundred transparent animations that chain together seamlessly. It also switches work-status animations to follow DSH session events, plays tiered balance animations with a bubble overhead, whispers and chats with you, and pops up system notifications when the window loses focus. Run several pets on one screen, let them leave the browser and move onto your **desktop** (a small transparent, always-on-top window), or add a **brand-new kind of pet** yourself (pet pack).

This isn't just another plugin — it's a **complete three-part project**:

```
① Prompts (recipe)         →  ② Asset pipeline (engine)         →  ③ Plugin (product)
recipes for AI animations     source video → transparent clips     the pet running in DSH
```

Anyone can clone this repo and **build their own desktop pet from scratch** — swap the character, the actions, the style; every step is reproducible.

---

## Quick start (install the plugin)

Two ways to install — pick either one:

- **GUI (inside the desktop app)**: open the "Plugin Manager" page and enter `dsh-pet` in the install box — no terminal needed.
- **Command line**: `dsh plugin --profile <profile> add dsh-pet`, where `<profile>` depends on the interface you use — `web` for `dsh web`, `desktop` for the desktop app (Electron build).

**Don't want to install DSH?** Releases include a portable Windows x64 package, `dsh-pet-win-x64.zip`: unzip it and double-click `dsh-pet.exe` to run it — that's standalone mode, no DSH environment required.

After installing, **restart DSH** (or restart `dsh web` if that's what you use) for the plugin to take effect — the running process keeps the old plugin in memory. By default the pet lands in the top-right corner of the interface.

Prerequisites, installing from source, using and packaging standalone mode, the first-time Electron download, and what you'll see after installing: see **[INSTALL.en.md](INSTALL.en.md)**.

## Features

It does the desktop pet and nothing else — it never touches the DSH core. Here's everything it can do:

- **100+ animation clips**: idling, walking and roaming, playing, working, chatting — every behavior is driven by video animations chained end to end by weight, and you can swap in your own assets.
- **Multiple pets and kinds**: keep several pets at once, each with its own size and position; you can also define your own pet kinds (pet packs), each kind with its own animations and assets.
- **Three ways to run**: a browser overlay in DSH web, a transparent always-on-top window in the DSH desktop app, and a standalone mode that doesn't depend on DSH at all.
- **Interaction and physics**: click reactions, drag and fling, double-click slingshot, pets bumping into each other — all with the same physics and squishy squash-and-stretch feel, and tunable parameters.
- **Phones and touchscreens**: drag and fling straight from the touchscreen, with the same physics and squash feel as the mouse. In a phone browser you can also tilt the phone to change the direction of gravity, shake it to fling the pet, and get vibration feedback on collisions — each of the three can be turned off separately under "Mobile effects" on the settings page. Sensors only work over HTTPS or on localhost (iOS also needs a one-time permission tap); iOS and desktops have no vibration API, so vibration is skipped automatically there.
- **Whisper and chat**: the pet says something on its own every so often, and you can chat with it anytime; memory persists, replies can come with memes, and they can be read aloud.
- **Voice (speaking and listening)**: chat replies and manually triggered whispers are read aloud, with configurable voice, volume and a master switch; hold the mic button in the chat window and say something, and the recording is transcribed straight into the input box.
- **Balance display**: built-in balance/quota lookups for common providers, with tiered animations and a bubble depending on how much is left; you can register your own provider too.
- **Weather and location**: right-click "Check weather" to look up your current city and weather once (rough location from your public IP + Open-Meteo — no API key, no setup); the bubble shows the temperature, feels-like temperature, humidity, wind speed and a matching weather icon. This context is also passed to chat as background.
- **Work status sync**: switches animations to follow the DSH session state, with a line of text that stays above the pet's head.
- **Todos**: one line of text plus an optional due time, with the list hanging above the pet's head; reminders get more frequent as the deadline approaches, and the pet delivers them itself.
- **Sleep**: right-click "Sleep" to put it to bed; click it once or right-click "Wake up" to wake it. While asleep it's completely quiet — random actions, whispers, balance, todos and work status all leave it alone — and it mumbles some sleep talk from time to time; you can configure several sleeping poses with `animations.sleep` (squatting, lying on its tummy…).
- **System notifications**: a system notification pops up when a task finishes or needs your confirmation — the title is the session name (or the event name if that's unavailable), and the body says what happened (for completions only the first sentence of the reply is kept, extended to the next sentence if it's too short; approvals and questions start with "Needs approval:" and "To answer:" respectively). Click it to jump back to that session; if the DSH window is in the background or hidden behind other windows, it's brought to the front as well (on Windows this goes through `explorer` forwarding `dsh://open` — the host itself is a background process, so calling the window API directly would be refused by the foreground lock).
- **Right-click menu**: switch animations, start a chat, go back to the starting spot, open DSH / the website, reload config.
- **Free rice (web only)**: the built-in mini-game "Free rice" (吃白饭, Chinese slang for freeloading) is only available in the browser; it doesn't appear in the right-click menu in desktop mode or standalone mode.
- **Other**: click sound effects, the system tray, and a per-pet Display setting.
- **Chinese and English**: menus, bubbles, notifications, the pet's lines and the prompts sent to the model all come in Chinese and English; by default the pet follows DSH's language setting, and the "Language" card on the settings page can pin it to 中文 or English.

For details on each feature, see **[FEATURES.en.md](FEATURES.en.md)**; for configuration (size / position / multiple pets / physics / models / persona / pet kinds), see **[CONFIG.en.md](CONFIG.en.md)**.

## 🔌 Public API (for other plugins)

The pet doesn't just play on its own — it also **opens up two channels** so other plugins or scripts can drive it and read its state.

- **What you can do**: make it say a given line, play a given animation, or chat with it; read what it's currently saying, its work status, system notifications, balance, plus the city it's in and the current weather
- **Why open it up**: a desktop pet shouldn't be mere decoration — for example, when a "maid" plugin finishes its inspection round and wants to say something, it can have the pet speak as its "physical body"; it also makes it easy for anyone to build on top of it
- **Channel 1 · HTTP**: mounted on DSH's own web server (prefix `/dsh-pet-7340`, localhost only, no authentication), callable across processes and directly from scripts. Action endpoints only return `{ok}`; all data is read from `GET /state`
- **Channel 2 · Cordis service**: the client half registers it inside the DSH web page, and client plugins on the same page get it directly with `ctx.get('petApi7340')` — no network, no ports; it only works within that page instance. For methods and return values, see [`CORDIS.en.md`](CORDIS.en.md)

Related files (one set each for HTTP and Cordis):

- [`API.en.md`](API.en.md) — HTTP API overview (one line per endpoint, a quick feature preview)
- [`openapi.en.yaml`](openapi.en.yaml) — the full contract (OpenAPI 3.1, ready to import into Swagger UI / Postman)
- [`CORDIS-API.en.md`](CORDIS-API.en.md) — Cordis service overview (one line per member, a quick feature preview)
- [`CORDIS.en.md`](CORDIS.en.md) — the public Cordis service (client half, `ctx.get('petApi7340')` inside the page, no network)
- [`tools/api-tester.html`](tools/api-tester.html) — HTTP-side example: a pet console that plays the third-party consumer, so you can try everything hands-on (start it with `node tools/api-tester.cjs`)
- [`tools/cordis-probe`](tools/cordis-probe/README.en.md) — Cordis-side example: plays a client plugin on the same page and consumes the service via `ctx.get()`

## Compatibility

- **Operating systems**: runs on Windows, Linux and macOS — the browser overlay and desktop mode (a transparent, always-on-top Electron window) behave exactly the same; Electron is detected/downloaded automatically for each platform (`electron.exe` / `Electron.app` / a single Linux binary), no manual install needed
- **Headless / no desktop environment**: sessions without a graphical display, such as headless Linux, are supported — desktop mode detects the display environment automatically (on Linux, no `DISPLAY` / `WAYLAND_DISPLAY` means there's no display: the desktop window is skipped with just a warning in the log), and the browser overlay is unaffected
- **Browsers**: the browser overlay works in **Chromium-based browsers (Chrome / Edge, etc.) and Firefox** — transparent animations rely on VP9-alpha webm, and transparency has been tested and confirmed in all three; **Safari is not supported** (macOS doesn't handle webm alpha, so transparency renders as a black background) — on macOS, use the `.mov` assets (GitHub Release `assets-mov`): just download them and drop them in (see "②.5 🍎 Safari/HEVC-compatible assets" in [MAKE-YOUR-OWN-PET.en.md](MAKE-YOUR-OWN-PET.en.md))
- **Multiple monitors**: multi-screen setups are supported — roaming and throwing across screens are bounded by each screen's work area, and mixed scaling (different DPI per screen), taskbar strips and gaps between screens are all handled correctly (landscape, portrait or stacked vertically); "Lock to the current screen" on the settings page keeps the pet (throws and roaming) inside the screen it's currently on

## In action

What the pet actually looks like running in the DSH web interface:

<p>
  <img src="assets/screenshots/dsh-pet-running-1.png" width="380" alt="dsh-pet in action 1" title="dsh-pet in action 1">
  <img src="assets/screenshots/dsh-pet-running-2.png" width="380" alt="dsh-pet in action 2" title="dsh-pet in action 2">
  <img src="assets/screenshots/dsh-pet-running-3.png" width="380" alt="dsh-pet in action 3" title="dsh-pet in action 3">
  <img src="assets/screenshots/dsh-pet-running-4.png" width="380" alt="dsh-pet in action 4" title="dsh-pet in action 4">
  <img src="assets/screenshots/dsh-pet-running-5.png" width="380" alt="dsh-pet in action 5" title="dsh-pet in action 5">
  <img src="assets/screenshots/dsh-pet-running-6.png" width="380" alt="dsh-pet in action 6" title="dsh-pet in action 6">
  <img src="assets/screenshots/dsh-pet-running-7.png" width="380" alt="dsh-pet in action 7" title="dsh-pet in action 7">
  <img src="assets/screenshots/dsh-pet-running-8.png" width="380" alt="dsh-pet in action 8" title="dsh-pet in action 8">
</p>

## Animation preview

Every animation (640×360, the very assets the plugin plays) — the GIF previews live in `dsh-pet/assets/preview/` in this repo (rendered through raw links; file names are in pinyin for cross-platform safety); the full transparent videos are in the plugin package under `dsh-pet/assets/webm/` (VP9-alpha, the only published format). Hover over a GIF to see its animation name — the Chinese name is the asset ID used in config:

**Idle / turning**

<p>
  <img src="dsh-pet/assets/preview/daiji-huxi-xiuxian.gif" width="160" alt="Idle breathing" title="待机呼吸休闲 (idle breathing)">
  <img src="dsh-pet/assets/preview/dongzhangxiwang.gif" width="160" alt="Looking around" title="东张西望 (looking around)">
</p>

**Movement**

<p>
  <img src="dsh-pet/assets/preview/pangxie-zoulu.gif" width="160" alt="Crab walk" title="螃蟹走路 (crab walk)">
  <img src="dsh-pet/assets/preview/yuandi-piaofu-tabu.gif" width="160" alt="Floating and stepping in place" title="原地漂浮踏步 (floating and stepping in place)">
  <img src="dsh-pet/assets/preview/yuandi-zuozhuan-benpao.gif" width="160" alt="Turning left and running in place" title="原地左转奔跑 (turning left and running in place)">
</p>

**Small actions**

<p>
  <img src="dsh-pet/assets/preview/youxian-hengga.gif" width="160" alt="Humming a carefree tune" title="悠闲哼歌 (humming a carefree tune)">
  <img src="dsh-pet/assets/preview/chaoda-shenlanyao.gif" width="160" alt="A huge stretch" title="超大伸懒腰 (a huge stretch)">
  <img src="dsh-pet/assets/preview/yuandi-qiaoji-zhuomian-hudong.gif" width="160" alt="Tapping on the desktop" title="原地敲击桌面互动 (tapping on the desktop)">
  <img src="dsh-pet/assets/preview/yuandi-zhongli-xiadun-yasuo.gif" width="160" alt="Squashing down under gravity" title="原地重力下蹲压缩 (squashing down under gravity)">
  <img src="dsh-pet/assets/preview/haqian-liantian.gif" width="160" alt="Yawning nonstop" title="哈欠连天 (yawning nonstop)">
  <img src="dsh-pet/assets/preview/yuandi-xiaoqi-chenmian.gif" width="160" alt="A quick nap in place" title="原地小憩沉眠 (a quick nap in place)">
  <img src="dsh-pet/assets/preview/nvpu-quxi-liyi.gif" width="160" alt="Maid curtsy" title="女仆屈膝礼仪 (maid curtsy)">
  <img src="dsh-pet/assets/preview/beixiayitiao-zhamao.gif" width="160" alt="Startled" title="被吓一跳 (startled)">
  <img src="dsh-pet/assets/preview/xiaofudu-yuandi-360du-xuanzhuan-zhanshi.gif" width="160" alt="A gentle 360° twirl in place" title="小幅度原地360度旋转展示 (a gentle 360° twirl in place)">
  <img src="dsh-pet/assets/preview/touchi-lingshi-bei-zhuazhu.gif" width="160" alt="Caught sneaking snacks" title="偷吃零食被抓住 (caught sneaking snacks)">
  <img src="dsh-pet/assets/preview/yong-jingyu-weiba-paidadi.gif" width="160" alt="Slapping the ground with her whale tail" title="用鲸鱼尾巴拍打地面 (slapping the ground with her whale tail)">
  <img src="dsh-pet/assets/preview/da-keshui-bei-jingxing.gif" width="160" alt="Startled awake from a doze" title="打瞌睡被惊醒 (startled awake from a doze)">
  <img src="dsh-pet/assets/preview/zhao-jingzi.gif" width="160" alt="Looking in the mirror" title="照镜子 (looking in the mirror)">
  <img src="dsh-pet/assets/preview/zhengti-huanzhuang-shise.gif" width="160" alt="Trying on outfit colors" title="整体换装试色 (trying on outfit colors)">
  <img src="dsh-pet/assets/preview/qingkuai-jilu.gif" width="160" alt="Taking notes cheerfully" title="轻快记录 (taking notes cheerfully)">
  <img src="dsh-pet/assets/preview/xie-daima.gif" width="160" alt="Writing code" title="写代码 (writing code)">
  <img src="dsh-pet/assets/preview/yaoshan-naliang.gif" width="160" alt="Fanning herself to cool off" title="摇扇纳凉 (fanning herself to cool off)">
  <img src="dsh-pet/assets/preview/chenjian-shuaya.gif" width="160" alt="Brushing teeth in the morning" title="晨间刷牙 (brushing teeth in the morning)">
</p>

**Play**

<p>
  <img src="dsh-pet/assets/preview/yuandi-zhuanxin-wan-mofang.gif" width="160" alt="Absorbed in a Rubik's cube" title="原地专心玩魔方 (absorbed in a Rubik's cube)">
  <img src="dsh-pet/assets/preview/yuandi-dunxia-wan-wanju-qiche.gif" width="160" alt="Crouching to play with a toy car" title="原地蹲下玩玩具汽车 (crouching to play with a toy car)">
  <img src="dsh-pet/assets/preview/jingyu-tu-paopao-texiao.gif" width="160" alt="Whale blowing bubbles" title="鲸鱼吐泡泡特效 (whale blowing bubbles)">
  <img src="dsh-pet/assets/preview/yuandi-tiaoyue-zhuasui-touding-wupin.gif" width="160" alt="Jumping to grab and smash something overhead" title="原地跳跃抓碎头顶物品 (jumping to grab and smash something overhead)">
  <img src="dsh-pet/assets/preview/wan-youxi-qijibaituai.gif" width="160" alt="Losing it over a game" title="玩游戏气急败坏 (losing it over a game)">
  <img src="dsh-pet/assets/preview/wan-shuiqiang.gif" width="160" alt="Playing with a water gun" title="玩水枪 (playing with a water gun)">
  <img src="dsh-pet/assets/preview/xiaotiqin-yanzou.gif" width="160" alt="Playing the violin" title="小提琴演奏 (playing the violin)">
  <img src="dsh-pet/assets/preview/lanjing-xianshi.gif" width="160" alt="The blue whale appears" title="蓝鲸现世 (the blue whale appears)">
  <img src="dsh-pet/assets/preview/youya-nvpuwu.gif" width="160" alt="Elegant maid dance" title="优雅女仆舞 (elegant maid dance)">
  <img src="dsh-pet/assets/preview/qingkuai-yaobaiwu.gif" width="160" alt="Bouncy swing dance" title="轻快摇摆舞 (bouncy swing dance)">
  <img src="dsh-pet/assets/preview/keai-zhaiwu.gif" width="160" alt="Cute otaku dance" title="可爱宅舞 (cute otaku dance)">
  <img src="dsh-pet/assets/preview/chui-qiqiu.gif" width="160" alt="Blowing up a balloon" title="吹气球 (blowing up a balloon)">
  <img src="dsh-pet/assets/preview/dongwu-huanrao.gif" width="160" alt="Surrounded by animals" title="动物环绕 (surrounded by animals)">
  <img src="dsh-pet/assets/preview/fang-fengzheng.gif" width="160" alt="Flying a kite" title="放风筝 (flying a kite)">
  <img src="dsh-pet/assets/preview/chai-liwu.gif" width="160" alt="Unwrapping a present" title="拆礼物 (unwrapping a present)">
  <img src="dsh-pet/assets/preview/bian-gezi.gif" width="160" alt="Conjuring a dove" title="变鸽子 (conjuring a dove)">
  <img src="dsh-pet/assets/preview/puke-moshu.gif" width="160" alt="Card magic" title="扑克魔术 (card magic)">
  <img src="dsh-pet/assets/preview/chou-tuoluo.gif" width="160" alt="Whipping a spinning top" title="抽陀螺 (whipping a spinning top)">
  <img src="dsh-pet/assets/preview/chui-dizi.gif" width="160" alt="Playing the flute" title="吹笛子 (playing the flute)">
  <img src="dsh-pet/assets/preview/hudie-mifeng-huanrao-touding-kaihua.gif" width="160" alt="Butterflies and bees around a flower blooming on her head" title="蝴蝶蜜蜂环绕头顶开花 (butterflies and bees around a flower blooming on her head)">
  <img src="dsh-pet/assets/preview/lu-mao.gif" width="160" alt="Petting a cat" title="撸猫 (petting a cat)">
  <img src="dsh-pet/assets/preview/pingkong-shenghua.gif" width="160" alt="Flowers out of thin air" title="凭空生花 (flowers out of thin air)">
  <img src="dsh-pet/assets/preview/qi-muma.gif" width="160" alt="Riding a rocking horse" title="骑木马 (riding a rocking horse)">
  <img src="dsh-pet/assets/preview/sanqiu-paojie.gif" width="160" alt="Juggling three balls" title="三球抛接 (juggling three balls)">
  <img src="dsh-pet/assets/preview/ti-jianzi.gif" width="160" alt="Kicking a shuttlecock" title="踢毽子 (kicking a shuttlecock)">
  <img src="dsh-pet/assets/preview/xiawuziqi.gif" width="160" alt="Playing gomoku" title="下五子棋 (playing gomoku)">
  <img src="dsh-pet/assets/preview/dangqiuqian.gif" width="160" alt="On a swing" title="荡秋千 (on a swing)">
</p>

**What to eat**

<p>
  <img src="dsh-pet/assets/preview/chi-baifan.gif" width="160" alt="Free rice" title="吃白饭 (free rice)">
  <img src="dsh-pet/assets/preview/dakou-chi-lingshi.gif" width="160" alt="Munching snacks" title="大口吃零食 (munching snacks)">
  <img src="dsh-pet/assets/preview/chi-token.gif" width="160" alt="Eating tokens" title="吃Token (eating tokens)">
  <img src="dsh-pet/assets/preview/chi-zaocan.gif" width="160" alt="Eating breakfast" title="吃早餐 (eating breakfast)">
  <img src="dsh-pet/assets/preview/chi-wucan.gif" width="160" alt="Eating lunch" title="吃午餐 (eating lunch)">
  <img src="dsh-pet/assets/preview/chi-wancan.gif" width="160" alt="Eating dinner" title="吃晚餐 (eating dinner)">
  <img src="dsh-pet/assets/preview/chi-bingqilin-ronghua.gif" width="160" alt="Melting ice cream" title="吃冰淇淋融化 (melting ice cream)">
  <img src="dsh-pet/assets/preview/chi-dazhaxie.gif" width="160" alt="Eating hairy crab" title="吃大闸蟹 (eating hairy crab)">
  <img src="dsh-pet/assets/preview/chi-tanghulu.gif" width="160" alt="Eating candied haws (tanghulu)" title="吃糖葫芦 (eating candied haws)">
  <img src="dsh-pet/assets/preview/chi-changshoumian.gif" width="160" alt="Eating longevity noodles" title="吃长寿面 (eating longevity noodles)">
  <img src="dsh-pet/assets/preview/chi-xigua.gif" width="160" alt="Eating watermelon" title="吃西瓜 (eating watermelon)">
  <img src="dsh-pet/assets/preview/shuan-huoguo.gif" width="160" alt="Hot pot" title="涮火锅 (hot pot)">
</p>

**Seasons & festivals**

<p>
  <img src="dsh-pet/assets/preview/beiluoye-yanmo.gif" width="160" alt="Buried in fallen leaves" title="被落叶淹没 (buried in fallen leaves)">
  <img src="dsh-pet/assets/preview/zhongqiu-shangyue-chi-yuebing.gif" width="160" alt="Mooncakes under the Mid-Autumn moon" title="中秋赏月吃月饼 (mooncakes under the Mid-Autumn moon)">
  <img src="dsh-pet/assets/preview/duixueren.gif" width="160" alt="Building a snowman" title="堆雪人 (building a snowman)">
  <img src="dsh-pet/assets/preview/fang-yanhua.gif" width="160" alt="Setting off fireworks" title="放烟花 (setting off fireworks)">
  <img src="dsh-pet/assets/preview/chi-zongzi.gif" width="160" alt="Eating zongzi" title="吃粽子 (eating zongzi)">
  <img src="dsh-pet/assets/preview/chi-niangao.gif" width="160" alt="Eating nian gao" title="吃年糕 (eating nian gao)">
  <img src="dsh-pet/assets/preview/chi-qingtuan.gif" width="160" alt="Eating qingtuan" title="吃青团 (eating qingtuan)">
  <img src="dsh-pet/assets/preview/chi-labazhou.gif" width="160" alt="Eating Laba porridge" title="吃腊八粥 (eating Laba porridge)">
  <img src="dsh-pet/assets/preview/chi-chongyanggao.gif" width="160" alt="Eating Double Ninth cake" title="吃重阳糕 (eating Double Ninth cake)">
  <img src="dsh-pet/assets/preview/shou-hongbao.gif" width="160" alt="Getting red envelopes" title="收红包 (getting red envelopes)">
  <img src="dsh-pet/assets/preview/xie-fuzi.gif" width="160" alt="Writing the fu (good fortune) character" title="写福字 (writing the fu character)">
  <img src="dsh-pet/assets/preview/chuanzhenqiqiao.gif" width="160" alt="Threading a needle for Qixi" title="穿针乞巧 (threading a needle for Qixi)">
  <img src="dsh-pet/assets/preview/wu-shitou.gif" width="160" alt="Lion dance" title="舞狮头 (lion dance)">
  <img src="dsh-pet/assets/preview/taotang-nanguadeng.gif" width="160" alt="Trick-or-treating with a jack-o'-lantern" title="讨糖南瓜灯 (trick-or-treating with a jack-o'-lantern)">
  <img src="dsh-pet/assets/preview/cha-zhuyu-shangju.gif" width="160" alt="Dogwood sprigs and chrysanthemums" title="插茱萸赏菊 (dogwood sprigs and chrysanthemums)">
  <img src="dsh-pet/assets/preview/fanghedeng.gif" width="160" alt="Floating river lanterns" title="放河灯 (floating river lanterns)">
  <img src="dsh-pet/assets/preview/menghua-xiaoyouling.gif" width="160" alt="Cute little ghost" title="萌化小幽灵 (cute little ghost)">
  <img src="dsh-pet/assets/preview/zhuangdian-shengdanshu.gif" width="160" alt="Decorating the Christmas tree" title="装点圣诞树 (decorating the Christmas tree)">
  <img src="dsh-pet/assets/preview/fang-kongmingdeng.gif" width="160" alt="Releasing a sky lantern" title="放孔明灯 (releasing a sky lantern)">
  <img src="dsh-pet/assets/preview/chitangyuan.gif" width="160" alt="Eating tangyuan" title="吃汤圆 (eating tangyuan)">
  <img src="dsh-pet/assets/preview/chijiaozi.gif" width="160" alt="Eating dumplings" title="吃饺子 (eating dumplings)">
</p>

**Text**

<p>
  <img src="dsh-pet/assets/preview/shia-chishenme.gif" width="160" alt="Yeah, what should we eat?" title="是啊，吃什么 (yeah, what should we eat?)">
  <img src="dsh-pet/assets/preview/shendu-sikao-suisuinian.gif" width="160" alt="DeepThink whisper" title="深度思考碎碎念 (DeepThink whisper)">
</p>

**Click reactions**

<p>
  <img src="dsh-pet/assets/preview/dianji-huiying-kaixin-yuedong.gif" width="160" alt="Click reaction: happy hop" title="点击回应-开心跃动 (click reaction: happy hop)">
  <img src="dsh-pet/assets/preview/dianji-huiying-haixiu-jingya.gif" width="160" alt="Click reaction: shy surprise" title="点击回应-害羞惊讶 (click reaction: shy surprise)">
  <img src="dsh-pet/assets/preview/dianji-huiying-aojiao-shengqi-ceshen-zhanshi.gif" width="160" alt="Click reaction: tsundere huff" title="点击回应-傲娇生气 (click reaction: tsundere huff)">
  <img src="dsh-pet/assets/preview/dianji-huiying-naoyang-gegexiao.gif" width="160" alt="Click reaction: ticklish giggles" title="点击回应-挠痒咯咯笑 (click reaction: ticklish giggles)">
  <img src="dsh-pet/assets/preview/dianji-huiying-yuanqi-huishou.gif" width="160" alt="Click reaction: cheerful wave" title="点击回应-元气挥手 (click reaction: cheerful wave)">
</p>

**Dragging**

<p>
  <img src="dsh-pet/assets/preview/beishubiao-tuozhuai-xuankong-fankui.gif" width="160" alt="Dangling while dragged by the mouse" title="被鼠标拖拽悬空反馈 (dangling while dragged by the mouse)">
</p>

**Balance events** (tiered by the percentage of the balance used: full → running low → empty)

<p>
  <img src="dsh-pet/assets/preview/qian-dai-man-yi.gif" width="160" alt="Balance: overflowing money bag" title="余额-钱袋满溢 (balance: overflowing money bag)">
  <img src="dsh-pet/assets/preview/jin-dai-ding-dang.gif" width="160" alt="Balance: jingling gold pouch" title="余额-金袋叮当 (balance: jingling gold pouch)">
  <img src="dsh-pet/assets/preview/qian-dai-ru-chang.gif" width="160" alt="Balance: money bag as usual" title="余额-钱袋如常 (balance: money bag as usual)">
  <img src="dsh-pet/assets/preview/shu-jin-zhou-mei.gif" width="160" alt="Balance: frowning over coins" title="余额-数金皱眉 (balance: frowning over coins)">
  <img src="dsh-pet/assets/preview/dai-kong-ru-xi.gif" width="160" alt="Balance: bag picked clean" title="余额-袋空如洗 (balance: bag picked clean)">
  <img src="dsh-pet/assets/preview/fen-wen-bu-sheng.gif" width="160" alt="Balance: not a penny left" title="余额-分文不剩 (balance: not a penny left)">
</p>

**Whisper talking animations** (triggered by whispers / chat replies; one is picked at random)

<p>
  <img src="dsh-pet/assets/preview/suisuinian-cazhuo-suisuinian.gif" width="160" alt="Whisper: mumbling while wiping the table" title="碎碎念-擦桌碎碎念 (whisper: mumbling while wiping the table)">
  <img src="dsh-pet/assets/preview/suisuinian-fadai-suisuinian.gif" width="160" alt="Whisper: mumbling while spacing out" title="碎碎念-发呆碎碎念 (whisper: mumbling while spacing out)">
  <img src="dsh-pet/assets/preview/suisuinian-duiping-suisuinian.gif" width="160" alt="Whisper: mumbling at the screen" title="碎碎念-对屏碎碎念 (whisper: mumbling at the screen)">
</p>

**Work status animations** (follow DSH session events; six states: thinking / working / sorting / waiting / success / error)

<p>
  <img src="dsh-pet/assets/preview/gongzuozhuangtai-sikao-maopao.gif" width="160" alt="Work status: thinking bubbles" title="工作状态-思考冒泡 (work status: thinking bubbles)">
  <img src="dsh-pet/assets/preview/gongzuozhuangtai-manglu-dianan.gif" width="160" alt="Work status: busy tapping" title="工作状态-忙碌点按 (work status: busy tapping)">
  <img src="dsh-pet/assets/preview/gongzuozhuangtai-qingdian-guidang.gif" width="160" alt="Work status: sorting and filing" title="工作状态-清点归档 (work status: sorting and filing)">
  <img src="dsh-pet/assets/preview/gongzuozhuangtai-yuandi-duobu-zhangwang.gif" width="160" alt="Work status: pacing and looking around" title="工作状态-原地踱步张望 (work status: pacing and looking around)">
  <img src="dsh-pet/assets/preview/gongzuozhuangtai-queyue-qingzhu.gif" width="160" alt="Work status: jumping for joy" title="工作状态-雀跃庆祝 (work status: jumping for joy)">
  <img src="dsh-pet/assets/preview/gongzuozhuangtai-chuitou-tanqi-maohan.gif" width="160" alt="Work status: head down, sighing and sweating" title="工作状态-垂头叹气冒汗 (work status: head down, sighing and sweating)">
</p>

**Sleep** (right-click "Sleep", or hover over the pet and press `S`; click it once to wake it up)

<p>
  <img src="dsh-pet/assets/preview/shuijiao-kaishi.gif" width="160" alt="Sleep: falling asleep" title="睡觉-开始 (sleep: falling asleep)">
  <img src="dsh-pet/assets/preview/shuijiao-xunhuan.gif" width="160" alt="Sleep: loop" title="睡觉-循环 (sleep: loop)">
  <img src="dsh-pet/assets/preview/shuijiao-qilai.gif" width="160" alt="Sleep: waking up" title="睡觉-起来 (sleep: waking up)">
</p>

> Note: the animations have transparent backgrounds; in the GIF previews the transparent parts show the page background, while the actual webm playback is transparent.

## Make your own pet from scratch

AI prompts → green-screen video → transparent animations → plugin: swap the character, the actions, the style — every step is reproducible.

For the full walkthrough, see **[MAKE-YOUR-OWN-PET.en.md](MAKE-YOUR-OWN-PET.en.md)** (prompt recipes, the asset pipeline, Safari compatibility, publishing).

## Project structure

Only code- and release-related directories are listed; for the asset pipeline's video / scripts / step / pr folders, see section ② of [MAKE-YOUR-OWN-PET.en.md](MAKE-YOUR-OWN-PET.en.md) (gitignored local folders are left out):

```
├── README.md  INSTALL.md  FEATURES.md  MAKE-YOUR-OWN-PET.md  CONFIG.md  API.md  CORDIS.md  openapi.yaml   # overview / install / features in depth / pet-making guide / config / HTTP API / Cordis service / OpenAPI spec (English: *.en.md, openapi.en.yaml)
├── prompts/           # ① prompt recipes for generating animations (green-screen spec + second-by-second breakdown)
├── assets/            # screenshots shown in the repo
├── tools/             # dev tools: API tester page, cordis-probe mock provider, DPI probe
├── .github/workflows/ # CI: Safari/HEVC transcoding pipeline (macOS runner, manual trigger → publishes the assets-mov Release)
├── dsh-pet/           # ③ the plugin (can be published to npm on its own)
│   ├── src/
│   │   ├── host/       # host half: config / routes / balance / work status
│   │   ├── client/     # browser half: pet rendering / animation chain / settings page
│   │   ├── shared/     # pure logic shared by both halves (physics / menus / data fetching)
│   │   └── standalone/ # standalone mode CLI (runs the pet directly, without DSH)
│   ├── lib/            # build output (generated by npm run build, not committed)
│   ├── runtime/        # desktop mode runtime shell (transparent Electron window)
│   ├── assets/         # webm animations / preview GIFs / fonts / icons / config.jsonc and config.en.jsonc (Chinese and English default config)
│   ├── locale/         # Plugin Manager title and description in Chinese and English (zh.json / en.json)
│   └── scripts/        # build, release and dev scripts
└── LICENSE             # MIT
```

UI text lives side by side as zh / en pairs in each module's `locales/` folder (e.g. `src/shared/locales/`, `src/host/locales/`, `src/client/locales/`): the Chinese file defines the key set and the English one must have the same keys, enforced by the type checker.

## Related projects

- **[aipets](https://github.com/kallen-noelle/aipets)** — a Windows 11 desktop pet with five characters that can all run at once: transparent, always on top, click-through, with inertia when you fling them. Its signature feature is that **an LLM decides the actions**: after each chat turn, the model picks an action based on the time, weather, battery level and affection level; when nobody is talking it can plan out close to a whole day of choreography, and it falls back to built-in rules when the model is unavailable. Chat works with any OpenAI-compatible API, with long-term memory, stickers, image generation and tool calling (web search / Home Assistant / MCP), plus text-to-speech and voice input; the same codebase ships both a single-file `aipets.exe` desktop build and a full-page stage version in the browser.

## 💬 Feedback and release cadence

[Issues](https://github.com/PC2005-cloud/dsh-pet/issues) and PRs are welcome — report bugs and UX problems anytime. **For new features, please open an issue first** describing your use case, and only start working on it once it's been agreed — please don't submit an implementation PR before that. This plugin focuses on the desktop pet and DSH itself; requests that stray too far from that usually won't be taken on. Before you start, please also take a quick look at the [commit history](https://github.com/PC2005-cloud/dsh-pet/commits/main) to make sure it isn't the same problem that's already been fixed (some issues may already be fixed on `main` but not released yet).

- **Small fixes don't get their own release**: minor bugs and improvements that don't get in the way are **batched** into the next version, to avoid releasing too often. So "it's fixed on `main`" doesn't mean "the version you installed includes it" — until `latest` is updated, the commit history on `main` is what counts.
- **Want an unreleased fix right away?** Follow "Install from source" in [INSTALL.en.md](INSTALL.en.md) to point the plugin at your local clone; note that changes to the **host half** only take effect after you **restart DSH** (for the browser half, refreshing the page is enough).
- **When reporting a bug, please include**: the plugin version, the `dsh` version, your operating system, and steps to reproduce (logs or screenshots are even better).

## License

- Code: MIT
- Assets (animations / prompts / source videos): open-source use is allowed; for the specific terms, refer to the license of the original character design (see "Character license" below)
- **Derivative works**: derivatives, modified versions or reskins based on this project must credit the original author's GitHub address on **public channels such as GitHub repositories and product websites**: <https://github.com/PC2005-cloud/dsh-pet>
- **Character origin**: the pet is "大肥鱼" (Big Chubby Fish, a whale girl), a DeepSeek fan character created by the community — **not an official DeepSeek character**; the original character "溟月" (Mingyue) comes from Bilibili creator [@上善无形](https://space.bilibili.com/4456176), and the DeepSeek version (the maid whale girl) was designed by Bilibili creator [@ZipZipPipe](https://space.bilibili.com/4168597)
- **Character license**: [CC BY-NC-SA 4.0](https://creativecommons.org/licenses/by-nc-sa/4.0/deed.en) (Attribution · NonCommercial · ShareAlike); [original statement](https://www.bilibili.com/opus/1247156596114456581): 「大肥鱼是遵守CC BY-NC-SA 4.0协议的形象，不可以以任何形式商业化。若您非常喜爱该形象，希望其拥有实体，您可以自行定制。」 (Translation: "Big Chubby Fish is a character under the CC BY-NC-SA 4.0 license and may not be commercialized in any form. If you love this character so much that you want it to exist in physical form, you can have it custom-made for yourself.")
