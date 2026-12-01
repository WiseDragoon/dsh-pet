/**
 * 时间背景的文案出口：zh / en 两份同形字典，按当前语言取一份。
 *
 * zh 是形状真源，en 声明成同一类型，漏翻在类型检查期报错；每次取用都现读当前语言，不缓存。
 * @module dsh-pet/src/host/time-context/locales
 */
import { pickLang } from '../../../shared/lang.ts';
import { en } from './en.ts';
import { zh, type TimeText } from './zh.ts';

export { en, zh };
export type { TimeText };

/** 节日 / 假期条目的文案键（条目表只存它，名字按语言取）。 */
export type FestivalId = keyof TimeText['festivals'];

/** 时段档位（语言无关）。 */
export type SlotId = keyof TimeText['slots'];

/** 当前语言的时间背景文案。 */
export function timeText(): TimeText {
  return pickLang({ zh, en });
}
