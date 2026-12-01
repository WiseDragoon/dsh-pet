/**
 * 内置默认配置的中英孪生测试：assets/config.jsonc 与 assets/config.en.jsonc 只允许在随语言变化的字段上不同。
 *
 * 钉住四件事：顶层与逐层键序一致、非文案字段逐值相同；文案字段（LOCALIZED_TEXT_KEYS 与 pets[].name）形状一致；
 * 默认音色与 voices.ts 的分语言默认值对得上；英文文件的注释里没有中文（字符串字面量先整体跳过——
 * 动画名、表情包名这些中文键允许出现在值里）。
 *
 * 跑法：node --experimental-strip-types --import ./scripts/test-register.mjs --test src/host/config/locale-twins.test.ts
 */
import { describe, test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

import { LOCALIZED_TEXT_KEYS } from './constants.ts';
import { readJsonc } from './jsonc.ts';
import { VOICE_ID_PATTERN } from '../voice/types.ts';
import { DEFAULT_VOICES } from '../voice/voices.ts';

const ZH_FILE = fileURLToPath(new URL('../../../assets/config.jsonc', import.meta.url));
const EN_FILE = fileURLToPath(new URL('../../../assets/config.en.jsonc', import.meta.url));

/** 汉字与中文标点（CJK 符号、全角形式）：英文注释里一个都不该有。 */
const CJK = /[\p{Script=Han}\u3000-\u303f\uff00-\uffef]/u;

/** 汉字：英文文案值里不该出现（表情包描述除外，它会引用图里的字）。 */
const HAN = /\p{Script=Han}/u;

/** 解析一份配置；解析失败直接让测试红。 */
function load(file: string): Record<string, unknown> {
  const parsed = readJsonc(file);
  assert.ok(parsed, `${file} 应能被 JSONC 读取器解析`);
  return parsed;
}

const zh = load(ZH_FILE);
const en = load(EN_FILE);

/** 取出 JSONC 源文本里的全部注释；字符串字面量整体跳过（引号内的 // 不算注释）。 */
function commentsOf(source: string): string[] {
  const out: string[] = [];
  let index = 0;
  while (index < source.length) {
    if (source[index] === '"') {
      index += 1;
      while (index < source.length && source[index] !== '"') index += source[index] === '\\' ? 2 : 1;
      index += 1;
    } else if (source.startsWith('//', index)) {
      const end = source.indexOf('\n', index);
      const stop = end === -1 ? source.length : end;
      out.push(source.slice(index, stop));
      index = stop;
    } else if (source.startsWith('/*', index)) {
      const end = source.indexOf('*/', index + 2);
      const stop = end === -1 ? source.length : end + 2;
      out.push(source.slice(index, stop));
      index = stop;
    } else {
      index += 1;
    }
  }
  return out;
}

/** 非空字符串数组。 */
function assertTextList(value: unknown, label: string): asserts value is string[] {
  assert.ok(Array.isArray(value) && value.length > 0, `${label} 应是非空数组`);
  for (const item of value)
    assert.ok(typeof item === 'string' && item.trim() !== '', `${label} 的每一项应是非空字符串`);
}

/** 对象（非数组、非 null）。 */
function asRecord(value: unknown, label: string): Record<string, unknown> {
  assert.ok(value !== null && typeof value === 'object' && !Array.isArray(value), `${label} 应是对象`);
  return value as Record<string, unknown>;
}

/** 键序 + 值都相同：JSON.stringify 保留插入顺序，一次比较同时钉住两者。 */
function assertSame(zhValue: unknown, enValue: unknown, label: string): void {
  assert.equal(JSON.stringify(enValue), JSON.stringify(zhValue), `${label} 在两份文件里应逐值、逐键序相同`);
}

const LOCALIZED: ReadonlySet<string> = new Set(LOCALIZED_TEXT_KEYS);

describe('配置孪生 —— 结构与非文案值', () => {
  test('顶层键与键序完全一致', () => {
    assert.deepEqual(Object.keys(en), Object.keys(zh));
  });

  test('文案字段之外的顶层字段逐值相同（含嵌套键序）', () => {
    for (const key of Object.keys(zh)) {
      if (LOCALIZED.has(key) || key === 'pets') continue;
      assertSame(zh[key], en[key], key);
    }
  });

  test('pets：条数、键序一致，除 name 外逐值相同', () => {
    const zhPets = zh.pets as unknown[];
    const enPets = en.pets as unknown[];
    assert.ok(Array.isArray(zhPets) && Array.isArray(enPets), 'pets 应是数组');
    assert.equal(enPets.length, zhPets.length);
    zhPets.forEach((raw, index) => {
      const zhPet = asRecord(raw, `zh pets[${index}]`);
      const enPet = asRecord(enPets[index], `en pets[${index}]`);
      assert.deepEqual(Object.keys(enPet), Object.keys(zhPet), `pets[${index}] 键序`);
      for (const key of Object.keys(zhPet)) {
        if (key !== 'name') assertSame(zhPet[key], enPet[key], `pets[${index}].${key}`);
      }
      for (const pet of [zhPet, enPet]) {
        assert.ok(typeof pet.name === 'string' && pet.name.trim() !== '', `pets[${index}].name 应是非空字符串`);
      }
      assert.ok(!HAN.test(String(enPet.name)), `英文 pets[${index}].name 不该含汉字`);
    });
  });
});

describe('配置孪生 —— 文案字段形状', () => {
  test('LOCALIZED_TEXT_KEYS 两份文件都有', () => {
    for (const key of LOCALIZED_TEXT_KEYS) {
      assert.ok(key in zh && key in en, `${key} 两份文件都应写出`);
    }
  });

  test('whisperPrompt：非空字符串，英文版不含汉字', () => {
    for (const file of [zh, en]) {
      assert.ok(typeof file.whisperPrompt === 'string' && file.whisperPrompt.trim() !== '');
    }
    assert.ok(!HAN.test(String(en.whisperPrompt)));
  });

  test('睡觉三组台词：非空字符串数组，英文版不含汉字', () => {
    for (const key of ['sleepRefuseTexts', 'sleepStartTexts', 'sleepEndTexts'] as const) {
      assertTextList(zh[key], `zh ${key}`);
      assertTextList(en[key], `en ${key}`);
      for (const line of en[key]) assert.ok(!HAN.test(line), `英文 ${key} 不该含汉字：${line}`);
    }
  });

  test('workStatusTexts：档位数相同，每档都是非空字符串数组', () => {
    const zhStates = zh.workStatusTexts as unknown[];
    const enStates = en.workStatusTexts as unknown[];
    assert.ok(Array.isArray(zhStates) && Array.isArray(enStates));
    assert.equal(enStates.length, zhStates.length, '外层档位数必须相同（索引即档位）');
    zhStates.forEach((state, index) => assertTextList(state, `zh workStatusTexts[${index}]`));
    enStates.forEach((state, index) => {
      assertTextList(state, `en workStatusTexts[${index}]`);
      for (const line of state) assert.ok(!HAN.test(line), `英文 workStatusTexts[${index}] 不该含汉字：${line}`);
    });
  });

  test('memes：键（图片名）与顺序完全一致，描述都是非空字符串', () => {
    const zhMemes = asRecord(zh.memes, 'zh memes');
    const enMemes = asRecord(en.memes, 'en memes');
    assert.deepEqual(Object.keys(enMemes), Object.keys(zhMemes));
    for (const memes of [zhMemes, enMemes]) {
      for (const [name, desc] of Object.entries(memes)) {
        assert.ok(typeof desc === 'string' && desc.trim() !== '', `${name} 的描述应是非空字符串`);
      }
    }
  });

  test('voiceName：provider/voice 形态，且各是该语言的默认音色', () => {
    for (const file of [zh, en]) assert.match(String(file.voiceName), VOICE_ID_PATTERN);
    assert.equal(zh.voiceName, 'edge/' + DEFAULT_VOICES.zh);
    assert.equal(en.voiceName, 'edge/' + DEFAULT_VOICES.en);
  });
});

describe('配置孪生 —— 英文注释', () => {
  const enComments = commentsOf(readFileSync(EN_FILE, 'utf8'));

  test('注释提取器有效：中文文件里能找到中文注释', () => {
    assert.ok(commentsOf(readFileSync(ZH_FILE, 'utf8')).some((comment) => CJK.test(comment)));
    assert.ok(enComments.length > 100, `英文文件应保留全部说明注释，实际只找到 ${enComments.length} 条`);
  });

  test('英文文件的注释里没有中文字符（字符串里的中文键不算）', () => {
    const offending = enComments.filter((comment) => CJK.test(comment));
    assert.deepEqual(offending, [], '这些注释仍含中文');
  });
});
