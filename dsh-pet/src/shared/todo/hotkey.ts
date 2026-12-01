/**
 * 待办面板的悬停快捷键：鼠标停在宠物上时按 `D` 开关面板。
 * 按键规则归 shared/hotkey，本模块只绑定「哪个键 + 菜单文案」。
 * @module dsh-pet/src/shared/todo/hotkey
 */
import { hotkeyHint, isBareKey } from '../hotkey.ts';
import type { HotkeyEvent } from '../hotkey.ts';

/** 待办键（小写）：判定与键帽文案共用这一份事实。 */
const TODO_KEY = 'd';

/** 快捷键的显示文案（菜单项右侧灰字），按当前语言现取。 */
export function todoHotkeyHint(): string {
  return hotkeyHint(TODO_KEY.toUpperCase());
}

/**
 * 冻结的中文键帽。
 * @deprecated 0.4.9 起改用 {@link todoHotkeyHint}：本常量不随语言变化，只为旧调用方保留。
 */
export const TODO_HOTKEY_HINT = hotkeyHint(TODO_KEY.toUpperCase(), 'zh');

/**
 * 这次按键该不该开关待办面板。
 *
 * @param e - 键盘事件。
 * @returns 裸按 `D`（含大写）时为 true，输入框里打字则为 false。
 */
export function isTodoHotkey(e: HotkeyEvent): boolean {
  return isBareKey(e, TODO_KEY);
}
