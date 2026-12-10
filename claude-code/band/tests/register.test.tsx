import { expect, mock, test } from 'claude-code/testing';
import type { Engine } from 'claude-code/testing';
import type { On, ToolCallResult } from 'claude-code';

// Short clips so the tests can run them through: a tick is 125 ms, so a reaction of 16 frames lasts 2 s.
const FRAMES = {
  idle: 3,
  thinking: 3,
  working: 3,
  result: 3,
  waiting: 3,
  success: 16,
  error: 16,
  'poke-0': 8,
  'poke-1': 8,
  'poke-2': 8,
  'poke-3': 8,
  'poke-4': 8,
};
const MANIFEST = JSON.stringify({ fps: 8, width: 138, height: 144, frames: FRAMES });
const run = ($: Engine, args: string) =>
  $.command.run({
    command: 'pet',
    args,
    origin: { kind: 'composer' },
    presentation: { layout: 'main', columns: 80 },
  } as never);
const START = { cwd: '/', surface: null, isInteractive: true } as const;

const BAND = {
  plugin: 'dsh-pet-band',
  component: 'AbovePrompt',
  surface: 'desktop',
  props: {
    hasSurvey: false,
    isCollapsed: false,
    isWorking: false,
    maxRows: 10,
    bodyColumns: 80,
    scroll: { offset: 0, bodyRows: 9 },
    view: {},
  },
} as const;

/** What sits beneath the plugin: the engine's own answers, the saved settings and the frame files. */
function engine(
  on: On,
  options: {
    frames: boolean;
    tool?: () => ToolCallResult | Promise<ToolCallResult>;
    closed?: string[];
    reads?: string[];
  } = { frames: true },
) {
  const clock = mock.clock(on);
  on('command.register', () => ({ value: { command: 'pet' } }));
  on('ui.close', (_, e) => {
    options.closed?.push(e.id);
    return { value: undefined };
  });
  on('store.get', () => ({ value: undefined }));
  on('store.set', () => ({ value: undefined }));
  on('session.start', (_, e) => ({ cwd: e.cwd }));
  on('tool.call', options.tool ?? (() => ({ result: {} })));
  on('turn.start', (_, e) => ({ turnId: e.turnId }));
  on('turn.complete', () => ({ text: '' }));
  on('session.state', (_, e) => ({ status: e.status }));
  on('session.end', (_, e) => ({ sessionId: e.sessionId }));
  on('fs.read', (_, e) => {
    options.reads?.push(e.path);
    if (!options.frames) throw new Error('no such file');
    return { value: e.as === 'bytes' ? { base64: 'UklGRg==' } : MANIFEST };
  });
  return clock;
}

const mountBand = async ($: Engine, surface = 'desktop') => $.ui.mount({ ...BAND, surface } as never);

test('thinking draws the picture inside an SVG, with the caption beside it', async ($, on) => {
  engine(on);
  await $.session.start(START);
  const ui = await mountBand($);

  await $.turn.start({ text: 'hi', turnId: 't1' });
  expect((await ui.find({ type: 'Text', text: /Thinking/ }))?.text).toBe('Thinking…');
  const svg = await ui.find({ type: 'Svg' });
  expect(svg?.props).toMatchObject({ width: 69, height: 72 });
  expect(String(svg?.props.source)).toContain('href="data:image/webp;base64,UklGRg=="');
  await ui.unmount();
});

test('a tool call shows what runs, then the pet checks the results', async ($, on) => {
  engine(on);
  await $.session.start(START);
  const ui = await mountBand($);

  await $.tool.call({ tool: 'Bash', command: 'ls -la' });
  expect((await ui.find({ type: 'Text', text: /Checking the results/ }))?.text).toBe('Checking the results');
  expect((await ui.find({ type: 'Text', text: /Bash: ls -la/ }))?.text).toBe('Bash: ls -la');
  await ui.unmount();
});

test('with tools running in parallel the pet stays at work until the last one is back', async ($, on) => {
  const releases: (() => void)[] = [];
  const clock = engine(on, {
    frames: true,
    tool: () => new Promise<ToolCallResult>((resolve) => releases.push(() => resolve({ result: {} }))),
  });
  await $.session.start(START);
  const ui = await mountBand($);

  const first = $.tool.call({ tool: 'Read', file_path: '/a/one.ts' });
  const second = $.tool.call({ tool: 'Read', file_path: '/a/two.ts' });
  await clock.advance(1);
  expect(releases).toHaveLength(2);

  releases[0]?.();
  await first;
  expect(await ui.find({ type: 'Text', text: /Working/ })).toBeDefined();
  releases[1]?.();
  await second;
  expect(await ui.find({ type: 'Text', text: /Checking the results/ })).toBeDefined();
  await ui.unmount();
});

test('a failed or refused tool flashes an error', async ($, on) => {
  engine(on, { frames: true, tool: () => ({ deny: 'nope' }) });
  await $.session.start(START);
  const ui = await mountBand($);

  await $.tool.call({ tool: 'Bash', command: 'rm -rf /' });
  expect((await ui.find({ type: 'Text', text: /went wrong/ }))?.text).toBe('Something went wrong');
  expect((await ui.find({ type: 'Text', text: /Bash failed/ }))?.text).toBe('Bash failed');
  await ui.unmount();
});

