import { atom, read, update } from 'claude-code';
import type { EngineInterface, Register, Timer } from 'claude-code';

import type { PetState, PetView } from '../types';

// The dsh-pet pet in a band above the prompt of the Claude Code desktop app.
//
// Same idea as the pet mods clawd-pet and gmorubio's pet: the desktop draws an `Svg` at a fixed size in CSS
// pixels, and the band swaps it by redrawing, a frame at a time, while the text beside it says what is going
// on. dsh-pet's character is an illustration, not pixel art, so each frame is a small WebP cut from the pet's
// own clips (tools/extract-frames.py) and embedded in the SVG.
//
// The states mirror claude-code/scripts/pet-hook.mjs (thinking, working, result, waiting, success, error) but
// are fed by the engine's own events, so no standalone pet has to run.

const view = atom(
  { plugin: 'dsh-pet-band', key: 'view' } as const,
  { state: 'idle', task: null, tick: 0, clip: 'idle' } as PetView,
  {
    // Change the tag when PetView changes: it declines what an earlier version stored, which outlives a reload.
    shape: 'view-2',
  },
);
const isHidden = atom({ plugin: 'dsh-pet-band', key: 'isHidden' } as const, false);

/** One frame per tick: the frames are cut at this rate (FPS in tools/extract-frames.py). */
const TICK_MS = 125;
/** How long a reaction lasts, in ticks, when its frames cannot be read: 5 s, like the pet's terminal states in DSH. */
const FALLBACK_TICKS = 40;
/** The frames are cut at twice the size they are shown at, for sharp 2x screens. */
const SCALE = 2;
/** Longest second line, in code points. */
const TASK_MAX = 60;

type Look = { main: string; color?: string; border?: string };
const AMBER = '#f0a030';
const BLUE = '#4a9fe8';
const GREEN = '#5cb85c';
const RED = '#e05252';
const PINK = '#e58fb0';
const LOOK: Record<PetState, Look> = {
  idle: { main: 'Idle' },
  thinking: { main: 'Thinking…', color: BLUE },
  working: { main: 'Working…', color: BLUE },
  result: { main: 'Checking the results', color: BLUE },
  waiting: { main: 'Needs you!', color: AMBER, border: AMBER },
  success: { main: 'Done!', color: GREEN },
  error: { main: 'Something went wrong', color: RED, border: RED },
  poke: { main: '♥', color: PINK },
};

/** What the pet says to each of its click reactions, in the order of animations.clicks in DSH's config. */
const POKE_LINES = ['Yay!', 'Eek!', 'Hmph!', 'Hehe!', 'Hello!'];

const WAITING_TASK: Record<string, string> = {
  'permission prompt': 'Approve a tool call?',
  'input needed': 'Question for you',
};

type Manifest = { width: number; height: number; frames: Record<string, number> };

/** Collapse whitespace and cut to TASK_MAX code points. */
const clip = (text: string): string => {
  const points = Array.from(text.replace(/\s+/g, ' ').trim());
  return points.length > TASK_MAX ? `${points.slice(0, TASK_MAX - 1).join('')}…` : points.join('');
};

const text = (input: Record<string, unknown>, ...keys: string[]): string | undefined => {
  for (const key of keys) {
    const value = input[key];
    if (typeof value === 'string' && value.trim() !== '') return value;
  }
  return undefined;
};

const shortName = (tool: string): string => tool.replace(/^mcp__.*__/, '');

/** `Bash: npm test` style line for a tool call (same wording as pet-hook.mjs). */
const toolLabel = (tool: string, input: Record<string, unknown>): string => {
  let detail: string | undefined;
  switch (tool) {
    case 'Read':
    case 'Edit':
    case 'MultiEdit':
    case 'Write':
    case 'NotebookEdit':
      detail = text(input, 'file_path', 'notebook_path')?.split('/').pop();
      break;
    case 'Bash':
      detail = text(input, 'description') ?? text(input, 'command')?.split('\n')[0];
      break;
    case 'Glob':
    case 'Grep':
      detail = text(input, 'pattern');
      break;
    case 'WebSearch':
      detail = text(input, 'query');
      break;
    case 'Task':
    case 'Agent':
      detail = text(input, 'description');
      break;
  }
  return clip(detail === undefined ? shortName(tool) : `${shortName(tool)}: ${detail}`);
};

/** `12s`, `1m 05s`. */
const duration = (ms: number): string => {
  const seconds = Math.max(0, Math.round(ms / 1000));
  return seconds < 60 ? `${seconds}s` : `${Math.floor(seconds / 60)}m ${String(seconds % 60).padStart(2, '0')}s`;
};

