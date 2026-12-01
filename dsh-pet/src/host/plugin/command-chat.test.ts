/**
 * /chat 命令的契约测试：回执文案（中文逐字不变、英文按当前语言）、分支与后台调用。
 */
import assert from 'node:assert/strict';
import { afterEach, describe, test } from 'node:test';
import { CHAT_MESSAGE_LIMIT } from '../../shared/chat/length.ts';
import { resetPetLang, setPetLang } from '../../shared/lang.ts';
import { chatCommandHandler } from './command-chat.ts';

/** 造一套依赖；记录碎碎念与对话调用。 */
function setup(opts: { petId?: string; sleeping?: boolean } = {}) {
  const calls: string[] = [];
  const handler = chatCommandHandler({
    chatWithPet: async (petId: string, text: string) => {
      calls.push(`chat:${petId}:${text}`);
      return { ok: true as const, text: 'hi' };
    },
    log: { info: () => {}, warn: () => {}, error: () => {}, debug: () => {} },
    publishWhisper: async (petId: string) => {
      calls.push(`whisper:${petId}`);
      return { ok: true as const, text: 'hi' };
    },
    resolveActivePetId: () => opts.petId ?? 'main',
    sleep: { sleeping: () => opts.sleeping === true },
    sleepRefusalText: () => 'zzz',
  } as unknown as Parameters<typeof chatCommandHandler>[0]);
  return { run: (rawInput: string) => handler({ rawInput }), calls };
}

afterEach(() => {
  resetPetLang();
});

describe('chatCommandHandler —— 中文回执逐字不变', () => {
  test('空参数碎碎念、有参数对话、超长与无宠物各有说明', () => {
    const { run, calls } = setup();
    assert.deepEqual(run('  '), { kind: 'success', text: '已让桌宠碎碎念一句' });
    assert.deepEqual(run('你好'), { kind: 'success', text: '已发送，桌宠马上回应' });
    assert.deepEqual(calls, ['whisper:main', 'chat:main:你好']);
    assert.deepEqual(run('x'.repeat(CHAT_MESSAGE_LIMIT + 1)), {
      kind: 'error',
      text: `消息过长（限 ${CHAT_MESSAGE_LIMIT} 字）`,
    });
    assert.deepEqual(setup({ petId: '' }).run('你好'), { kind: 'error', text: '没有可交互的桌宠' });
  });

  test('睡着：回配置里的拒绝台词，不叫模型', () => {
    const { run, calls } = setup({ sleeping: true });
    assert.deepEqual(run('你好'), { kind: 'error', text: 'zzz' });
    assert.deepEqual(calls, []);
  });
});

describe('chatCommandHandler —— 英文', () => {
  test('同一套分支按英文回执', () => {
    setPetLang('en');
    const { run } = setup();
    assert.deepEqual(run(''), { kind: 'success', text: 'The pet is whispering a line' });
    assert.deepEqual(run('hello'), { kind: 'success', text: 'Sent — the pet will reply shortly' });
    assert.deepEqual(run('x'.repeat(CHAT_MESSAGE_LIMIT + 1)), {
      kind: 'error',
      text: `The message is too long (limit ${CHAT_MESSAGE_LIMIT} characters)`,
    });
    assert.deepEqual(setup({ petId: '' }).run('hello'), { kind: 'error', text: 'No pet to interact with' });
  });
});
