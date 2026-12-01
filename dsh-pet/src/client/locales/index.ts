/**
 * 宠物自有网页界面文案的唯一出口：按当前宠物语言取字典文案与台词池。
 * 只有 zh / en 两份，语言在每次取文案时现读；常驻界面要在语言变化时重绘才会换字。
 * 设置页与对话面板不走这里：它们的字典注册在 DSH 的 locale 服务里（八种语言）。
 * @module dsh-pet/src/client/locales
 */
import { createTranslator, pickLang } from '../../shared/lang.ts';
import { en, enLines } from './en.ts';
import { zh, zhLines, type LineKey } from './zh.ts';

/** 两种语言的字典；zh 是键集真源。 */
export const dicts = { zh, en };

/** 按当前宠物语言取文案，`{name}` 占位符由参数替换。 */
export const petText = createTranslator(dicts);

/** 按当前宠物语言取一组台词。 */
export function petLines(key: LineKey): readonly string[] {
  return pickLang({ zh: zhLines, en: enLines })[key];
}

export type { Key, LineKey } from './zh.ts';
