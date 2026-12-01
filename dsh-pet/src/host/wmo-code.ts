/** WMO 天气码 → 当前语言的天气短语（zh / en 表在 ./wmo-code/locales）；表里没有的码返回“未知天气”，不猜。 */
import { wmoTable } from './wmo-code/locales/index.ts';

/**
 * 天气码换成当前语言的说法。
 * @param code - WMO 4677 天气码。
 * @returns 对应说法；未收录的码返回“未知天气”/ "Unknown weather"。
 */
export function wmoText(code: number): string {
  const table = wmoTable();
  const codes: Readonly<Record<number, string>> = table.codes;
  return codes[code] ?? table.unknown;
}
