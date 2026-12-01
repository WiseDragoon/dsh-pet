/**
 * 待办的展示格式化：到期时间、相对剩余与紧迫度。
 *
 * 纯函数，当前时刻由调用方传入；面板渲染、排序后的副标题与测试共用这一份口径。
 * 文案按当前语言现取：中文沿用数字月日，英文的月份名经 Intl 按 {@link localeTagOf} 出字。
 * 不负责取数与时区换算：`datetime-local` 的读写都按浏览器本地时区，与用户看到的一致。
 * @module dsh-pet/src/shared/todo/format
 */
import { getPetLang, localeTagOf } from '../lang.ts';
import { todoText } from '../locales/index.ts';
import type { TodoItem } from './types.ts';

const MINUTE_MS = 60 * 1000;
const HOUR_MS = 60 * MINUTE_MS;
const DAY_MS = 24 * HOUR_MS;

/** 紧迫度：面板据此染色，overdue 最红、undated 最淡。 */
export type TodoUrgency = 'overdue' | 'soon' | 'today' | 'later' | 'undated';

/** 星期名的字典键，索引与 Date.getDay() 对齐。 */
const WEEKDAY_KEYS = [
  'weekday.sun',
  'weekday.mon',
  'weekday.tue',
  'weekday.wed',
  'weekday.thu',
  'weekday.fri',
  'weekday.sat',
] as const;

/**
 * 月份名（英文模板用；中文模板只用数字月份，不引用它）。
 *
 * @param date - 取它的月份。
 * @param style - `long` 是 November，`short` 是 Nov。
 * @returns 当前语言下的月份名。
 */
export function monthNameOf(date: Date, style: 'long' | 'short'): string {
  return new Intl.DateTimeFormat(localeTagOf(getPetLang()), { month: style }).format(date);
}

/** 两位补零。 */
function pad2(value: number): string {
  return String(value).padStart(2, '0');
}

/** 当天零点的时间戳：跨日比较用它，避开夏令时造成的 23/25 小时日。 */
function startOfDay(date: Date): number {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate()).getTime();
}

/** 两个时刻相差几个自然日（按本地日历，向前为负）。 */
function dayDiff(target: Date, base: Date): number {
  return Math.round((startOfDay(target) - startOfDay(base)) / DAY_MS);
}

/** 带单位的计数：1 用单数键、其余用复数键（中文两者同字，英文才有区别）。 */
function countText(unit: 'minute' | 'hour' | 'day', n: number): string {
  return todoText(n === 1 ? `span.${unit}` : `span.${unit}s`, { n });
}

/**
 * 把毫秒差写成人话。
 *
 * @param ms - 时长（非负；负数先取绝对值），不足一分钟按一分钟算。
 * @returns 例如「25分钟」「3小时」「2天」。
 */
export function spanText(ms: number): string {
  const minutes = Math.max(1, Math.round(Math.abs(ms) / MINUTE_MS));
  if (minutes < 60) return countText('minute', minutes);
  const hours = Math.max(1, Math.round(minutes / 60));
  if (hours < 24) return countText('hour', hours);
  return countText('day', Math.max(1, Math.round(hours / 24)));
}

/**
 * 到期时刻的绝对说法（不含「还剩多久」）。
 *
 * @param dueAt - 到期时刻；null 表示没有期限。
 * @param now - 当前时刻。
 * @returns 「今天 18:00」「明天 09:00」「周五 20:00」「11月3日 09:00」「无期限」。
 */
export function dueLabel(dueAt: number | null, now: number): string {
  if (dueAt === null) return todoText('due.none');
  const due = new Date(dueAt);
  // 各模板按需取用：中文用数字月日，英文用月份名，后天在英文里也写星期名。
  const params = {
    clock: `${pad2(due.getHours())}:${pad2(due.getMinutes())}`,
    weekday: todoText(WEEKDAY_KEYS[due.getDay()]),
    month: due.getMonth() + 1,
    day: due.getDate(),
    monthShort: monthNameOf(due, 'short'),
  };
  const days = dayDiff(due, new Date(now));
  if (days === 0) return todoText('due.today', params);
  if (days === 1) return todoText('due.tomorrow', params);
  if (days === 2) return todoText('due.dayAfter', params);
  if (days > 2 && days < 7) return todoText('due.weekday', params);
  return todoText('due.date', params);
}

/**
 * 相对说法：还剩多久 / 已逾期多久。
 *
 * @param dueAt - 到期时刻；null（无期限）时返回空串。
 * @param now - 当前时刻。
 * @returns 「还剩2小时」「已逾期3天」或 `''`。
 */
export function remainingLabel(dueAt: number | null, now: number): string {
  if (dueAt === null) return '';
  if (dueAt <= now) return todoText('due.overdue', { span: spanText(now - dueAt) });
  return todoText('due.left', { span: spanText(dueAt - now) });
}

/**
 * 紧迫度：只有「未完成」的待办才有意义。
 *
 * @param dueAt - 到期时刻；null = 无期限。
 * @param now - 当前时刻。
 * @returns 6 小时内为 soon，24 小时内为 today，更远为 later。
 */
export function todoUrgency(dueAt: number | null, now: number): TodoUrgency {
  if (dueAt === null) return 'undated';
  const remaining = dueAt - now;
  if (remaining <= 0) return 'overdue';
  if (remaining <= 6 * HOUR_MS) return 'soon';
  if (remaining <= DAY_MS) return 'today';
  return 'later';
}

/**
 * 一条待办在列表里的副标题。
 *
 * @param todo - 待办本体。
 * @param now - 当前时刻。
 * @returns 已完成 → 「已完成」/「已完成 · 今天 18:00」；未完成 → 「今天 18:00 · 还剩2小时」。
 */
export function metaLabel(todo: TodoItem, now: number): string {
  if (todo.done) {
    return todo.dueAt === null ? todoText('due.done') : todoText('due.doneAt', { due: dueLabel(todo.dueAt, now) });
  }
  if (todo.dueAt === null) return todoText('due.none');
  const relative = remainingLabel(todo.dueAt, now);
  if (todo.dueAt <= now) return relative;
  return `${dueLabel(todo.dueAt, now)} · ${relative}`;
}

/**
 * 把时间戳写成 `datetime-local` 输入框认的本地字符串。
 *
 * @param ms - epoch 毫秒。
 * @returns `YYYY-MM-DDTHH:mm`（本地时区）。
 */
export function formatDateTimeLocal(ms: number): string {
  const date = new Date(ms);
  return (
    `${date.getFullYear()}-${pad2(date.getMonth() + 1)}-${pad2(date.getDate())}` +
    `T${pad2(date.getHours())}:${pad2(date.getMinutes())}`
  );
}

/**
 * 读 `datetime-local` 的值；空串表示「没有期限」。
 *
 * @param value - 输入框的值，形如 `YYYY-MM-DDTHH:mm`。
 * @returns epoch 毫秒；空串、格式非法或日期不存在（如 2 月 30 日）时返回 null。
 */
export function parseDateTimeLocal(value: string): number | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})/.exec(value.trim());
  if (!match) return null;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const hour = Number(match[4]);
  const minute = Number(match[5]);
  if (month < 1 || month > 12 || day < 1 || day > 31 || hour > 23 || minute > 59) return null;
  const date = new Date(year, month - 1, day, hour, minute, 0, 0);
  // 组件回读校验：2 月 30 日会被 Date 滚到 3 月，这里把它判成非法而不是悄悄改期。
  if (date.getFullYear() !== year || date.getMonth() !== month - 1 || date.getDate() !== day) return null;
  return date.getTime();
}
