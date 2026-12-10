/**
 * 素材显示名的契约测试：内置的每个动画、随机动作分类与表情包都有英文名，每个动画还有中文名；
 * 表外 id 原样显示，id 本身永远不变。
 *
 * 覆盖面直接从内置配置与素材目录现读：新增一个内置素材却忘了补英文名，这里就会红。
 */
import { afterEach, describe, test } from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

import { readJsonc } from '../host/config/jsonc.ts';
import { animationLabel, categoryLabel, memeLabel } from './asset-labels.ts';
import { resetPetLang, setPetLang } from './lang.ts';
import { ANIMATION_LABELS_EN, CATEGORY_LABELS_EN, MEME_LABELS_EN } from './locales/asset-labels-en.ts';
import { ANIMATION_LABELS_ZH } from './locales/asset-labels-zh.ts';

/** 包内素材目录（相对本文件解析）。 */
const assetPath = (rel: string): string => fileURLToPath(new URL('../../assets/' + rel, import.meta.url));

/** 内置配置的 animations 段。 */
const animations = (readJsonc(assetPath('config.jsonc'))?.animations ?? {}) as Record<string, unknown>;

/** animations 段里出现的全部动画名：池子里的字符串都是动画名，分类的 id 除外（另算）。 */
function animationNames(value: unknown, key?: string, out = new Set<string>()): Set<string> {
  if (typeof value === 'string') {
    if (key !== 'id') out.add(value);
  } else if (Array.isArray(value)) {
    for (const item of value) animationNames(item, undefined, out);
  } else if (value && typeof value === 'object') {
    for (const [childKey, child] of Object.entries(value)) animationNames(child, childKey, out);
  }
  return out;
}

/** 目录里某种扩展名的文件名（去掉扩展名）。 */
function fileIds(dir: string, ext: string): string[] {
  return readdirSync(assetPath(dir))
    .filter((name) => name.endsWith(ext))
    .map((name) => name.slice(0, -ext.length));
}

afterEach(() => resetPetLang());

describe('英文名表 —— 覆盖全部内置素材', () => {
  test('内置配置里的每个动画都有英文名', () => {
    const names = [...animationNames(animations)];
    assert.ok(names.length > 100, '应读到内置配置的全部动画池');
    const missing = names.filter((name) => !Object.prototype.hasOwnProperty.call(ANIMATION_LABELS_EN, name));
    assert.deepEqual(missing, [], '这些动画缺英文名');
  });

  test('素材目录里的每个视频都有英文名', () => {
    const missing = fileIds('webm', '.webm').filter(
      (name) => !Object.prototype.hasOwnProperty.call(ANIMATION_LABELS_EN, name),
    );
    assert.deepEqual(missing, [], '这些视频缺英文名');
  });

  test('内置动画与视频文件一一对应，id 都是小写英文 kebab-case，且都有中文名', () => {
    const files = fileIds('webm', '.webm').sort();
    assert.deepEqual(Object.keys(ANIMATION_LABELS_EN).sort(), files, '英文名表应与视频文件一一对应');
    assert.deepEqual(Object.keys(ANIMATION_LABELS_ZH).sort(), files, '中文名表应与视频文件一一对应');
    const bad = files.filter((id) => !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(id));
    assert.deepEqual(bad, [], '动画 id 必须是小写英文 kebab-case');
  });

  test('每个随机动作分类都有英文名', () => {
    const ids = ((animations.categories ?? []) as Array<{ id: string }>).map((category) => category.id);
    assert.ok(ids.length > 0, '应读到分类');
    const missing = ids.filter((id) => !Object.prototype.hasOwnProperty.call(CATEGORY_LABELS_EN, id));
    assert.deepEqual(missing, [], '这些分类缺英文名');
  });

  test('表情包目录里的每张图、内置配置登记的每个表情包都有英文名', () => {
    const memes = (readJsonc(assetPath('config.jsonc'))?.memes ?? {}) as Record<string, string>;
    const ids = new Set([...fileIds('memes', '.png'), ...Object.keys(memes)]);
    assert.ok(ids.size > 20, '应读到全部内置表情包');
    const missing = [...ids].filter((id) => !Object.prototype.hasOwnProperty.call(MEME_LABELS_EN, id));
    assert.deepEqual(missing, [], '这些表情包缺英文名');
  });

  test('英文名都是非空、不含中文的字符串', () => {
    for (const table of [ANIMATION_LABELS_EN, CATEGORY_LABELS_EN, MEME_LABELS_EN]) {
      for (const [id, label] of Object.entries(table)) {
        assert.ok(label.trim() !== '', `${id} 的英文名不应为空`);
        assert.ok(!/[\u3400-\u9fff]/u.test(label), `${id} 的英文名里不该有中文：${label}`);
      }
    }
    for (const [id, label] of Object.entries(ANIMATION_LABELS_ZH)) {
      assert.ok(label.trim() !== '', `${id} 的中文名不应为空`);
    }
  });
});

describe('animationLabel / categoryLabel / memeLabel —— 按语言取显示名', () => {
  test('中文界面：动画显示中文名，分类与表情包的 id 本身就是中文', () => {
    assert.equal(animationLabel('idle-breathing'), '待机呼吸休闲');
    assert.equal(categoryLabel('小动作'), '小动作');
    assert.equal(memeLabel('死掉了'), '死掉了');
  });

  test('中文界面：表外 id 与原型键原样显示', () => {
    assert.equal(animationLabel('我自己录的动作'), '我自己录的动作');
    assert.equal(animationLabel('toString'), 'toString', '原型上的键不能被当成表项');
  });

  test('英文界面：内置 id 换成英文名', () => {
    setPetLang('en');
    assert.equal(animationLabel('idle-breathing'), 'Idle breathing');
    assert.equal(categoryLabel('小动作'), 'Little moves');
    assert.equal(memeLabel('死掉了'), 'Dead');
  });

  test('英文界面：表外 id（用户自加素材）与原型键原样显示', () => {
    setPetLang('en');
    assert.equal(animationLabel('我自己录的动作'), '我自己录的动作');
    assert.equal(categoryLabel('我的分类'), '我的分类');
    assert.equal(memeLabel('constructor'), 'constructor', '原型上的键不能被当成表项');
    assert.equal(animationLabel('toString'), 'toString');
  });
});
