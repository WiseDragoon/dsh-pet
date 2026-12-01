/** 设置页「右键菜单」卡的菜单项目录：id、文案与是否仅桌面端有。 */
import { menuText } from '../locales/index.ts';

/** 设置页的固定项顺序（按桌面端排法；网页端会忽略 open-site / reload 两项）。 */
export const MENU_ORDER = [
  'open-site',
  'show-balance',
  'show-environment',
  'todo',
  'whisper',
  'chat',
  'meme',
  'sleep',
  'anim',
  'display',
  'reload',
  'home',
  'more',
] as const;

/** 一级菜单项 id：叶子取 action，分支取分支 id。 */
export type MenuItemId = (typeof MENU_ORDER)[number];

/**
 * 菜单项文案的唯一来源：设置页列表与两端菜单都从这里取，按当前语言现取。
 * sleep 一项在菜单里随状态显示「睡觉」或「起来」，这里给两者合写的说明。
 */
export function menuLabel(id: MenuItemId): string {
  return menuText(`item.${id}`);
}

/**
 * {@link menuLabel} 的对象视图：每次读属性都按当前语言现取（属性是 getter），
 * 供按 `MENU_LABELS.reload` 取文案的既有调用方（含桌面 Helper 的 `S.MENU_LABELS`）沿用。
 */
export const MENU_LABELS: Readonly<Record<MenuItemId, string>> = Object.freeze(
  Object.defineProperties(
    {},
    Object.fromEntries(MENU_ORDER.map((id) => [id, { enumerable: true, get: () => menuLabel(id) }])),
  ) as Record<MenuItemId, string>,
);

/** 只有桌面端才有的项：网页端不显示，但可以在设置页里决定它们在桌面端的位置。 */
export const MENU_DESKTOP_ONLY: ReadonlySet<MenuItemId> = new Set<MenuItemId>(['open-site', 'reload']);
