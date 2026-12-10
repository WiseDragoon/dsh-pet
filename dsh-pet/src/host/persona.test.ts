/**
 * 人设拼装单元测试：钉住碎碎念/对话共用 system 的分段结构（人设 + 名字声明 + 时间背景 + 可选的历史说明）。
 *
 * 为什么单测这个：拼装以前内联在 host/index.ts 的 petSystemPrompt 里（需要起宿主才能跑），
 * 于是「实例级人设回落」「名字永远追加」「时间每次现算」这三条只能靠人工试。抽成纯函数后
 * 在 node:test 里直接钉死；以后改拼装（比如再加一段）也会在这里先红。
 * 英文（setPetLang('en')）：名字声明、时间背景与历史说明换成英文，名字声明另要求用英文回答。
 *
 * 跑法：node --experimental-strip-types --test src/host/persona.test.ts
 */
import { afterEach, test, describe } from 'node:test';
import assert from 'node:assert/strict';

import { resetPetLang, setPetLang } from '../shared/lang.ts';
import { composeSystemPrompt, petPersona } from './persona.ts';

/** 固定时刻：2026-10-21（星期三）14:15，无节日窗口——时间行稳定可断言 */
const NOW = new Date(2026, 9, 21, 14, 15);

describe('petPersona —— 实例级 → 条目级 → 空', () => {
  test('实例写了 → 用实例的（完全取代条目，不拼接）', () => {
    const conf = { whisperPrompt: '条目人设' };
    assert.equal(petPersona(conf, { whisperPrompt: '实例人设' }), '实例人设');
  });

  test('实例没写 → 回落所属条目人设', () => {
    assert.equal(petPersona({ whisperPrompt: '条目人设' }, {}), '条目人设');
  });

  test('实例写了空串 / 纯空白 → 视为没写，回落条目', () => {
    const conf = { whisperPrompt: '条目人设' };
    assert.equal(petPersona(conf, { whisperPrompt: '' }), '条目人设');
    assert.equal(petPersona(conf, { whisperPrompt: '  \n\t ' }), '条目人设');
  });

  test('实例写了非字符串（数字/对象/数组）→ 视为没写，回落条目', () => {
    const conf = { whisperPrompt: '条目人设' };
    for (const bad of [42, { a: 1 }, ['x'], true, null]) {
      assert.equal(petPersona(conf, { whisperPrompt: bad }), '条目人设', `${JSON.stringify(bad)} 应被忽略`);
    }
  });

  test('两级都没有 / 条目也非法 → 空串（拼装层按"没有人设"处理）', () => {
    assert.equal(petPersona({}, {}), '');
    assert.equal(petPersona({ whisperPrompt: 42 }, {}), '');
    assert.equal(petPersona({ whisperPrompt: '' }, {}), '');
  });
});

describe('composeSystemPrompt —— 分段拼装', () => {
  test('人设 + 名字 + 时间：顺序固定，行间单个换行', () => {
    const out = composeSystemPrompt({ prompt: '你是小女仆', name: '蓝毛', id: 'main', now: NOW });
    const lines = out.split('\n');
    assert.equal(lines[0], '你是小女仆');
    assert.equal(lines[1], '你的名字是“蓝毛”。');
    assert.ok(lines[2].startsWith('【当下】现在是2026年10月21日星期三 14:15，下午，工作日'), '第三行必须是时间背景');
    assert.equal(lines.length, 3, '不带历史说明时不多不少三段');
  });

  test('historyTimes → 末尾追加【历史】段，仍在时间背景之后', () => {
    const out = composeSystemPrompt({ prompt: '你是小女仆', name: '蓝毛', id: 'main', now: NOW, historyTimes: true });
    const lines = out.split('\n');
    assert.equal(lines.length, 4, '带历史说明时是四段');
    assert.ok(
      lines[3].startsWith('【历史】对话记录里，主人的话前面标着 [月日 时:分]'),
      `第四行必须是【历史】：${lines[3]}`,
    );
    assert.ok(lines[3].includes('不要写时间'), '必须明确禁止在回复正文里写时间');
  });

  test('recent → 末尾追加【近期工作】段，一条一行，排在【历史】之后', () => {
    const out = composeSystemPrompt({
      prompt: '你是小女仆',
      name: '蓝毛',
      id: 'main',
      now: NOW,
      historyTimes: true,
      recent: ['修点击穿透', '接 Claude'],
    });
    const lines = out.split('\n');
    assert.ok(lines[3].startsWith('【历史】'));
    assert.ok(lines[4].startsWith('【近期工作】'), lines[4]);
    assert.ok(lines[4].includes('偶尔'), '必须限定为偶尔顺口提，不是汇报');
    assert.deepEqual(lines.slice(5), ['- 修点击穿透', '- 接 Claude']);
  });

  test('recent 缺省或空数组 → 与没有这个参数时逐字相同', () => {
    const base = composeSystemPrompt({ prompt: '你是小女仆', name: '蓝毛', id: 'main', now: NOW });
    assert.equal(composeSystemPrompt({ prompt: '你是小女仆', name: '蓝毛', id: 'main', now: NOW, recent: [] }), base);
  });

  test('recent 与时间无关：时间非法时仍然附上', () => {
    const out = composeSystemPrompt({
      prompt: '',
      name: '蓝毛',
      id: 'main',
      now: new Date(NaN),
      recent: ['修点击穿透'],
    });
    assert.ok(out.endsWith('- 修点击穿透'), out);
  });

  test('historyTimes 但时间非法 → 【历史】也不加（它整句在引用“现在”）', () => {
    const out = composeSystemPrompt({
      prompt: '',
      name: '蓝毛',
      id: 'main',
      now: new Date('nope'),
      historyTimes: true,
    });
    assert.equal(out, '你的名字是“蓝毛”。');
  });

  test('historyTimes 缺省 / false → 不出现【历史】（碎碎念没有历史）', () => {
    for (const parts of [{}, { historyTimes: false }]) {
      const out = composeSystemPrompt({ prompt: '你是小女仆', name: '蓝毛', id: 'main', now: NOW, ...parts });
      assert.ok(!out.includes('【历史】'));
    }
  });

  test('没有人设 → 不以换行开头（只有名字 + 时间）', () => {
    const out = composeSystemPrompt({ prompt: '', name: '蓝毛', id: 'main', now: NOW });
    assert.ok(out.startsWith('你的名字是“蓝毛”。'), `实际开头：${JSON.stringify(out.slice(0, 12))}`);
    assert.equal(out.split('\n')[0], '你的名字是“蓝毛”。');
  });

  test('name 为空 → 用 id（与 mergePet「缺 name 按 id 处理」同一语义）', () => {
    const out = composeSystemPrompt({ prompt: '', name: '', id: 'pet-7', now: NOW });
    assert.ok(out.startsWith('你的名字是“pet-7”。'));
  });

  test('name 与 id 都空 → 整段名字声明省略（不留空行、不留空引号）', () => {
    const out = composeSystemPrompt({ prompt: '你是小女仆', name: '', id: '', now: NOW });
    assert.ok(out.startsWith('你是小女仆\n【当下】'), `实际：${JSON.stringify(out.slice(0, 20))}`);
    assert.ok(!out.includes('你的名字是'));
    assert.ok(!out.includes('“”'));
  });

  test('时间非法（NaN）→ 整行不加，且不留尾部换行', () => {
    const out = composeSystemPrompt({ prompt: '你是小女仆', name: '蓝毛', id: 'main', now: new Date('nope') });
    assert.equal(out, '你是小女仆\n你的名字是“蓝毛”。');
  });

  test('多行人设原样保留（不压平、不截断）', () => {
    const prompt = '第一行\n第二行\n第三行';
    const out = composeSystemPrompt({ prompt, name: '蓝毛', id: 'main', now: new Date('nope') });
    assert.equal(out, prompt + '\n你的名字是“蓝毛”。');
  });

  test('时间背景每次现算：同一秒之外的两个时刻产出不同的时间行', () => {
    const a = composeSystemPrompt({ prompt: '', name: '蓝毛', id: 'main', now: new Date(2026, 9, 21, 9, 0) });
    const b = composeSystemPrompt({ prompt: '', name: '蓝毛', id: 'main', now: new Date(2026, 9, 21, 21, 0) });
    assert.match(a, /上午/);
    assert.match(b, /晚上/);
    assert.notEqual(a, b);
  });
});

