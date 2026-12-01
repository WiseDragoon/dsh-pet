/**
 * 独立模式设置页「语言」卡的契约测试。
 *
 * 四条契约：成品里的 language 读进草稿（缺失或非法按 auto）、保存体带上 language、
 * 语言设置变了的保存或同步成功后整页重载（没变不重载）、卡片文案与选项名随页面语言。
 */
import { afterEach, describe, test } from 'node:test';
import assert from 'node:assert/strict';
import { runInNewContext } from 'node:vm';

import { POWERCONTEXT_MEMORY_ID } from '../../shared/memory.ts';
import { resetPetLang, setPetLang } from '../../shared/lang.ts';
import { coreScript } from './script/core.ts';
import { globalsScript } from './script/globals.ts';
import { overlayScript } from './script/overlay.ts';
import { petsScript } from './script/pets.ts';
import { widgetsScript } from './script/widgets.ts';

interface FakeNode {
  nodeType: number;
  attrs: Record<string, string>;
  children: FakeNode[];
  listeners: Record<string, () => void>;
  dataset: Record<string, string>;
  className?: string;
  textContent?: string;
  append(...kids: FakeNode[]): void;
  setAttribute(name: string, value: string): void;
  addEventListener(name: string, fn: () => void): void;
  remove(): void;
  focus(): void;
  readonly firstElementChild: FakeNode | undefined;
}

interface Probe {
  state: { globals: { language: string }; config: unknown };
  LANGUAGE_OPTIONS: Array<{ value: string; label: string }>;
  initDrafts(config: Record<string, unknown>): void;
  petsBody(): Record<string, unknown>;
  languageCard(): FakeNode;
  savePets(): Promise<void>;
  syncFromDefault(): Promise<void>;
}

/** 一次页面启动的句柄：脚本暴露的函数、发出的请求、重载次数与弹窗容器。 */
interface Page {
  api: Probe;
  requests: Array<{ method: string; url: string; body: Record<string, unknown> | undefined }>;
  reloads(): number;
  body: FakeNode;
}

/** 最小假 DOM + 真脚本；`reply` 按请求（含已解析的请求体）决定应答体。 */
function probe(reply: (method: string, url: string, body?: Record<string, unknown>) => unknown): Page {
  const node = (): FakeNode => {
    const el: FakeNode = {
      nodeType: 1,
      attrs: {},
      children: [],
      listeners: {},
      dataset: {},
      append(...kids) {
        el.children.push(...kids);
      },
      setAttribute(name, value) {
        el.attrs[name] = String(value);
      },
      addEventListener(name, fn) {
        el.listeners[name] = fn;
      },
      remove() {},
      focus() {},
      get firstElementChild() {
        return el.children.find((kid) => kid && kid.nodeType === 1);
      },
    };
    return el;
  };
  const body = node();
  // 只给保存要用的两个元素；pet-cards 缺席让 renderPetsPanel 直接返回，不必装配整张宠物卡。
  const elements = new Map([
    ['pet-status', node()],
    ['pet-save', node()],
  ]);
  const requests: Page['requests'] = [];
  let reloads = 0;
  const script = [
    coreScript('/dsh-pet-7340', {
      voices: [],
      defaultVoice: 'edge/zh-CN-XiaoyiNeural',
      fonts: [],
      displays: [],
      corners: [],
      physics: {},
      font: {},
      weights: { idle: 10, turn: 5, move: 5 },
      powerContextProviderId: POWERCONTEXT_MEMORY_ID,
    }),
    widgetsScript(),
    overlayScript(),
    globalsScript(),
    petsScript(),
    'globalThis.__probe = { state, LANGUAGE_OPTIONS, initDrafts, petsBody, languageCard, savePets, syncFromDefault };',
  ].join('\n');
  const context: Record<string, unknown> = {
    document: {
      body,
      createElement: node,
      createElementNS: node,
      createTextNode: (text: string) => ({ nodeType: 3, textContent: text }),
      getElementById: (id: string) => elements.get(id) ?? null,
      querySelectorAll: () => [],
      addEventListener() {},
      removeEventListener() {},
    },
    location: {
      hash: '',
      reload: () => {
        reloads += 1;
      },
    },
    history: { replaceState() {} },
    fetch: async (url: string, options: { method: string; body?: string }) => {
      const body = options.body ? (JSON.parse(options.body) as Record<string, unknown>) : undefined;
      requests.push({ method: options.method, url, body });
      return { ok: true, status: 200, json: async () => reply(options.method, url, body) };
    },
    URLSearchParams,
  };
  runInNewContext(script, context);
  return { api: context.__probe as Probe, requests, reloads: () => reloads, body };
}

