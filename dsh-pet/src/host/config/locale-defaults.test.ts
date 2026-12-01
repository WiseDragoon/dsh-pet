/**
 * 按语言取内置默认与孪生规则的测试：defaultFileOf、readLanguageSetting、readAllConfig、同步与保存白名单。
 */
import { afterEach, beforeEach, describe, test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

import { resetPetLang, setPetLang } from '../../shared/lang.ts';
import type { ConfigPaths } from './constants.ts';
import { defaultFileOf, readAllConfig, readLanguageSetting } from './read.ts';
import { saveUserConfig, syncUserConfigFromDefault } from './save.ts';
import { topFieldValid } from './validate.ts';

/** 两份孪生默认的公共部分：只在随语言变化的字段上不同。 */
const SHARED = {
  language: 'auto',
  chatMemoryRounds: 10,
  voiceEnabled: false,
};

const PET = {
  id: 'main',
  size: 462,
  balanceEnabled: true,
  display: 'both',
  position: { corner: 'top-right', marginX: 24, marginY: 100 },
};

const ZH = {
  ...SHARED,
  whisperPrompt: '你是小女仆。',
  sleepStartTexts: ['好困……'],
  voiceName: 'edge/zh-CN-XiaoyiNeural',
  pets: [{ ...PET, name: '蓝毛小女仆' }],
};

const EN = {
  ...SHARED,
  whisperPrompt: 'You are a little maid.',
  sleepStartTexts: ['So sleepy…'],
  voiceName: 'edge/en-US-AnaNeural',
  pets: [{ ...PET, name: 'Little Blue Maid' }],
};

let dir = '';
let paths: ConfigPaths;

/** 写用户主配置。 */
function writeUser(config: Record<string, unknown>): void {
  writeFileSync(paths.userFile, JSON.stringify(config));
}

beforeEach(() => {
  dir = mkdtempSync(join(tmpdir(), 'dsh-pet-locale-defaults-'));
  mkdirSync(join(dir, 'assets'));
  paths = {
    defaultFile: join(dir, 'assets', 'config.jsonc'),
    userFile: join(dir, 'main-config.jsonc'),
    petDir: join(dir, 'pet'),
  };
  writeFileSync(paths.defaultFile, '// 中文默认\n' + JSON.stringify(ZH));
  writeFileSync(join(dir, 'assets', 'config.en.jsonc'), '// English defaults\n' + JSON.stringify(EN));
});

afterEach(() => {
  resetPetLang();
  rmSync(dir, { recursive: true, force: true });
});

describe('defaultFileOf', () => {
  test('zh 取 defaultFile；en 取并排的 .en.jsonc', () => {
    assert.equal(defaultFileOf(paths, 'zh'), paths.defaultFile);
    assert.equal(defaultFileOf(paths, 'en'), join(dir, 'assets', 'config.en.jsonc'));
  });

  test('孪生文件不存在或默认文件不是 .jsonc → 回落中文那份', () => {
    rmSync(join(dir, 'assets', 'config.en.jsonc'));
    assert.equal(defaultFileOf(paths, 'en'), paths.defaultFile);
    const plain = { ...paths, defaultFile: join(dir, 'default.json') };
    assert.equal(defaultFileOf(plain, 'en'), plain.defaultFile);
  });
});

describe('readLanguageSetting', () => {
  test('只读用户主配置：写了合法值取它，没写、非法或文件缺失都按 auto', () => {
    assert.equal(readLanguageSetting(paths), 'auto', '文件缺失');
    writeUser({ language: 'en' });
    assert.equal(readLanguageSetting(paths), 'en');
    writeUser({ language: 'fr' });
    assert.equal(readLanguageSetting(paths), 'auto');
  });
});

describe('readAllConfig —— 按语言取内置默认', () => {
  test('没有用户层：zh 拿中文默认，en 拿英文默认（含默认宠物名）', () => {
    assert.equal(readAllConfig(paths).main.whisperPrompt, ZH.whisperPrompt);
    setPetLang('en');
    const main = readAllConfig(paths).main;
    assert.equal(main.whisperPrompt, EN.whisperPrompt);
    assert.equal(main.voiceName, EN.voiceName);
    assert.equal((main.pets as Array<{ name: string }>)[0].name, 'Little Blue Maid');
  });

  test('孪生规则：用户层的值恰好是另一种语言的默认 → 跟随当前语言', () => {
    // 点过「同步」的中文用户：用户层整份就是中文默认
    writeUser(ZH);
    setPetLang('en');
    const main = readAllConfig(paths).main;
    assert.equal(main.whisperPrompt, EN.whisperPrompt);
    assert.deepEqual(main.sleepStartTexts, EN.sleepStartTexts);
    assert.equal(main.voiceName, EN.voiceName);
    assert.equal((main.pets as Array<{ name: string }>)[0].name, 'Little Blue Maid');
    setPetLang('zh');
    assert.equal(readAllConfig(paths).main.whisperPrompt, ZH.whisperPrompt, '切回中文同样跟随');
  });

  test('用户自己改过的值原样保留，不受语言影响', () => {
    writeUser({
      ...ZH,
      whisperPrompt: '你是猫娘。',
      voiceName: 'edge/zh-CN-YunxiNeural',
      pets: [{ ...PET, name: '小咪' }],
    });
    setPetLang('en');
    const main = readAllConfig(paths).main;
    assert.equal(main.whisperPrompt, '你是猫娘。');
    assert.equal(main.voiceName, 'edge/zh-CN-YunxiNeural');
    assert.equal((main.pets as Array<{ name: string }>)[0].name, '小咪');
  });

  test('文件宠物的全局默认同样走孪生规则：用户层音色是中文默认 → 英文默认', () => {
    writeUser({ voiceName: ZH.voiceName });
    mkdirSync(paths.petDir);
    writeFileSync(
      join(paths.petDir, 'cat-config.json'),
      JSON.stringify({ pets: [{ ...PET, id: 'cat', name: 'Cat' }] }),
    );
    setPetLang('en');
    assert.equal(readAllConfig(paths).cat.voiceName, EN.voiceName);
  });
});

describe('同步与保存', () => {
  test('同步写当前语言那份内置默认原文（含注释）', () => {
    setPetLang('en');
    syncUserConfigFromDefault(paths);
    assert.ok(readFileSync(paths.userFile, 'utf8').startsWith('// English defaults'));
    setPetLang('zh');
    syncUserConfigFromDefault(paths);
    assert.ok(readFileSync(paths.userFile, 'utf8').startsWith('// 中文默认'));
  });

  test('language 进保存白名单：合法值写入、非法值整包拒绝、没传则透传磁盘旧值', () => {
    const body = { pets: [{ ...PET, name: 'A' }] };
    assert.equal(saveUserConfig({ ...body, language: 'en' })?.language, 'en');
    assert.equal(saveUserConfig({ ...body, language: 'fr' }), null);
    assert.equal(saveUserConfig(body, { language: 'zh' })?.language, 'zh');
  });

  test('topFieldValid 认 auto / zh / en', () => {
    assert.deepEqual(
      ['auto', 'zh', 'en', 'ja', 1].map((value) => topFieldValid('language', value)),
      [true, true, true, false, false],
    );
  });
});
