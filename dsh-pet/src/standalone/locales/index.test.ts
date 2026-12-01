/**
 * 独立模式本机服务文案：缺省中文、切 en 后同键换英文并照常替换占位符、两份字典键集一致。
 */
import { afterEach, describe, test } from 'node:test';
import assert from 'node:assert/strict';

import { resetPetLang, setPetLang } from '../../shared/lang.ts';
import { en } from './en.ts';
import { t } from './index.ts';
import { zh } from './zh.ts';

describe('独立模式服务端文案 t', () => {
  afterEach(() => resetPetLang());

  test('没设过语言 → 中文原文', () => {
    assert.equal(t('http.badUrl'), '请求地址无效');
  });

  test('切到 en → 英文，占位符照常替换', () => {
    setPetLang('en');
    assert.equal(t('http.noRoute', { routes: '/a' }), 'dsh-pet-standalone: no matching route (registered: /a)');
  });

  test('en 与 zh 的键集一致', () => {
    assert.deepEqual(Object.keys(en).sort(), Object.keys(zh).sort());
  });
});