/** 一只合法的宠物，保存体里至少要有一只。 */
const PET = { id: 'pet-1', name: 'Blue', size: 462, display: 'web' };

/** 宿主保存或同步后回的成品配置。 */
const merged = (language?: string) => ({ main: { pets: [PET], ...(language === undefined ? {} : { language }) } });

/** 深度优先收集文本；脚本在 vm 里跑，数组跨 realm，比较前先收进本 realm。 */
function texts(node: FakeNode, out: string[] = []): string[] {
  if (node.textContent) out.push(node.textContent);
  for (const kid of node.children) if (kid && kid.nodeType === 1) texts(kid, out);
  return out;
}

describe('独立模式语言卡', () => {
  afterEach(() => resetPetLang());

  test('读取：成品里的 language 进草稿，缺失或非法都按 auto', () => {
    const { api } = probe(() => ({}));
    api.initDrafts(merged('en'));
    assert.equal(api.state.globals.language, 'en');
    api.initDrafts(merged());
    assert.equal(api.state.globals.language, 'auto');
    api.initDrafts(merged('fr'));
    assert.equal(api.state.globals.language, 'auto');
  });

  test('保存体带上 language，PUT /config 照常提交', async () => {
    const page = probe(() => merged('auto'));
    page.api.initDrafts(merged('auto'));
    assert.equal(page.api.petsBody().language, 'auto');
    await page.api.savePets();
    const put = page.requests.find((request) => request.method === 'PUT');
    assert.equal(put?.url, '/dsh-pet-7340/config');
    assert.equal(put?.body?.language, 'auto');
  });

  test('语言没变 → 保存后不重载；改了 → 保存成功后整页重载', async () => {
    // 宿主把提交的 language 原样写进成品配置
    const page = probe((method, _url, body) => (method === 'PUT' ? merged(String(body?.language)) : {}));
    page.api.initDrafts(merged());
    await page.api.savePets();
    assert.equal(page.reloads(), 0, '缺省按 auto 读，原样提交 auto 不算改语言');
    page.api.state.globals.language = 'en';
    await page.api.savePets();
    assert.equal(page.reloads(), 1, '页面文案由服务端按语言生成，换语言必须重载');
  });

  test('宿主拒绝保存 → 不重载', async () => {
    const page = probe(() => ({ ok: false, reason: 'bad-request', message: 'nope' }));
    page.api.initDrafts(merged('auto'));
    page.api.state.globals.language = 'zh';
    await page.api.savePets();
    assert.equal(page.reloads(), 0);
  });

  test('用内置默认覆盖时把语言换回默认 → 同步成功后整页重载', async () => {
    const page = probe((method) => (method === 'POST' ? merged('auto') : {}));
    page.api.initDrafts(merged('en'));
    const pending = page.api.syncFromDefault();
    const mask = page.body.children[page.body.children.length - 1];
    const actions = mask.children[0].children[2];
    actions.children[1].listeners.click();
    await pending;
    assert.equal(page.reloads(), 1);
  });

  test('中文页：选项是 跟随系统 / 中文 / English', () => {
    const { api } = probe(() => ({}));
    assert.deepEqual(
      Array.from(api.LANGUAGE_OPTIONS, (option) => [option.value, option.label]),
      [
        ['auto', '跟随系统'],
        ['zh', '中文'],
        ['en', 'English'],
      ],
    );
  });

  test('英文页：卡片标题、标签与 auto 选项都是英文，中文选项保留本名', () => {
    setPetLang('en');
    const { api } = probe(() => ({}));
    api.initDrafts(merged('zh'));
    const shown = texts(api.languageCard());
    assert.ok(shown.includes('Language'), '卡片标题');
    assert.ok(shown.includes('Pet language'), '字段标签');
    assert.ok(shown.includes('中文'), '当前值显示选项名');
    assert.deepEqual(
      Array.from(api.LANGUAGE_OPTIONS, (option) => option.label),
      ['Follow system', '中文', 'English'],
    );
  });
});
