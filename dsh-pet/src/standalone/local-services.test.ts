import { afterEach, describe, test } from 'node:test';
import assert from 'node:assert/strict';
import { chmodSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createAiConfig, DEFAULT_AI_SETTINGS, validateSettings } from './ai-config.ts';
import { createStandaloneAi } from './ai-provider.ts';
import { BUILTIN_SERVICES, SERVICE_IDS, missingSetting, serviceKeyName } from './services.ts';

const silent = { info() {}, warn() {}, error() {}, debug() {} };
const saved = { ...process.env };
const homes: string[] = [];
const newHome = (): string => {
  const home = mkdtempSync(join(tmpdir(), 'pet-local-'));
  homes.push(home);
  return home;
};

const prompt = {
  provider: 'standalone',
  model: '',
  system: 'You are Izumi.',
  messages: [{ role: 'user', content: [{ type: 'text', text: 'hello' }], source: { kind: 'user' } }],
};
const collect = async (stream: AsyncIterable<{ text: string }>): Promise<string> => {
  let text = '';
  for await (const part of stream) text += part.text;
  return text;
};
const sse = (content: string): Response =>
  new Response(`data: ${JSON.stringify({ choices: [{ index: 0, delta: { content } }] })}\n\ndata: [DONE]\n\n`, {
    headers: { 'content-type': 'text/event-stream' },
  });
const json = (body: unknown): Response =>
  new Response(JSON.stringify(body), { status: 200, headers: { 'content-type': 'application/json' } });

/** 假的 claude：输出一段固定回答，并把收到的提示词写进 FAKE_OUT。 */
function fakeClaude(): string {
  const dir = newHome();
  const binary = join(dir, 'claude');
  writeFileSync(
    binary,
    `#!${process.execPath}
let stdin = '';
process.stdin.setEncoding('utf8');
process.stdin.on('data', (c) => (stdin += c));
process.stdin.on('end', () => {
  require('node:fs').writeFileSync(process.env.FAKE_OUT, stdin);
  console.log(JSON.stringify({ type: 'stream_event', event: { type: 'content_block_delta', delta: { type: 'text_delta', text: 'Meow from Claude' } } }));
  console.log(JSON.stringify({ type: 'result', is_error: false, result: 'Meow from Claude' }));
});
`,
  );
  chmodSync(binary, 0o755);
  process.env.DSH_PET_CLAUDE_BIN = binary;
  process.env.FAKE_OUT = join(dir, 'prompt.txt');
  return dir;
}

