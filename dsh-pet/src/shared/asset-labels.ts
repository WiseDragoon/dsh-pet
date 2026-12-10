/**
 * 动画、随机动作分类与表情包 id 的显示名：英文界面查内置英文表；中文界面只有动画查中文表（动画 id 是英文
 * 文件名），分类与表情包的 id 本身就是中文；表外 id（用户自加素材）一律原样显示 id。
 * 只管显示：id 本身（文件名、配置键）绝不改，菜单动作、点播与配图仍一律按 id 走。
 * @module dsh-pet/src/shared/asset-labels
 */
import { getPetLang } from './lang.ts';
import { ANIMATION_LABELS_EN, CATEGORY_LABELS_EN, MEME_LABELS_EN } from './locales/asset-labels-en.ts';
import { ANIMATION_LABELS_ZH } from './locales/asset-labels-zh.ts';

/** 查表用 Map：id 来自配置与文件名，按普通对象取值会撞上 `constructor` 之类的原型键。 */
const ANIMATIONS_EN: ReadonlyMap<string, string> = new Map(Object.entries(ANIMATION_LABELS_EN));
const ANIMATIONS_ZH: ReadonlyMap<string, string> = new Map(Object.entries(ANIMATION_LABELS_ZH));
const CATEGORIES: ReadonlyMap<string, string> = new Map(Object.entries(CATEGORY_LABELS_EN));
const MEMES: ReadonlyMap<string, string> = new Map(Object.entries(MEME_LABELS_EN));

/** 按当前语言取显示名：该语言有表且表里有这个 id 才换，否则原样显示 id。 */
function labelOf(tables: { en: ReadonlyMap<string, string>; zh?: ReadonlyMap<string, string> }, id: string): string {
  const table = getPetLang() === 'en' ? tables.en : tables.zh;
  return table?.get(id) ?? id;
}

/** 动画的显示名（菜单叶子、播放提示）。 */
export function animationLabel(id: string): string {
  return labelOf({ en: ANIMATIONS_EN, zh: ANIMATIONS_ZH }, id);
}

/** 随机动作分类的显示名（「动作」子菜单的二级分组）。 */
export function categoryLabel(id: string): string {
  return labelOf({ en: CATEGORIES }, id);
}

/** 表情包的显示名（「配图」子菜单、配图的替代文本）。 */
export function memeLabel(id: string): string {
  return labelOf({ en: MEMES }, id);
}
