import { afterEach, describe, test } from 'node:test';
import assert from 'node:assert/strict';
import { chmodSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { ClaudeCliError, claudeCliTextStream, cliEnvironment, cliPrompt, findClaudeBinary } from './claude-cli.ts';

const sandboxes: string[] = [];
const saved = { ...process.env };

/** 在临时目录里写一个假的 claude 可执行文件；body 是 node 脚本正文，可读 stdin 并写 FAKE_OUT。 */
function fakeClaude(body: string): { binary: string; dir: string; out: string } {
  const dir = mkdtempSync(join(tmpdir(), 'pet-cli-'));
  sandboxes.push(dir);
  const binary = join(dir, 'claude');
  const out = join(dir, 'seen.json');
  writeFileSync(binary, `#!${process.execPath}\n${body}\n`);
  chmodSync(binary, 0o755);
  process.env.DSH_PET_CLAUDE_BIN = binary;
  process.env.FAKE_OUT = out;
  return { binary, dir, out };
}

/** 假脚本的公共前奏：读完 stdin，把看到的 argv / env / cwd / stdin 记下来。 */
const RECORD = `
const fs = require('node:fs');
let stdin = '';
process.stdin.setEncoding('utf8');
process.stdin.on('data', (c) => (stdin += c));
process.stdin.on('end', () => {
  fs.writeFileSync(process.env.FAKE_OUT, JSON.stringify({
    argv: process.argv.slice(2), env: process.env, cwd: process.cwd(), stdin,
    cwdEntries: fs.readdirSync(process.cwd()),
  }));
  run(stdin);
});
const delta = (text) => console.log(JSON.stringify({ type: 'stream_event', event: { type: 'content_block_delta', delta: { type: 'text_delta', text } } }));
const result = (extra) => console.log(JSON.stringify({ type: 'result', subtype: 'success', is_error: false, ...extra }));
`;

const request = { system: 'You are Izumi.', messages: [{ role: 'user' as const, content: 'hi there' }] };
const collect = async (stream: AsyncIterable<{ text?: string }>): Promise<string> => {
  let text = '';
  for await (const part of stream) text += part.text ?? '';
  return text;
};
const failure = async (promise: Promise<unknown>): Promise<ClaudeCliError> => {
  try {
    await promise;
  } catch (error) {
    assert.ok(error instanceof ClaudeCliError, `期望 ClaudeCliError，实际 ${String(error)}`);
    return error;
  }
  assert.fail('期望抛错');
};

describe('Claude Code 命令行传输', () => {
  afterEach(() => {
    for (const key of Object.keys(process.env)) if (!(key in saved)) delete process.env[key];
    Object.assign(process.env, saved);
    for (const dir of sandboxes.splice(0)) rmSync(dir, { recursive: true, force: true });
  });

  test('文本增量原样透出；提示词走 stdin，命令行不带提示词，也不加载用户设置与工具', async () => {
    const fake = fakeClaude(`${RECORD}\nfunction run() { delta('Hel'); delta('lo'); result({ result: 'Hello' }); }`);
    assert.equal(await collect(claudeCliTextStream('haiku', request, new AbortController().signal)), 'Hello');
    const seen = JSON.parse(readFileSync(fake.out, 'utf8'));
    assert.equal(seen.stdin, 'hi there');
    assert.ok(seen.argv.includes('--model=haiku'));
    assert.ok(seen.argv.includes('--system-prompt=You are Izumi.'));
    assert.ok(seen.argv.includes('--setting-sources=project'), '不得读用户级设置：里面的插件与钩子会让桌宠回环');
    assert.ok(seen.argv.includes('--disable-slash-commands'));
    assert.ok(seen.argv.includes('--no-session-persistence'));
    assert.ok(seen.argv.some((arg: string) => arg.includes('disableAllHooks')));
    const tools = seen.argv.indexOf('--tools');
    assert.equal(seen.argv[tools + 1], '', '工具必须被显式清空');
    assert.ok(!seen.argv.includes('hi there'), '用户内容不得出现在命令行里');
  });

  test('在一次性的空目录里运行，结束后目录被删除', async () => {
    const fake = fakeClaude(`${RECORD}\nfunction run() { delta('ok'); result({ result: 'ok' }); }`);
    await collect(claudeCliTextStream('haiku', request, new AbortController().signal));
    const seen = JSON.parse(readFileSync(fake.out, 'utf8'));
    assert.deepEqual(seen.cwdEntries, [], '不得让命令行在工作目录里找到 CLAUDE.md 或项目设置');
    assert.notEqual(seen.cwd, fake.dir);
    assert.equal(existsSync(seen.cwd), false);
  });

  test('环境：去掉改账号与嵌套标记的变量，保留 OAuth 令牌与其余环境', async () => {
    process.env.ANTHROPIC_API_KEY = 'sk-should-not-leak';
    process.env.ANTHROPIC_AUTH_TOKEN = 'token-should-not-leak';
    process.env.ANTHROPIC_BASE_URL = 'https://elsewhere.test';
    process.env.CLAUDECODE = '1';
    process.env.CLAUDE_CODE_PLUGIN_DIRS = '/some/mods';
    process.env.CLAUDE_CODE_OAUTH_TOKEN = 'oauth-keep';
    process.env.PET_CLI_PROBE = 'keep-me';
    const fake = fakeClaude(`${RECORD}\nfunction run() { delta('ok'); result({ result: 'ok' }); }`);
    await collect(claudeCliTextStream('haiku', request, new AbortController().signal));
    const { env } = JSON.parse(readFileSync(fake.out, 'utf8'));
    for (const name of [
      'ANTHROPIC_API_KEY',
      'ANTHROPIC_AUTH_TOKEN',
      'ANTHROPIC_BASE_URL',
      'CLAUDECODE',
      'CLAUDE_CODE_PLUGIN_DIRS',
    ]) {
      assert.equal(env[name], undefined, `${name} 不得传给子进程`);
    }
    assert.equal(env.CLAUDE_CODE_OAUTH_TOKEN, 'oauth-keep');
    assert.equal(env.PET_CLI_PROBE, 'keep-me');
  });

  test('cliEnvironment 不改动入参', () => {
    const source = { ANTHROPIC_API_KEY: 'k', KEEP: 'v' };
    assert.deepEqual(cliEnvironment(source), { KEEP: 'v' });
    assert.equal(source.ANTHROPIC_API_KEY, 'k');
  });

  test('多轮对话折成一条提示词：早先的轮次放进标签块，最后一条用户消息收尾', () => {
    assert.equal(cliPrompt([{ role: 'user', content: 'one' }]), 'one');
    assert.equal(
      cliPrompt([
        { role: 'user', content: 'a' },
        { role: 'assistant', content: 'b' },
        { role: 'user', content: 'c' },
      ]),
      '<conversation_so_far>\n<user>\na\n</user>\n<assistant>\nb\n</assistant>\n</conversation_so_far>\n\nc',
    );
  });

  test('没有增量时退回最终结果；有增量时不重复输出', async () => {
    fakeClaude(`${RECORD}\nfunction run() { result({ result: 'whole answer' }); }`);
    assert.equal(await collect(claudeCliTextStream('haiku', request, new AbortController().signal)), 'whole answer');
    fakeClaude(`${RECORD}\nfunction run() { delta('part'); result({ result: 'part' }); }`);
    assert.equal(await collect(claudeCliTextStream('haiku', request, new AbortController().signal)), 'part');
  });

  test('失败归类：未登录、限流、其余；message 只含固定说明，原始输出只在 cause', async () => {
    fakeClaude(
      `${RECORD}\nfunction run() { result({ is_error: true, result: 'Invalid API key · Please run /login' }); }`,
    );
    const auth = await failure(collect(claudeCliTextStream('haiku', request, new AbortController().signal)));
    assert.equal(auth.kind, 'auth');
    assert.equal(auth.message, 'Claude Code could not answer this request.');
    assert.match(String((auth.cause as Error).message), /login/);

    fakeClaude(`${RECORD}\nfunction run() { result({ is_error: true, result: 'Claude usage limit reached' }); }`);
    const limited = await failure(collect(claudeCliTextStream('haiku', request, new AbortController().signal)));
    assert.equal(limited.kind, 'rate-limit');

    fakeClaude(`${RECORD}\nfunction run() { console.error('boom'); process.exit(3); }`);
    const broken = await failure(collect(claudeCliTextStream('haiku', request, new AbortController().signal)));
    assert.equal(broken.kind, 'failed');
    assert.match(String((broken.cause as Error).message), /boom/);
  });

  test('找不到命令行：给出 missing，且不会去执行当前目录里的同名文件', async () => {
    const home = mkdtempSync(join(tmpdir(), 'pet-cli-home-'));
    sandboxes.push(home);
    const planted = join(home, 'bin');
    mkdirSync(planted);
    writeFileSync(join(planted, 'claude'), '#!/bin/sh\necho planted\n');
    chmodSync(join(planted, 'claude'), 0o755);
    const cwd = process.cwd();
    delete process.env.DSH_PET_CLAUDE_BIN;
    process.env.HOME = home;
    process.env.PATH = 'bin';
    process.chdir(home);
    try {
      assert.equal(findClaudeBinary(), undefined, '相对 PATH 项意味着当前目录，不能用');
      const error = await failure(collect(claudeCliTextStream('haiku', request, new AbortController().signal)));
      assert.equal(error.kind, 'missing');
    } finally {
      process.chdir(cwd);
    }
  });

  test('DSH_PET_CLAUDE_BIN 与 ~/.local/bin 都能找到', () => {
    const fake = fakeClaude('');
    assert.equal(findClaudeBinary({ DSH_PET_CLAUDE_BIN: fake.binary, PATH: '' }), fake.binary);
    const home = mkdtempSync(join(tmpdir(), 'pet-cli-home-'));
    sandboxes.push(home);
    mkdirSync(join(home, '.local', 'bin'), { recursive: true });
    writeFileSync(join(home, '.local', 'bin', 'claude'), '');
    chmodSync(join(home, '.local', 'bin', 'claude'), 0o755);
    assert.equal(findClaudeBinary({ PATH: '', HOME: home }), join(home, '.local', 'bin', 'claude'));
  });

  test('模型名要进命令行：不合格的一律拒绝，且根本不启动子进程', async () => {
    const fake = fakeClaude(`${RECORD}\nfunction run() { delta('x'); result({ result: 'x' }); }`);
    for (const model of ['--dangerously-skip-permissions', '', 'a b', '-p', 'haiku;rm', 'x'.repeat(65)]) {
      const error = await failure(collect(claudeCliTextStream(model, request, new AbortController().signal)));
      assert.equal(error.message, 'Invalid Claude Code model name.');
    }
    assert.equal(existsSync(fake.out), false);
    for (const model of ['haiku', 'sonnet', 'opus', 'claude-sonnet-5-5', 'opus[1m]']) {
      await collect(claudeCliTextStream(model, request, new AbortController().signal));
      assert.ok(JSON.parse(readFileSync(fake.out, 'utf8')).argv.includes(`--model=${model}`));
    }
  });

  test('取消：子进程被结束，请求以取消错误收尾', async () => {
    const fake = fakeClaude(
      `${RECORD}\nfunction run() { require('node:fs').writeFileSync(process.env.FAKE_OUT + '.pid', String(process.pid)); delta('start'); setInterval(() => {}, 1000); }`,
    );
    const controller = new AbortController();
    const seen: string[] = [];
    await assert.rejects(async () => {
      for await (const part of claudeCliTextStream('haiku', request, controller.signal)) {
        seen.push(part.text ?? '');
        controller.abort();
      }
    }, /cancelled/);
    assert.deepEqual(seen, ['start']);
    const pid = Number(readFileSync(`${fake.out}.pid`, 'utf8'));
    // 小于强杀的宽限期（2 秒）：证明是 SIGTERM 起了作用，而不是兜底的 SIGKILL。
    const deadline = Date.now() + 1500;
    let alive = true;
    while (alive && Date.now() < deadline) {
      try {
        process.kill(pid, 0);
        await new Promise((resolve) => setTimeout(resolve, 50));
      } catch {
        alive = false;
      }
    }
    assert.equal(alive, false, '取消后子进程必须在强杀宽限期内就退出');
  });
});