// What the main conversation is doing now. Lost on a reload, which is fine: the next turn sets it again.
let timer: Timer | undefined;
let manifest: Manifest | undefined;
let isTurnRunning = false;
let turnStartedAt = 0;
let turnTools = 0;
let toolsInFlight = 0;

/** The pet is decoration: a failure in it must never keep an event from reaching the engine. */
const quietly = async (work: () => Promise<unknown>) => {
  try {
    await work();
  } catch {
    // dropped on purpose
  }
};

const scene = (state: PetState, task: string | null, clip: string = state): PetView => ({ state, task, tick: 0, clip });

/** Move to a state (task undefined keeps the second line; clip is the state's own unless it is a poke). */
const go = async ($: EngineInterface, state: PetState, task?: string | null, clip?: string) => {
  await update($, view, (v): PetView => scene(state, task === undefined ? v.task : task, clip));
};

/** The frames of every clip, read once; undefined when the files cannot be read. */
const loadManifest = async ($: EngineInterface): Promise<Manifest | undefined> => {
  try {
    manifest ??= JSON.parse(await $.fs.read(`${$.plugin.root}/frames/manifest.json`)) as Manifest;
  } catch {
    // the band draws text only
  }
  return manifest;
};

/** A reaction plays its clip once; the rest loop until an event moves the pet on. */
const isReaction = (state: PetState): boolean => state === 'success' || state === 'error' || state === 'poke';

/** Next frame. A reaction that has played through ends, back to thinking while a turn still runs. */
const tick = async ($: EngineInterface) => {
  if (await read($, isHidden)) return;
  const frames = (await loadManifest($))?.frames;
  await update($, view, (v): PetView => {
    const count = frames?.[v.clip] ?? FALLBACK_TICKS;
    if (!isReaction(v.state)) return { ...v, tick: (v.tick + 1) % count };
    if (v.tick + 1 >= count) return scene(isTurnRunning ? 'thinking' : 'idle', null);
    return { ...v, tick: v.tick + 1 };
  });
};

/** A tool came back: an error flashes, otherwise the pet checks the results once the last parallel tool is in. */
const afterTool = async ($: EngineInterface, tool: string, failed: boolean) => {
  if (failed) await go($, 'error', `${shortName(tool)} failed`);
  else if (toolsInFlight === 0) {
    await update($, view, (v): PetView => (v.state === 'working' ? scene('result', v.task) : v));
  }
};

const start = async ($: EngineInterface) => {
  await $.command.register({
    name: 'pet',
    description: 'The pet: /pet [show | hide | demo]',
  });
  // Hidden or shown as the person last left it, kept between sessions.
  const saved = await $.store.get('hidden');
  await update($, isHidden, () => saved === true);
  timer?.cancel();
  timer = $.clock.every(TICK_MS, () => void quietly(() => tick($)));
  // An earlier version could seat the pet in a widget pane, which outlives a reload: close what it left.
  await $.ui.close({ id: 'pet' });
};

const DEMO: [PetState, string | null, string?][] = [
  ['idle', null],
  ['thinking', null],
  ['working', 'Bash: npm test'],
  ['result', null],
  ['waiting', 'Approve a tool call?'],
  ['success', '12s · 3 tools'],
  ['error', 'Bash failed'],
  ['poke', POKE_LINES[0] ?? null, 'poke-0'],
];

/** Every look in turn, each for its whole clip, for checking how the band draws them. */
const demo = async ($: EngineInterface) => {
  const frames = (await loadManifest($))?.frames;
  for (const [state, task, clip] of DEMO) {
    await go($, state, task, clip);
    await $.clock.sleep((frames?.[clip ?? state] ?? FALLBACK_TICKS) * TICK_MS);
  }
  await go($, 'idle', null);
};

/** A press on the pet: one of its click reactions, picked at random like DSH does. */
const poke = ($: EngineInterface) => {
  const n = Math.floor(Math.random() * POKE_LINES.length);
  return go($, 'poke', POKE_LINES[n] ?? null, `poke-${n}`);
};

/** The SVG for the pet's current frame, or undefined when the frame files cannot be read. */
const svgOf = async (
  $: EngineInterface,
  v: PetView,
): Promise<{ source: string; width: number; height: number } | undefined> => {
  try {
    const m = await loadManifest($);
    const count = m?.frames[v.clip];
    if (m === undefined || count === undefined || count <= 0) return undefined;
    const name = `${v.clip}/${String(v.tick % count).padStart(2, '0')}`;
    const webp = (await $.fs.read(`${$.plugin.root}/frames/${name}.webp`, { as: 'bytes' })).base64;
    return {
      source: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${m.width} ${m.height}"><image width="${m.width}" height="${m.height}" href="data:image/webp;base64,${webp}"/></svg>`,
      width: m.width / SCALE,
      height: m.height / SCALE,
    };
  } catch {
    return undefined;
  }
};

