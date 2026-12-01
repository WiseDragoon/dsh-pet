/**
 * 音色选择器的文案契约：带副标题的音色按调用方给的模板拼成一行，没有副标题只显示名称。
 *
 * 只看交给通用下拉的 options，不渲染下拉本身；`h` 只收集 tag 与 props。
 * 跑法：node --experimental-strip-types --test src/client/settings/picker/voice-picker.test.ts
 */
import { describe, test } from 'node:test';
import assert from 'node:assert/strict';

import { en } from '../locales/en.ts';
import { zh } from '../locales/zh.ts';
import { makeVoicePicker, type VoiceOption } from './voice-picker.ts';

/** 节点桩。 */
interface Node {
  tag: unknown;
  props: { options: Array<{ id: string; label: string; group?: string }> };
}

const h = ((tag: unknown, props: Record<string, unknown>) => ({ tag, props })) as never;
/** 假 hook：选择器工厂只在渲染下拉时才用到，这里不会走到。 */
const noop = (() => undefined) as never;

const VOICES: readonly VoiceOption[] = [
  { id: 'edge:xiaoxiao', name: 'Xiaoxiao', tag: 'female · lively', providerName: 'Edge' },
  { id: 'edge:plain', name: 'Plain' },
];

/** 按给定模板渲染一次，取交给下拉的选项。 */
function optionsWith(tagFormat: string): Node['props']['options'] {
  const VoicePicker = makeVoicePicker({ h, useState: noop, useEffect: noop, useRef: noop });
  const node = VoicePicker({
    label: 'voice',
    value: 'edge:plain',
    options: VOICES,
    tagFormat,
    disabled: false,
    onChange: () => {},
  }) as unknown as Node;
  return node.props.options;
}

describe('VoicePicker —— 一行文案', () => {
  test('中文模板 → 全角括号，与原来一致', () => {
    assert.equal(optionsWith(zh.voiceTagged)[0]?.label, 'Xiaoxiao（female · lively）');
  });

  test('英文模板 → 半角括号前留空格', () => {
    assert.equal(optionsWith(en.voiceTagged)[0]?.label, 'Xiaoxiao (female · lively)');
  });

  test('没有副标题 → 只显示名称；分组照旧带上', () => {
    const options = optionsWith(en.voiceTagged);
    assert.deepEqual(options[1], { id: 'edge:plain', label: 'Plain' });
    assert.equal(options[0]?.group, 'Edge');
  });
});
