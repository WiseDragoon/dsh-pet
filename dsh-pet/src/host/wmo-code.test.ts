/** WMO 码表的契约测试：常用码有中英文说法，未收录的码不猜；两种语言收录的码完全相同。 */
import assert from 'node:assert/strict';
import { afterEach, describe, test } from 'node:test';
import { resetPetLang, setPetLang } from '../shared/lang.ts';
import { wmoText } from './wmo-code.ts';
import { en, zh } from './wmo-code/locales/index.ts';

describe('wmoText', () => {
  afterEach(() => resetPetLang());

  test('常用码映射成中文：晴 / 阴 / 小雨 / 雷阵雨', () => {
    assert.equal(wmoText(0), '晴');
    assert.equal(wmoText(3), '阴');
    assert.equal(wmoText(61), '小雨');
    assert.equal(wmoText(95), '雷阵雨');
  });

  test('未收录的码返回“未知天气”，不臆造说法', () => {
    assert.equal(wmoText(1234), '未知天气');
    assert.equal(wmoText(-1), '未知天气');
  });

  test('英文：常用码与未收录的码都换成英文说法', () => {
    setPetLang('en');
    assert.equal(wmoText(0), 'Clear');
    assert.equal(wmoText(3), 'Overcast');
    assert.equal(wmoText(61), 'Light rain');
    assert.equal(wmoText(95), 'Thunderstorm');
    assert.equal(wmoText(1234), 'Unknown weather');
  });

  test('中英两份码表收录的码完全相同', () => {
    assert.deepEqual(Object.keys(en.codes), Object.keys(zh.codes));
  });
});
