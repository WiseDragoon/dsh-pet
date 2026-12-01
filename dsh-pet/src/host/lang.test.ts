/**
 * 宿主语言解析器（src/host/lang.ts）的单元测试。
 */
import { afterEach, describe, test } from 'node:test';
import assert from 'node:assert/strict';

import { getPetLang, resetPetLang, type ResolvedLang } from '../shared/lang.ts';
import { createHostLang, dshLocalePreference, systemLocale, type HostLangSources } from './lang.ts';

afterEach(() => resetPetLang());

/** 可变来源 + 记录每次广播。 */
function fixture(initial: { setting?: unknown; dsh?: unknown; system?: unknown } = {}) {
  const sources = { setting: initial.setting, dsh: initial.dsh, system: initial.system };
  const published: ResolvedLang[] = [];
  const input: HostLangSources = {
    setting: () => sources.setting,
    dshPreference: () => sources.dsh,
    systemLocale: () => sources.system,
    publish: (resolved) => published.push(resolved),
  };
  return { sources, published, lang: createHostLang(input) };
}

describe('createHostLang', () => {
  test('current() 首次调用才解析，结果写进进程内语言并广播一次', () => {
    const { lang, published } = fixture({ setting: 'auto', system: 'en-GB' });
    assert.equal(published.length, 0, '创建时不解析');
    assert.deepEqual(lang.current(), { lang: 'en', source: 'system' });
    assert.equal(getPetLang(), 'en');
    assert.deepEqual(published, [{ lang: 'en', source: 'system' }]);
  });

  test('结果没变时 refresh 不再广播；语言或来源变了才广播', () => {
    const { lang, published, sources } = fixture({ setting: 'auto', dsh: 'zh' });
    lang.refresh();
    lang.refresh();
    assert.equal(published.length, 1);
    sources.setting = 'zh';
    assert.deepEqual(lang.refresh(), { lang: 'zh', source: 'config' }, '语言没变、来源变了也要广播');
    assert.equal(published.length, 2);
    sources.setting = 'en';
    lang.refresh();
    assert.equal(published.length, 3);
    assert.equal(getPetLang(), 'en');
  });

  test('页面上报排在 DSH 设置之后、系统语言之前', () => {
    const { lang } = fixture({ setting: 'auto', dsh: undefined, system: 'zh-CN' });
    assert.deepEqual(lang.report('en-US'), { lang: 'en', source: 'page' });
    const withDsh = fixture({ setting: 'auto', dsh: 'zh', system: 'en' });
    assert.deepEqual(withDsh.lang.report('en-US'), { lang: 'zh', source: 'dsh' });
  });

  test('来源抛错按拿不到处理，解析照常完成', () => {
    const published: ResolvedLang[] = [];
    const lang = createHostLang({
      setting: () => {
        throw new Error('config unreadable');
      },
      dshPreference: () => {
        throw new Error('settings broken');
      },
      systemLocale: () => 'zh-CN',
      publish: (resolved) => published.push(resolved),
    });
    assert.deepEqual(lang.refresh(), { lang: 'zh', source: 'system' });
    assert.equal(published.length, 1);
  });
});

describe('dshLocalePreference', () => {
  test('从 settings.describe() 的 locale 行取 preference', () => {
    let options: unknown;
    const settings = {
      describe(opts: unknown) {
        options = opts;
        return [
          { ns: 'theme', value: {} },
          { ns: 'locale', value: { preference: 'en' } },
        ];
      },
    };
    assert.equal(dshLocalePreference(settings), 'en');
    assert.deepEqual(options, { redactSecrets: true }, '只读脱敏视图');
  });

  test('没有设置服务、没有 locale 行或值形状不对 → undefined；自动选择时原样带出 null', () => {
    assert.equal(dshLocalePreference(undefined), undefined);
    assert.equal(dshLocalePreference({}), undefined);
    assert.equal(dshLocalePreference({ describe: () => 'nope' }), undefined);
    assert.equal(dshLocalePreference({ describe: () => [{ ns: 'locale', value: 'en' }] }), undefined);
    assert.equal(dshLocalePreference({ describe: () => [{ ns: 'locale', value: { preference: null } }] }), null);
  });

  test('systemLocale：按 LANGUAGE → LC_ALL → LC_MESSAGES → LANG 取，去掉编码与修饰符', () => {
    assert.equal(systemLocale({ LANGUAGE: 'zh_CN:en_US', LANG: 'en_US.UTF-8' }), 'zh_CN');
    assert.equal(systemLocale({ LC_ALL: 'de_DE@euro', LANG: 'zh_CN.UTF-8' }), 'de_DE');
    assert.equal(systemLocale({ LANG: 'zh_TW.UTF-8' }), 'zh_TW');
  });

  test('systemLocale：C / POSIX / 空值跳过，全都没有时取 Intl 默认语言', () => {
    assert.equal(
      systemLocale({ LC_ALL: 'C', LANG: 'POSIX', LANGUAGE: '' }),
      Intl.DateTimeFormat().resolvedOptions().locale,
    );
    assert.equal(systemLocale({ LC_ALL: 'C.UTF-8', LANG: 'en_GB.UTF-8' }), 'en_GB');
  });
});
