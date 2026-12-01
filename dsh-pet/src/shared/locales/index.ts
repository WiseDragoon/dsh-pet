/**
 * 共享层界面文案的唯一出口：按领域分开的翻译函数与键类型。
 *
 * 每个领域一对 zh / en 字典，zh 是键集真源，en 声明成 `Record<Key, string>`，漏翻一个键在类型检查期报错。
 * 翻译函数每次调用都现读进程内当前语言，所以文案只在产出时取，绝不在模块顶层冻结成常量。
 * 打包进 shared-core 后，桌面 Helper 经 `S.menuText(...)` 等同名函数取同一份字典。
 * @module dsh-pet/src/shared/locales
 */
import { createTranslator } from '../lang.ts';
import { balanceEn } from './balance-en.ts';
import { balanceZh, type BalanceKey } from './balance-zh.ts';
import { bubbleEn } from './bubble-en.ts';
import { bubbleZh, type BubbleKey } from './bubble-zh.ts';
import { chatEn } from './chat-en.ts';
import { chatZh, type ChatKey } from './chat-zh.ts';
import { desktopEn } from './desktop-en.ts';
import { desktopZh, type DesktopKey } from './desktop-zh.ts';
import { menuEn } from './menu-en.ts';
import { menuZh, type MenuKey } from './menu-zh.ts';
import { notifyEn } from './notify-en.ts';
import { notifyZh, type NotifyKey } from './notify-zh.ts';
import { todoEn } from './todo-en.ts';
import { todoZh, type TodoKey } from './todo-zh.ts';

/** 右键菜单文案（菜单项、显示位置、动作分组、配图分组、睡觉 / 起来、键帽）。 */
export const menuText = createTranslator<MenuKey>({ zh: menuZh, en: menuEn });

/** 待办面板文案（面板、清单、到期时间、日历、接口失败）。 */
export const todoText = createTranslator<TodoKey>({ zh: todoZh, en: todoEn });

/** 对话弹窗文案（输入框、附图、截屏、按住说话、发送失败）。 */
export const chatText = createTranslator<ChatKey>({ zh: chatZh, en: chatEn });

/** 系统通知文案（标题回落与正文模板）。 */
export const notifyText = createTranslator<NotifyKey>({ zh: notifyZh, en: notifyEn });

/** 余额气泡文案（不可用说明、金额 / 积分 / 额度窗口行、用量页）。 */
export const balanceText = createTranslator<BalanceKey>({ zh: balanceZh, en: balanceEn });

/** 气泡零散文案（环境气泡、碎碎念失败、点击积分明细）。 */
export const bubbleText = createTranslator<BubbleKey>({ zh: bubbleZh, en: bubbleEn });

/** 桌面 Helper 渲染端自有文案（窗口标题、配置报错红条）。 */
export const desktopText = createTranslator<DesktopKey>({ zh: desktopZh, en: desktopEn });

export type { BalanceKey, BubbleKey, ChatKey, DesktopKey, MenuKey, NotifyKey, TodoKey };
