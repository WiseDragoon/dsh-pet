/**
 * 共享层字典的契约测试：每个领域的 zh / en 键集一致、文案非空、占位符两边对得上，
 * 翻译函数在调用时现读当前语言。键集一致在类型层已经钉住，这里再从运行期核一遍（桌面 Helper 是纯 JS，
 * 用错键只会拿到 undefined，没有类型检查兜底）。
 */
import { afterEach, describe, test } from 'node:test';
import assert from 'node:assert/strict';

import { resetPetLang, setPetLang } from '../lang.ts';
import { balanceEn } from './balance-en.ts';
import { balanceZh } from './balance-zh.ts';
import { bubbleEn } from './bubble-en.ts';
import { bubbleZh } from './bubble-zh.ts';
import { chatEn } from './chat-en.ts';
import { chatZh } from './chat-zh.ts';
import { desktopEn } from './desktop-en.ts';
import { desktopZh } from './desktop-zh.ts';
import { menuText, todoText } from './index.ts';
import { menuEn } from './menu-en.ts';
import { menuZh } from './menu-zh.ts';
import { notifyEn } from './notify-en.ts';
import { notifyZh } from './notify-zh.ts';
import { todoEn } from './todo-en.ts';
import { todoZh } from './todo-zh.ts';

/** 全部领域的字典对。 */
const DOMAINS: ReadonlyArray<readonly [string, Record<string, string>, Record<string, string>]> = [
  ['menu', menuZh, menuEn],
  ['todo', todoZh, todoEn],
  ['chat', chatZh, chatEn],
  ['notify', notifyZh, notifyEn],
  ['balance', balanceZh, balanceEn],
  ['bubble', bubbleZh, bubbleEn],
  ['desktop', desktopZh, desktopEn],
];

/** 英文日期模板允许用名字替换数字月份 / 写星期名的键（数字参数由格式化函数一并传入）。 */
const DATE_KEYS = new Set(['todo:due.dayAfter', 'todo:due.date', 'todo:calendar.title', 'todo:calendar.dayAria']);

/** 日期模板可用的全部参数。 */
const DATE_PARAMS = new Set(['clock', 'weekday', 'year', 'month', 'day', 'monthName', 'monthShort']);

/** 取出模板里的占位符名（去重、排序）。 */
function placeholders(template: string): string[] {
  return [...new Set([...template.matchAll(/\{(\w+)\}/g)].map((match) => match[1]))].sort();
}

afterEach(() => resetPetLang());

describe('字典 —— 键集与文案', () => {
  test('每个领域 zh 与 en 的键集完全一致', () => {
    for (const [name, zh, en] of DOMAINS) {
      assert.deepEqual(Object.keys(en).sort(), Object.keys(zh).sort(), `${name} 的 en 键集应与 zh 一致`);
    }
  });

  test('文案一律是非空字符串', () => {
    for (const [name, zh, en] of DOMAINS) {
      for (const [key, value] of [...Object.entries(zh), ...Object.entries(en)]) {
        assert.equal(typeof value, 'string', `${name}:${key} 应是字符串`);
        assert.ok(value.trim() !== '', `${name}:${key} 不应为空`);
      }
    }
  });

  test('英文文案里不残留中文（专有名词也已译出）', () => {
    for (const [name, , en] of DOMAINS) {
      for (const [key, value] of Object.entries(en)) {
        assert.ok(!/[\u3400-\u9fff]/u.test(value), `${name}:${key} 的英文里不该有中文：${value}`);
      }
    }
  });

  test('占位符两边一致；只有日期模板允许英文换用月份名与星期名', () => {
    for (const [name, zh, en] of DOMAINS) {
      for (const key of Object.keys(zh)) {
        const id = `${name}:${key}`;
        if (DATE_KEYS.has(id)) {
          for (const param of [...placeholders(zh[key]), ...placeholders(en[key])]) {
            assert.ok(DATE_PARAMS.has(param), `${id} 用了日期参数之外的占位符 {${param}}`);
          }
          continue;
        }
        assert.deepEqual(placeholders(en[key]), placeholders(zh[key]), `${id} 的占位符两边应一致`);
      }
    }
  });
});

describe('翻译函数 —— 调用时现读当前语言', () => {
  test('缺省是中文，切到英文后同一个键立刻换成英文，切回再换回来', () => {
    assert.equal(menuText('item.reload'), '重载配置');
    setPetLang('en');
    assert.equal(menuText('item.reload'), 'Reload config');
    setPetLang('zh');
    assert.equal(menuText('item.reload'), '重载配置');
  });

  test('占位符按参数替换', () => {
    assert.equal(todoText('panel.pending', { n: 3 }), '3 项未完成');
    setPetLang('en');
    assert.equal(todoText('panel.pending', { n: 3 }), '3 pending');
    assert.equal(menuText('hotkey.key', { key: 'L' }), 'L');
  });
});
