/**
 * 碎碎念生成的语言测试：英文下发给模型的功能指令、梦话指令与失败说明都是英文，中文保持原文。
 *
 * 用假 ctx.llm.stream 拦住完整请求参数（不联网），断言的是真实 payload。
 * 跑法：node --experimental-strip-types --import ./scripts/test-register.mjs --test src/host/whisper.test.ts
 */
import { afterEach, describe, test } from 'node:test';
import assert from 'node:assert/strict';

import { resetPetLang, setPetLang } from '../shared/lang.ts';
import { banterInstruction, generateWhisper, sleepTalkInstruction } from './whisper.ts';

const PROVIDER = { provider: 'current', model: 'main-model' };

/** 造一个假 ctx，把每次 stream 的完整参数记进 options。 */
function fakeCtx() {
  const options: Record<string, unknown>[] = [];
  const ctx = {
    agentDefaultModel: { currentSelection: () => PROVIDER },
    llm: {
      resolveModelInfo: async () => ({}),
      stream: (o: unknown) => {
        options.push(o as Record<string, unknown>);
        return (async function* () {
          yield { type: 'text-delta', index: 0, text: 'Hello~' };
        })();
      },
    },
  };
  return { ctx, options };
}

/** 取发给模型的那条 user 指令。 */
function instructionOf(sent: Record<string, unknown> | undefined): string {
  const messages = sent?.messages as { content: { text?: string }[] }[] | undefined;
  return messages?.[0]?.content[0]?.text ?? '';
}

describe('generateWhisper —— 指令随语言', () => {
  afterEach(() => resetPetLang());

  test('中文：纯文本碎碎念指令保持原文', async () => {
    const { ctx, options } = fakeCtx();
    const result = await generateWhisper(ctx, { system: '人设' });
    assert.equal(result.ok, true);
    assert.equal(instructionOf(options[0]), '随便说一句日常碎碎念，一句就好，20 字以内。');
  });

  test('英文：要求一句英文短句（12 个词以内）', async () => {
    setPetLang('en');
    const { ctx, options } = fakeCtx();
    await generateWhisper(ctx, { system: 'persona' });
    assert.equal(
      instructionOf(options[0]),
      'Murmur one casual, everyday little line to yourself — just one, in English, under 12 words.',
    );
  });

  test('英文配图：带上图片 ID 与英文描述，要求配合画面而不是描述画面', async () => {
    setPetLang('en');
    const { ctx, options } = fakeCtx();
    const result = await generateWhisper(ctx, {
      system: 'persona',
      meme: { name: '可爱', desc: 'Standard cute pose' },
    });
    const text = instructionOf(options[0]);
    assert.ok(text.includes('the image (ID "可爱") shows: Standard cute pose.'), text);
    assert.ok(text.includes("don't describe the picture itself"), text);
    assert.deepEqual(result, { ok: true, text: 'Hello~', image: '可爱' });
  });

  test('梦话指令按调用时的语言取', () => {
    assert.ok(sleepTalkInstruction().startsWith('你正在睡觉'));
    setPetLang('en');
    assert.ok(sleepTalkInstruction().startsWith("You're asleep."));
    assert.ok(sleepTalkInstruction().includes('in English'));
  });

  test('英文失败说明：没有模型 / LLM 服务缺失', async () => {
    setPetLang('en');
    const noModel = await generateWhisper(
      { agentDefaultModel: { currentSelection: () => ({ provider: '', model: '' }) } },
      { system: 'persona' },
    );
    assert.deepEqual(noModel, {
      ok: false,
      reason: 'provider-missing',
      message: 'No model is configured for the current chat',
    });
    const noLlm = await generateWhisper({ agentDefaultModel: { currentSelection: () => PROVIDER } }, { system: 'p' });
    assert.deepEqual(noLlm, { ok: false, reason: 'generate-error', message: 'The LLM service is unavailable' });
  });
});

describe('banterInstruction —— 闲聊指令', () => {
  afterEach(() => resetPetLang());

  test('没有可引用的话：只有闲聊本体，不带引用段', () => {
    const text = banterInstruction([]);
    assert.ok(text.startsWith('这次不配表情包'), text);
    assert.ok(!text.includes('主人说过'), text);
  });

  test('有可引用的话：一条一行附在后面', () => {
    const text = banterInstruction(['[12月9日 23:10] 在修点击穿透', '[12月10日 01:02] 睡不着']);
    assert.ok(text.endsWith('主人说过：\n- [12月9日 23:10] 在修点击穿透\n- [12月10日 01:02] 睡不着'), text);
  });

  test('英文：要求英文短句，引用段也是英文', () => {
    setPetLang('en');
    const text = banterInstruction(["[Dec 10 01:02] can't sleep"]);
    assert.ok(text.startsWith('No meme this time.'), text);
    assert.ok(text.includes('in English, under 12 words'), text);
    assert.ok(text.endsWith("Master said:\n- [Dec 10 01:02] can't sleep"), text);
  });
});
