/**
 * 内置音色展示文案的出口：zh / en 两份同形字典，按当前语言取一份。
 * @module dsh-pet/src/host/voice/locales
 */
import { pickLang } from '../../../shared/lang.ts';
import { en } from './en.ts';
import { zh, type VoiceId, type VoiceLabels } from './zh.ts';

export { en, zh };
export type { VoiceId, VoiceLabels };

/** 某个音色在当前语言下的展示名与标签。 */
export function voiceLabel(id: VoiceId): VoiceLabels[VoiceId] {
  return pickLang({ zh, en })[id];
}
