// Run: node --test claude-code/test
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import {
  copyFileSync,
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  utimesSync,
  writeFileSync,
} from 'node:fs';
import { createServer } from 'node:http';
import { tmpdir } from 'node:os';
import { delimiter, dirname, join } from 'node:path';
import { after, before, describe, test } from 'node:test';
import { fileURLToPath } from 'node:url';

import { START_LOCK_MS, TASK_MAX, claimStart, clip, findLauncher, findPet, plan, run } from '../scripts/pet-hook.mjs';

const SCRIPT = join(dirname(fileURLToPath(import.meta.url)), '..', 'scripts', 'pet-hook.mjs');
const TOKEN = 'T'.repeat(43);

describe('plan: hook payload -> action', () => {
  const state = (payload) => {
    const action = plan(payload);
    return action === null ? null : [action.kind, action.state, action.task];
  };

  test('prompt starts thinking and clears the previous task', () => {
    assert.deepEqual(state({ hook_event_name: 'UserPromptSubmit' }), ['set', 'thinking', null]);
  });

  test('tool calls are working with a short label', () => {
    const pre = (tool_name, tool_input) => state({ hook_event_name: 'PreToolUse', tool_name, tool_input });
    assert.deepEqual(pre('Bash', { command: 'npm test\nnpm run lint', description: 'Run tests' }), [
      'set',
      'working',
      'Bash: Run tests',
    ]);
    assert.deepEqual(pre('Bash', { command: 'npm test\nnpm run lint' }), ['set', 'working', 'Bash: npm test']);
    assert.deepEqual(pre('Edit', { file_path: '/a/b/pet-hook.mjs' }), ['set', 'working', 'Edit: pet-hook.mjs']);
    assert.deepEqual(pre('WebFetch', { url: 'https://example.com/x?y=1' }), [
      'set',
      'working',
      'WebFetch: example.com',
    ]);
    assert.deepEqual(pre('mcp__srv__lookup', {}), ['set', 'working', 'lookup']);
    assert.deepEqual(pre('Read', undefined), ['set', 'working', 'Read']);
  });

  test('tools that wait for the user are waiting', () => {
    assert.deepEqual(state({ hook_event_name: 'PreToolUse', tool_name: 'AskUserQuestion' }), [
      'set',
      'waiting',
      'Question for you',
    ]);
    assert.deepEqual(state({ hook_event_name: 'PreToolUse', tool_name: 'ExitPlanMode' }), [
      'set',
      'waiting',
      'Plan needs approval',
    ]);
    assert.deepEqual(
      state({ hook_event_name: 'PermissionRequest', tool_name: 'Write', tool_input: { file_path: '/x/y.txt' } }),
      ['set', 'waiting', 'Approve Write: y.txt'],
    );
    for (const notification_type of ['permission_prompt', 'elicitation_dialog']) {
      assert.deepEqual(state({ hook_event_name: 'Notification', notification_type }), ['set', 'waiting', undefined]);
    }
  });

  test('results, failures and interrupts', () => {
    assert.deepEqual(state({ hook_event_name: 'PostToolUse' }), ['set', 'result', undefined]);
    assert.deepEqual(state({ hook_event_name: 'PostToolUseFailure', error: 'boom' }), ['set', 'result', undefined]);
    assert.equal(plan({ hook_event_name: 'PostToolUseFailure', is_interrupt: true }).kind, 'clear');
  });

  test('turn end and session end', () => {
    assert.deepEqual(state({ hook_event_name: 'Stop' }), ['finish', 'success', undefined]);
    assert.deepEqual(state({ hook_event_name: 'StopFailure', error: 'rate_limit' }), ['finish', 'error', undefined]);
    assert.equal(plan({ hook_event_name: 'SessionEnd' }).kind, 'clear');
    assert.equal(plan({ hook_event_name: 'Notification', notification_type: 'idle_prompt' }).kind, 'clear');
  });

  test('session start asks for the pet to be started', () => {
    assert.deepEqual(plan({ hook_event_name: 'SessionStart', source: 'startup' }), { kind: 'start' });
  });

  test('anything else is ignored', () => {
    assert.equal(plan({ hook_event_name: 'Notification', notification_type: 'auth_success' }), null);
    assert.equal(plan({}), null);
    assert.equal(plan(null), null);
  });
});

describe('clip', () => {
  test('keeps the route limit in code points, ellipsis included', () => {
    assert.equal(clip('  a \n b  '), 'a b');
    assert.equal(Array.from(clip('x'.repeat(100))).length, TASK_MAX);
    assert.equal(Array.from(clip('🐟'.repeat(100))).length, TASK_MAX);
    assert.equal(clip('y'.repeat(TASK_MAX)), 'y'.repeat(TASK_MAX));
  });
});

