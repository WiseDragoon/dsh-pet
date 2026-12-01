/**
 * 浏览器半侧语言同步（src/client/lang-sync.ts）的单元测试。
 */
import { afterEach, describe, test } from 'node:test';
import assert from 'node:assert/strict';

import { getPetLang, resetPetLang } from '../shared/lang.ts';
import {
  applyLocaleLeaf,
  isPetLangForced,
  onPetTextChange,
  resetLangSync,
  startLocaleReport,
  withPetText,
  type LocaleFace,
} from './lang-sync.ts';

const realFetch = globalThis.fetch;

afterEach(() => {
  resetLangSync();
  resetPetLang();
  globalThis.fetch = realFetch;
});

/** 记录上报请求体的 fetch 替身。 */
function stubFetch(): string[] {
  const bodies: string[] = [];
  globalThis.fetch = (async (_url: unknown, init?: { body?: unknown }) => {
    bodies.push(String(init?.body));
    return new Response('{}');
  }) as typeof fetch;
  return bodies;
}

/** 可手动切语言的 DSH locale 替身。 */
function fakeLocale(active: string): LocaleFace & { switchTo(next: string): void } {
  let current = active;
  const listeners = new Set<() => void>();
  return {
    getSnapshot: () => ({ active: current }),
    subscribe: (listener) => {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    switchTo(next) {
      current = next;
      for (const listener of listeners) listener();
    },
  };
}

describe('applyLocaleLeaf', () => {
  test('写入宿主解析的语言，source = config 时视为强制', () => {
    applyLocaleLeaf({ lang: 'en', source: 'config' });
    assert.equal(getPetLang(), 'en');
    assert.equal(isPetLangForced(), true);
    applyLocaleLeaf({ lang: 'en', source: 'dsh' });
    assert.equal(isPetLangForced(), false);
  });

  test('形状不对的叶子什么都不改', () => {
    applyLocaleLeaf({ lang: 'fr', source: 'config' });
    applyLocaleLeaf(null);
    assert.equal(getPetLang(), 'zh');
    assert.equal(isPetLangForced(), false);
  });

  test('语言不变、只是强制与否变了，也通知重绘', () => {
    let ticks = 0;
    onPetTextChange(() => {
      ticks += 1;
    });
    applyLocaleLeaf({ lang: 'zh', source: 'dsh' });
    assert.equal(ticks, 0, '语言与强制状态都没变');
    applyLocaleLeaf({ lang: 'zh', source: 'config' });
    assert.equal(ticks, 1);
    applyLocaleLeaf({ lang: 'en', source: 'config' });
    assert.equal(ticks, 2, '语言变了');
  });
});

describe('withPetText', () => {
  const dicts = { zh: { hi: '你好，{name}' }, en: { hi: 'Hello, {name}' } };
  const dshT = (key: string): string => 'dsh:' + key;

  test('没强制时交给 DSH；强制后取宠物字典并替换占位符', () => {
    const t = withPetText(dicts, dshT);
    assert.equal(t('hi', { name: 'x' }), 'dsh:hi');
    applyLocaleLeaf({ lang: 'en', source: 'config' });
    assert.equal(t('hi', { name: 'Master' }), 'Hello, Master');
  });

  test('强制时宠物字典缺这个键 → 仍交给 DSH', () => {
    applyLocaleLeaf({ lang: 'zh', source: 'config' });
    assert.equal(withPetText(dicts, dshT)('missing'), 'dsh:missing');
  });
});

describe('startLocaleReport', () => {
  test('立即上报一次；DSH 切语言再报；同一语言不重复报；停止后不再报', () => {
    const bodies = stubFetch();
    const locale = fakeLocale('zh');
    const stop = startLocaleReport(locale);
    locale.switchTo('zh');
    locale.switchTo('en');
    stop();
    locale.switchTo('ja');
    assert.deepEqual(
      bodies.map((body) => JSON.parse(body) as unknown),
      [{ locale: 'zh' }, { locale: 'en' }],
    );
  });

  test('宿主叶子到达之前按页面语言预设；之后以宿主为准', () => {
    stubFetch();
    const locale = fakeLocale('en');
    startLocaleReport(locale);
    assert.equal(getPetLang(), 'en', '叶子未到：按页面预设');
    applyLocaleLeaf({ lang: 'zh', source: 'config' });
    locale.switchTo('fr');
    assert.equal(getPetLang(), 'zh', '叶子已到：页面切语言不再改本页语言');
  });
});
