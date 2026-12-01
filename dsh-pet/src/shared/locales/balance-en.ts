/**
 * 余额气泡英文文案；键集必须与 zh 完全一致。
 */
import type { BalanceKey } from './balance-zh.ts';

export const balanceEn: Record<BalanceKey, string> = {
  'unavailable.unsupported': "This provider doesn't support balance checks yet",
  'unavailable.provider': 'Current provider: {provider}',
  'unavailable.credential': 'Missing balance credentials',
  'unavailable.failed': 'Balance check failed',
  'money.amount': 'Balance {amount}',
  'money.tierOpen': 'Balance (',
  'money.tierClose': ') {amount}',
  'tier.peak': 'peak',
  'tier.idle': 'off-peak',
  'points.unavailable': 'Points data unavailable',
  'points.amount': 'Balance {total} {unit}',
  'window.weekly': 'Weekly',
  'window.monthly': 'Monthly',
  'quota.unavailable': 'Quota data unavailable',
  'quota.used': '{window} quota used {percent}%',
  'reset.done': 'Already reset',
  'reset.in': 'Resets in {span}',
  'reset.unknown': 'Reset time unknown',
  'reset.days': '{n} days',
  'reset.hours': '{n} hours',
  'usage.input': '{count} in',
  'usage.output': '{count} out',
  'usage.period': '{count} requests this period',
};
