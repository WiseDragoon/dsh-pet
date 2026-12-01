/**
 * 悬停快捷键的判据：鼠标停在某只宠物上时，按 `L` 打开对话、按 `S` 截图。
 * 按键规则归 shared/hotkey，本模块只绑定「哪个键 + 菜单文案」。
 * @module dsh-pet/src/shared/chat/hotkey
 */
import { hotkeyHint, isBareKey } from '../hotkey.ts';
import type { HotkeyEvent } from '../hotkey.ts';

export { isTypingTarget } from '../hotkey.ts';
export type { HotkeyEvent } from '../hotkey.ts';

/** 打开对话的键（小写）：判定与键帽文案共用这一份事实。 */
const CHAT_KEY = 'l';

/** 截图的键（小写）。 */
const CAPTURE_KEY = 's';

/** 打开对话的键帽文案（菜单项右侧灰字），按当前语言现取。 */
export function chatHotkeyHint(): string {
  return hotkeyHint(CHAT_KEY.toUpperCase());
}

/** 截图的键帽文案；没有菜单项，只给设置页那张卡用。 */
export function captureHotkeyHint(): string {
  return hotkeyHint(CAPTURE_KEY.toUpperCase());
}

/**
 * 冻结的中文键帽。
 * @deprecated 0.4.9 起改用 {@link chatHotkeyHint}：本常量不随语言变化，只为旧调用方保留。
 */
export const CHAT_HOTKEY_HINT = hotkeyHint(CHAT_KEY.toUpperCase(), 'zh');

/**
 * 冻结的中文键帽。
 * @deprecated 0.4.9 起改用 {@link captureHotkeyHint}：本常量不随语言变化，只为旧调用方保留。
 */
export const CAPTURE_HOTKEY_HINT = hotkeyHint(CAPTURE_KEY.toUpperCase(), 'zh');

/**
 * 这次按键该不该打开对话。
 *
 * @param e - 键盘事件。
 * @returns 裸按 `L`（含大写）时为 true，输入框里打字则为 false。
 */
export function isChatHotkey(e: HotkeyEvent): boolean {
  return isBareKey(e, CHAT_KEY);
}

/**
 * 这次按键该不该截图。
 *
 * @param e - 键盘事件。
 * @returns 裸按 `S`（含大写）时为 true，输入框里打字则为 false。
 */
export function isCaptureHotkey(e: HotkeyEvent): boolean {
  return isBareKey(e, CAPTURE_KEY);
}
