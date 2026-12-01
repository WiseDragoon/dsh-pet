/**
 * 独立模式设置页文案：缺省中文、切 en 后同键换英文、复用设置页字典的键、本页键不遮设置页键、脚本字面量转义。
 *
 * 跑法：node --experimental-strip-types --import ./scripts/test-register.mjs --test src/standalone/settings-page/translate.test.ts
 */
import { afterEach, describe, test } from 'node:test';
import assert from 'node:assert/strict';

import { zh as settingsZh } from '../../client/settings/locales/zh.ts';
import { resetPetLang, setPetLang } from '../../shared/lang.ts';
import { en } from './locales/en.ts';
import { zh } from './locales/zh.ts';
import { jsText, t } from './translate.ts';

describe('独立页文案 t / jsText', () => {
  afterEach(() => resetPetLang());

  test('没设过语言 → 中文原文', () => {
    assert.equal(t('shell.title'), '桌宠设置');
  });

  test('切到 en → 同一个键给英文', () => {
    setPetLang('en');
    assert.equal(t('shell.title'), 'Desktop pet settings');
  });

  test('与 DSH 设置页同义同字的文案走设置页字典的键 → 两种语言都取得到', () => {
    assert.equal(t('corner.top-left'), '左上角');
    setPetLang('en');
    assert.equal(t('corner.top-left'), 'Top-left');
  });

  test('带参数 → 按当前语言替换占位符', () => {
    assert.equal(t('model.fetched', { n: 3 }), '已拉取 3 个模型，选中即可填入。');
    setPetLang('en');
    assert.equal(t('model.fetched', { n: 3 }), 'Fetched 3 models — pick one to fill it in.');
  });

  test('本页字典的键不与设置页字典重名 → 合并后不会遮住设置页的文案', () => {
    assert.deepEqual(
      Object.keys(zh).filter((key) => key in settingsZh),
      [],
    );
  });

  test('en 与 zh 的键集一致', () => {
    assert.deepEqual(Object.keys(en).sort(), Object.keys(zh).sort());
  });

  test('jsText → 合法的 JS 字符串字面量，引号与换行都已转义', () => {
    const literal = jsText('pets.unparsableText', { file: 'a"b' });
    assert.equal(JSON.parse(literal), 'a"b\n继续保存会按白名单重建这个文件，里面其它内容会丢失。');
    assert.equal(literal.includes('\n'), false, '字面量里不能有裸换行，否则脚本语法错误');
  });
});