test('a permission prompt waits, and the answer puts the pet back to work', async ($, on) => {
  engine(on);
  await $.session.start(START);
  const ui = await mountBand($);

  await $.session.state({ status: 'waiting', waitingFor: 'permission prompt' });
  expect((await ui.find({ type: 'Text', text: /Needs you/ }))?.text).toBe('Needs you!');
  expect((await ui.find({ type: 'Text', text: /Approve/ }))?.text).toBe('Approve a tool call?');

  await $.session.state({ status: 'busy' });
  expect((await ui.find({ type: 'Text', text: /Working/ }))?.text).toBe('Working…');
  await ui.unmount();
});

test('a finished turn celebrates with its summary until the clip is through, an aborted one goes quiet at once', async ($, on) => {
  const clock = engine(on);
  await $.session.start(START);
  const ui = await mountBand($);

  await $.turn.start({ text: 'hi', turnId: 't1' });
  await $.tool.call({ tool: 'Bash', command: 'ls' });
  await $.turn.complete({ reason: 'answer', answer: 'ok', durationMs: 12_000, isAborted: false, turnId: 't1' });
  expect((await ui.find({ type: 'Text', text: /Done/ }))?.text).toBe('Done!');
  expect((await ui.find({ type: 'Text', text: /12s/ }))?.text).toBe('12s · 1 tool');

  await clock.advance(2100);
  expect(await ui.find({ type: 'Text', text: /Done/ })).toBeUndefined();
  expect(await ui.find({ type: 'Text', text: /Idle/ })).toBeDefined();

  await $.turn.start({ text: 'again', turnId: 't2' });
  await $.turn.complete({ reason: 'aborted', answer: '', durationMs: 5, isAborted: true, turnId: 't2' });
  expect(await ui.find({ type: 'Text', text: /Idle/ })).toBeDefined();
  await ui.unmount();
});

test('an error ends back at thinking while the turn still runs', async ($, on) => {
  const clock = engine(on, { frames: true, tool: () => ({ deny: 'nope' }) });
  await $.session.start(START);
  const ui = await mountBand($);

  await $.turn.start({ text: 'hi', turnId: 't1' });
  await $.tool.call({ tool: 'Bash', command: 'x' });
  expect(await ui.find({ type: 'Text', text: /went wrong/ })).toBeDefined();
  await clock.advance(2100);
  expect(await ui.find({ type: 'Text', text: /Thinking/ })).toBeDefined();
  await ui.unmount();
});

test("a subagent's turns do not move the pet", async ($, on) => {
  engine(on);
  await $.session.start(START);
  const ui = await mountBand($);

  await $.turn.start({ text: 'sub', turnId: 's1', agentId: 'agent-1' });
  expect(await ui.find({ type: 'Text', text: /Thinking/ })).toBeUndefined();
  await ui.unmount();
});

test('/pet hides and shows the band', async ($, on) => {
  engine(on);
  await $.session.start(START);
  const ui = await mountBand($);
  expect(await ui.find({ type: 'Svg' })).toBeDefined();

  await run($, 'hide');
  expect(await ui.find({ type: 'Svg' })).toBeUndefined();
  await run($, '');
  expect(await ui.find({ type: 'Svg' })).toBeDefined();
  await ui.unmount();
});

test('/pet demo walks through every look', async ($, on) => {
  const clock = engine(on);
  await $.session.start(START);
  const ui = await mountBand($);

  await run($, 'demo');
  expect(await ui.find({ type: 'Text', text: /Idle/ })).toBeDefined();
  await clock.advance(750); // idle and thinking are through
  expect(await ui.find({ type: 'Text', text: /Bash: npm test/ })).toBeDefined();
  await clock.advance(1125); // working, result and waiting are through
  expect(await ui.find({ type: 'Text', text: /12s · 3 tools/ })).toBeDefined();
  await clock.advance(5000); // the demo runs out before the plugin unloads
  await ui.unmount();
});

test('elsewhere than the desktop the band is left alone', async ($, on) => {
  engine(on);
  await $.session.start(START);
  const ui = await mountBand($, 'terminal');
  expect(await ui.find({ type: 'Svg' })).toBeUndefined();
  expect(await ui.find({ type: 'Text', text: /Idle/ })).toBeUndefined();
  await ui.unmount();
});

test('without frame files the band still draws, as text', async ($, on) => {
  engine(on, { frames: false });
  await $.session.start(START);
  const ui = await mountBand($);

  await $.turn.start({ text: 'hi', turnId: 't1' });
  expect((await ui.find({ type: 'Text', text: /Thinking/ }))?.text).toBe('Thinking…');
  expect(await ui.find({ type: 'Svg' })).toBeUndefined();
  await ui.unmount();
});

// The harness already isolates a hook that throws, so this pins the outcome (every event still resolves with the
// engine's result), not the `quietly` guards in register.tsx themselves.
test('a broken state store never costs an event its result', async ($, on) => {
  engine(on);
  on('state.get', () => {
    throw new Error('state is down');
  });
  on('state.set', () => {
    throw new Error('state is down');
  });
  await $.session.start(START);

  expect(await $.tool.call({ tool: 'Bash', command: 'ls' })).toEqual({ result: {} });
  expect(await $.turn.start({ text: 'hi', turnId: 't1' })).toEqual({ turnId: 't1' });
  expect(await $.session.state({ status: 'busy' })).toEqual({ status: 'busy' });
});

test('a widget pane that an earlier version left open is closed', async ($, on) => {
  const closed: string[] = [];
  engine(on, { frames: true, closed });
  await $.session.start(START);

  expect(closed).toEqual(['pet']);
});
