/**
 * 余额气泡中文文案（不可用说明、金额 / 积分 / 额度窗口行、重置倒计时与用量页）；键集是 en 的真源。
 */
export const balanceZh = {
  'unavailable.unsupported': '当前服务商暂不支持余额查询',
  'unavailable.provider': '当前服务商：{provider}',
  'unavailable.credential': '缺少余额查询凭证',
  'unavailable.failed': '余额查询失败',
  'money.amount': '余额 {amount}',
  'money.tierOpen': '余额（',
  'money.tierClose': '）{amount}',
  'tier.peak': '峰',
  'tier.idle': '谷',
  'points.unavailable': '积分数据不可用',
  'points.amount': '余额 {total} {unit}',
  'window.weekly': '周',
  'window.monthly': '月',
  'quota.unavailable': '额度数据不可用',
  'quota.used': '{window}额度已用 {percent}%',
  'reset.done': '已重置',
  'reset.in': '{span}重置',
  'reset.unknown': '重置时间未知',
  'reset.days': '{n} 天',
  'reset.hours': '{n} 小时',
  'usage.input': '{count} 入',
  'usage.output': '{count} 出',
  'usage.period': '本期 {count} 次',
};

/** 余额气泡文案的键。 */
export type BalanceKey = keyof typeof balanceZh;
