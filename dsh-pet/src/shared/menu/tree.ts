/**
 * 菜单树构建：从动画清单与第三方注册项拼出层级，并做镜像动画过滤。
 *
 * 不碰 DOM；输入是配置与注册数据，输出是纯对象树。
 * 必须始终成立：同一份输入在同一语言下必得同一棵树，层级顺序稳定；文案在建树时按当前语言现取，
 * 动作、动画名与图名这些身份字段不随语言变。
 * @module dsh-pet/src/shared/menu/tree
 */
import { animationLabel, categoryLabel } from '../asset-labels.ts';
import { DISPLAY_ORDER, displayHotkeyHints } from '../display-hotkey.ts';
import { menuText, type MenuKey } from '../locales/index.ts';
import { sleepHotkeyHint } from '../sleep-hotkey.ts';
import { type Animations, type Category } from '../types.ts';
import { menuLabel } from './catalog.ts';
import type { MenuBranch, MenuLeaf, MenuMoreItem, MenuNode } from './types.ts';

/** 睡着时仍然放行的菜单动作：维护类、「叫醒它」本身，以及第三方菜单项。
 *  第三方要做什么由它自己决定——真去驱动宠物时会带占用锁调接口，宿主闸门在那一层再判
 *  （锁优先）。在渲染端先拦掉，等于让「更多」里的第三方入口在睡觉时整体失效。 */
const SLEEP_ALLOWED_ACTIONS: readonly string[] = ['sleep', 'wake', 'home', 'set-display', 'reload', 'third-party'];

/** 该菜单动作在睡着时是否放行（两端共用：对话弹窗、待办面板、动作点播都是渲染端行为，宿主闸门拦不到）。 */
export const isSleepAllowedAction = (action: string | undefined): boolean =>
  action !== undefined && SLEEP_ALLOWED_ACTIONS.includes(action);

/** 「显示位置」子菜单：两端注入同一份，文案与设置页的显示位置下拉框一致（按当前语言现取）。
 *  两端各写一份必然漂移，而这一项语义对称：桌面端用它把宠物送走，浏览器端用它送到桌面。
 *  「都不」是单向门（恢复入口是设置页），其余三个值都能从某一端改回来。
 *  右侧键帽由 `1`-`4` 数字键的同一份顺序派生，改顺序只改 {@link DISPLAY_ORDER}。 */
export const displayMenuBranch = (): MenuBranch => {
  const hints = displayHotkeyHints();
  return {
    id: 'display',
    label: menuLabel('display'),
    children: DISPLAY_ORDER.map((display, index): MenuLeaf => ({
      label: menuText(`display.${display}`),
      action: 'set-display',
      display,
      hint: hints[index],
    })),
  };
};

/** 睡觉入口：睡着时是「起来」（点它等于叫醒），醒着时是「睡觉」；两端同一份文案与键帽。 */
export function sleepMenuLeaf(asleep: boolean): MenuLeaf {
  return asleep
    ? { label: menuText('sleep.wake'), action: 'wake', hint: sleepHotkeyHint() }
    : { label: menuText('sleep.sleep'), action: 'sleep', hint: sleepHotkeyHint() };
}

/** 桌面菜单首项的去向：桌面应用唤起主窗口 / 独立模式打开本机 AI 设置页 / web 宿主打开站点。 */
export type OpenSiteTarget = 'desktop' | 'standalone' | 'web';

/** 桌面菜单首项的文案随去向变（打开软件 / 打开 AI 设置 / 打开网站），按当前语言现取。 */
export function openSiteLabel(target: OpenSiteTarget): string {
  return menuText(`open.${target}`);
}

/**
 * 「修饰键 + 左键呼出 DSH」的键帽文案。
 *
 * @param modifier - 修饰键名，由调用方按平台给（macOS 是 `Cmd`，其余是 `Ctrl`）。
 * @returns 按当前语言拼好的提示，如「Ctrl+左键」。
 */
export function openShortcutHint(modifier: string): string {
  return menuText('open.shortcut', { key: modifier });
}

/** 从 /state 的 sections.menu.data 里读出本端要显示的第三方菜单项。
 *  target 等于本端身份或 both 才收；target 缺失或不认识时按 both 处理——老宿主没有这个字段，
 *  宁可在两端都显示，也不要让一个正在用的第三方菜单凭空消失。
 *  快照来自网络，字段一律按「可能不存在」处理：坏条目静默丢弃，不能让一条数据搞崩菜单。 */