describe('composeSystemPrompt —— 环境段（城市与天气）', () => {
  test('env 透传到时间行：地点与天气都出现', () => {
    const out = composeSystemPrompt({
      prompt: '',
      name: '蓝毛',
      id: 'main',
      now: NOW,
      env: {
        region: '江西省',
        city: '南昌市',
        weather: { summary: '阴', temperatureC: 13.1, apparentC: 12.9, humidityPercent: 84, windKph: 2 },
      },
    });
    assert.ok(out.includes('你在江西省南昌市（按网络粗估，不一定准）'), `实际：${out}`);
    assert.ok(out.includes('外面阴，气温 13.1°C'));
  });

  test('只有城市：给出“没查到”的交代，不写任何温度', () => {
    const out = composeSystemPrompt({ prompt: '', name: '蓝毛', id: 'main', now: NOW, env: { city: '南昌市' } });
    assert.ok(out.includes('外面的天气这次没查到'));
    assert.ok(!out.includes('气温'), '没有数据时不该出现气温');
  });

  test('不传 env：与加入环境前的输出一致（地点与天气都不出现）', () => {
    const out = composeSystemPrompt({ prompt: '', name: '蓝毛', id: 'main', now: NOW });
    assert.ok(!out.includes('你在'));
    assert.ok(!out.includes('外面'));
  });
});

describe('composeSystemPrompt —— 英文', () => {
  afterEach(() => resetPetLang());

  test('名字声明换成英文并要求用英文回答；时间背景也是英文', () => {
    setPetLang('en');
    const lines = composeSystemPrompt({
      prompt: 'You are a maid.',
      name: 'Little Blue Maid',
      id: 'main',
      now: NOW,
    }).split('\n');
    assert.equal(lines[0], 'You are a maid.');
    assert.equal(lines[1], 'Your name is "Little Blue Maid". Always reply in English.');
    assert.ok(
      lines[2]?.startsWith('Right now: it is Wednesday, October 21, 2026, 14:15 (afternoon, weekday)'),
      lines[2],
    );
    assert.equal(lines.length, 3);
  });

  test('historyTimes → 英文历史说明，说明前缀格式并禁止在回复里写时间', () => {
    setPetLang('en');
    const out = composeSystemPrompt({ prompt: '', name: 'Maid', id: 'main', now: NOW, historyTimes: true });
    const history = out.split('\n')[2] ?? '';
    assert.ok(history.startsWith('About the chat history:'), history);
    assert.ok(history.includes('[Mon D HH:MM]'));
    assert.ok(history.includes('never write a time'));
  });

  test('name 与 id 都空：英文下同样整段省略名字声明', () => {
    setPetLang('en');
    const out = composeSystemPrompt({ prompt: 'Persona', name: '', id: '', now: new Date('nope') });
    assert.equal(out, 'Persona');
  });
});
