/**
 * 宿主文案字典的契约测试：zh / en 键集一致、无空值、占位符一一对应，翻译函数按调用时的语言取文案。
 */
import assert from 'node:assert/strict';
import { afterEach, describe, test } from 'node:test';
import { resetPetLang, setPetLang } from '../../shared/lang.ts';
import { HOST_DICTS, apiText, noticeText, promptText, providerText } from './index.ts';

/** 模板里的占位符名（与 formatText 同一条规则）；排序后便于比对。 */
function placeholdersOf(template: string): string[] {
  return [...template.matchAll(/\{(\w+)\}/g)].map((match) => match[1]).sort();
}

/** 允许出现中文的英文条目：固定的机器标记 `[动作:NAME]` 两种语言都照写。 */
const EN_CJK_ALLOWED = new Set(['prompt:action.outro']);

afterEach(() => {
  resetPetLang();
});

describe('HOST_DICTS —— 各领域 zh / en 同构', () => {
  for (const [domain, dicts] of Object.entries(HOST_DICTS)) {
    test(`${domain}：键集一致，值都非空`, () => {
      const zhKeys = Object.keys(dicts.zh).sort();
      assert.deepEqual(Object.keys(dicts.en).sort(), zhKeys, `${domain} 的 en 键集应与 zh 完全一致`);
      for (const [key, value] of Object.entries({ ...dicts.zh, ...dicts.en })) {
        assert.ok(typeof value === 'string' && value.trim() !== '', `${domain}.${key} 不应为空`);
      }
    });

    test(`${domain}：每个键的占位符 zh / en 一一对应`, () => {
      const zh = dicts.zh as Record<string, string>;
      const en = dicts.en as Record<string, string>;
      for (const key of Object.keys(zh)) {
        assert.deepEqual(placeholdersOf(en[key] ?? ''), placeholdersOf(zh[key] ?? ''), `${domain}.${key} 占位符不一致`);
      }
    });

    test(`${domain}：英文文案不夹带中文（机器标记除外）`, () => {
      for (const [key, value] of Object.entries(dicts.en as Record<string, string>)) {
        if (EN_CJK_ALLOWED.has(`${domain}:${key}`)) continue;
        assert.equal(
          /[\u3400-\u9fff\u3000-\u303f\uff00-\uffef]/.test(value),
          false,
          `${domain}.${key} 含中文：${value}`,
        );
      }
    });
  }
});

describe('翻译函数 —— 每次调用现读当前语言', () => {
  test('缺省（未设置语言）是中文，与引入多语言之前逐字一致', () => {
    assert.equal(apiText('pet.unknown', { petId: 'p1' }), '没有这只桌宠：p1');
    assert.equal(noticeText('chat.sent'), '已发送，桌宠马上回应');
    assert.equal(providerText('balance.credentialMissing', { ref: 'K' }), '缺少凭证 K');
    assert.equal(promptText('memory.topicSection'), '[主题记忆]');
  });

  test('切到英文后同一个函数立刻返回英文，切回再变回中文', () => {
    setPetLang('en');
    assert.equal(apiText('pet.unknown', { petId: 'p1' }), 'No such pet: p1');
    assert.equal(noticeText('chat.sent'), 'Sent — the pet will reply shortly');
    assert.equal(providerText('balance.credentialMissing', { ref: 'K' }), 'Missing credential K');
    assert.equal(promptText('memory.topicSection'), '[Topic memory]');
    setPetLang('zh');
    assert.equal(apiText('pet.unknown', { petId: 'p1' }), '没有这只桌宠：p1');
  });

  test('参数值原样代入，不再二次展开其中的花括号', () => {
    setPetLang('en');
    assert.equal(apiText('anim.unknown', { name: '{petId}' }), 'No such animation: {petId}');
  });
});