describe('against a fake pet', () => {
  const requests = [];
  let wsState = null;
  let server;
  let port;
  let home;

  before(async () => {
    server = createServer((req, res) => {
      let body = '';
      req.on('data', (chunk) => (body += chunk));
      req.on('end', () => {
        requests.push({
          method: req.method,
          url: req.url,
          host: req.headers.host,
          token: req.headers['x-dsh-pet-token'],
          body,
        });
        if (req.method === 'POST') wsState = JSON.parse(body).state;
        if (req.method === 'DELETE') wsState = null;
        if (req.headers['x-dsh-pet-token'] !== TOKEN) {
          res.writeHead(403).end('{}');
        } else if (req.method === 'GET') {
          res
            .writeHead(200, { 'content-type': 'application/json' })
            .end(JSON.stringify({ sections: { workStatus: { data: { state: wsState } } } }));
        } else {
          res.writeHead(req.method === 'DELETE' ? 204 : 200, { 'content-type': 'application/json' }).end('{"ok":true}');
        }
      });
    });
    await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
    port = server.address().port;
    home = mkdtempSync(join(tmpdir(), 'pet-hook-'));
    mkdirSync(join(home, 'dsh-pet'));
    writeRuntime({ port, token: TOKEN, pid: process.pid });
  });

  after(() => {
    server.close();
    rmSync(home, { recursive: true, force: true });
  });

  const writeRuntime = (info) => writeFileSync(join(home, 'dsh-pet', 'standalone-runtime.json'), JSON.stringify(info));

  /** Run the real script with a payload on stdin; resolves to { code, stdout, stderr }. */
  const hook = (payload) =>
    new Promise((resolve) => {
      const child = spawn(process.execPath, [SCRIPT], { env: { ...process.env, DSH_HOME: home } });
      let stdout = '';
      let stderr = '';
      child.stdout.on('data', (chunk) => (stdout += chunk));
      child.stderr.on('data', (chunk) => (stderr += chunk));
      child.on('close', (code) => resolve({ code, stdout, stderr }));
      child.stdin.end(JSON.stringify(payload));
    });

  test('script posts the mapped state with the token, silently', async () => {
    requests.length = 0;
    const result = await hook({ hook_event_name: 'PreToolUse', tool_name: 'Bash', tool_input: { command: 'ls -la' } });
    assert.deepEqual(result, { code: 0, stdout: '', stderr: '' });
    assert.equal(requests.length, 1);
    const [request] = requests;
    assert.equal(request.method, 'POST');
    assert.equal(request.url, '/dsh-pet-7340/work-status');
    assert.equal(request.host, `127.0.0.1:${port}`);
    assert.equal(request.token, TOKEN);
    assert.deepEqual(JSON.parse(request.body), { state: 'working', task: 'Bash: ls -la' });
  });

  test('result keeps the task: the body carries no task field', async () => {
    requests.length = 0;
    await hook({ hook_event_name: 'PostToolUse' });
    assert.deepEqual(JSON.parse(requests[0].body), { state: 'result' });
  });

  test('SessionEnd clears the slot', async () => {
    requests.length = 0;
    await hook({ hook_event_name: 'SessionEnd' });
    assert.deepEqual(
      requests.map((r) => [r.method, r.url]),
      [['DELETE', '/dsh-pet-7340/work-status']],
    );
  });

  test('success is cleared after the keep time, unless another state replaced it', async () => {
    process.env.DSH_HOME = home;
    try {
      const alive = findPet();
      assert.deepEqual(alive, { port, token: TOKEN });
      requests.length = 0;
      await run(alive, { kind: 'finish', state: 'success' }, 20);
      assert.deepEqual(
        requests.map((r) => r.method),
        ['POST', 'GET', 'DELETE'],
      );
      assert.deepEqual(JSON.parse(requests[0].body), { state: 'success', task: null });

      requests.length = 0;
      const pending = run(alive, { kind: 'finish', state: 'success' }, 50);
      await new Promise((resolve) => setTimeout(resolve, 20));
      wsState = 'working'; // another session wrote in the meantime
      await pending;
      assert.deepEqual(
        requests.map((r) => r.method),
        ['POST', 'GET'],
      );
    } finally {
      delete process.env.DSH_HOME;
    }
  });

  test('a wrong token surfaces on stderr, exit code stays 0', async () => {
    writeRuntime({ port, token: 'W'.repeat(43), pid: process.pid });
    try {
      const result = await hook({ hook_event_name: 'UserPromptSubmit' });
      assert.equal(result.code, 0);
      assert.equal(result.stdout, '');
      assert.match(result.stderr, /HTTP 403/);
    } finally {
      writeRuntime({ port, token: TOKEN, pid: process.pid });
    }
  });

  test('a stale pid sends nothing (the token must not reach a stranger on that port)', async () => {
    writeRuntime({ port, token: TOKEN, pid: 2 ** 22 + 1 });
    requests.length = 0;
    try {
      const result = await hook({ hook_event_name: 'UserPromptSubmit' });
      assert.deepEqual(result, { code: 0, stdout: '', stderr: '' });
      assert.equal(requests.length, 0);
    } finally {
      writeRuntime({ port, token: TOKEN, pid: process.pid });
    }
  });

  test('no pet running (no runtime file) is silent', async () => {
    const empty = mkdtempSync(join(tmpdir(), 'pet-hook-empty-'));
    try {
      const result = await new Promise((resolve) => {
        const child = spawn(process.execPath, [SCRIPT], { env: { ...process.env, DSH_HOME: empty } });
        let out = '';
        child.stdout.on('data', (chunk) => (out += chunk));
        child.stderr.on('data', (chunk) => (out += chunk));
        child.on('close', (code) => resolve({ code, out }));
        child.stdin.end(JSON.stringify({ hook_event_name: 'UserPromptSubmit' }));
      });
      assert.deepEqual(result, { code: 0, out: '' });
    } finally {
      rmSync(empty, { recursive: true, force: true });
    }
  });

  test('garbage on stdin is survivable', async () => {
    const result = await new Promise((resolve) => {
      const child = spawn(process.execPath, [SCRIPT], { env: { ...process.env, DSH_HOME: home } });
      child.on('close', (code) => resolve(code));
      child.stdin.end('not json');
    });
    assert.equal(result, 0);
  });
});

