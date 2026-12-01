/**
 * /balance 命令的契约测试：回执文案（中文逐字不变、英文按当前语言）、睡觉拒绝与手动刷新。
 */
import assert from 'node:assert/strict';
import { afterEach, describe, test } from 'node:test';
import { resetPetLang, setPetLang } from '../../shared/lang.ts';
import { balanceCommandHandler, registerBalanceCommand } from './command-balance.ts';

/** 造一套依赖；记录手动刷新次数。 */
function setup(opts: { sleeping?: boolean } = {}) {
  const refreshed: boolean[] = [];
  const deps = {
    effectivePetList: () => [{ id: 'main', display: 'both' }],
    refreshBalance: async (manual?: boolean) => {
      refreshed.push(manual === true);
    },
    sleep: { sleeping: () => opts.sleeping === true },
    sleepRefusalText: () => 'zzz',
  } as unknown as Parameters<typeof balanceCommandHandler>[0];
  return { run: balanceCommandHandler(deps), refreshed, deps };
}

afterEach(() => {
  resetPetLang();
});

describe('balanceCommandHandler', () => {
  test('中文：触发一次手动刷新并回执', () => {
    const { run, refreshed } = setup();
    assert.deepEqual(run(), { kind: 'success', text: '已触发桌宠余额显示' });
    assert.deepEqual(refreshed, [true]);
  });

  test('英文：回执按当前语言', () => {
    setPetLang('en');
    assert.deepEqual(setup().run(), { kind: 'success', text: 'Balance display triggered' });
  });

  test('全都睡着：回拒绝台词，不刷新', () => {
    const { run, refreshed } = setup({ sleeping: true });
    assert.deepEqual(run(), { kind: 'error', text: 'zzz' });
    assert.deepEqual(refreshed, []);
  });
});

describe('registerBalanceCommand —— 说明随语言重注册', () => {
  test('切到英文后目录里只剩英文说明', () => {
    const live: { name: string; description: string }[] = [];
    const ctx = {
      commands: {
        register: (definition: (typeof live)[number]) => {
          live.push(definition);
          return () => live.splice(live.indexOf(definition), 1);
        },
      },
      effect: (run: () => () => void) => run(),
    };
    registerBalanceCommand({ ctx, ...setup().deps });
    assert.deepEqual(
      live.map((item) => item.description),
      ['手动触发桌宠余额显示（立即弹出余额气泡）'],
    );
    setPetLang('en');
    assert.deepEqual(
      live.map((item) => [item.name, item.description]),
      [['balance', 'Show the pet balance now (pops up the balance bubble)']],
    );
  });
});
