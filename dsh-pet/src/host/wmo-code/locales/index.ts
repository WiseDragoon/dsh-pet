/**
 * WMO 天气码文案的出口：zh / en 两份同形字典，按当前语言取一份。
 * @module dsh-pet/src/host/wmo-code/locales
 */
import { pickLang } from '../../../shared/lang.ts';
import { en } from './en.ts';
import { zh, type WmoText } from './zh.ts';

export { en, zh };
export type { WmoText };

/** 当前语言的天气码文案。 */
export function wmoTable(): WmoText {
  return pickLang({ zh, en });
}
