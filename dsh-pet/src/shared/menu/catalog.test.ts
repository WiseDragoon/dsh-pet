/**
 * 菜单项目录的契约测试：文案随当前语言现取，MENU_LABELS 是同一份文案的只读视图。
 */
import { afterEach, describe, test } from 'node:test';
import assert from 'node:assert/strict';

import { resetPetLang, setPetLang } from '../lang.ts';
import { MENU_LABELS, MENU_ORDER, menuLabel } from './catalog.ts';

afterEach(() => resetPetLang());

describe('menuLabel / MENU_LABELS —— 菜单项文案', () => {
  test('中文：目录里每一项都有文案', () => {
    for (const id of MENU_ORDER) assert.ok(menuLabel(id) !== '', `${id} 应有文案`);
    assert.equal(menuLabel('reload'), '重载配置');
    assert.equal(menuLabel('sleep'), '睡觉 / 起来');
  });

  test('英文：切换后立刻换成英文，术语与设置页一致', () => {
    setPetLang('en');
    assert.equal(menuLabel('open-site'), 'Open app / website');
    assert.equal(menuLabel('show-balance'), 'Check balance');
    assert.equal(menuLabel('show-environment'), 'Check weather');
    assert.equal(menuLabel('todo'), 'Todo list');
    assert.equal(menuLabel('meme'), 'Memes');
    assert.equal(menuLabel('display'), 'Display');
    assert.equal(menuLabel('home'), 'Back to start');
  });

  test('MENU_LABELS 每次读属性都按当前语言现取（不是模块加载时冻结的那份）', () => {
    assert.equal(MENU_LABELS.reload, '重载配置');
    setPetLang('en');
    assert.equal(MENU_LABELS.reload, 'Reload config');
    assert.equal(MENU_LABELS.more, 'More');
    setPetLang('zh');
    assert.equal(MENU_LABELS.more, '更多');
  });

  test('MENU_LABELS 键集就是目录，且只读', () => {
    assert.deepEqual(Object.keys(MENU_LABELS), [...MENU_ORDER]);
    assert.ok(Object.isFrozen(MENU_LABELS), '视图必须冻结，调用方改不了文案');
  });
});
