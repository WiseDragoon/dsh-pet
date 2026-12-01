/**
 * 调用性质常量测试 —— 钉住「声明值必须能安全进请求头」这条约束：代理把 `purpose` 原样放进
 * `x-bili-plugin-purpose`，只收可打印 ASCII、长度 ≤64；而 `conversation` 是它的保留值，
 * 等值声明会被丢弃，分车道问题随即静默复发。
 * 另钉 noTextReason 的语言：中文原文不变，英文下换成英文，上游给的失败消息原样透传。
 *
 * 只 import 纯常量与文案模块，不拉起 dsh-llm 依赖链。
 *
 * 跑法：node --experimental-strip-types --test src/host/llm-call.test.ts
 */
import { afterEach, test, describe } from 'node:test';
import assert from 'node:assert/strict';

import { resetPetLang, setPetLang } from '../shared/lang.ts';
import { PET_CHAT_PURPOSE, PET_WHISPER_PURPOSE, noTextReason } from './llm-call.ts';

/** 代理侧请求头校验的等价规则：可打印 ASCII（无空格/控制符）、非空、长度 ≤64。 */
const HEADER_SAFE = /^[\x21-\x7e]{1,64}$/;

describe('调用性质 —— 代理请求头约束', () => {
  for (const [label, value] of [
    ['碎碎念', PET_WHISPER_PURPOSE],
    ['陪聊', PET_CHAT_PURPOSE],
  ] as const) {
    test(`${label}的声明值可直接进请求头`, () => {
      assert.match(value, HEADER_SAFE);
    });
  }

  test('两者互不相同 —— 否则代理的 lane 标签分不出两条调用路径', () => {
    assert.notEqual(PET_WHISPER_PURPOSE, PET_CHAT_PURPOSE);
  });

  test('都不落在代理保留值 conversation 上 —— 等值声明会被丢弃，问题静默复发', () => {
    assert.notEqual(PET_WHISPER_PURPOSE, 'conversation');
    assert.notEqual(PET_CHAT_PURPOSE, 'conversation');
  });
});

describe('noTextReason —— 语言', () => {
  afterEach(() => resetPetLang());

  test('中文：四种原因保持原文', () => {
    assert.equal(noTextReason(undefined), '模型未返回文本');
    assert.equal(noTextReason({ kind: 'aborted' }), '生成已取消');
    assert.equal(noTextReason({ kind: 'max-tokens' }), '输出达到上限，未产出正文');
    assert.equal(noTextReason({ kind: 'error' }), '未提供失败原因');
  });

  test('英文：自己的说法换成英文，上游失败消息与错误码原样透传', () => {
    setPetLang('en');
    assert.equal(noTextReason(undefined), 'The model returned no text');
    assert.equal(noTextReason({ kind: 'aborted' }), 'Generation was cancelled');
    assert.equal(noTextReason({ kind: 'max-tokens' }), 'The output hit the token limit before any text was produced');
    assert.equal(noTextReason({ kind: 'error' }), 'No failure reason was given');
    assert.equal(noTextReason({ kind: 'error', failure: { message: '上游原文' } }), '上游原文');
    assert.equal(noTextReason({ kind: 'error', failure: { code: 'RATE_LIMITED' } }), 'RATE_LIMITED');
  });
});
