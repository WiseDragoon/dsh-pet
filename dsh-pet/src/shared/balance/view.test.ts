/**
 * 余额气泡行在英文界面下的文案：不可用说明、金额 / 积分 / 额度窗口行、重置倒计时与用量页都换成英文，
 * 服务商给的数据（金额、单位、滚动窗名、错误原文）原样保留。中文口径由 balance.test.ts 钉住。
 */
import { afterEach, describe, test } from 'node:test';
import assert from 'node:assert/strict';

import { resetPetLang, setPetLang } from '../lang.ts';
import { balanceBubbleView, balanceDetailView, balancePageView, resetInText } from './index.ts';
import type { BalanceView } from './types.ts';

/** 一小时（ms）。 */
const HOUR_MS = 3_600_000;

/** 三窗口读数：weekly 剩余最少，是最紧迫的窗口。 */
const WINDOWS: BalanceView = {
  provider: 'opencode-go',
  ok: true,
  shape: 'windows',
  rolling: 10,
  rollingCapUsd: 12,
  weekly: 75,
  weeklyCapUsd: 30,
  monthly: 20,
  monthlyCapUsd: 60,
  rollingLabel: '5h',
};

afterEach(() => resetPetLang());

describe('balanceBubbleView —— 英文界面', () => {
  test('不可用：说明换成英文，服务商 id 与宿主原因原样', () => {
    setPetLang('en');
    assert.deepEqual(balanceBubbleView({ provider: 'acme', ok: false, reason: 'unsupported' }), [
      { role: 'error', text: "This provider doesn't support balance checks yet" },
      { role: 'sub', text: 'Current provider: acme' },
    ]);
    assert.deepEqual(balanceBubbleView({ provider: 'acme', ok: false, reason: 'fetch-error', message: 'HTTP 401' }), [
      { role: 'error', text: 'Balance check failed' },
      { role: 'sub', text: 'HTTP 401' },
    ]);
    assert.equal(
      balanceBubbleView({ provider: 'acme', ok: false, reason: 'credential-missing' })[0]?.text,
      'Missing balance credentials',
    );
  });

  test('money：有档位时拆三段，档位字换成英文；没档位时一行', () => {
    setPetLang('en');
    const wallets = [{ currency: 'CNY', total: '8.79', granted: '0.00', toppedUp: '8.79' }];
    assert.deepEqual(
      balanceBubbleView({ provider: 'deepseek-official', ok: true, shape: 'money', wallets, tier: 'peak' }),
      [
        { role: 'label', text: 'Balance (' },
        { role: 'tier', tier: 'peak', text: 'peak' },
        { role: 'label', text: ') ¥8.79' },
      ],
    );
    assert.equal(
      balanceBubbleView({ provider: 'deepseek-official', ok: true, shape: 'money', wallets, tier: 'idle' })[1]?.text,
      'off-peak',
    );
    assert.deepEqual(balanceBubbleView({ provider: 'w', ok: true, shape: 'money', wallets }), [
      { role: 'label', text: 'Balance ¥8.79' },
    ]);
  });

  test('points：单位是数据带出的后缀，原样拼在数字后面', () => {
    setPetLang('en');
    assert.deepEqual(
      balanceBubbleView({ provider: 'p', ok: true, shape: 'points', points: { unit: 'credits', total: '800' } }),
      [{ role: 'label', text: 'Balance 800 credits' }],
    );
    assert.deepEqual(balanceBubbleView({ provider: 'p', ok: true, shape: 'points' }), [
      { role: 'label', text: 'Points data unavailable' },
    ]);
  });

  test('windows：周窗口名换成英文，滚动窗名保持服务商自报值', () => {
    setPetLang('en');
    const rows = balanceBubbleView(WINDOWS);
    assert.equal(rows[0]?.text, 'Weekly quota used 75%');
    assert.equal(rows[1]?.text, 'Reset time unknown', '没给重置时间');
    const detail = balanceDetailView(WINDOWS);
    assert.deepEqual(
      detail.map((row) => (row.role === 'quota' ? row.label : row.role)),
      ['5h', 'Weekly', 'Monthly'],
    );
  });
});

describe('重置倒计时与用量页 —— 英文界面', () => {
  test('倒计时按小时 / 天出字，过点报已重置', () => {
    setPetLang('en');
    const at = (ms: number): string => new Date(Date.now() + ms).toISOString();
    assert.match(resetInText(at(5 * HOUR_MS)), /^\d+\.\d hours$/);
    assert.match(resetInText(at(5 * 24 * HOUR_MS)), /^\d+\.\d days$/);
    assert.equal(resetInText(at(-HOUR_MS)), 'Already reset');
    assert.equal(resetInText(undefined), '');
    const rows = balanceBubbleView({ ...WINDOWS, weeklyResetsAt: at(5 * HOUR_MS) });
    assert.match(rows[1]?.text ?? '', /^Resets in \d+\.\d hours$/);
  });

  test('用量页：入 / 出 / 本期请求数换成英文，数字口径不变', () => {
    setPetLang('en');
    const [row] = balancePageView(
      {
        provider: 'commandcode',
        shape: 'windows',
        ok: true,
        monthly: 2,
        usage: { totalTokens: 95967948, inputTokens: 95489675, outputTokens: 478273, requests: 745, spentUsd: 1.5968 },
      },
      2,
    );
    if (!row || row.role !== 'usage') throw new Error('第三页应是用量行');
    assert.equal(row.input, '95.5M in');
    assert.equal(row.output, '478.3K out');
    assert.equal(row.period, '745 requests this period');
    assert.equal(row.text, 'Token 96.0M · 95.5M in / 478.3K out · 745 requests this period · $1.60');
  });
});