describe('本机 Ollama 与 Claude Code 服务商', () => {
  afterEach(() => {
    for (const key of Object.keys(process.env)) if (!(key in saved)) delete process.env[key];
    Object.assign(process.env, saved);
    for (const home of homes.splice(0)) rmSync(home, { recursive: true, force: true });
  });

  test('名录与落盘校验同步：每个服务商 id 都能选、都有 profile，只有 claude-code 用命令行协议', () => {
    assert.deepEqual(Object.keys(DEFAULT_AI_SETTINGS.profiles).sort(), [...SERVICE_IDS].sort());
    for (const id of SERVICE_IDS) assert.equal(validateSettings({ service: id }, DEFAULT_AI_SETTINGS).service, id);
    assert.equal(DEFAULT_AI_SETTINGS.profiles['claude-code'].protocol, 'claude-code');
    assert.equal(DEFAULT_AI_SETTINGS.profiles['claude-code'].model, 'haiku', '碎碎念按计时器触发，默认最轻一档');
    assert.equal(DEFAULT_AI_SETTINGS.profiles.ollama.baseUrl, 'http://127.0.0.1:11434/v1');
    assert.equal(
      BUILTIN_SERVICES.filter((def) => def.keyName === undefined).length,
      2,
      '只有本机 Ollama 与 Claude Code 免密钥',
    );
  });

  test('命令行协议只属于 claude-code，别家带上它会被拒绝，反过来也一样', () => {
    const base = DEFAULT_AI_SETTINGS;
    assert.throws(
      () => validateSettings({ profiles: { custom: { protocol: 'claude-code', baseUrl: '', model: 'haiku' } } }, base),
      /Invalid standalone AI settings/,
    );
    assert.throws(
      () =>
        validateSettings(
          { profiles: { 'claude-code': { protocol: 'openai-compatible', baseUrl: 'http://x.test/v1', model: 'm' } } },
          base,
        ),
      /Invalid standalone AI settings/,
    );
  });

  test('免密钥的服务不会借用别家的密钥：自定义存了一把，切到 Ollama 后密钥仍为空', () => {
    const withKey = validateSettings({ keys: { CUSTOM_API_KEY: 'custom-secret' } }, DEFAULT_AI_SETTINGS);
    assert.equal(withKey.apiKey, 'custom-secret');
    const ollama = validateSettings({ service: 'ollama' }, withKey);
    assert.equal(ollama.apiKey, '');
    assert.equal(ollama.keys.CUSTOM_API_KEY, 'custom-secret', '换服务不删别家的密钥');
    assert.equal(serviceKeyName('ollama'), undefined);
    assert.equal(serviceKeyName('claude-code'), undefined);
    // 清空密钥对免密钥服务是空操作，不会误删自定义那一把。
    assert.equal(validateSettings({ clearKey: true }, ollama).keys.CUSTOM_API_KEY, 'custom-secret');
  });

  test('缺项判定按服务商：Ollama 要地址与模型不要密钥；Claude Code 只要模型', () => {
    const blank = { baseUrl: '', model: '', apiKey: '' };
    assert.equal(missingSetting({ ...blank, service: 'custom', protocol: 'openai-compatible' }), 'baseUrl');
    assert.equal(missingSetting({ ...blank, service: 'ollama', protocol: 'openai-compatible' }), 'baseUrl');
    assert.equal(
      missingSetting({ ...blank, service: 'ollama', protocol: 'openai-compatible', baseUrl: 'http://x/v1' }),
      'model',
    );
    assert.equal(
      missingSetting({
        ...blank,
        service: 'ollama',
        protocol: 'openai-compatible',
        baseUrl: 'http://x/v1',
        model: 'm',
      }),
      undefined,
    );
    assert.equal(
      missingSetting({
        ...blank,
        service: 'custom',
        protocol: 'openai-compatible',
        baseUrl: 'http://x/v1',
        model: 'm',
      }),
      'key',
    );
    assert.equal(missingSetting({ ...blank, service: 'claude-code', protocol: 'claude-code' }), 'model');
    assert.equal(
      missingSetting({ ...blank, service: 'claude-code', protocol: 'claude-code', model: 'haiku' }),
      undefined,
    );
  });

  test('升级前写下的配置文件（只有四家的 profile）照常加载，不让整个 AI 起不来', () => {
    const home = newHome();
    mkdirSync(join(home, 'dsh-pet'), { recursive: true });
    const profile = (baseUrl: string, model = '') => ({ protocol: 'openai-compatible', baseUrl, model });
    writeFileSync(
      join(home, 'dsh-pet', 'standalone-ai.json'),
      JSON.stringify({
        service: 'custom',
        keys: { DEEPSEEK_API_KEY: '', OPENCODE_GO_API_KEY: '', COMMANDCODE_API_KEY: '', CUSTOM_API_KEY: 'ollama' },
        profiles: {
          custom: profile('http://127.0.0.1:11434/v1', 'gemma4:latest'),
          'deepseek-official': profile('https://api.deepseek.com'),
          'opencode-go': profile('https://opencode.ai/inference/go/openai/v1'),
          commandcode: profile('https://api.commandcode.ai/provider/v1'),
        },
        maxTokens: 1024,
        timeoutMs: 30000,
        deepseekApiKey: '',
        automaticWhispers: false,
        whisperIntervalSec: 300,
        enabled: true,
      }),
    );
    const store = createAiConfig(home);
    assert.equal(store.current().service, 'custom');
    assert.equal(store.current().model, 'gemma4:latest', '用户原来的配置一个字都不变');
    assert.equal(store.current().apiKey, 'ollama');
    assert.equal(store.publicSettings().profiles['claude-code'].model, 'haiku');
    assert.equal(store.publicSettings().profiles.ollama.baseUrl, 'http://127.0.0.1:11434/v1');
  });

  test('Ollama：不填密钥即就绪，请求不带鉴权头，发往本机 /v1/chat/completions', async () => {
    const home = newHome();
    const calls: Array<{ url: string; headers: Headers }> = [];
    const ai = createStandaloneAi(home, silent, {
      fetch: (async (url: string, init?: RequestInit) => {
        calls.push({ url: String(url), headers: new Headers(init?.headers) });
        return sse('Purr');
      }) as unknown as typeof fetch,
    });
    try {
      await ai.saveSettings({ keys: { CUSTOM_API_KEY: 'custom-secret' } });
      await ai.saveSettings({
        service: 'ollama',
        profiles: {
          ollama: { protocol: 'openai-compatible', baseUrl: 'http://127.0.0.1:11434/v1', model: 'gemma4:latest' },
        },
      });
      assert.equal(ai.isReady(), true, '免密钥服务不该因为没有密钥而不可用');
      assert.equal(ai.getSettings().hasKey, false);
      assert.equal(await collect(ai.stream({ ...prompt, model: 'gemma4:latest' })), 'Purr');
      assert.equal(calls[0].url, 'http://127.0.0.1:11434/v1/chat/completions');
      assert.equal(calls[0].headers.get('authorization'), null, '不得把自定义那把密钥或占位值发给 Ollama');
    } finally {
      ai.dispose();
    }
  });

  test('Ollama：没选模型就不可用', async () => {
    const ai = createStandaloneAi(newHome(), silent, { fetch: (async () => sse('x')) as unknown as typeof fetch });
    try {
      await ai.saveSettings({ service: 'ollama' });
      assert.equal(ai.isReady(), false);
      await assert.rejects(collect(ai.stream(prompt)), /not ready/);
    } finally {
      ai.dispose();
    }
  });

  test('Claude Code：只填模型即就绪，回答来自命令行，不发任何网络请求', async () => {
    const dir = fakeClaude();
    let networkCalls = 0;
    const ai = createStandaloneAi(newHome(), silent, {
      fetch: (async () => {
        networkCalls++;
        throw new Error('must not call the network');
      }) as unknown as typeof fetch,
    });
    try {
      await ai.saveSettings({ service: 'claude-code' });
      assert.equal(ai.isReady(), true, '默认就带 haiku，无需任何填写');
      assert.deepEqual(ai.currentSelection(), { provider: 'standalone', model: 'haiku' });
      assert.equal(await collect(ai.stream({ ...prompt, model: 'haiku' })), 'Meow from Claude');
      assert.equal(networkCalls, 0);
      void dir;
    } finally {
      ai.dispose();
    }
  });

  test('Claude Code：测试连接与拉取模型都不联网；拉取给出固定的三档', async () => {
    fakeClaude();
    const ai = createStandaloneAi(newHome(), silent, {
      fetch: (async () => {
        throw new Error('must not call the network');
      }) as unknown as typeof fetch,
    });
    try {
      assert.deepEqual(await ai.discoverModels({ service: 'claude-code' }), {
        ok: true,
        models: [
          { id: 'haiku', name: 'haiku' },
          { id: 'sonnet', name: 'sonnet' },
          { id: 'opus', name: 'opus' },
        ],
      });
      const result = await ai.testConnection({ service: 'claude-code', protocol: 'claude-code', model: 'haiku' });
      assert.equal(result.ok, true);
      assert.equal(result.reply, 'Meow from Claude');
    } finally {
      ai.dispose();
    }
  });

  test('拉取模型与测试连接按草稿所属的服务商取默认值：不会把 A 家保存的密钥发给 B 家', async () => {
    const seen: Array<{ url: string; auth: string | null }> = [];
    const ai = createStandaloneAi(newHome(), silent, {
      fetch: (async (url: string, init?: RequestInit) => {
        seen.push({ url: String(url), auth: new Headers(init?.headers).get('authorization') });
        return json({ data: [{ id: 'gemma4:latest' }, { id: 'qwen3.5:4b' }] });
      }) as unknown as typeof fetch,
    });
    try {
      await ai.saveSettings({
        keys: { CUSTOM_API_KEY: 'custom-secret' },
        profiles: { custom: { protocol: 'openai-compatible', baseUrl: 'https://custom.test/v1', model: 'm' } },
      });
      // Ollama：没有密钥也能拉，且不带鉴权头。
      const local = await ai.discoverModels({ service: 'ollama' });
      assert.deepEqual(local, {
        ok: true,
        models: [
          { id: 'gemma4:latest', name: 'gemma4:latest' },
          { id: 'qwen3.5:4b', name: 'qwen3.5:4b' },
        ],
      });
      assert.deepEqual(seen[0], { url: 'http://127.0.0.1:11434/v1/models', auth: null });
      // DeepSeek：该家没存密钥、表单也没填 → 要求填写，而不是拿自定义那把去发。
      const before = seen.length;
      const refused = await ai.discoverModels({ service: 'deepseek-official' });
      assert.equal(refused.ok, false);
      assert.equal(seen.length, before, '不得发出请求');
    } finally {
      ai.dispose();
    }
  });
});
