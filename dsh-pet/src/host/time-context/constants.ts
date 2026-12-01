/**
 * 时段与星期：把小时数翻成时段，把星期几翻成工作日/周末（文案按当前语言取自 ./locales）。
 *
 * 纯换算，不含节日表；时间一律取 Date 的本地字段（跟用户时区走）。
 * 必须始终成立：时段区间首尾相接且全覆盖 0–23 点。
 * @module dsh-pet/src/host/time-context/constants
 */
import { timeText, type SlotId, type TimeText } from './locales/index.ts';

/** 时段文案（当前语言，如「凌晨」/ "small hours"）。 */
export type TimeSlot = TimeText['slots'][SlotId];

/**
 * 时段划分表：[起始小时, 时段]，按起始小时从晚到早排列——匹配时取第一个不超过当前小时的档。
 * 口径含起始小时（0–23 全覆盖、不重叠）：凌晨 0–4、清晨 5–6、早上 7–8、上午 9–10、中午 11–12、
 * 下午 13–16、傍晚 17–18、晚上 19–22、深夜 23。
 */
const SLOTS: ReadonlyArray<readonly [number, SlotId]> = [
  [23, 'lateNight'],
  [19, 'evening'],
  [17, 'dusk'],
  [13, 'afternoon'],
  [11, 'noon'],
  [9, 'morning'],
  [7, 'earlyMorning'],
  [5, 'dawn'],
  [0, 'smallHours'],
];

/** 一天毫秒数（日期算术用 UTC 毫秒，避开本地时区）。 */
export const DAY_MS = 86_400_000;

/** 缺省窗口：提前 3 天预热、本身 1 天、过后 3 天回味。 */
export const DEFAULT_AHEAD = 3;

export const DEFAULT_SPAN = 1;

export const DEFAULT_AFTER = 3;

/** 假期区间的窗口：提前 3 天预热、末尾 3 天说「快结束了」、结束后 3 天回味。 */
export const SEASON_AHEAD = 3;

export const SEASON_ENDING_AHEAD = 3;

export const SEASON_AFTER = 3;

/** 两位补零（只用于时分；月/日刻意不补零）。 */
export function pad2(n: number): string {
  return String(n).padStart(2, '0');
}

/**
 * 小时 → 时段档位。
 * @param hour - 小时数（来自 Date.getHours()，正常为 0–23）。
 * @returns 对应档位；越界或 NaN（异常输入）按「凌晨」兜底、绝不抛错——提示词路径不能因为时间格式问题失败。
 */
export function slotIdOf(hour: number): SlotId {
  for (const [start, slot] of SLOTS) {
    if (hour >= start) return slot;
  }
  return 'smallHours';
}

/**
 * 小时 → 时段文案（当前语言）。
 * @param hour - 小时数（来自 Date.getHours()，正常为 0–23）。
 * @returns 对应时段；越界与 NaN 的兜底同 {@link slotIdOf}。
 */
export function timeSlotOf(hour: number): TimeSlot {
  return timeText().slots[slotIdOf(hour)];
}

/** 星期几是否算周末（周六周日；与余额低谷判定同一口径，见 balance/deepseek-common.ts）。 */
export function isWeekend(day: number): boolean {
  return day === 0 || day === 6;
}

/**
 * 星期几 → 工作日 / 周末（当前语言）。
 * @param day - Date.getDay()（0 = 周日）。
 * @returns 「周末」/ "weekend"（周六/周日）或「工作日」/ "weekday"。
 */
export function dayKindOf(day: number): string {
  return timeText().dayKinds[isWeekend(day) ? 'weekend' : 'weekday'];
}
