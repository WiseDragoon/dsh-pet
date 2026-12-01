/**
 * 第三方右键菜单注册表的契约测试：注册校验的失败原因与说明（中文逐字、英文按当前语言）、整体覆盖与清除。
 */
import assert from 'node:assert/strict';
import { afterEach, describe, test } from 'node:test';
import { resetPetLang, setPetLang } from '../shared/lang.ts';
import { MenuRegistry } from './menu.ts';

afterEach(() => {
  resetPetLang();
});

describe('MenuRegistry.register —— 校验与覆盖', () => {
  test('合法注册进快照；同一 owner 再注册是整体覆盖', () => {
    const menu = new MenuRegistry();
    assert.deepEqual(menu.register({ owner: 'demo', labels: ['A', 'B'] }), { ok: true });
    assert.deepEqual(menu.register({ owner: 'demo', labels: ['C'], target: 'web' }), { ok: true });
    assert.deepEqual(menu.snapshot(), [{ owner: 'demo', label: 'C', target: 'web' }]);
  });

  test('中文：失败原因与说明逐字不变', () => {
    const menu = new MenuRegistry();
    assert.deepEqual(menu.register(null), {
      ok: false,
      reason: 'bad-request',
      message: 'body 必须是 { owner, labels, target? }',
    });
    assert.deepEqual(menu.register({ owner: '', labels: ['A'] }), {
      ok: false,
      reason: 'invalid-owner',
      message: 'owner 必须是 1–64 字符的字符串（禁控制字符）',
    });
    assert.deepEqual(menu.register({ owner: 'demo', labels: ['A'], target: 'tv' }), {
      ok: false,
      reason: 'invalid-target',
      message: 'target 只能是 web / desktop / both（不写 = both）',
    });
  });

  test('英文：同一批失败按英文说明，上限照常代入', () => {
    setPetLang('en');
    const menu = new MenuRegistry();
    const tooMany = menu.register({ owner: 'demo', labels: Array.from({ length: 21 }, (_, i) => 'L' + i) });
    assert.deepEqual(tooMany, { ok: false, reason: 'too-many-items', message: 'At most 20 items per owner' });
    const label = menu.register({ owner: 'demo', labels: ['x'.repeat(33)] });
    assert.deepEqual(label, {
      ok: false,
      reason: 'invalid-label',
      message: 'Each label must be a string of 1–32 characters (no control characters)',
    });
    assert.deepEqual(menu.clear('\n'), {
      ok: false,
      reason: 'invalid-owner',
      message: 'owner must be a string of 1–64 characters (no control characters)',
    });
  });
});
