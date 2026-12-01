/**
 * 宠物语言口径（src/shared/lang.ts）的单元测试：标签归一、解析顺序、叶子解析、当前语言存储与取文案。
 */
import { afterEach, describe, test } from 'node:test';
import assert from 'node:assert/strict';

import {
  createTranslator,
  formatText,
  getPetLang,
  isLanguageSetting,
  isLocaleTag,
  localeTagOf,
  normalizeLang,
  onPetLangChange,
  pickLang,
  readLocale,
  resetPetLang,
  resolvePetLang,
  setPetLang,
} from './lang.ts';

afterEach(() => resetPetLang());

describe('normalizeLang', () => {
  test('zh 及其子标签归 zh：zh / zh-CN / zh_TW / ZH-Hant', () => {
    for (const tag of ['zh', 'zh-CN', 'zh_TW', 'ZH-Hant', ' zh-SG ']) assert.equal(normalizeLang(tag), 'zh', tag);
  });

  test('其余非空标签一律归 en：en-US / ja / fr / pt-BR', () => {
    for (const tag of ['en-US', 'ja', 'fr', 'pt-BR']) assert.equal(normalizeLang(tag), 'en', tag);
  });

  test('非字符串与空白 → undefined；zhuang 这类前缀相同的标签不算中文', () => {
    for (const value of [undefined, null, 42, '', '   ']) assert.equal(normalizeLang(value), undefined);
    assert.equal(normalizeLang('zhx'), 'en');
  });
});

describe('resolvePetLang —— 解析顺序', () => {
  test('配置强制最优先，来源为 config', () => {
    assert.deepEqual(resolvePetLang({ setting: 'en', dshPreference: 'zh', pageLocale: 'zh', systemLocale: 'zh' }), {
      lang: 'en',
      source: 'config',
    });
  });

  test('auto 时依次看 DSH 设置、页面上报、系统语言', () => {
    assert.deepEqual(resolvePetLang({ setting: 'auto', dshPreference: 'zh', pageLocale: 'en' }), {
      lang: 'zh',
      source: 'dsh',
    });
    assert.deepEqual(resolvePetLang({ setting: 'auto', dshPreference: null, pageLocale: 'ja' }), {
      lang: 'en',
      source: 'page',
    });
    assert.deepEqual(resolvePetLang({ setting: 'auto', systemLocale: 'zh-CN' }), { lang: 'zh', source: 'system' });
  });

  test('什么都拿不到 → 英文兜底；非法配置值按 auto 处理', () => {
    assert.deepEqual(resolvePetLang({}), { lang: 'en', source: 'default' });
    assert.deepEqual(resolvePetLang({ setting: 'fr', systemLocale: 'zh' }), { lang: 'zh', source: 'system' });
  });
});

describe('取值校验', () => {
  test('isLanguageSetting 只认 auto / zh / en', () => {
    assert.deepEqual(
      ['auto', 'zh', 'en', 'ja', '', undefined].map((value) => isLanguageSetting(value)),
      [true, true, true, false, false, false],
    );
  });

  test('isLocaleTag 收 BCP 47 风格标签，拒绝空串、空格、超长与注入字符', () => {
    for (const tag of ['en', 'zh-CN', 'pt_BR', 'zh-Hant-TW']) assert.equal(isLocaleTag(tag), true, tag);
    for (const tag of ['', 'e', 'zh CN', 'en;drop', 'a'.repeat(9), 'en-' + 'x'.repeat(40), 7]) {
      assert.equal(isLocaleTag(tag), false, String(tag));
    }
  });

  test('readLocale：形状对才收，来源未知按 default', () => {
    assert.deepEqual(readLocale({ lang: 'en', source: 'config' }), { lang: 'en', source: 'config' });
    assert.deepEqual(readLocale({ lang: 'zh', source: 'weird' }), { lang: 'zh', source: 'default' });
    for (const data of [null, 'en', { lang: 'fr', source: 'dsh' }, {}]) assert.equal(readLocale(data), null);
  });

  test('localeTagOf 给出完整标签', () => {
    assert.equal(localeTagOf('zh'), 'zh-CN');
    assert.equal(localeTagOf('en'), 'en-US');
  });
});

describe('进程内当前语言', () => {
  test('初始为 zh：未写入前与引入多语言之前的行为一致', () => {
    assert.equal(getPetLang(), 'zh');
  });

  test('写入新值通知订阅者；写入相同值不通知；取消订阅后不再收到', () => {
    const seen: string[] = [];
    const off = onPetLangChange((lang) => seen.push(lang));
    setPetLang('en');
    setPetLang('en');
    off();
    setPetLang('zh');
    assert.deepEqual(seen, ['en']);
    assert.equal(getPetLang(), 'zh');
  });

  test('某个订阅者抛错：其余订阅者照常收到，错误在全部通知完之后抛出', () => {
    const seen: string[] = [];
    onPetLangChange(() => {
      throw new Error('boom');
    });
    onPetLangChange((lang) => seen.push(lang));
    assert.throws(() => setPetLang('en'), /boom/);
    assert.deepEqual(seen, ['en']);
    assert.equal(getPetLang(), 'en', '语言已经写入');
  });

  test('同一个函数订阅两次是两个订阅者，各自取消互不影响', () => {
    let count = 0;
    const listener = (): void => {
      count += 1;
    };
    const offA = onPetLangChange(listener);
    onPetLangChange(listener);
    offA();
    setPetLang('en');
    assert.equal(count, 1);
  });
});

describe('取文案', () => {
  test('formatText 替换 {name}，缺的参数替换成空串，不传参数原样返回', () => {
    assert.equal(formatText('Hi {name}, {n} left', { name: 'Ann', n: 3 }), 'Hi Ann, 3 left');
    assert.equal(formatText('Hi {name}', {}), 'Hi ');
    assert.equal(formatText('Hi {name}'), 'Hi {name}');
  });

  test('createTranslator 每次调用时现读语言', () => {
    const t = createTranslator({ zh: { hi: '你好，{name}' }, en: { hi: 'Hello, {name}' } });
    assert.equal(t('hi', { name: '主人' }), '你好，主人');
    setPetLang('en');
    assert.equal(t('hi', { name: 'Master' }), 'Hello, Master');
  });

  test('createTranslator 可指定语言来源；pickLang 取当前语言那份', () => {
    const t = createTranslator({ zh: { k: '中' }, en: { k: 'E' } }, () => 'en');
    assert.equal(t('k'), 'E');
    assert.deepEqual(pickLang({ zh: ['甲'], en: ['A'] }), ['甲']);
    assert.deepEqual(pickLang({ zh: ['甲'], en: ['A'] }, 'en'), ['A']);
  });
});
