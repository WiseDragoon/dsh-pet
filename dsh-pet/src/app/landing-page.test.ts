/**
 * 独立应用落地页：缺省中文与 zh-CN、切 en 后英文与 en-US、外部值转义、没有宠物时的提示行。
 */
import { afterEach, describe, test } from 'node:test';
import assert from 'node:assert/strict';

import { resetPetLang, setPetLang } from '../shared/lang.ts';
import { renderLandingPage } from './landing-page.ts';

/** 一份典型状态：一只宠物、一个配置文件。 */
const INFO = {
  version: '1.2.3',
  configFile: '/home/u/.dsh/dsh-pet/main-config.jsonc',
  pets: [{ id: 'main', name: 'Blue', display: 'desktop' }],
};

describe('独立应用落地页', () => {
  afterEach(() => resetPetLang());

  test('没设过语言 → zh-CN 与中文原文', () => {
    const page = renderLandingPage(INFO, 7340);
    assert.match(page, /<html lang="zh-CN">/);
    assert.match(page, /版本 1\.2\.3 · 端口 7340/);
    assert.match(page, /<li>Blue（desktop）<\/li>/);
    assert.match(page, /请<strong>右键桌宠 →「打开 AI 设置」<\/strong>，会直接打开已授权的页面。/);
  });

  test('切到 en → en-US 与英文，整页不残留中文', () => {
    setPetLang('en');
    const page = renderLandingPage(INFO, 7340);
    assert.match(page, /<html lang="en-US">/);
    assert.match(page, /Version 1\.2\.3 · port 7340/);
    assert.match(page, /<li>Blue \(desktop\)<\/li>/);
    assert.match(page, /<strong>right-click the desktop pet → &quot;Open AI settings&quot;<\/strong>/);
    assert.doesNotMatch(page, /[\u3400-\u9fff]/, '英文页面不该残留中文');
  });

  test('外部值一律转义；读不到宠物时给提示行', () => {
    const page = renderLandingPage({ version: '<b>', configFile: 'a&b', pets: [] }, 1);
    assert.match(page, /版本 &lt;b&gt;/);
    assert.match(page, /<code>a&amp;b<\/code>/);
    assert.match(page, /<li>（未读到宠物，检查配置文件）<\/li>/);
    const named = renderLandingPage({ ...INFO, pets: [{ id: 'x', name: '<script>', display: 'web' }] }, 1);
    assert.doesNotMatch(named, /<script>/, '宠物名不得被当成标记');
  });
});