describe('starting the pet with the session', () => {
  const dirs = [];
  const children = new Set();
  const temp = () => {
    const dir = mkdtempSync(join(tmpdir(), 'pet-start-'));
    dirs.push(dir);
    return dir;
  };

  /** A pet checkout whose lib/standalone.js only records its pid in $MARKER, then stays alive like the real one. */
  const fakeCheckout = () => {
    const root = temp();
    mkdirSync(join(root, 'lib'));
    writeFileSync(
      join(root, 'lib', 'standalone.js'),
      "import { appendFileSync } from 'node:fs';\nappendFileSync(process.env.MARKER, process.pid + '\\n');\nsetTimeout(() => {}, 30000);\n",
    );
    return root;
  };

  const startedPids = (marker) =>
    existsSync(marker) ? readFileSync(marker, 'utf8').split('\n').filter(Boolean).map(Number) : [];

  const waitFor = async (check, what) => {
    for (let i = 0; i < 100; i += 1) {
      if (check()) return;
      await new Promise((resolve) => setTimeout(resolve, 50));
    }
    assert.fail(`timed out waiting for ${what}`);
  };

  /**
   * The real script, copied into a plugin folder with nothing next to it. Run from the repo it would find the real
   * pet in the sibling checkout and start it; a copy can only reach what the test hands it through the env.
   */
  const isolatedScript = () => {
    const scripts = join(temp(), 'claude-code', 'scripts');
    mkdirSync(scripts, { recursive: true });
    copyFileSync(SCRIPT, join(scripts, 'pet-hook.mjs'));
    return join(scripts, 'pet-hook.mjs');
  };

  /** Run the isolated script on a SessionStart payload; resolves to { code, stdout, stderr }. */
  const sessionStart = (env) =>
    new Promise((resolve) => {
      const child = spawn(process.execPath, [isolatedScript()], { env: { ...process.env, ...env } });
      let stdout = '';
      let stderr = '';
      child.stdout.on('data', (chunk) => (stdout += chunk));
      child.stderr.on('data', (chunk) => (stderr += chunk));
      child.on('close', (code) => resolve({ code, stdout, stderr }));
      child.stdin.end(JSON.stringify({ hook_event_name: 'SessionStart', source: 'startup' }));
    });

  after(() => {
    for (const pid of children) {
      try {
        process.kill(pid);
      } catch {
        /* already gone */
      }
    }
    for (const dir of dirs) rmSync(dir, { recursive: true, force: true });
  });

  describe('findLauncher', () => {
    const none = { PATH: '' };

    test('DSH_PET_DIR names a checkout, started with the node that runs the hook', () => {
      const root = fakeCheckout();
      assert.deepEqual(findLauncher({ DSH_PET_DIR: root, PATH: '' }, temp()), {
        command: process.execPath,
        args: [join(root, 'lib', 'standalone.js')],
        cwd: root,
        shell: false,
      });
    });

    test('a DSH_PET_DIR without a built pet is skipped, not fatal', () => {
      const sibling = temp();
      assert.equal(findLauncher({ DSH_PET_DIR: temp(), PATH: '' }, sibling), null);
    });

    test('dsh-pet-standalone on PATH is used when no checkout is named', () => {
      const bin = temp();
      const name = process.platform === 'win32' ? 'dsh-pet-standalone.cmd' : 'dsh-pet-standalone';
      writeFileSync(join(bin, name), '');
      const launcher = findLauncher({ PATH: `${temp()}${delimiter}${bin}` }, temp());
      assert.equal(launcher.command, join(bin, name));
      assert.deepEqual(launcher.args, []);
    });

    test('a clone next to the plugin is the last resort, and the explicit choices win over it', () => {
      const repo = temp();
      mkdirSync(join(repo, 'claude-code'));
      mkdirSync(join(repo, 'dsh-pet', 'lib'), { recursive: true });
      writeFileSync(join(repo, 'dsh-pet', 'lib', 'standalone.js'), '');
      const pluginRoot = join(repo, 'claude-code');
      assert.equal(findLauncher(none, pluginRoot).args[0], join(repo, 'dsh-pet', 'lib', 'standalone.js'));
      const named = fakeCheckout();
      assert.equal(findLauncher({ DSH_PET_DIR: named, PATH: '' }, pluginRoot).cwd, named);
    });

    test('nothing installed: null', () => {
      assert.equal(findLauncher(none, temp()), null);
    });
  });

  describe('claimStart', () => {
    test('one claim per window; a lock left by a long-over start is taken over', () => {
      const home = temp();
      assert.equal(claimStart(home), true);
      assert.equal(claimStart(home), false);
      const old = (Date.now() - START_LOCK_MS - 1000) / 1000;
      utimesSync(join(home, 'dsh-pet', 'autostart.lock'), old, old);
      assert.equal(claimStart(home), true);
      assert.equal(claimStart(home), false);
    });
  });

  describe('the script on SessionStart', () => {
    test('starts a detached pet that outlives the hook, silently, once for two sessions', async () => {
      const home = temp();
      const marker = join(temp(), 'started');
      const env = { DSH_HOME: home, DSH_PET_DIR: fakeCheckout(), MARKER: marker, PATH: '' };
      assert.deepEqual(await sessionStart(env), { code: 0, stdout: '', stderr: '' });
      await waitFor(() => startedPids(marker).length > 0, 'the pet to start');
      const [pid] = startedPids(marker);
      children.add(pid);
      assert.doesNotThrow(() => process.kill(pid, 0), 'the pet must still be alive after the hook exited');

      // A second session opening right away: the pet is not listening yet (the fake never writes a runtime file),
      // so only the lock keeps it from starting a second copy.
      assert.deepEqual(await sessionStart(env), { code: 0, stdout: '', stderr: '' });
      await new Promise((resolve) => setTimeout(resolve, 300));
      assert.deepEqual(startedPids(marker), [pid]);
    });

    test('a pet that is already running is left alone', async () => {
      const home = temp();
      mkdirSync(join(home, 'dsh-pet'));
      writeFileSync(
        join(home, 'dsh-pet', 'standalone-runtime.json'),
        JSON.stringify({ port: 1, token: TOKEN, pid: process.pid }),
      );
      const marker = join(temp(), 'started');
      const env = { DSH_HOME: home, DSH_PET_DIR: fakeCheckout(), MARKER: marker, PATH: '' };
      assert.deepEqual(await sessionStart(env), { code: 0, stdout: '', stderr: '' });
      assert.equal(existsSync(join(home, 'dsh-pet', 'autostart.lock')), false);
      assert.deepEqual(startedPids(marker), []);
    });

    test('no pet installed: nothing happens and nothing is written', async () => {
      const home = temp();
      assert.deepEqual(await sessionStart({ DSH_HOME: home, PATH: '', DSH_PET_DIR: '' }), {
        code: 0,
        stdout: '',
        stderr: '',
      });
      assert.equal(existsSync(join(home, 'dsh-pet')), false);
    });
  });
});
