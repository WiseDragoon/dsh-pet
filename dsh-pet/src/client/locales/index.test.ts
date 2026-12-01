/**
 * 宠物自有网页界面字典（src/client/locales/）的契约测试。
 *
 * 结构契约：en 的键集、占位符与 zh 一一对应，英文里没有漏翻的汉字，台词池每组都有台词；
 * 行为契约：取文案与台词都跟着当前宠物语言走，切换语言后下一次取就是新语言。
 * 跑法：node --experimental-strip-types --test src/client/locales/index.test.ts
 */
import { afterEach, describe, test } from 'node:test';
import assert from 'node:assert/strict';

import { resetPetLang, setPetLang } from '../../shared/lang.ts';
import { enLines } from './en.ts';
import { dicts, petLines, petText } from './index.ts';
import { zhLines } from './zh.ts';

const placeholders = (text: string): string[] => [...text.matchAll(/\{(\w+)\}/g)].map((m) => m[1]).sort();

/** 只查汉字本身：英文里出现汉字就是漏翻。 */
const cjk = /[\u4e00-\u9fff]/;

afterEach(() => {
  resetPetLang();
});

describe('宠物界面字典 —— 结构', () => {
  test('en 的键集与 zh 一致', () => {
    assert.deepEqual(Object.keys(dicts.en).sort(), Object.keys(dicts.zh).sort());
  });

  test('占位符一致：每个键的占位符集合与中文相同', () => {
    for (const key of Object.keys(dicts.zh) as Array<keyof typeof dicts.zh>) {
      assert.deepEqual(placeholders(dicts.en[key]), placeholders(dicts.zh[key]), `en.${key} 的占位符与中文不一致`);
    }
  });

  test('英文文案都不是空白，也没有汉字', () => {
    for (const [key, value] of Object.entries(dicts.en)) {
      assert.ok(value.trim().length > 0, `en.${key} 是空白`);
      assert.ok(!cjk.test(value), `en.${key} 里还有中文没翻：${value}`);
    }
  });

  test('台词池：两种语言同键，每组都有台词，英文台词没有汉字', () => {
    assert.deepEqual(Object.keys(enLines).sort(), Object.keys(zhLines).sort());
    for (const [key, pool] of Object.entries(enLines)) {
      assert.ok(pool.length > 0, `en 台词池 ${key} 是空的`);
      for (const line of pool)
        assert.ok(line.trim().length > 0 && !cjk.test(line), `en 台词池 ${key} 有坏台词：${line}`);
    }
  });
});

describe('宠物界面字典 —— 按语言取文案', () => {
  test('默认中文：取到原有中文文案', () => {
    assert.equal(petText('baifan.menu'), '吃白饭');
    assert.equal(petText('baifan.error.lockFailed', { reason: 'locked' }), '取锁失败：locked');
    assert.deepEqual(petLines('baifan.start'), ['开饭了——', '白饭时间到！', '饿了饿了饿了']);
  });

  test('切到英文：同一个键取到英文，占位符照样替换', () => {
    setPetLang('en');
    assert.equal(petText('baifan.menu'), 'Free rice');
    assert.equal(petText('notify.permissionNotGranted', { state: 'default' }), 'Permission not granted (default)');
    assert.deepEqual(petLines('baifan.full'), enLines['baifan.full']);
  });

  test('语言切回中文：下一次取文案立刻回到中文', () => {
    setPetLang('en');
    setPetLang('zh');
    assert.equal(petText('chat.captureFailed', { reason: 'x' }), '截屏失败：x');
  });
});
