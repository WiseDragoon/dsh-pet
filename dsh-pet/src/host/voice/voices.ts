/**
 * 内置实现的音色清单：provider 内的 id、展示元数据与默认值。
 *
 * 这里只是 edge 这一个实现声明自己有哪些嗓子；第三方各自的清单随注册一起提交，
 * 对外的限定 id 由注册表统一拼，本文件不参与。
 * 展示名、标签与 default 标记都按读取时的宠物语言取（getter），不在模块加载时冻结；
 * 默认音色跟随语言，与两份内置配置的 voiceName 一致。
 * @module dsh-pet/src/host/voice/voices
 */
import { getPetLang, type PetLang } from '../../shared/lang.ts';
import { voiceLabel, type VoiceId } from './locales/index.ts';

/** 一个可选音色；`id` 是 edge 服务端的 short name，其余字段只用于展示。 */
export interface VoiceInfo {
  readonly id: string;
  readonly name: string;
  readonly tag: string;
  /** 是否是当前语言的默认音色。 */
  readonly default: boolean;
}

/** 各语言的默认音色 id：中文晓伊、英文 Ana（config.jsonc / config.en.jsonc 的 voiceName 与之一致）。 */
export const DEFAULT_VOICES: Readonly<Record<PetLang, VoiceId>> = {
  zh: 'zh-CN-XiaoyiNeural',
  en: 'en-US-AnaNeural',
};

/**
 * 中文默认音色 id；内置实现用它做 ensure 的探针（清单里任一音色都能当探针，取它是因为它最早存在）。
 * 要「当前语言的默认」用 {@link defaultVoice}。
 */
export const DEFAULT_VOICE: string = DEFAULT_VOICES.zh;

/** 某语言（缺省为当前语言）的默认音色 id。 */
export function defaultVoice(lang: PetLang = getPetLang()): string {
  return DEFAULT_VOICES[lang];
}

/** 展示顺序：先中文后英文，各自按「女通用 / 女活泼 / 男年轻 / 男沉稳」排。 */
const VOICE_IDS: readonly VoiceId[] = [
  'zh-CN-XiaoxiaoNeural',
  'zh-CN-XiaoyiNeural',
  'zh-CN-YunxiNeural',
  'zh-CN-YunjianNeural',
  'en-US-JennyNeural',
  'en-US-AnaNeural',
  'en-US-GuyNeural',
  'en-US-ChristopherNeural',
];

/** 造一个音色条目：name / tag / default 都是 getter，注册表出目录时现读当前语言。 */
function edgeVoice(id: VoiceId): VoiceInfo {
  return {
    id,
    get name(): string {
      return voiceLabel(id).name;
    },
    get tag(): string {
      return voiceLabel(id).tag;
    },
    get default(): boolean {
      return id === defaultVoice();
    },
  };
}

/** 内置实现的音色：四个中文、四个英文；`default` 为真的那个是当前语言的缺省值。 */
export const VOICES: readonly VoiceInfo[] = VOICE_IDS.map(edgeVoice);