export function readMenuItems(data: unknown, surface: 'web' | 'desktop'): MenuMoreItem[] {
  if (!data || typeof data !== 'object') return [];
  const items = (data as { items?: unknown }).items;
  if (!Array.isArray(items)) return [];
  const out: MenuMoreItem[] = [];
  for (const item of items) {
    if (!item || typeof item !== 'object') continue;
    const rec = item as Record<string, unknown>;
    // 端过滤：只认三个字面量，其余（缺失 / 写坏）一律当 both
    const rawTarget = rec.target;
    const target = rawTarget === 'web' || rawTarget === 'desktop' || rawTarget === 'both' ? rawTarget : 'both';
    if (target !== 'both' && target !== surface) continue;
    const owner = rec.owner;
    const label = rec.label;
    if (typeof owner === 'string' && owner !== '' && typeof label === 'string' && label !== '') {
      out.push({ owner, label });
    }
  }
  return out;
}

/** 「更多」：第三方菜单项的固定容器；没有第三方项时返回 null，菜单里不出现空的「更多」。
 *
 *  层级只按 label 是否重名决定：label 在全部第三方项里唯一 → 直接平铺（`更多 / 弹弓`）；
 *  label 重名 → 每个 owner 各占一个子菜单（`更多 / owner / label`），靠它区分同名项。
 *  重名只可能跨 owner（同一 owner 内 label 按 Map 去重，见 host/menu 的注册表），子项仍是原
 *  label——点击上报的 (owner, label) 与平铺时完全一致，两端点击处理不用分叉。 */
export function buildMoreBranch(items: readonly MenuMoreItem[]): MenuBranch | null {
  const labelCount = new Map<string, number>();
  for (const item of items) labelCount.set(item.label, (labelCount.get(item.label) ?? 0) + 1);
  const children: MenuNode[] = [];
  // owner → 该 owner 的重名子菜单；第一次遇到它的重名项时按当时顺序插进 children（保持注册顺序）
  const branches = new Map<string, MenuBranch>();
  for (const item of items) {
    if ((labelCount.get(item.label) ?? 0) === 1) {
      children.push({ label: item.label, action: 'third-party', owner: item.owner });
      continue;
    }
    let branch = branches.get(item.owner);
    if (branch === undefined) {
      branch = { label: item.owner, children: [] };
      branches.set(item.owner, branch);
      children.push(branch);
    }
    branch.children.push({ label: item.label, action: 'third-party', owner: item.owner });
  }
  return children.length > 0 ? { id: 'more', label: menuLabel('more'), children } : null;
}

/** 事件名 → 分类标签的字典键（无映射时用事件名本身）；用 Map 是因为事件名来自配置，可能撞上原型键。 */
const EVENT_LABEL_KEYS: ReadonlyMap<string, MenuKey> = new Map<string, MenuKey>([
  ['balance', 'event.balance'],
  ['whisper', 'event.whisper'],
  ['workStatus', 'event.workStatus'],
]);

/** 事件分类的显示名：认识的事件按当前语言取字典，不认识的（第三方新增）原样显示事件名。 */
function eventLabel(key: string): string {
  const textKey = EVENT_LABEL_KEYS.get(key);
  return textKey === undefined ? key : menuText(textKey);
}

/** 把动画名包成叶子：显示名按当前语言取，点播仍按动画名本身。 */
export const leaf = (anim: string): MenuLeaf => ({ label: animationLabel(anim), anim });

/** 由成品 animations 配置推导菜单树：一级「动作」→ 二级分类 → 三级动画名；空池与空分类自动省略。 */
export function buildMenuTree(animations: Animations): MenuNode[] {
  const groups: MenuNode[] = [];
  const pools: Array<[MenuKey, string[]]> = [
    ['pool.idle', animations.idle],
    ['pool.turn', animations.turn],
    ['pool.drag', animations.drag],
    ['pool.clicks', animations.clicks],
    ['pool.moves', animations.moves.actions.map((m) => m.name)],
  ];
  for (const [key, pool] of pools) {
    if (pool.length) groups.push({ label: menuText(key), children: pool.map(leaf) });
  }
  // 随机动作分类：noMirror 分类照样可点播，播放端朝右时强制朝左（见 isNoMirrorAnimation）
  const cats = (animations.categories ?? []).filter((c) => c.actions.length > 0);
  for (const c of cats) {
    groups.push({ label: categoryLabel(c.id), children: c.actions.map(leaf) });
  }
  // 事件动画：每个事件一个分类，不来自随机链；数组槽位展平为逐个叶子，候选都可点播预览。
  const events = animations.events ?? {};
  for (const key of Object.keys(events)) {
    const pool = events[key] ?? [];
    const names: string[] = [];
    for (const slot of pool) {
      if (typeof slot === 'string') names.push(slot);
      else names.push(...slot);
    }
    if (names.length) groups.push({ label: eventLabel(key), children: names.map(leaf) });
  }
  if (!groups.length) return [];
  return [{ id: 'anim', label: menuLabel('anim'), children: groups }];
}

/** 该动画是否属于 noMirror 分类（文字类）：朝右镜像时点播前强制朝左，避免文字镜像。 */
export function isNoMirrorAnimation(categories: Category[], anim: string): boolean {
  return (categories ?? []).some((c) => c.noMirror === true && c.actions.includes(anim));
}
