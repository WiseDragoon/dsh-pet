/**
 * 语言卡（src/client/settings/language-card.ts）的契约测试。
 */
import { describe, test } from 'node:test';
import assert from 'node:assert/strict';
import type { jsx } from 'react/jsx-runtime';

import { makeLanguageCard } from './language-card.ts';

interface Node {
  tag: unknown;
  props: Record<string, unknown>;
}

const h = ((tag: unknown, props: Record<string, unknown>) => ({ tag, props })) as unknown as typeof jsx;
const noopHook = (): void => {};
const LanguageCard = makeLanguageCard({
  h,
  t: (key: string) => key,
  useState: <T>(init: T) => [init, noopHook],
  useEffect: noopHook,
  useRef: <T>(initial: T) => ({ current: initial }),
  useCallback: ((fn: unknown) => fn) as never,
});

function flatten(node: unknown): Node[] {
  if (node === null || node === undefined || typeof node === 'string') return [];
  if (Array.isArray(node)) return node.flatMap(flatten);
  const element = node as Node;
  return [element, ...flatten(element.props?.children)];
}

/** 卡里唯一的下拉（组件节点：tag 是函数）。 */
function selectOf(tree: unknown): Node {
  const found = flatten(tree).filter((node) => typeof node.tag === 'function');
  assert.equal(found.length, 1, '语言卡应只有一个下拉');
  return found[0];
}

describe('LanguageCard —— 语言卡', () => {
  test('选项按 auto / zh / en 排列，文案取 language.<值>，当前值来自 props', () => {
    const select = selectOf(LanguageCard({ busy: false, value: 'en', onChange: () => {} }));
    assert.equal(select.props.value, 'en');
    assert.deepEqual(select.props.options, [
      { id: 'auto', label: 'language.auto' },
      { id: 'zh', label: 'language.zh' },
      { id: 'en', label: 'language.en' },
    ]);
  });

  test('选中合法值回传该值；取值域以外的 id 被忽略', () => {
    const seen: string[] = [];
    const select = selectOf(LanguageCard({ busy: false, value: 'auto', onChange: (value) => seen.push(value) }));
    const onChange = select.props.onChange as (id: string) => void;
    onChange('zh');
    onChange('fr');
    assert.deepEqual(seen, ['zh']);
  });

  test('忙时禁用下拉', () => {
    const select = selectOf(LanguageCard({ busy: true, value: 'auto', onChange: () => {} }));
    assert.equal(select.props.disabled, true);
  });
});
