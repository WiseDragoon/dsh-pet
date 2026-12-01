/**
 * 说话链路文案的契约测试：zh / en 键集与占位符一致，英文提示词要求英文回答且照写机器标记，
 * 记忆查询改写提示词按调用时的语言取。
 *
 * 跑法：node --experimental-strip-types --import ./scripts/test-register.mjs --test src/host/prompts/locales/index.test.ts
 */
import { afterEach, describe, test } from 'node:test';
import assert from 'node:assert/strict';

import { resetPetLang, setPetLang } from '../../../shared/lang.ts';
import { en, rewriteQuerySystem, speechText, zh, type SpeechKey } from './index.ts';

/** 模板里的占位符名（排序后比较）。 */
function placeholdersOf(template: string): string[] {
  return [...template.matchAll(/\{(\w+)\}/g)].map((match) => match[1] ?? '').sort();
}

describe('说话链路文案 —— zh / en 对齐', () => {
  afterEach(() => resetPetLang());

  test('键集相同，每个键的占位符相同', () => {
    assert.deepEqual(Object.keys(en), Object.keys(zh));
    for (const key of Object.keys(zh) as SpeechKey[]) {
      assert.deepEqual(placeholdersOf(en[key]), placeholdersOf(zh[key]), key);
    }
  });

  test('英文的碎碎念与梦话指令都明确要求英文短句', () => {
    for (const key of ['whisper.instruction', 'whisper.memeInstruction', 'whisper.sleepTalk'] as const) {
      assert.ok(en[key].includes('in English, under 12 words'), key);
    }
  });

  test('配图指令两种语言都照写 [图:…] 机器标记（解析侧只认它）', () => {
    assert.ok(zh['chat.memeInstruction'].includes('[图:名称]'));
    assert.ok(en['chat.memeInstruction'].includes('[图:ID]'));
  });

  test('speechText 与 rewriteQuerySystem 按调用时的语言取', () => {
    assert.equal(rewriteQuerySystem(), zh['memory.rewriteQuery']);
    assert.equal(speechText('error.timeout', { ms: 60000 }), '生成超时（60000ms）');
    setPetLang('en');
    assert.ok(rewriteQuerySystem().startsWith("Rewrite the user's message as one query"));
    assert.equal(speechText('error.timeout', { ms: 60000 }), 'Generation timed out (60000ms)');
    assert.equal(speechText('persona.name', { name: 'Maid' }), 'Your name is "Maid". Always reply in English.');
  });
});
