/**
 * 工具详情气泡文案的出口：zh / en 两份同形文案表，按当前语言取一份。
 *
 * zh 是形状真源，en 声明成同一类型，漏键在类型检查期报错；每次取用都现读当前语言，不缓存。
 * @module dsh-pet/src/host/tool-detail/locales
 */
import { pickLang } from '../../../shared/lang.ts';
import { en } from './en.ts';
import { zh, type ToolDetailCopy } from './zh.ts';

export { en, zh };
export type { ToolDetailCopy };

/** 当前语言的气泡文案表。 */
export function copyTable(): ToolDetailCopy {
  return pickLang({ zh, en });
}