export const register: Register = (on) => {
  on('session.start', async ($, e, next) => {
    await quietly(() => start($));
    return next(e);
  });

  on('command.run', { command: 'pet' }, async ($, e) => {
    const arg = e.args.trim();
    if (arg === 'demo') {
      await update($, isHidden, () => false);
      void quietly(() => demo($));
      return { text: 'The pet plays every look through once.' };
    }
    if (arg !== '' && arg !== 'show' && arg !== 'hide') return { text: 'Usage: /pet [show | hide | demo]' };
    const hide = arg === 'hide' || (arg === '' && !(await read($, isHidden)));
    await update($, isHidden, () => hide);
    await $.store.set('hidden', hide);
    return { text: hide ? 'The pet is hidden.' : 'The pet is back.' };
  });

  // The main conversation's turn: the pet thinks until a tool runs, and celebrates or sighs at the end.
  // Subagents' turns are left out.
  on('turn.start', async ($, e, next) => {
    if (e.agentId === undefined) {
      isTurnRunning = true;
      turnTools = 0;
      toolsInFlight = 0;
      await quietly(async () => {
        turnStartedAt = await $.clock.now();
        await go($, 'thinking', null);
      });
    }
    return next(e);
  });

  on('tool.call', async ($, e, next) => {
    toolsInFlight += 1;
    if (e.agentId === undefined) turnTools += 1;
    await quietly(() => go($, 'working', toolLabel(String(e.tool), e as unknown as Record<string, unknown>)));
    try {
      const ran = await next(e);
      const failed = ran.deny !== undefined || ran.isError === true;
      toolsInFlight = Math.max(0, toolsInFlight - 1);
      await quietly(() => afterTool($, String(e.tool), failed));
      return ran;
    } catch (error) {
      toolsInFlight = Math.max(0, toolsInFlight - 1);
      throw error;
    }
  });

  on('session.state', async ($, e, next) => {
    if (e.status === 'waiting') {
      await quietly(() => go($, 'waiting', WAITING_TASK[e.waitingFor ?? ''] ?? null));
    } else if (e.status === 'busy') {
      // An answered prompt: the tool goes on.
      await quietly(() => update($, view, (v): PetView => (v.state === 'waiting' ? scene('working', null) : v)));
    }
    return next(e);
  });

  on('turn.complete', async ($, e, next) => {
    if (e.agentId === undefined) {
      isTurnRunning = false;
      toolsInFlight = 0;
      if (e.reason === 'answer') {
        await quietly(async () => {
          const ms = e.durationMs > 0 ? e.durationMs : (await $.clock.now()) - turnStartedAt;
          await go($, 'success', `${duration(ms)} · ${turnTools} tool${turnTools === 1 ? '' : 's'}`);
        });
      } else if (e.reason === 'aborted') await quietly(() => go($, 'idle', null));
      else await quietly(() => go($, 'error', null));
    }
    return next(e);
  });

  on('session.end', async ($, e, next) => {
    await quietly(() => go($, 'idle', null));
    return next(e);
  });

  on('ui.render', { component: 'AbovePrompt' }, async ($, e, next) => {
    // The pet lives in the desktop app only; elsewhere the band is left as is.
    if (e.surface !== 'desktop' || e.props.hasSurvey || (await read($, isHidden))) return next(e);

    const v = await read($, view);
    const look = LOOK[v.state];
    const svg = await svgOf($, v);
    const { Box, Text, Button, Svg } = $.ui.resolve(e);

    return (
      <Box
        alignItems="center"
        gap={2}
        paddingX={1}
        borderStyle={look.border ? 'round' : undefined}
        borderColor={look.border}
      >
        <Button key="pet" plain label="Pet" onPress={() => void quietly(() => poke($))}>
          {svg === undefined ? (
            'Pet'
          ) : (
            <Svg source={svg.source} alt={`dsh-pet: ${look.main}`} width={svg.width} height={svg.height} />
          )}
        </Button>
        <Box flexDirection="column" flexGrow={1} flexShrink={1}>
          <Text color={look.color} bold={v.state !== 'idle'} dimColor={v.state === 'idle'} wrap="truncate-end">
            {look.main}
          </Text>
          {v.task !== null && (
            <Text dimColor wrap="truncate-end">
              {v.task}
            </Text>
          )}
        </Box>
      </Box>
    );
  });
};
