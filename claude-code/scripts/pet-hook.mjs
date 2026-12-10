#!/usr/bin/env node
/**
 * Claude Code hook -> dsh-pet standalone bridge.
 *
 * Reads one hook payload from stdin, maps it to a work-status write and sends it to the locally running
 * standalone pet (`POST /dsh-pet-7340/work-status`). It never talks to the DSH host and never touches the
 * pet's code: the pet's external work-status slot is the whole integration surface.
 *
 * SessionStart is the one event that is not a status write: it starts the pet when it is not running (see
 * launchPet). The pet itself is still not modified; it is launched exactly as a user would launch it.
 *
 * Invariants:
 * - stdout stays empty and the exit code is always 0: UserPromptSubmit / SessionStart stdout is injected into
 *   Claude's context, and a pet that is not running must never disturb a session.
 * - the bearer token read from standalone-runtime.json is only sent to a loopback port whose recorded pid is alive.
 * - the external slot is single and last-writer-wins (an upstream decision), so concurrent sessions overwrite
 *   each other.
 * - at most one session starts the pet at a time: the pet has no single-instance guard of its own (a second copy
 *   just takes the next port), so a short-lived lock file covers the seconds between "launched" and "listening".
 */
import { spawn } from 'node:child_process';
import { closeSync, existsSync, mkdirSync, openSync, readFileSync, statSync, unlinkSync } from 'node:fs';
import { homedir } from 'node:os';
import { basename, delimiter, dirname, join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

/** Longest task text the route accepts, in code points (mirrors TASK_TEXT_MAX in dsh-pet/src/host/work-status.ts). */
export const TASK_MAX = 40;
/** How long a success / error state stays up before the hook clears it (mirrors TERMINAL_KEEP_MS in DSH). */
export const TERMINAL_KEEP_MS = 5000;
/** Route prefix of the pet (mirrors ROUTE_SEGMENT in dsh-pet/src/shared/constants.ts). */
const ROUTE = '/dsh-pet-7340';
/** Per-request budget: the pet is on loopback, so anything slower means it is not really there. */
const REQUEST_TIMEOUT_MS = 1500;
/** How long one session's start attempt keeps the others from starting a second pet (launch to listening). */
export const START_LOCK_MS = 30_000;
/** This plugin's folder; in a checkout the pet sits next to it (`../dsh-pet`). */
const PLUGIN_ROOT = dirname(dirname(fileURLToPath(import.meta.url)));
/** The pet's command-line name when it was installed with `npm install -g dsh-pet`. */
const PET_BIN = process.platform === 'win32' ? 'dsh-pet-standalone.cmd' : 'dsh-pet-standalone';

/** Collapse whitespace and cut to TASK_MAX code points (the route rejects longer text instead of cutting). */
export function clip(text) {
  const points = Array.from(String(text).replace(/\s+/g, ' ').trim());
  return points.length > TASK_MAX ? `${points.slice(0, TASK_MAX - 1).join('')}…` : points.join('');
}

/** First non-empty string among the given tool_input keys. */
function field(input, ...keys) {
  for (const key of keys) {
    const value = input?.[key];
    if (typeof value === 'string' && value.trim() !== '') return value;
  }
  return undefined;
}

/** One-line description of what a tool call is about: file name, command, pattern, host... */
function toolDetail(tool, input) {
  switch (tool) {
    case 'Read':
    case 'Edit':
    case 'MultiEdit':
    case 'Write':
    case 'NotebookEdit': {
      const path = field(input, 'file_path', 'notebook_path');
      return path === undefined ? undefined : basename(path);
    }
    case 'Bash':
      return field(input, 'description') ?? field(input, 'command')?.split('\n')[0];
    case 'Glob':
    case 'Grep':
      return field(input, 'pattern');
    case 'WebFetch': {
      const url = field(input, 'url');
      try {
        return url === undefined ? undefined : new URL(url).hostname;
      } catch {
        return undefined;
      }
    }
    case 'WebSearch':
      return field(input, 'query');
    case 'Task':
    case 'Agent':
      return field(input, 'description');
    default:
      return undefined;
  }
}

/** `Bash: npm test` style label; MCP tools (`mcp__server__tool`) show only the tool part. */
function toolLabel(tool, input) {
  const name = String(tool ?? 'tool').replace(/^mcp__.*__/, '');
  const detail = toolDetail(tool, input);
  return detail === undefined ? name : `${name}: ${detail}`;
}

/** An action that writes a state; `task` undefined keeps the current text, null clears it. */
const set = (state, task) => ({
  kind: 'set',
  state,
  ...(task === undefined ? {} : { task }),
});
/** An action that writes a terminal state and clears it again after TERMINAL_KEEP_MS. */
const finish = (state) => ({ kind: 'finish', state });
const CLEAR = { kind: 'clear' };
/** The session-start action: bring the pet up if it is not already running. */
const START = { kind: 'start' };

/**
 * Map one hook payload to an action; null = this event does not change the pet.
 * Kept pure so the whole event table is unit-testable without a pet.
 */
export function plan(payload) {
  const tool = payload?.tool_name;
  const input = payload?.tool_input;
  switch (payload?.hook_event_name) {
    case 'SessionStart':
      return START;
    case 'UserPromptSubmit':
      return set('thinking', null);
    case 'PreToolUse':
      // Tools that stop and wait for the user count as waiting, like ask_user_question does in DSH.
      if (tool === 'AskUserQuestion') return set('waiting', 'Question for you');
      if (tool === 'ExitPlanMode') return set('waiting', 'Plan needs approval');
      return set('working', clip(toolLabel(tool, input)));
    case 'PostToolUse':
      return set('result');
    case 'PostToolUseFailure':
      // Esc during a tool call: Stop will not fire for an interrupted turn, so clear right away.
      return payload.is_interrupt === true ? CLEAR : set('result');
    case 'PermissionRequest':
      return set('waiting', clip(`Approve ${toolLabel(tool, input)}`));
    case 'Notification':
      if (payload.notification_type === 'permission_prompt' || payload.notification_type === 'elicitation_dialog') {
        return set('waiting');
      }
      // Idle for a while after a turn: covers an interrupt that fired no hook of its own.
      return payload.notification_type === 'idle_prompt' ? CLEAR : null;
    case 'Stop':
      return finish('success');
    case 'StopFailure':
      return finish('error');
    case 'SessionEnd':
      return CLEAR;
    default:
      return null;
  }
}

/** The pet's data root (`DSH_HOME` moves it), where its runtime file and our start lock live. */
const dshHome = (env = process.env) => env.DSH_HOME || join(homedir(), '.dsh');

/** The running standalone pet's port and token, or null when none is alive. */
export function findPet() {
  let info;
  try {
    info = JSON.parse(readFileSync(join(dshHome(), 'dsh-pet', 'standalone-runtime.json'), 'utf8'));
  } catch {
    return null; // no file = the pet is not running
  }
  if (!Number.isInteger(info?.port) || typeof info?.token !== 'string' || !Number.isInteger(info?.pid)) return null;
  try {
    process.kill(info.pid, 0); // existence probe; a stale file would otherwise send the token to whoever owns the port now
  } catch (error) {
    if (error?.code !== 'EPERM') return null;
  }
  return { port: info.port, token: info.token };
}

/**
 * How to start the pet on this machine, or null when it is not installed anywhere we know.
 * In order: the checkout named by `DSH_PET_DIR`; the `dsh-pet-standalone` command on PATH (npm global install);
 * the checkout this plugin sits in (`--plugin-dir` of a clone). An installed plugin is a cache copy, so only the
 * first two can reach a pet that lives elsewhere.
 */
export function findLauncher(env = process.env, pluginRoot = PLUGIN_ROOT) {
  const checkout = (root) => {
    const entry = join(root, 'lib', 'standalone.js');
    // Same as `cd <root> && node lib/standalone.js`, with the node that is running this hook.
    return existsSync(entry) ? { command: process.execPath, args: [entry], cwd: root, shell: false } : null;
  };
  if (env.DSH_PET_DIR) {
    const launcher = checkout(env.DSH_PET_DIR);
    if (launcher !== null) return launcher;
  }
  for (const dir of (env.PATH ?? '').split(delimiter)) {
    const bin = dir === '' ? null : join(dir, PET_BIN);
    // npm's Windows shims are .cmd files, which only start through a shell.
    if (bin !== null && existsSync(bin)) {
      return {
        command: bin,
        args: [],
        cwd: homedir(),
        shell: process.platform === 'win32',
      };
    }
  }
  return checkout(join(pluginRoot, '..', 'dsh-pet'));
}

/** Take the start lock; false when another session started the pet within START_LOCK_MS. */
export function claimStart(home) {
  mkdirSync(join(home, 'dsh-pet'), { recursive: true });
  const file = join(home, 'dsh-pet', 'autostart.lock');
  for (let attempt = 0; attempt < 2; attempt += 1) {
    try {
      closeSync(openSync(file, 'wx'));
      return true;
    } catch (error) {
      if (error?.code !== 'EEXIST') throw error;
    }
    let age;
    try {
      age = Date.now() - statSync(file).mtimeMs;
    } catch {
      continue; // released between the two calls: try to take it again
    }
    if (age < START_LOCK_MS) return false;
    try {
      unlinkSync(file); // left by a start that is long over: the pet either runs (then we never got here) or quit
    } catch {
      /* another session cleared it first; the retry decides */
    }
  }
  return false;
}

/**
 * Start the pet detached from this hook, unless one is running (the caller checked) or another session is already
 * starting it. A pet that is not installed is the normal quiet case. Returns whether a launch was attempted.
 */
export function launchPet(env = process.env, pluginRoot = PLUGIN_ROOT) {
  const launcher = findLauncher(env, pluginRoot);
  if (launcher === null || !claimStart(dshHome(env))) return false;
  const child = spawn(launcher.command, launcher.args, {
    cwd: launcher.cwd,
    shell: launcher.shell,
    detached: true, // own session: the pet must outlive this hook and the Claude Code session that ran it
    stdio: 'ignore', // the pet writes its own log under ~/.dsh; stdout must stay empty here
    windowsHide: true,
    env,
  });
  child.on('error', (error) => console.error(`dsh-pet hook: cannot start the pet: ${error.message}`));
  child.unref();
  return true;
}

/** One request to the pet's work-status route; resolves to the Response. */
function call(pet, method, path, body) {
  return fetch(`http://127.0.0.1:${pet.port}${ROUTE}${path}`, {
    method,
    headers: {
      'x-dsh-pet-token': pet.token,
      'content-type': 'application/json',
    },
    body: body === undefined ? undefined : JSON.stringify(body),
    signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
  });
}

/** Throw on a non-2xx answer so a wrong token or a rejected payload shows up in `claude --debug`. */
function expectOk(response, what) {
  if (!response.ok) throw new Error(`dsh-pet ${what} -> HTTP ${response.status}`);
}

/**
 * Carry out one action against the pet.
 * finish() waits, then clears only if the slot still shows the terminal state it wrote: a newer write from
 * another session must not be wiped by a stale timer.
 */
export async function run(pet, action, keepMs = TERMINAL_KEEP_MS) {
  if (action.kind === 'clear') {
    expectOk(await call(pet, 'DELETE', '/work-status'), 'clear');
    return;
  }
  const body =
    action.kind === 'finish' ? { state: action.state, task: null } : { state: action.state, task: action.task };
  expectOk(await call(pet, 'POST', '/work-status', body), 'set');
  if (action.kind !== 'finish') return;
  await new Promise((resolve) => setTimeout(resolve, keepMs));
  const response = await call(pet, 'GET', '/state');
  expectOk(response, 'state');
  const snapshot = await response.json();
  if (snapshot?.sections?.workStatus?.data?.state === action.state) {
    expectOk(await call(pet, 'DELETE', '/work-status'), 'clear');
  }
}

/** Entry: stdin payload -> action -> pet. Every failure is swallowed so Claude Code never sees it. */
async function main() {
  try {
    let raw = '';
    process.stdin.setEncoding('utf8');
    for await (const chunk of process.stdin) raw += chunk;
    const action = plan(JSON.parse(raw));
    if (action === null) return;
    const pet = findPet();
    if (action.kind === 'start') {
      if (pet === null) launchPet();
      return;
    }
    if (pet === null) return;
    await run(pet, action);
  } catch (error) {
    // Pet shut down or never listening is the normal quiet case; anything else goes to stderr (visible with --debug).
    const code = error?.cause?.code ?? error?.code;
    if (code !== 'ECONNREFUSED' && error?.name !== 'TimeoutError')
      console.error(`dsh-pet hook: ${error?.message ?? error}`);
  }
}

if (process.argv[1] !== undefined && import.meta.url === pathToFileURL(process.argv[1]).href) {
  await main();
}
