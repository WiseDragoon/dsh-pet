/**
 * /pet 命令的契约测试：回执文案（中文逐字不变、英文按当前语言）与注册说明随语言重注册。
 */
import assert from 'node:assert/strict';
import { afterEach, describe, test } from 'node:test';
import { resetPetLang, setPetLang } from '../../shared/lang.ts';
import { petCommandHandler, registerPetCommand } from './command-pet.ts';

/** 三只宠物：两只同名，用来走「重名」分支。 */
const PETS: Record<string, unknown>[] = [
  { id: 'main', name: '小女仆' },
  { id: 'p2', name: '阿蓝' },
  { id: 'p3', name: '阿蓝' },
];

/** 造一套依赖；返回处理器与被设置的当前桌宠。 */
function setup(pets = PETS): { run: (rawInput: string) => { kind: string; text: string }; active: () => string } {
  let active = '';
  const handler = petCommandHandler({
    effectivePetList: () => pets,
    petDisplayName: (pet) => String(pet.name ?? '') || String(pet.id ?? ''),
    resolveActivePetId: () => active || String(pets[0]?.id ?? ''),
    setActivePetId: (id) => {
      active = id;
    },
  });
  return { run: (rawInput) => handler({ rawInput }), active: () => active };
}

afterEach(() => {
  resetPetLang();
});

describe('petCommandHandler —— 中文回执逐字不变', () => {
  test('空参数报当前桌宠；按 id / 唯一名字选中；重名与找不到各有说明', () => {
    const { run, active } = setup();
    assert.deepEqual(run(''), { kind: 'success', text: '当前桌宠：小女仆' });
    assert.deepEqual(run('p2'), { kind: 'success', text: '已选择桌宠：阿蓝' });
    assert.equal(active(), 'p2');
    assert.deepEqual(run('小女仆'), { kind: 'success', text: '已选择桌宠：小女仆' });
    assert.deepEqual(run('阿蓝'), { kind: 'error', text: '「阿蓝」有 2 只桌宠（id：p2、p3），请用 id 指定' });
    assert.deepEqual(run('ghost'), {
      kind: 'error',
      text: '找不到桌宠「ghost」（id 或名字都行；/pet 回车可打开选择框）',
    });
  });

  test('没有任何宠物：空参数回「无可交互桌宠」', () => {
    const { run } = setup([]);
    assert.deepEqual(run(''), { kind: 'success', text: '当前桌宠：（无可交互桌宠）' });
  });
});

describe('petCommandHandler —— 英文', () => {
  test('同一套分支按英文回执', () => {
    setPetLang('en');
    const { run } = setup();
    assert.deepEqual(run(''), { kind: 'success', text: 'Current pet: 小女仆' });
    assert.deepEqual(run('p2'), { kind: 'success', text: 'Selected pet: 阿蓝' });
    assert.deepEqual(run('阿蓝'), { kind: 'error', text: '"阿蓝" matches 2 pets (ids: p2, p3); pick one by id' });
    assert.deepEqual(run('ghost'), {
      kind: 'error',
      text: 'No pet "ghost" (an id or a name works; press Enter on /pet to open the picker)',
    });
    assert.deepEqual(setup([]).run(''), { kind: 'success', text: 'Current pet: (no pet to interact with)' });
  });
});

describe('registerPetCommand —— 说明与提示随语言重注册', () => {
  test('先按中文注册，切到英文后目录里只剩英文那一份', () => {
    const live: { name: string; description: string; input: { hint: string } }[] = [];
    const ctx = {
      commands: {
        register: (definition: (typeof live)[number]) => {
          live.push(definition);
          return () => live.splice(live.indexOf(definition), 1);
        },
      },
      effect: (run: () => () => void) => run(),
    };
    registerPetCommand({
      ctx,
      effectivePetList: () => PETS,
      petDisplayName: (pet) => String(pet.name ?? ''),
      resolveActivePetId: () => 'main',
      setActivePetId: () => {},
    });
    assert.equal(live.length, 1);
    assert.equal(live[0]?.description, '选择桌宠（/chat 对话的目标；支持选择框或手输 id/名字）');
    setPetLang('en');
    assert.equal(live.length, 1, '重注册前必须先撤掉旧的');
    assert.equal(live[0]?.name, 'pet');
    assert.equal(live[0]?.description, 'Choose the pet (the target of /chat; use the picker or type an id/name)');
    assert.equal(live[0]?.input.hint, '[pet id or name] (empty = show the current one)');
  });
});
