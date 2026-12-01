/**
 * 内置音色清单的行为测试（src/host/voice/voices.ts）。
 * 钉住「默认音色必须真的在清单里且唯一标记」这条契约，以及默认音色与展示文案跟随宠物语言。
 */
import assert from 'node:assert/strict';
import { afterEach, test } from 'node:test';
import { resetPetLang, setPetLang } from '../../shared/lang.ts';
import { en, zh } from './locales/index.ts';
import { DEFAULT_VOICE, DEFAULT_VOICES, VOICES, defaultVoice } from './voices.ts';

afterEach(() => resetPetLang());

test('DEFAULT_VOICE：必须在清单里，且恰好一个 default', () => {
  assert.equal(
    VOICES.some((voice) => voice.id === DEFAULT_VOICE),
    true,
    '默认音色不能落在清单外',
  );
  const defaults = VOICES.filter((voice) => voice.default);
  assert.equal(defaults.length, 1, 'default 标记必须唯一');
  assert.equal(defaults[0]?.id, DEFAULT_VOICE);
});

test('清单里的音色 id 不含 provider 前缀：前缀由注册表统一加', () => {
  for (const voice of VOICES) {
    assert.equal(voice.id.includes('/'), false, `音色 id 不能自带前缀: ${voice.id}`);
  }
});

test('默认音色跟随语言：中文晓伊、英文 Ana，各自都在清单里且唯一标记 default', () => {
  assert.equal(defaultVoice('zh'), 'zh-CN-XiaoyiNeural');
  assert.equal(defaultVoice('en'), 'en-US-AnaNeural');
  assert.equal(defaultVoice(), DEFAULT_VOICES.zh, '未设语言时按中文');
  setPetLang('en');
  assert.equal(defaultVoice(), 'en-US-AnaNeural');
  const defaults = VOICES.filter((voice) => voice.default).map((voice) => voice.id);
  assert.deepEqual(defaults, ['en-US-AnaNeural']);
});

test('展示名与标签在读取时按语言取：同一个对象，切到英文后读到英文', () => {
  const xiaoyi = VOICES.find((voice) => voice.id === 'zh-CN-XiaoyiNeural');
  assert.ok(xiaoyi);
  assert.deepEqual([xiaoyi.name, xiaoyi.tag], ['晓伊', '女 · 活泼']);
  setPetLang('en');
  assert.deepEqual([xiaoyi.name, xiaoyi.tag], ['Xiaoyi', 'Female · Chinese · Lively']);
});

test('清单收录英文音色，且每个音色在两种语言下都有非空的名字与标签', () => {
  assert.ok(
    VOICES.some((voice) => voice.id.startsWith('en-')),
    '应有英文音色',
  );
  assert.deepEqual(Object.keys(en).sort(), Object.keys(zh).sort());
  for (const lang of ['zh', 'en'] as const) {
    setPetLang(lang);
    for (const voice of VOICES) {
      assert.ok(voice.name.trim() !== '' && voice.tag.trim() !== '', `${lang} ${voice.id} 缺展示文案`);
    }
  }
});
