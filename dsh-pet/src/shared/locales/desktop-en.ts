/**
 * 桌面 Helper 渲染端自有的英文文案；键集必须与 zh 完全一致。
 */
import type { DesktopKey } from './desktop-zh.ts';

export const desktopEn: Record<DesktopKey, string> = {
  'window.title': 'dsh-pet desktop pet',
  'error.config': 'dsh-pet config error: {message}',
  'error.load': 'Failed to load config: {message}',
  'error.petIndex': 'petIndex={index} is beyond the desktop pet list ({count} in total); no pet in this window',
  'error.animations': 'Pet has no animations section: {id}',
};
