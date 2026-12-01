/**
 * 独立模式设置页的文案：本页字典叠在 DSH 设置页字典之上，按渲染时的进程内宠物语言取 zh / en。
 *
 * 页面与脚本都由服务端按请求现渲染，文案在渲染时就定型成字面量，浏览器里不查字典；语言改了整页重载。
 * 与 DSH 设置页同义同字的文案沿用设置页字典的键，两边改一处即同步；本页独有的文案在 ./locales，
 * 键名一律带点分前缀，不会遮住设置页的键（由测试钉住）。
 * @module dsh-pet/src/standalone/settings-page/translate
 */
import { en as settingsEn } from '../../client/settings/locales/en.ts';
import { zh as settingsZh } from '../../client/settings/locales/zh.ts';
import { createTranslator, type TextParams } from '../../shared/lang.ts';
import { en } from './locales/en.ts';
import { zh } from './locales/zh.ts';

/** 按当前语言取文案；键是设置页字典与本页字典的并集。 */
export const t = createTranslator({ zh: { ...settingsZh, ...zh }, en: { ...settingsEn, ...en } });

/** 设置页可用的文案键。 */
export type PageKey = Parameters<typeof t>[0];

/**
 * 取文案并编成 JS 字符串字面量，供直接嵌进页面脚本源码。
 *
 * @param key - 文案键。
 * @param params - 渲染时就能确定的占位符参数；运行时才有的值交给页面脚本里的 fmt。
 * @returns 带引号、已转义的字面量。
 */
export function jsText(key: PageKey, params?: TextParams): string {
  return JSON.stringify(t(key, params));
}
